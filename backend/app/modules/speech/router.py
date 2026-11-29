"""Dedicated bounded binary PCM endpoint, bound using a seller-only signaling capability."""

import asyncio
import json
import struct

from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from pydantic import ValidationError

from app.modules.live.sessions import SignalError
from app.schemas import AudioMetadata, AudioReply, SpeechBind

router = APIRouter()
MAX_AUDIO_BYTES = 18000


def decode_packet(raw, bind, previous_sequence, previous_end):
    if not 4 < len(raw) <= MAX_AUDIO_BYTES:
        raise ValueError("Audio packet size invalid")
    size = struct.unpack_from("<I", raw)[0]
    if not 0 < size <= 1024 or size + 4 >= len(raw):
        raise ValueError("Metadata header size invalid")
    metadata = AudioMetadata.model_validate_json(raw[4 : 4 + size])
    pcm = raw[4 + size :]
    if metadata.session_id != bind.session_id or metadata.generation != bind.generation:
        raise ValueError("Audio session/generation mismatch")
    if metadata.sequence != previous_sequence + 1 or metadata.capture_start_ms < previous_end - 0.1:
        raise ValueError("Audio sequence/timestamps out of order")
    expected = (metadata.capture_end_ms - metadata.capture_start_ms) * 32
    if len(pcm) % 2 or abs(len(pcm) - expected) > 2:
        raise ValueError("PCM byte count does not match 16 kHz mono duration")
    return metadata, pcm


@router.websocket("/audio")
async def audio(socket: WebSocket):
    origin = socket.headers.get("origin")
    if origin is not None and origin not in socket.app.state.settings.allowed_origins:
        await socket.close(code=1008)
        return
    await socket.accept()
    service = socket.app.state.speech
    state = None
    try:
        packet = await asyncio.wait_for(socket.receive(), 10)
        text = packet.get("text")
        if text is None or len(text.encode()) > 1024:
            raise ValueError("Expected bounded binding metadata")
        bind = SpeechBind.model_validate_json(text)
        state = service.authorize(bind)
        state.socket = socket
        await socket.send_json(
            AudioReply(type="bound", generation=state.generation).model_dump(mode="json")
        )
        sequence, end = -1, -1
        capture_origin = None
        while True:
            packet = await asyncio.wait_for(socket.receive(), 10)
            if packet["type"] == "websocket.disconnect":
                break
            raw = packet.get("bytes")
            if raw is None:
                raise ValueError("Binary PCM packets required")
            metadata, pcm = decode_packet(raw, bind, sequence, end)
            if (
                capture_origin is not None
                and abs(metadata.capture_origin_unix_ms - capture_origin) > 1
            ):
                raise ValueError("Capture clock origin changed within binding")
            capture_origin = metadata.capture_origin_unix_ms
            if state.socket is not socket:
                raise ValueError("Audio binding replaced or invalidated")
            await service.ingest(
                bind.session_id,
                state,
                bind.generation,
                pcm,
                metadata.capture_start_ms,
                metadata.capture_end_ms,
                metadata.capture_origin_unix_ms,
            )
            sequence, end = metadata.sequence, metadata.capture_end_ms
            await socket.send_json(
                AudioReply(type="ack", sequence=sequence).model_dump(mode="json")
            )
    except (ValidationError, ValueError, SignalError, json.JSONDecodeError) as error:
        try:
            await socket.send_json(
                AudioReply(type="error", message=str(error)[:300]).model_dump(mode="json")
            )
            await socket.close(code=1008)
        except (RuntimeError, WebSocketDisconnect):
            pass
    except (WebSocketDisconnect, asyncio.TimeoutError):
        pass
    finally:
        if state and state.socket is socket:
            state.socket = None
            state.segmenter.reset()
            session = service.registry.sessions.get(bind.session_id)
            if session and service.states.get(bind.session_id) is state:
                state.enabled = False
                await service.invalidate(session)
                await service.status(
                    session, "degraded", "Speech audio disconnected; enable translation again"
                )
        try:
            await socket.close()
        except (RuntimeError, WebSocketDisconnect):
            pass
