"""Bounded WebRTC signaling registry. Speech PCM uses its separate analysis endpoint."""

import asyncio
import secrets
from collections import OrderedDict
from datetime import datetime, timezone
from dataclasses import dataclass, field
from uuid import UUID, uuid4

from fastapi import WebSocket, WebSocketDisconnect

from app.schemas import (
    SessionSnapshot,
    SignalEvent,
    SubtitlePreference,
    ViewerPreference,
    SimulatedPurchase,
)
from app.localization.money import quote

MAX_MESSAGE_BYTES = 131072  # 128 KiB JSON envelope; SDP <=96 KiB, ICE <=4 KiB
MAX_SESSIONS = 16
MAX_VIEWERS = 3


@dataclass
class Peer:
    id: UUID
    socket: WebSocket
    session_id: UUID
    role: str
    speech_capability: str = field(default_factory=lambda: secrets.token_urlsafe(32), repr=False)
    subtitle: SubtitlePreference = field(default_factory=SubtitlePreference)
    locale: ViewerPreference | None = None
    last_chat_at: float = 0


@dataclass
class Session:
    id: UUID
    seller: Peer
    viewers: dict[UUID, Peer] = field(default_factory=dict)
    state: str = "starting"
    product_id: UUID | None = None
    purchases: OrderedDict = field(default_factory=OrderedDict)
    chat_messages: OrderedDict = field(default_factory=OrderedDict)
    chat_count: int = 0
    chat_ids: set[UUID] = field(default_factory=set)

    def snapshot(self):
        return SessionSnapshot(
            session_id=self.id,
            state=self.state,
            seller_id=self.seller.id,
            viewer_ids=list(self.viewers),
            product_id=self.product_id,
        )


class SignalError(Exception):
    def __init__(self, code, message):
        self.code, self.message = code, message


async def send(peer, event):
    try:
        await asyncio.wait_for(peer.socket.send_json(event.model_dump(mode="json")), 2)
    except (RuntimeError, OSError, WebSocketDisconnect, asyncio.TimeoutError):
        pass  # receiver loop / idle timeout owns cleanup; never block other peers indefinitely


class Sessions:
    def __init__(self):
        self.speech = None
        self.chat = None
        self.database = None
        self.rates = None
        self.sessions: dict[UUID, Session] = {}
        self.peers: dict[UUID, Peer] = {}
        self.lock = asyncio.Lock()

    async def broadcast(self, session):
        event = SignalEvent(type="snapshot", snapshot=session.snapshot())
        await asyncio.gather(
            *(send(peer, event) for peer in [session.seller, *session.viewers.values()])
        )

    async def register(self, socket, event):
        async with self.lock:
            if event.peer_id in self.peers:
                raise SignalError("duplicate_peer", "Peer ID already registered")
            if event.role == "seller":
                if len(self.sessions) >= MAX_SESSIONS:
                    raise SignalError("capacity", "Local session capacity reached")
                sid = uuid4()
                peer = Peer(event.peer_id, socket, sid, "seller")
                session = Session(sid, peer)
                self.sessions[sid] = session
            else:
                session = self.sessions.get(event.session_id)
                if not session or session.state != "live":
                    raise SignalError("session_unavailable", "Session is not live or has ended")
                if len(session.viewers) >= MAX_VIEWERS:
                    raise SignalError("capacity", "Maximum three viewers per seller")
                peer = Peer(event.peer_id, socket, session.id, "viewer")
                session.viewers[peer.id] = peer
            peer.locale = ViewerPreference(
                viewer_id=peer.id, language="en", currency="CNY", subtitles_enabled=True
            )
            self.peers[peer.id] = peer
            await send(
                peer,
                SignalEvent(
                    type="registered",
                    peer_id=peer.id,
                    snapshot=session.snapshot(),
                    speech_capability=peer.speech_capability if peer.role == "seller" else None,
                ),
            )
            await self.broadcast(session)
            if self.speech:
                await self.speech.status(session)
            if self.chat and session.chat_messages:
                await self.chat.history(session, peer)
            return peer

    async def handle(self, peer, event, catalog):
        async with self.lock:
            session = self.sessions.get(peer.session_id)
            if not session or self.peers.get(peer.id) is not peer:
                raise SignalError("session_unavailable", "Session ended")
            if (
                event.session_id not in (None, session.id)
                or event.sender_id is not None
                or event.peer_id is not None
                or event.role is not None
            ):
                raise SignalError("identity", "Sender/session identity is bound to the socket")
            if event.type == "chat.send":
                await self.chat.accept(session, peer, event.chat_input)
            elif event.type == "viewer.preference":
                value = event.viewer_preference
                if (
                    peer.role != "viewer"
                    or value.viewer_id != peer.id
                    or value.revision <= peer.locale.revision
                ):
                    raise SignalError(
                        "localization_preference", "Invalid viewer or stale preference revision"
                    )
                peer.locale = value.model_copy(
                    update={
                        "language": peer.subtitle.language,
                        "subtitles_enabled": peer.subtitle.enabled,
                    }
                )
                await send(
                    peer,
                    SignalEvent(type="viewer.preference.updated", viewer_preference=peer.locale),
                )
            elif event.type == "commerce.purchase":
                if peer.role != "viewer" or session.state != "live":
                    raise SignalError(
                        "commerce_role", "Only connected viewers can simulate a purchase"
                    )
                request = event.purchase_request
                if session.product_id != request.product_id:
                    raise SignalError("commerce_product", "Product is not active in this session")
                if request.currency != peer.locale.currency:
                    raise SignalError(
                        "commerce_preference",
                        "Currency differs from viewer preference; refresh quote",
                    )
                existing = session.purchases.get(request.request_id)
                if existing:
                    fingerprint, receipt = existing
                    if receipt.viewer_id != peer.id or fingerprint != request.model_dump_json():
                        raise SignalError("commerce_duplicate", "Request ID already used")
                    await send(peer, SignalEvent(type="commerce.receipt", purchase_receipt=receipt))
                    return
                if len(session.purchases) >= 50:
                    raise SignalError("commerce_limit", "Session simulation limit reached (50)")
                detail = await asyncio.to_thread(catalog.detail, request.product_id)
                price = quote(detail.product, request.currency, request.quantity, self.rates.get())
                if price.status in ("unknown_price", "unsupported_currency"):
                    raise SignalError(
                        "commerce_price", "Canonical price is unavailable for simulation"
                    )
                if (
                    price.product_revision != request.product_revision
                    or price.rate_snapshot_id != request.rate_snapshot_id
                ):
                    raise SignalError(
                        "commerce_quote_changed", "Product or rate snapshot changed; refresh quote"
                    )
                receipt = SimulatedPurchase(
                    request_id=request.request_id,
                    session_id=session.id,
                    viewer_id=peer.id,
                    product_id=request.product_id,
                    quantity=request.quantity,
                    created_at=datetime.now(timezone.utc),
                    price=price,
                )
                session.purchases[request.request_id] = (request.model_dump_json(), receipt)
                await send(
                    session.seller, SignalEvent(type="commerce.receipt", purchase_receipt=receipt)
                )
                await send(peer, SignalEvent(type="commerce.receipt", purchase_receipt=receipt))
            elif event.type == "speech.control":
                if peer.role != "seller":
                    raise SignalError("speech_role", "Only the seller controls speech ingestion")
                await self.speech.control(session, event.speech_control)
            elif event.type == "speech.preference":
                if peer.role != "viewer":
                    raise SignalError("speech_role", "Viewer preference requires viewer role")
                await self.speech.preference(peer, event.speech_preference)
                if peer.locale:
                    peer.locale = peer.locale.model_copy(
                        update={
                            "language": peer.subtitle.language,
                            "subtitles_enabled": peer.subtitle.enabled,
                        }
                    )
            elif event.type in ("offer", "answer", "ice"):
                target = self.peers.get(event.target_id)
                if not target or target.session_id != session.id or target.role == peer.role:
                    raise SignalError(
                        "target", "Target must be the opposite role in the same session"
                    )
                if (event.type == "offer" and peer.role != "seller") or (
                    event.type == "answer" and peer.role != "viewer"
                ):
                    raise SignalError("role", "Only seller offers and viewer answers")
                await send(
                    target,
                    event.model_copy(update={"sender_id": peer.id, "session_id": session.id}),
                )
            elif event.type in ("product", "live", "end"):
                if peer.role != "seller":
                    raise SignalError("role", "Only seller can control session/product")
                if event.type == "end":
                    await self.finish(session)
                elif event.type == "live":
                    if session.state != "starting":
                        raise SignalError("state", "Session already started")
                    session.state = "live"
                    await self.broadcast(session)
                else:
                    if event.product_id is not None:
                        # Catalog is canonical; validate without copying product data into session state.
                        await asyncio.to_thread(catalog.detail, event.product_id)
                    session.product_id = event.product_id
                    await self.broadcast(session)
            elif event.type == "heartbeat":
                await send(peer, SignalEvent(type="snapshot", snapshot=session.snapshot()))
            elif event.type == "leave":
                await self.remove(peer)
            else:
                raise SignalError("event", "Event not allowed from a registered client")

    async def finish(self, session):
        if self.chat:
            await self.chat.end(session)
        if self.speech:
            await self.speech.end(session)
        session.purchases.clear()
        # Remove authoritative registrations before notification awaits/cancellation.
        self.sessions.pop(session.id, None)
        peers = [session.seller, *session.viewers.values()]
        for peer in peers:
            self.peers.pop(peer.id, None)
        session.state = "stopping"
        await self.broadcast(session)
        session.state = "ended"
        await self.broadcast(session)
        for peer in peers:
            try:
                await peer.socket.close(code=1000)
            except (RuntimeError, OSError, WebSocketDisconnect):
                pass

    async def remove(self, peer):
        # Caller holds registry lock.
        if self.peers.get(peer.id) is not peer:
            return
        self.peers.pop(peer.id, None)
        session = self.sessions.get(peer.session_id)
        if not session:
            return
        if peer.role == "seller":
            await self.finish(session)
        else:
            session.viewers.pop(peer.id, None)
            await self.broadcast(session)

    async def disconnect(self, peer):
        async with self.lock:
            await self.remove(peer)
