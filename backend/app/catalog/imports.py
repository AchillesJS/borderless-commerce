"""Strict UTF-8 review CSV parsing. Parse every row before any database write."""

import csv
import io

from pydantic import ValidationError

from app.catalog.repository import fail
from app.schemas import Review

REQUIRED = {"id", "product_id", "text", "language", "source", "synthetic"}
OPTIONAL = {"rating", "publication_date"}


def parse_reviews(raw: str) -> list[Review]:
    if len(raw.encode("utf-8")) > 2_000_000:
        fail(413, "import_too_large", "CSV is limited to 2 MB")
    reader = csv.DictReader(io.StringIO(raw.lstrip("\ufeff")), strict=True)
    try:
        headers = reader.fieldnames or []
        if (
            len(headers) != len(set(headers))
            or not REQUIRED.issubset(headers)
            or set(headers) - REQUIRED - OPTIONAL
        ):
            fail(
                422,
                "invalid_headers",
                "CSV requires unique known headers: " + ", ".join(sorted(REQUIRED)),
            )
        records = []
        for row in reader:
            number = reader.line_num
            if len(records) >= 1000:
                fail(413, "import_too_large", "Imports are limited to 1000 records")
            if None in row or any(value is None for value in row.values()):
                fail(422, "malformed_row", f"CSV row {number} has the wrong field count")
            if row["synthetic"] not in ("true", "false"):
                fail(422, "invalid_row", f"CSV row {number}: synthetic must be true or false")
            row["synthetic"] = row["synthetic"] == "true"
            if "rating" in row:
                rating = row["rating"]
                if rating and rating not in ("1", "2", "3", "4", "5"):
                    fail(422, "invalid_row", f"CSV row {number}: rating must be 1–5 or empty")
                row["rating"] = int(rating) if rating else None
            if "publication_date" in row:
                row["publication_date"] = row["publication_date"] or None
            try:
                records.append(Review.model_validate(row))
            except ValidationError:
                fail(
                    422,
                    "invalid_row",
                    f"CSV row {number} failed review validation; nothing imported",
                )
        if not records:
            fail(422, "empty_import", "CSV has no review records")
        return records
    except (csv.Error, UnicodeError):
        fail(422, "malformed_csv", "Malformed CSV; nothing imported")
