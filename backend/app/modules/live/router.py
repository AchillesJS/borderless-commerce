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
