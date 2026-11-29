import json
from contextlib import ExitStack
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from starlette.websockets import WebSocketDisconnect

from app.config import Settings
from app.main import create_app
from app.modules.live.sessions import MAX_MESSAGE_BYTES


@pytest.fixture
def client(tmp_path):
    with TestClient(
        create_app(Settings(db_path=tmp_path / "session.sqlite3", _env_file=None))
    ) as client:
        yield client


def receive(socket, kind):
    for _ in range(12):
        event = socket.receive_json()
        if event["type"] == kind:
            return event
    raise AssertionError(f"Did not receive {kind}")


def register(stack, client, role="seller", session=None, peer=None):
    socket = stack.enter_context(client.websocket_connect("/api/live/signaling"))
    socket.send_json(
        {"type": "register", "role": role, "peer_id": peer or str(uuid4()), "session_id": session}
    )
    event = receive(socket, "registered")
    if role == "seller":
        socket.send_json({"type": "live"})
        while receive(socket, "snapshot")["snapshot"]["state"] != "live":
            pass
    return socket, event


def test_session_lifecycle_roles_routing_and_cleanup(client):
    with ExitStack() as stack:
        seller, registered = register(stack, client)
        sid, seller_id = registered["snapshot"]["session_id"], registered["peer_id"]
        viewer, joined = register(stack, client, "viewer", sid)
        viewer_id = joined["peer_id"]
        assert receive(seller, "snapshot")["snapshot"]["viewer_ids"] == [viewer_id]
        seller.send_json(
            {"type": "offer", "target_id": viewer_id, "sdp": "v=0\n" + "a=test\n" * 2000}
        )
        offer = receive(viewer, "offer")
        assert len(offer["sdp"]) > 8192
        assert offer["sender_id"] == seller_id and offer["session_id"] == sid
        viewer.send_json({"type": "answer", "target_id": seller_id, "sdp": "v=0\n"})
        assert receive(seller, "answer")["sender_id"] == viewer_id
        # ICE may arrive before SDP; server forwards without inventing negotiation state.
        viewer.send_json(
            {
                "type": "ice",
                "target_id": seller_id,
                "candidate": {"candidate": "candidate:test", "sdpMid": "0", "sdpMLineIndex": 0},
            }
        )
        assert receive(seller, "ice")["candidate"]["sdpMid"] == "0"
        viewer.send_json({"type": "product", "product_id": None})
        assert receive(viewer, "error")["code"] == "role"
        viewer.send_json({"type": "leave"})
        assert receive(seller, "snapshot")["snapshot"]["viewer_ids"] == []
        seller.send_json({"type": "end"})
        assert receive(seller, "snapshot")["snapshot"]["state"] == "stopping"
        assert receive(seller, "snapshot")["snapshot"]["state"] == "ended"
    assert not client.app.state.sessions.sessions and not client.app.state.sessions.peers


def test_cross_session_and_sender_isolation(client):
    with ExitStack() as stack:
        seller, one = register(stack, client)
        other, two = register(stack, client)
        viewer, joined = register(stack, client, "viewer", two["snapshot"]["session_id"])
        seller.send_json({"type": "offer", "target_id": joined["peer_id"], "sdp": "v=0"})
        assert receive(seller, "error")["code"] == "target"
        viewer.send_json({"type": "heartbeat"})
        assert (
            receive(viewer, "snapshot")["snapshot"]["session_id"] == two["snapshot"]["session_id"]
        )
        seller.send_json({"type": "heartbeat", "session_id": two["snapshot"]["session_id"]})
        assert receive(seller, "error")["code"] == "identity"
        seller.send_json({"type": "heartbeat", "sender_id": two["peer_id"]})
        assert receive(seller, "error")["code"] == "identity"
        viewer.send_json({"type": "offer", "target_id": two["peer_id"], "sdp": "v=0"})
        assert receive(viewer, "error")["code"] == "role"


def test_duplicate_peer_capacity_and_departure(client):
    with ExitStack() as stack:
        seller, created = register(stack, client)
        sid = created["snapshot"]["session_id"]
        for _ in range(3):
            register(stack, client, "viewer", sid)
        with client.websocket_connect("/api/live/signaling") as rejected:
            rejected.send_json(
                {"type": "register", "role": "viewer", "session_id": sid, "peer_id": str(uuid4())}
            )
            assert receive(rejected, "error")["code"] == "capacity"
        with client.websocket_connect("/api/live/signaling") as rejected:
            rejected.send_json(
                {"type": "register", "role": "seller", "peer_id": created["peer_id"]}
            )
            assert receive(rejected, "error")["code"] == "duplicate_peer"
        assert len(client.app.state.sessions.peers) == 4
    assert not client.app.state.sessions.peers


def test_product_canonical_validation_and_clear(client):
    from pathlib import Path

    product = json.loads((Path(__file__).parent / "fixtures/synthetic-products.json").read_text())[
        0
    ]
    client.post("/api/products", json=product)
    with ExitStack() as stack:
        seller, created = register(stack, client)
        viewer, _ = register(stack, client, "viewer", created["snapshot"]["session_id"])
        receive(seller, "snapshot")
        seller.send_json({"type": "product", "product_id": product["id"]})
        assert receive(seller, "snapshot")["snapshot"]["product_id"] == product["id"]
        # Skip initial join snapshot if present.
        while receive(viewer, "snapshot")["snapshot"].get("product_id") != product["id"]:
            pass
        seller.send_json({"type": "product", "product_id": str(uuid4())})
        assert receive(seller, "error")["code"] == "product_not_found"
        seller.send_json({"type": "product", "product_id": None})
        assert receive(seller, "snapshot")["snapshot"].get("product_id") is None


@pytest.mark.parametrize(
    "event",
    [
        {"type": "register", "peer_id": str(uuid4()), "role": "admin"},
        {"type": "register", "peer_id": str(uuid4()), "role": "viewer"},
        {"type": "offer", "target_id": str(uuid4())},
        {"type": "ice", "target_id": str(uuid4()), "candidate": {"candidate": "x" * 4097}},
        {"type": "offer", "target_id": str(uuid4()), "sdp": "x" * 98305},
        {"type": "heartbeat", "unexpected": True},
    ],
)
def test_malformed_signal_validation(client, event):
    with client.websocket_connect("/api/live/signaling") as socket:
        socket.send_json(event)
        assert receive(socket, "error")["code"] == "malformed"


def test_registration_required_origin_binary_and_size(client):
    with pytest.raises(WebSocketDisconnect) as error:
        with client.websocket_connect(
            "/api/live/signaling", headers={"origin": "https://untrusted.invalid"}
        ):
            pass
    assert error.value.code == 1008
    with client.websocket_connect(
        "/api/live/signaling", headers={"origin": "http://127.0.0.1:5173"}
    ) as socket:
        socket.send_text("bad json")
        assert receive(socket, "error")["code"] == "malformed"
        socket.send_json({"type": "heartbeat"})
        assert receive(socket, "error")["code"] == "registration"
        socket.send_text("字" * (MAX_MESSAGE_BYTES // 3 + 1))
        with pytest.raises(WebSocketDisconnect) as error:
            socket.receive_json()
        assert error.value.code == 1009
    with client.websocket_connect("/api/live/signaling") as socket:
        socket.send_bytes(b"not media")
        with pytest.raises(WebSocketDisconnect) as error:
            socket.receive_json()
        assert error.value.code == 1003


def test_seller_disconnect_ends_session_and_viewer_can_rejoin(client):
    with ExitStack() as stack:
        seller, created = register(stack, client)
        sid = created["snapshot"]["session_id"]
        with client.websocket_connect("/api/live/signaling") as viewer:
            viewer.send_json(
                {"type": "register", "role": "viewer", "peer_id": str(uuid4()), "session_id": sid}
            )
            receive(viewer, "registered")
        # Closing context cleans up stale registration before a new join.
        register(stack, client, "viewer", sid)
        assert (
            len(
                client.app.state.sessions.sessions[
                    next(iter(client.app.state.sessions.sessions))
                ].viewers
            )
            == 1
        )
    assert not client.app.state.sessions.sessions
    with client.websocket_connect("/api/live/signaling") as viewer:
        viewer.send_json(
            {"type": "register", "role": "viewer", "peer_id": str(uuid4()), "session_id": sid}
        )
        assert receive(viewer, "error")["code"] == "session_unavailable"


def test_local_session_capacity_is_bounded(client):
    from app.modules.live.sessions import MAX_SESSIONS

    with ExitStack() as stack:
        for _ in range(MAX_SESSIONS):
            register(stack, client)
        with client.websocket_connect("/api/live/signaling") as rejected:
            rejected.send_json({"type": "register", "role": "seller", "peer_id": str(uuid4())})
            assert receive(rejected, "error")["code"] == "capacity"
    assert not client.app.state.sessions.sessions
