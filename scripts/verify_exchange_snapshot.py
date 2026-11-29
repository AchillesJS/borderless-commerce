"""Explicit real-source acceptance probe; all products/databases are temporary synthetic inputs."""

import argparse
import json
import sys
import tempfile
import xml.etree.ElementTree as ET
from datetime import datetime
from decimal import Decimal
from pathlib import Path

from fastapi.testclient import TestClient

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "backend"))
from app.config import Settings  # noqa: E402
from app.main import create_app  # noqa: E402
from app.schemas import ExchangeRateSnapshot  # noqa: E402

parser = argparse.ArgumentParser()
parser.add_argument("--snapshot", type=Path, required=True)
parser.add_argument("--source-xml", type=Path, required=True)
args = parser.parse_args()
snapshot = ExchangeRateSnapshot.model_validate_json(args.snapshot.read_bytes())
assert not snapshot.synthetic and snapshot.verification_status == "verified"
xml = ET.fromstring(args.source_xml.read_bytes())
assert snapshot.effective_at.date() == datetime.strptime(xml.attrib["Date"], "%d.%m.%Y").date()
source = {
    item.findtext("CharCode"): Decimal(item.findtext("Value").replace(",", "."))
    / Decimal(item.findtext("Nominal"))
    for item in xml
}
for rate in snapshot.rates:
    assert rate.quote_currency == "RUB"
    assert Decimal(rate.rate) == source[rate.base_currency]
product = json.loads((ROOT / "backend/tests/fixtures/synthetic-products.json").read_text())[0]
# This is a clearly synthetic price for arithmetic verification, not a product/market claim.
product.update(currency="USD", price_minor=10000)
with tempfile.TemporaryDirectory(prefix="borderless-real-rates-") as directory:
    settings = Settings(
        db_path=Path(directory) / "test.sqlite3",
        rate_snapshot_path=Path(directory) / "rates.json",
        _env_file=None,
    )
    with TestClient(create_app(settings)) as client:
        assert client.get("/api/localization/exchange-rates").json() is None
        assert client.post("/api/products", json=product).status_code == 201
        response = client.post("/api/imports/exchange-rates", json=snapshot.model_dump(mode="json"))
        assert response.status_code == 200, response.text
        quotes = {}
        for currency in ("CNY", "USD", "RUB", "EUR", "JPY", "KWD"):
            result = client.get(
                f"/api/localization/products/{product['id']}?currency={currency}&language=en"
            )
            assert result.status_code == 200
            price = result.json()["price"]
            assert price["original_unit"]["formatted"] == "USD 100.00"
            assert not price["synthetic_rate"]
            quotes[currency] = {
                "status": price["status"],
                "estimated": price["estimated_unit"],
                "stale": price["stale"],
            }
        stored = client.get(f"/api/products/{product['id']}").json()["product"]
        assert stored["price_minor"] == 10000 and stored["synthetic"]
    with TestClient(create_app(settings)) as restarted:
        assert restarted.get("/api/localization/exchange-rates").json() == response.json()
        assert restarted.get(f"/api/products/{product['id']}").status_code == 200
    print(
        json.dumps(
            {
                "source_date": xml.attrib["Date"],
                "official_pairs_checked": len(snapshot.rates),
                "snapshot_import_and_restart": "passed",
                "synthetic_product_only_in_temporary_database": True,
                "quotes": quotes,
            },
            indent=2,
        )
    )
