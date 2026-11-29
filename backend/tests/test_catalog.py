import json
import sqlite3
from pathlib import Path
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient

from app.config import Settings
from app.database import Database
from app.main import create_app

FIXTURES = Path(__file__).parent / "fixtures"
PRODUCT = json.loads((FIXTURES / "synthetic-products.json").read_text())[0]
EVIDENCE = json.loads((FIXTURES / "synthetic-evidence.json").read_text())[0]
CSV = (FIXTURES / "synthetic-reviews.csv").read_text()
PID, EID = PRODUCT["id"], EVIDENCE["id"]


def application(path):
    return create_app(Settings(db_path=path, _env_file=None))


@pytest.fixture
def client(tmp_path):
    with TestClient(application(tmp_path / "catalog.sqlite3")) as client:
        yield client


def seed(client):
    assert client.post("/api/imports/products", json=[PRODUCT]).status_code == 201
    assert client.post("/api/imports/evidence", json=[EVIDENCE]).status_code == 201


def detail(client):
    response = client.get(f"/api/products/{PID}")
    assert response.status_code == 200
    return response.json()


def test_fresh_empty_and_explicit_unknowns(client):
    assert client.get("/api/products").json() == []
    assert client.post("/api/products", json=PRODUCT).status_code == 201
    data = detail(client)
    assert data["product"]["country_of_origin"] is None
    assert data["review_count"] == 0 and data["evidence"] == []
    assert data["compliance"] == {
        "product_id": PID,
        "eligibility_status": "unknown",
        "organizer_approval_status": "unknown",
        "zero_tariff_status": "unknown",
        "customs_status": "unknown",
        "evidence_ids": [],
        "verification_notes": None,
    }
    assert data["culture"]["origin_story"] is None
    assert client.get(f"/api/products/{PID}/culture").json() == data["culture"]
    assert client.get(f"/api/products/{PID}/compliance").json() == data["compliance"]


def test_persistence_update_and_restart(tmp_path):
    path = tmp_path / "restart.sqlite3"
    with TestClient(application(path)) as client:
        seed(client)
        product = detail(client)["product"]
        product.update(
            name="SYNTHETIC updated name", evidence_ids=[EID], country_of_origin="SYNTHETIC country"
        )
        assert client.put(f"/api/products/{PID}", json=product).status_code == 200
        culture = {
            "product_id": PID,
            "origin_story": "SYNTHETIC story for tests only",
            "evidence_ids": [EID],
        }
        assert client.put(f"/api/products/{PID}/culture", json=culture).status_code == 200
        assert (
            client.post(
                "/api/imports/reviews", content=CSV.encode(), headers={"content-type": "text/csv"}
            ).status_code
            == 201
        )
    with TestClient(application(path)) as client:
        data = detail(client)
        assert data["product"] == product
        assert data["evidence"][0]["source_reference"] == EVIDENCE["source_reference"]
        assert data["culture"]["origin_story"] == culture["origin_story"]
        assert data["compliance"]["zero_tariff_status"] == "unknown"
        assert data["review_count"] == 1
        review = client.get(f"/api/products/{PID}/reviews").json()[0]
        assert review["language"] == "zh-CN" and review["source"] == "synthetic://review-fixture"
        assert "评论，仅供测试" in review["text"]
        assert (
            review["publication_date"] is None and review["rating"] is None and review["synthetic"]
        )


def make_v1(path):
    legacy = {
        "id": PID,
        "name": "SYNTHETIC legacy",
        "description": "Legacy test only",
        "price_minor": 100,
        "currency": "CNY",
        "verified_facts": {"legacy": "not independently verified"},
        "evidence_sources": ["synthetic://legacy"],
        "synthetic": True,
    }
    document = json.dumps(legacy, ensure_ascii=False)
    with sqlite3.connect(path) as connection:
        connection.execute(
            "CREATE TABLE schema_version (version INTEGER PRIMARY KEY CHECK(version=1))"
        )
        connection.execute("INSERT INTO schema_version VALUES (1)")
        connection.execute(
            "CREATE TABLE products (id TEXT PRIMARY KEY, document TEXT NOT NULL CHECK(json_valid(document)))"
        )
        connection.execute("INSERT INTO products VALUES (?, ?)", (PID, document))
    return document


def test_v1_upgrade_preserves_exact_document_and_provenance(tmp_path):
    path = tmp_path / "v1.sqlite3"
    document = make_v1(path)
    with TestClient(application(path)) as client:
        data = detail(client)
        assert data["product"]["verified_facts"]["legacy"] == "not independently verified"
        assert data["product"]["evidence_sources"] == ["synthetic://legacy"]
        assert data["product"]["localized_names"] == {}
        assert data["compliance"]["organizer_approval_status"] == "unknown"
        assert data["evidence"] == []  # legacy claims are not promoted to verified evidence
    with sqlite3.connect(path) as connection:
        assert connection.execute("SELECT document FROM products").fetchone()[0] == document
        assert connection.execute("SELECT version FROM schema_version").fetchone() == (2,)
    Database(path).initialize()  # repeated initialization is safe


def test_failed_migration_rolls_back_ddl_and_preserves_v1(tmp_path):
    path = tmp_path / "failed.sqlite3"
    document = make_v1(path)
    with sqlite3.connect(path) as connection:
        connection.execute("CREATE TABLE reviews (unexpected TEXT)")
    with pytest.raises(sqlite3.OperationalError):
        Database(path).initialize()
    with sqlite3.connect(path) as connection:
        assert connection.execute("SELECT version FROM schema_version").fetchone() == (1,)
        assert connection.execute("SELECT document FROM products").fetchone()[0] == document
        assert not connection.execute(
            "SELECT 1 FROM sqlite_master WHERE name='evidence'"
        ).fetchone()


@pytest.mark.parametrize(
    "changes",
    [
        {"price_minor": -1},
        {"price_minor": 1.5},
        {"price_minor": True},
        {"currency": "ZZZ"},
        {"currency": "usd"},
        {"currency": "yuan"},
        {"currency": None},
        {"synthetic": "false"},
        {"localized_names": {"zh-CN": " "}},
    ],
)
def test_invalid_product_is_rejected_without_writes(client, changes):
    response = client.post("/api/products", json={**PRODUCT, **changes})
    assert response.status_code == 422
    assert client.get("/api/products").json() == []


def test_unknown_price_and_currency_remain_null(client):
    response = client.post("/api/products", json={**PRODUCT, "price_minor": None, "currency": None})
    assert response.status_code == 201
    assert response.json()["price_minor"] is None and response.json()["currency"] is None


def test_product_duplicate_update_ids_and_missing(client):
    assert client.post("/api/products", json=PRODUCT).status_code == 201
    assert client.post("/api/products", json=PRODUCT).status_code == 409
    assert (
        client.put(f"/api/products/{PID}", json={**PRODUCT, "id": str(uuid4())}).status_code == 422
    )
    assert (
        client.put(f"/api/products/{PID}", json={**PRODUCT, "synthetic": False}).status_code == 422
    )
    assert client.get(f"/api/products/{uuid4()}").status_code == 404
    assert client.get("/api/products/not-a-uuid").status_code == 422
    assert client.get("/api/products?limit=0").status_code == 422


def test_evidence_relationships_and_fk_enforcement(client):
    seed(client)
    other = {**PRODUCT, "id": str(uuid4())}
    assert client.post("/api/products", json=other).status_code == 201
    for kind in ("culture", "compliance"):
        assert (
            client.put(
                f"/api/products/{other['id']}/{kind}",
                json={"product_id": other["id"], "evidence_ids": [EID]},
            ).status_code
            == 422
        )
    assert (
        client.put(
            f"/api/products/{other['id']}", json={**other, "evidence_ids": [EID]}
        ).status_code
        == 422
    )
    assert (
        client.post(
            "/api/imports/evidence",
            json=[{**EVIDENCE, "id": str(uuid4()), "product_id": str(uuid4())}],
        ).status_code
        == 422
    )
    assert (
        client.put(f"/api/products/{PID}/culture", json={"product_id": other["id"]}).status_code
        == 422
    )
    assert (
        client.put(
            f"/api/products/{PID}/culture", json={"product_id": PID, "evidence_ids": [EID, EID]}
        ).status_code
        == 422
    )
    with pytest.raises(sqlite3.IntegrityError), client.app.state.database.connect() as connection:
        connection.execute(
            "INSERT INTO reviews VALUES (?, ?, ?)", (str(uuid4()), str(uuid4()), "{}")
        )


def test_compliance_never_inferred_and_requires_verified_support(client):
    seed(client)
    decision = {
        "product_id": PID,
        "organizer_approval_status": "approved",
        "evidence_ids": [EID],
        "verification_notes": "SYNTHETIC manual verification test only",
    }
    assert client.put(f"/api/products/{PID}/compliance", json=decision).status_code == 422
    assert detail(client)["compliance"]["organizer_approval_status"] == "unknown"
    verified = {
        **EVIDENCE,
        "id": str(uuid4()),
        "verification_status": "verified",
        "verification_notes": "SYNTHETIC verification for automated test only",
    }
    assert client.post("/api/imports/evidence", json=[verified]).status_code == 201
    decision["evidence_ids"] = [verified["id"]]
    assert client.put(f"/api/products/{PID}/compliance", json=decision).status_code == 200
    assert detail(client)["compliance"]["organizer_approval_status"] == "approved"
    assert detail(client)["compliance"]["zero_tariff_status"] == "unknown"
    assert (
        client.put(
            f"/api/products/{PID}/compliance", json={**decision, "verification_notes": None}
        ).status_code
        == 422
    )


def test_evidence_default_and_no_fake_verification(client):
    client.post("/api/products", json=PRODUCT)
    evidence = {key: value for key, value in EVIDENCE.items() if key != "verification_status"}
    assert client.post("/api/imports/evidence", json=[evidence]).status_code == 201
    assert detail(client)["evidence"][0]["verification_status"] == "unverified"
    assert (
        client.post(
            "/api/imports/evidence",
            json=[{**evidence, "id": str(uuid4()), "verification_status": "verified"}],
        ).status_code
        == 422
    )
    assert (
        client.post(
            "/api/imports/evidence", json=[{**EVIDENCE, "source_reference": "synthetic://changed"}]
        ).status_code
        == 409
    )
    assert detail(client)["evidence"][0]["source_reference"] == EVIDENCE["source_reference"]


def test_atomic_json_imports_and_duplicates(client):
    assert client.post("/api/imports/products", json=[PRODUCT, PRODUCT]).status_code == 409
    assert client.get("/api/products").json() == []
    assert (
        client.post(
            "/api/imports/products",
            json=[PRODUCT, {**PRODUCT, "id": str(uuid4()), "price_minor": -1}],
        ).status_code
        == 422
    )
    assert client.get("/api/products").json() == []
    seed(client)
    new = {**PRODUCT, "id": str(uuid4())}
    assert client.post("/api/imports/products", json=[new, PRODUCT]).status_code == 409
    assert len(client.get("/api/products").json()) == 1
    valid = {**EVIDENCE, "id": str(uuid4())}
    orphan = {**EVIDENCE, "id": str(uuid4()), "product_id": str(uuid4())}
    assert client.post("/api/imports/evidence", json=[valid, orphan]).status_code == 422
    assert len(detail(client)["evidence"]) == 1
    assert client.post("/api/imports/products", json=[]).status_code == 422


def post_csv(client, content):
    return client.post(
        "/api/imports/reviews", content=content.encode(), headers={"content-type": "text/csv"}
    )


def test_atomic_csv_import_and_preserves_original_language(client):
    seed(client)
    assert post_csv(client, CSV).json()["imported"] == 1
    assert post_csv(client, CSV).status_code == 409
    # Valid new first row followed by existing identifier: first insert rolls back.
    lines = CSV.splitlines()
    new = lines[1].replace("33333333-3333-4333-8333-333333333333", str(uuid4()))
    assert post_csv(client, lines[0] + "\n" + new + "\n" + lines[1]).status_code == 409
    assert detail(client)["review_count"] == 1
    assert post_csv(client, lines[0] + "\n" + new + "\n" + new).status_code == 409
    assert detail(client)["review_count"] == 1


@pytest.mark.parametrize(
    "raw",
    [
        "id,text\nmissing,fields",
        CSV.replace("true", "yes"),
        CSV.replace(",,,true", ",,6,true"),
        CSV + "bad,row\n",
        CSV + '"unterminated',
        CSV.splitlines()[0],
        CSV.replace("id,product_id", "id,id"),
        CSV.replace("zh-CN", ""),
        CSV.replace("synthetic\n", "synthetic,extra\n"),
        CSV.replace(",,,true", ",not-a-date,,true"),
    ],
)
def test_invalid_csv_never_partially_imports(client, raw):
    seed(client)
    assert post_csv(client, raw).status_code == 422
    assert detail(client)["review_count"] == 0


def test_synthetic_cannot_be_attached_to_genuine_product(client):
    client.post("/api/products", json={**PRODUCT, "synthetic": False})
    assert client.post("/api/imports/evidence", json=[EVIDENCE]).status_code == 422
    assert post_csv(client, CSV).status_code == 422


def test_review_known_date_rating_and_multiline_original(client):
    import csv
    import io

    seed(client)
    text = 'SYNTHETIC original, 中文\n"quoted" review text'
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(
        [
            "id",
            "product_id",
            "text",
            "language",
            "source",
            "rating",
            "publication_date",
            "synthetic",
        ]
    )
    writer.writerow(
        [str(uuid4()), PID, text, "ja-JP", "synthetic://original-source", 4, "2026-01-01", "true"]
    )
    assert post_csv(client, output.getvalue()).status_code == 201
    review = client.get(f"/api/products/{PID}/reviews").json()[0]
    assert review["text"] == text and review["language"] == "ja-JP"
    assert review["publication_date"] == "2026-01-01" and review["rating"] == 4


def test_orphan_review_and_csv_size_limit(client):
    assert post_csv(client, CSV).status_code == 422
    assert post_csv(client, "x" * 2_000_001).status_code == 413


def test_unknown_future_version_is_rejected_without_change(tmp_path):
    path = tmp_path / "future.sqlite3"
    with sqlite3.connect(path) as connection:
        connection.execute("CREATE TABLE schema_version (version INTEGER PRIMARY KEY)")
        connection.execute("INSERT INTO schema_version VALUES (99)")
    with pytest.raises(RuntimeError):
        Database(path).initialize()
    with sqlite3.connect(path) as connection:
        assert connection.execute("SELECT version FROM schema_version").fetchone() == (99,)
        assert not connection.execute(
            "SELECT 1 FROM sqlite_master WHERE name='products'"
        ).fetchone()
