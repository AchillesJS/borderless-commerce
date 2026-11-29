import sqlite3
from datetime import datetime, timezone
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError
from starlette.websockets import WebSocketDisconnect

from app.config import Settings
from app.main import create_app
from app.schemas import Product, Review, StreamEvent, ViewerPreference


@pytest.fixture
def client(tmp_path):
    app = create_app(Settings(db_path=tmp_path / "test.sqlite3", _env_file=None))
    with TestClient(app) as client:
        yield client


def test_health_and_persistence(client):
    assert client.get("/api/health").json() == {"status": "ok", "database": "ok"}
    database = client.app.state.database
    with database.connect() as connection:
        assert connection.execute("SELECT count(*) FROM products").fetchone() == (0,)
        # Explicitly synthetic persistence fixture; never a verified product.
        product = Product(
            id=uuid4(),
            name="SYNTHETIC test product",
            description="Test only",
            price_minor=100,
            currency="CNY",
            verified_facts={},
            evidence_sources=[],
            synthetic=True,
        )
        connection.execute(
            "INSERT INTO products VALUES (?, ?)", (str(product.id), product.model_dump_json())
        )
    database.initialize()
    with sqlite3.connect(database.path) as connection:
        saved = connection.execute("SELECT document FROM products").fetchone()[0]
        assert Product.model_validate_json(saved) == product


def test_health_reports_database_failure(client):
    with client.app.state.database.connect() as connection:
        connection.execute("DROP TABLE schema_version")
    assert client.get("/api/health").status_code == 503


def test_websocket_ping_and_validation(client):
    with client.websocket_connect(
        "/api/live/ws", headers={"origin": "http://127.0.0.1:5173"}
    ) as socket:
        assert StreamEvent.model_validate(socket.receive_json()).type == "connection.ready"
        socket.send_text("not json")
        assert socket.receive_json()["type"] == "error"
        ping = StreamEvent(
            type="ping",
            id=uuid4(),
            occurred_at=datetime.now(timezone.utc),
            message="SYNTHETIC connectivity fixture",
        )
        socket.send_json(ping.model_dump(mode="json"))
        pong = StreamEvent.model_validate(socket.receive_json())
        assert (pong.type, pong.id, pong.message) == ("pong", ping.id, ping.message)
        socket.send_json(pong.model_dump(mode="json"))
        assert socket.receive_json()["type"] == "error"
    # A new connection remains usable after disconnect.
    with client.websocket_connect("/api/live/ws") as socket:
        assert socket.receive_json()["type"] == "connection.ready"


def test_websocket_origin_and_size(client):
    with pytest.raises(WebSocketDisconnect) as rejected:
        with client.websocket_connect(
            "/api/live/ws", headers={"origin": "https://untrusted.invalid"}
        ):
            pass
    assert rejected.value.code == 1008
    with client.websocket_connect("/api/live/ws") as socket:
        socket.receive_json()
        socket.send_text("x" * 8193)
        with pytest.raises(WebSocketDisconnect) as closed:
            socket.receive_json()
        assert closed.value.code == 1009


def test_cors(client):
    allowed = client.get("/api/health", headers={"origin": "http://localhost:5173"})
    assert allowed.headers["access-control-allow-origin"] == "http://localhost:5173"
    denied = client.get("/api/health", headers={"origin": "https://untrusted.invalid"})
    assert "access-control-allow-origin" not in denied.headers


def test_shared_contract_validation():
    review = dict(
        id=uuid4(),
        product_id=uuid4(),
        text="SYNTHETIC test review",
        language="zh-CN",
        rating=5,
        source="synthetic-test",
        synthetic=True,
    )
    assert Review(**review).synthetic
    with pytest.raises(ValidationError):
        Review(**{**review, "rating": 6})
    with pytest.raises(ValidationError):
        ViewerPreference(
            viewer_id=uuid4(), language="zh-CN", currency="yuan", subtitles_enabled=True
        )
    with pytest.raises(ValidationError):
        Product(
            id=uuid4(),
            name="SYNTHETIC",
            description="",
            price_minor=-1,
            currency="USD",
            verified_facts={},
            evidence_sources=[],
            synthetic=True,
        )
    with pytest.raises(ValidationError):
        Review(**review, fabricated_field=True)
