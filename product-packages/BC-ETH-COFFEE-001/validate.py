"""Read-only contract/invariant validation. No app startup, database, import request or network."""

import json
import sys
from pathlib import Path
from typing import Annotated
from uuid import UUID, uuid5

ROOT = Path(__file__).resolve().parents[2]
PACKAGE = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT / "backend"))

from pydantic import Field, TypeAdapter  # noqa: E402
from app.schemas import Product, ProductEvidence, CulturalKnowledge, ProductCompliance  # noqa: E402
from app.localization.money import quote  # noqa: E402


def read(name):
    return json.loads((PACKAGE / name).read_text())


def main():
    manifest = read("package-manifest.json")
    products = TypeAdapter(
        Annotated[list[Product], Field(min_length=1, max_length=1000)]
    ).validate_python(read("imports/products.create.json"))
    evidence = TypeAdapter(
        Annotated[list[ProductEvidence], Field(min_length=1, max_length=1000)]
    ).validate_python(read("imports/evidence.preliminary.json"))
    linked = Product.model_validate(read("imports/product.linked.put.json"))
    culture = CulturalKnowledge.model_validate(read("imports/culture.put.json"))
    compliance = ProductCompliance.model_validate(read("imports/compliance.put.json"))
    product = products[0]
    checks = []

    def check(name, condition):
        if not condition:
            raise ValueError(name)
        checks.append(name)

    check("one candidate", len(products) == 1)
    check(
        "stable UUID and external reference",
        product.id == uuid5(UUID(manifest["uuid_namespace"]), manifest["external_reference"])
        and str(product.id) == manifest["product_id"]
        and product.characteristics["external_reference"] == "BC-ETH-COFFEE-001",
    )
    check(
        "reference price",
        type(product.price_minor) is int
        and product.price_minor == 14871
        and product.currency == "CNY",
    )
    check("create before linking", product.evidence_ids == [])
    check(
        "unique evidence identifiers",
        len({e.id for e in evidence}) == len(evidence) == 7,
    )
    check(
        "same-product relationships",
        all(e.product_id == product.id for e in evidence)
        and linked.id == culture.product_id == compliance.product_id == product.id,
    )
    check(
        "complete linked references",
        set(linked.evidence_ids) == {e.id for e in evidence}
        and len(linked.evidence_ids) == len(evidence),
    )
    check(
        "linking changes references only",
        linked.model_copy(update={"evidence_ids": []}) == product,
    )
    check(
        "non-synthetic is not verified",
        not product.synthetic
        and all(not e.synthetic and e.verification_status == "unverified" for e in evidence),
    )
    check(
        "no invented primary source",
        all(e.source_type == "other" and e.retrieval_date is None for e in evidence),
    )
    for item in evidence:
        reference = item.source_reference.split("#", 1)[0]
        check(
            "actual local provenance: " + str(item.id),
            reference in manifest["source_materials_available"] and (ROOT / reference).is_file(),
        )
    check(
        "origin and manufacturer unknown",
        product.country_of_origin is None
        and product.region_of_origin is None
        and product.manufacturer is None,
    )
    check(
        "claims preserved",
        "Ethiopia" in product.characteristics["claimed_country_of_origin"]
        and "Yirgacheffe" in product.characteristics["claimed_region_of_origin"]
        and "Fresh Agro Industry PLC" in product.characteristics["reported_brand_company"],
    )
    check(
        "unknown culture",
        all(
            getattr(culture, name) is None
            for name in (
                "country",
                "region",
                "cultural_context",
                "origin_story",
                "production_process",
            )
        )
        and not culture.evidence_ids,
    )
    check(
        "all compliance unknown",
        all(
            getattr(compliance, name) == "unknown"
            for name in (
                "eligibility_status",
                "organizer_approval_status",
                "zero_tariff_status",
                "customs_status",
            )
        )
        and not compliance.evidence_ids,
    )
    check(
        "no invented media/usage/legacy verification",
        not product.media_assets and not product.usage_instructions and not product.verified_facts,
    )
    promotion = read("promotion.json")
    check(
        "separate conditional promotion",
        promotion["promotional_price_minor"] == 13731
        and promotion["canonical_reference_price_minor"] == 14871
        and promotion["eligibility_condition"] == "new customers only"
        and promotion["automatically_applied"] is False
        and promotion["source_url"] is None
        and promotion["source_material_received"] is False,
    )
    category = read("category-research/comparable-reviews.json")
    check(
        "comparables remain separate and unreconstructed",
        category["reported_comparable_reviews_analyzed"] == 15
        and category["original_review_records_received"] == 0
        and category["review_records"] == []
        and category["exact_product_review_assignment_permitted"] is False
        and category["representative_market_sample"] is False
        and category["current_api_import_supported"] is False,
    )
    check(
        "no exact-product review import",
        manifest["exact_product_review_records_in_package"] == 0
        and manifest["review_import_step"] is None
        and all("reviews" not in p["path"] for p in manifest["api_payloads"]),
    )
    journey = read("virtual-journey-slots.json")
    check(
        "four blocked content slots",
        {s["slot_id"] for s in journey["slots"]} == {"geography", "origin", "production", "culture"}
        and all(
            not s["publishable"]
            and s["narration"] == {"zh-CN": None, "en": None}
            and s["on_screen_text"] is None
            and s["media_assets"] == []
            and s["verified_evidence_ids"] == []
            for s in journey["slots"]
        ),
    )
    price = quote(product, "CNY", 1)
    unavailable = quote(product, "USD", 1)
    check(
        "TASK-005 reference price formatting",
        price.status == "canonical" and price.original_unit.formatted == "CNY 148.71",
    )
    check(
        "no invented FX rate",
        unavailable.status == "unavailable_rate"
        and unavailable.estimated_unit is None
        and unavailable.original_unit.minor_units == "14871",
    )
    check(
        "draft approval boundary",
        manifest["approved_for_normal_database_import"] is False
        and manifest["normal_database_import_performed"] is False,
    )
    print(
        json.dumps(
            {
                "status": "passed",
                "product_id": str(product.id),
                "canonical_products": 1,
                "unverified_preliminary_evidence_notes": len(evidence),
                "exact_product_review_records": 0,
                "reported_comparable_review_count": 15,
                "comparable_review_records_received": 0,
                "checks_passed": len(checks),
                "database_started_or_modified": False,
                "network_or_import_requests": 0,
                "checks": checks,
            },
            indent=2,
        )
    )


if __name__ == "__main__":
    main()
