import base64
import json
from contextlib import ExitStack
from datetime import timedelta
from pathlib import Path
from uuid import UUID, uuid4

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

from app.config import Settings
from app.localization.money import EXPONENTS, money, quote
from app.localization.registry import RateRegistry
from app.main import create_app
from app.schemas import ExchangeRateSnapshot, Product

FIXTURES = Path(__file__).parent / "fixtures"
PRODUCT = json.loads((FIXTURES / "synthetic-products.json").read_text())[0]
RATES = json.loads((FIXTURES / "synthetic-rates.json").read_text())
PID = PRODUCT["id"]


@pytest.fixture
def client(tmp_path):
    app = create_app(
        Settings(
            db_path=tmp_path / "test.sqlite3",
            rate_snapshot_path=tmp_path / "rates.json",
            product_assets_dir=tmp_path / "images",
            _env_file=None,
        )
    )
    with TestClient(app) as client:
        yield client


def snapshot(**changes):
    return ExchangeRateSnapshot.model_validate({**RATES, **changes})


def product(**changes):
    return Product.model_validate({**PRODUCT, **changes})


def test_currency_exponents_and_exact_formatting():
    assert EXPONENTS == {"CNY": 2, "USD": 2, "RUB": 2, "EUR": 2, "JPY": 0, "KWD": 3}
    assert money(123456, "JPY").formatted == "JPY 123,456"
    assert money(123456, "KWD").formatted == "KWD 123.456"
    assert money(900719925474099301, "CNY").minor_units == "900719925474099301"
    assert money(0, "USD").formatted == "USD 0.00"


def test_direct_inverse_shared_base_and_final_total_rounding():
    rates = snapshot()
    p = product()
    result = quote(p, "USD", 3, rates)
    assert result.original_unit.minor_units == "1234"
    assert result.estimated_unit.minor_units == "123"
    assert (
        result.estimated_total.minor_units == "370"
    )  # original total then one rounding, not rounded unit ×3
    assert [(r.base_currency, r.quote_currency, r.inverse) for r in result.rates] == [
        ("CNY", "RUB", False),
        ("USD", "RUB", True),
    ]
    assert quote(p, "RUB", 1, rates).estimated_unit.minor_units == "12340"
    assert (
        quote(
            product(currency="RUB", price_minor=10000), "USD", 1, rates
        ).estimated_unit.minor_units
        == "100"
    )
    assert (
        quote(product(currency="JPY", price_minor=3), "USD", 1, rates).estimated_unit.minor_units
        == "2"
    )  # 1.5 cents, HALF_UP
    assert (
        quote(product(currency="USD", price_minor=1), "KWD", 1, rates).estimated_unit.minor_units
        == "3"
    )
    assert (
        quote(product(currency="KWD", price_minor=1001), "RUB", 1, rates).estimated_unit.minor_units
        == "30030"
    )
    assert p.price_minor == 1234 and p.currency == "CNY"


def test_unknown_zero_unavailable_special_codes_and_synthetic_safety():
    assert (
        quote(product(price_minor=None, currency=None), "USD", 1, snapshot()).status
        == "unknown_price"
    )
    assert quote(product(price_minor=0), "USD", 1, snapshot()).estimated_unit.minor_units == "0"
    assert quote(product(), "CNY", 1).status == "canonical"
    assert quote(product(), "USD", 1).status == "unavailable_rate"
    assert quote(product(currency="XXX"), "USD", 1, snapshot()).status == "unsupported_currency"
    assert quote(product(synthetic=False), "USD", 1, snapshot()).status == "unavailable_rate"
    assert (
        quote(product(), "USD", 1, snapshot(verification_status="unverified")).status
        == "unavailable_rate"
    )
    assert (
        quote(product(), "USD", 1, snapshot(verification_status="rejected")).status
        == "unavailable_rate"
    )
    with pytest.raises(ValueError):
        quote(product(), "XAU", 1, snapshot())
    with pytest.raises(ValueError):
        quote(product(), "USD", True, snapshot())


@pytest.mark.parametrize(
    "rate",
    [
        "0",
        "-1",
        "NaN",
        "Infinity",
        "1e2",
        "0.0000000000001",
        1.25,
        True,
        "1000000000001",
        "1.1234567890123456789",
    ],
)
def test_invalid_rates_are_rejected(rate):
    with pytest.raises(ValidationError):
        snapshot(rates=[{"base_currency": "USD", "quote_currency": "RUB", "rate": rate}])


def test_snapshot_consistency_dates_and_missing_path():
    for changes in [
        {"effective_at": "2026-01-01"},
        {"effective_at": "2099-01-01T00:00:00Z", "retrieved_at": "2099-01-01T01:00:00Z"},
        {"rates": [RATES["rates"][0], RATES["rates"][0]]},
        {
            "rates": [
                RATES["rates"][0],
                {"base_currency": "RUB", "quote_currency": "USD", "rate": "0.01"},
            ]
        },
        {"rates": [{"base_currency": "USD", "quote_currency": "EUR", "rate": "1"}]},
        {"rates": [{"base_currency": "XXX", "quote_currency": "RUB", "rate": "1"}]},
        {"rates": [{"base_currency": "USD", "quote_currency": "USD", "rate": "1"}]},
        {"verification_notes": None},
        {"source_title": "  "},
        {"source_reference": "  "},
    ]:
        with pytest.raises(ValidationError):
            snapshot(**changes)
    only = snapshot(rates=[RATES["rates"][0]])
    assert quote(product(), "EUR", 1, only).status == "unavailable_rate"


def test_staleness_is_based_on_effective_date_not_retrieval():
    rate = snapshot()
    now = rate.effective_at + timedelta(hours=72)
    assert not quote(product(), "USD", 1, rate, now=now).stale
    assert quote(product(), "USD", 1, rate, now=now + timedelta(microseconds=1)).stale
    assert (
        quote(product(), "USD", 1, rate, now=now + timedelta(days=1))
        .rates[0]
        .source_title.startswith("SYNTHETIC")
    )


def test_atomic_registry_import_restart_and_invalid_replacement(client, tmp_path):
    assert client.get("/api/localization/exchange-rates").json() is None
    assert client.post("/api/imports/exchange-rates", json=RATES).status_code == 200
    saved = (tmp_path / "rates.json").read_bytes()
    invalid = {
        **RATES,
        "id": str(uuid4()),
        "rates": [{"base_currency": "USD", "quote_currency": "RUB", "rate": "0"}],
    }
    assert client.post("/api/imports/exchange-rates", json=invalid).status_code == 422
    assert (tmp_path / "rates.json").read_bytes() == saved
    assert RateRegistry(tmp_path / "rates.json").get() == snapshot()
    assert client.post("/api/imports/exchange-rates", json=RATES).status_code == 200  # exact replay
    assert (
        client.post(
            "/api/imports/exchange-rates", json={**RATES, "source_title": "changed"}
        ).status_code
        == 409
    )
    old = {**RATES, "id": str(uuid4()), "effective_at": "2025-01-01T00:00:00Z"}
    assert client.post("/api/imports/exchange-rates", json=old).status_code == 409


def test_localized_card_fallback_image_and_canonical_preservation(client):
    payload = {
        **PRODUCT,
        "media_assets": ["https://untrusted.invalid/photo.png", "/api/assets/products/test.png"],
    }
    assert client.post("/api/products", json=payload).status_code == 201
    client.post("/api/imports/exchange-rates", json=RATES)
    root = client.app.state.settings.product_assets_dir
    root.mkdir()
    (root / "test.png").write_bytes(
        base64.b64decode(
            "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aFf8AAAAASUVORK5CYII="
        )
    )
    response = client.get(f"/api/localization/products/{PID}?currency=USD&language=en&quantity=3")
    assert response.status_code == 200
    data = response.json()
    assert data["name"]["text"] == "SYNTHETIC TEST PRODUCT" and not data["name"]["fallback"]
    assert data["description"]["fallback"] and data["description"]["used_language"] is None
    assert data["image_url"] == "/api/assets/products/test.png"
    assert data["price"]["estimated_total"]["formatted"] == "USD 3.70"
    assert data["price"]["stale"] and data["price"]["synthetic_rate"]
    assert client.get("/api/assets/products/test.png").status_code == 200
    (root / "bad.png").write_text("not an image")
    assert client.get("/api/assets/products/bad.png").status_code == 404
    assert client.get("/api/assets/products/..%2Ftest.png").status_code == 404
    assert client.get(f"/api/localization/products/{PID}?currency=XAU").status_code == 422
    assert client.get(f"/api/localization/products/{PID}?quantity=0").status_code == 422
    stored = client.get(f"/api/products/{PID}").json()["product"]
    assert stored["price_minor"] == payload["price_minor"] and stored["currency"] == "CNY"
    assert client.get(f"/api/products/{PID}/compliance").json()["zero_tariff_status"] == "unknown"


def receive(socket, kind):
    for _ in range(50):
        value = socket.receive_json()
        if value["type"] == kind:
            return value
    raise AssertionError(kind)


def join(stack, client, role="seller", sid=None):
    socket = stack.enter_context(client.websocket_connect("/api/live/signaling"))
    socket.send_json({"type": "register", "role": role, "peer_id": str(uuid4()), "session_id": sid})
    registered = receive(socket, "registered")
    if role == "seller":
        socket.send_json({"type": "live"})
        while receive(socket, "snapshot")["snapshot"]["state"] != "live":
            pass
    return socket, registered


def test_preferences_purchase_routing_idempotency_isolation_and_cleanup(client):
    client.post("/api/products", json=PRODUCT)
    client.post("/api/imports/exchange-rates", json=RATES)
    price = client.get(f"/api/localization/products/{PID}?currency=USD&quantity=3").json()["price"]
    with ExitStack() as stack:
        seller, registered = join(stack, client)
        sid = registered["snapshot"]["session_id"]
        viewer, joined = join(stack, client, "viewer", sid)
        other, other_joined = join(stack, client, "viewer", sid)
        foreign, _ = join(stack, client)
        seller.send_json({"type": "product", "product_id": PID})
        while receive(seller, "snapshot")["snapshot"]["product_id"] != PID:
            pass
        while receive(other, "snapshot")["snapshot"]["product_id"] != PID:
            pass
        pref = {
            "viewer_id": joined["peer_id"],
            "language": "zh-CN",
            "subtitles_enabled": False,
            "currency": "USD",
            "display_language": "en",
            "revision": 1,
        }
        viewer.send_json({"type": "viewer.preference", "viewer_preference": pref})
        value = receive(viewer, "viewer.preference.updated")["viewer_preference"]
        assert (
            value["currency"] == "USD" and value["language"] == "en" and value["subtitles_enabled"]
        )  # speech preferences not overwritten
        viewer.send_json({"type": "viewer.preference", "viewer_preference": pref})
        assert receive(viewer, "error")["code"] == "localization_preference"
        request = {
            "request_id": str(uuid4()),
            "product_id": PID,
            "quantity": 3,
            "currency": "USD",
            "product_revision": price["product_revision"],
            "rate_snapshot_id": price["rate_snapshot_id"],
        }
        viewer.send_json({"type": "commerce.purchase", "purchase_request": request})
        sold = receive(seller, "commerce.receipt")["purchase_receipt"]
        receipt = receive(viewer, "commerce.receipt")["purchase_receipt"]
        assert sold == receipt and receipt["simulation"] and not receipt["payment_occurred"]
        assert receipt["viewer_id"] == joined["peer_id"] and receipt["session_id"] == sid
        assert receipt["price"]["estimated_total"]["minor_units"] == "370"
        viewer.send_json({"type": "commerce.purchase", "purchase_request": request})
        assert receive(viewer, "commerce.receipt")["purchase_receipt"] == receipt
        # No second seller notification, and no receipt to another viewer/session.
        for socket in (seller, other, foreign):
            socket.send_json({"type": "heartbeat"})
            while True:
                event = socket.receive_json()
                assert event["type"] != "commerce.receipt"
                if event["type"] == "snapshot":
                    break
        wrong = {**request, "request_id": str(uuid4()), "product_id": str(uuid4())}
        viewer.send_json({"type": "commerce.purchase", "purchase_request": wrong})
        assert receive(viewer, "error")["code"] == "commerce_product"
        bad = {**request, "request_id": str(uuid4()), "product_revision": "a" * 64}
        viewer.send_json({"type": "commerce.purchase", "purchase_request": bad})
        assert receive(viewer, "error")["code"] == "commerce_quote_changed"
        viewer.send_json(
            {"type": "commerce.purchase", "purchase_request": {**request, "quantity": 100}}
        )
        assert receive(viewer, "error")["code"] == "malformed"
        other.send_json({"type": "commerce.purchase", "purchase_request": request})
        assert receive(other, "error")["code"] == "commerce_preference"
        other.send_json(
            {
                "type": "viewer.preference",
                "viewer_preference": {**pref, "viewer_id": other_joined["peer_id"]},
            }
        )
        receive(other, "viewer.preference.updated")
        other.send_json({"type": "commerce.purchase", "purchase_request": request})
        assert receive(other, "error")["code"] == "commerce_duplicate"
        viewer.send_json(
            {"type": "commerce.purchase", "session_id": str(uuid4()), "purchase_request": request}
        )
        assert receive(viewer, "error")["code"] == "identity"
        session = client.app.state.sessions.sessions[UUID(sid)]
        assert len(session.purchases) == 1
        seller.send_json({"type": "product", "product_id": None})
        while receive(seller, "snapshot")["snapshot"]["product_id"] is not None:
            pass
        viewer.send_json({"type": "commerce.purchase", "purchase_request": request})
        assert receive(viewer, "error")["code"] == "commerce_product"
    assert not session.purchases and not client.app.state.sessions.sessions


def test_registry_failed_disk_replace_preserves_previous_snapshot(tmp_path, monkeypatch):
    registry = RateRegistry(tmp_path / "rates.json")
    registry.replace(snapshot())
    before = registry.path.read_bytes()

    def disk_failure(*_):
        raise OSError("Injected disk failure")

    monkeypatch.setattr("app.localization.registry.os.replace", disk_failure)
    with pytest.raises(OSError):
        registry.replace(snapshot(id=uuid4(), source_title="replacement"))
    assert registry.path.read_bytes() == before
    assert registry.get() == snapshot()
    assert not list(tmp_path.glob(".rates-*.tmp"))


def test_purchase_unknown_price_role_changed_rate_and_session_bound(client):
    unknown = {**PRODUCT, "price_minor": None, "currency": None}
    client.post("/api/products", json=unknown)
    with ExitStack() as stack:
        seller, registered = join(stack, client)
        sid = registered["snapshot"]["session_id"]
        viewer, _ = join(stack, client, "viewer", sid)
        seller.send_json({"type": "product", "product_id": PID})
        while receive(seller, "snapshot")["snapshot"]["product_id"] != PID:
            pass
        price = client.get(f"/api/localization/products/{PID}").json()["price"]
        request = {
            "request_id": str(uuid4()),
            "product_id": PID,
            "quantity": 1,
            "currency": "CNY",
            "product_revision": price["product_revision"],
            "rate_snapshot_id": None,
        }
        seller.send_json({"type": "commerce.purchase", "purchase_request": request})
        assert receive(seller, "error")["code"] == "commerce_role"
        viewer.send_json({"type": "commerce.purchase", "purchase_request": request})
        assert receive(viewer, "error")["code"] == "commerce_price"
        client.put(f"/api/products/{PID}", json=PRODUCT)
        price = client.get(f"/api/localization/products/{PID}").json()["price"]
        request.update(product_revision=price["product_revision"], rate_snapshot_id=str(uuid4()))
        viewer.send_json({"type": "commerce.purchase", "purchase_request": request})
        assert receive(viewer, "error")["code"] == "commerce_quote_changed"
        request["rate_snapshot_id"] = None
        session = client.app.state.sessions.sessions[UUID(sid)]
        # Exercise the bounded ledger without fabricating displayed sale events.
        session.purchases.update((uuid4(), None) for _ in range(50))
        viewer.send_json({"type": "commerce.purchase", "purchase_request": request})
        assert receive(viewer, "error")["code"] == "commerce_limit"
        seller.send_json({"type": "end"})
        while receive(seller, "snapshot")["snapshot"]["state"] != "ended":
            pass
        assert not session.purchases
        assert not client.app.state.sessions.sessions
        with client.websocket_connect("/api/live/signaling") as late:
            late.send_json(
                {"type": "register", "role": "viewer", "peer_id": str(uuid4()), "session_id": sid}
            )
            assert receive(late, "error")["code"] == "session_unavailable"
