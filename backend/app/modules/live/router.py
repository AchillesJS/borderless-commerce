from datetime import datetime, timezone
from uuid import uuid4

from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from pydantic import ValidationError

from app.schemas import StreamEvent

router = APIRouter()


def event(kind: str, message: str) -> StreamEvent:
    return StreamEvent(
        type=kind, id=uuid4(), occurred_at=datetime.now(timezone.utc), message=message
    )


@router.websocket("/ws")
async def websocket_connection(socket: WebSocket):
    # Browser origins are checked explicitly; CORS middleware only handles HTTP.
    origin = socket.headers.get("origin")
    if origin is not None and origin not in socket.app.state.settings.allowed_origins:
        await socket.close(code=1008)
        return
    await socket.accept()
    await socket.send_json(
        event("connection.ready", "Foundation connection ready").model_dump(mode="json")
    )
    try:
        while True:
            raw = await socket.receive_text()
            if len(raw) > 8192:
                await socket.close(code=1009)
                return
            try:
                incoming = StreamEvent.model_validate_json(raw)
            except ValidationError:
                await socket.send_json(
                    event("error", "Invalid stream event").model_dump(mode="json")
                )
                continue
            if incoming.type != "ping":
                await socket.send_json(
                    event("error", "Only ping is supported").model_dump(mode="json")
                )
                continue
            await socket.send_json(
                event("pong", incoming.message)
                .model_copy(update={"id": incoming.id})
                .model_dump(mode="json")
            )
    except WebSocketDisconnect:
        pass


@router.websocket("/signaling")
async def signaling(socket: WebSocket):
    import asyncio

    from app.catalog.repository import Catalog, CatalogError
    from app.modules.live.sessions import MAX_MESSAGE_BYTES, SignalError
    from app.schemas import SignalEvent

    origin = socket.headers.get("origin")
    if origin is not None and origin not in socket.app.state.settings.allowed_origins:
        await socket.close(code=1008)
        return
    await socket.accept()
    registry = socket.app.state.sessions
    peer = None
    try:
        while True:
            packet = await asyncio.wait_for(socket.receive(), timeout=45 if peer else 10)
            if packet["type"] == "websocket.disconnect":
                break
            raw = packet.get("text")
            if raw is None:
                await socket.close(code=1003)
                break
            if len(raw.encode("utf-8")) > MAX_MESSAGE_BYTES:
                await socket.close(code=1009)
                break
            try:
                incoming = SignalEvent.model_validate_json(raw)
                if peer is None:
                    if incoming.type != "register":
                        raise SignalError("registration", "Register before sending events")
                    peer = await registry.register(socket, incoming)
                else:
                    await registry.handle(peer, incoming, Catalog(socket.app.state.database))
                    if incoming.type in ("leave", "end"):
                        break
            except ValidationError:
                await socket.send_json(
                    SignalEvent(
                        type="error", code="malformed", message="Malformed signaling event"
                    ).model_dump(mode="json")
                )
            except (SignalError, CatalogError) as error:
                await socket.send_json(
                    SignalEvent(
                        type="error",
                        code=error.code,
                        message=error.message,
                        target_id=incoming.target_id,
                    ).model_dump(mode="json")
                )
    except (WebSocketDisconnect, asyncio.TimeoutError):
        pass
    finally:
        import anyio

        with anyio.CancelScope(shield=True):
            peer = peer or next((p for p in registry.peers.values() if p.socket is socket), None)
            if peer:
                await registry.disconnect(peer)
            try:
                await socket.close()
            except (RuntimeError, WebSocketDisconnect):
                pass
