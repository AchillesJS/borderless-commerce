"""All writes use one explicit transaction; imports are insert-only and atomic."""

import sqlite3

from app.database import Database
from app.schemas import (
    CulturalKnowledge,
    ImportResult,
    Product,
    ProductCompliance,
    ProductDetail,
    ProductEvidence,
    ProductSummary,
)


class CatalogError(Exception):
    def __init__(self, status: int, code: str, message: str):
        self.status, self.code, self.message = status, code, message


def fail(status, code, message):
    raise CatalogError(status, code, message)


class Catalog:
    def __init__(self, database: Database):
        self.database = database

    def product(self, connection, product_id):
        row = connection.execute(
            "SELECT document FROM products WHERE id=?", (str(product_id),)
        ).fetchone()
        if row is None:
            fail(404, "product_not_found", "Product not found")
        return Product.model_validate_json(row[0])

    def related(self, connection, table, model, product_id):
        # Table names are internal constants, never request values.
        rows = connection.execute(
            f"SELECT document FROM {table} WHERE product_id=? ORDER BY rowid", (str(product_id),)
        ).fetchall()
        return [model.model_validate_json(row[0]) for row in rows]

    def single(self, connection, table, model, product_id):
        rows = self.related(connection, table, model, product_id)
        return rows[0] if rows else model(product_id=product_id)

    def summary(self, connection, product):
        count = connection.execute(
            "SELECT count(*) FROM reviews WHERE product_id=?", (str(product.id),)
        ).fetchone()[0]
        return ProductSummary(
            product=product,
            compliance=self.single(connection, "compliance", ProductCompliance, product.id),
            review_count=count,
        )

    def list_products(self, limit=100, offset=0):
        with self.database.connect() as connection:
            connection.execute("BEGIN")
            rows = connection.execute(
                "SELECT document FROM products ORDER BY id LIMIT ? OFFSET ?", (limit, offset)
            ).fetchall()
            return [self.summary(connection, Product.model_validate_json(row[0])) for row in rows]

    def detail(self, product_id):
        with self.database.connect() as connection:
            connection.execute("BEGIN")
            product = self.product(connection, product_id)
            summary = self.summary(connection, product)
            return ProductDetail(
                **summary.model_dump(),
                evidence=self.related(connection, "evidence", ProductEvidence, product_id),
                culture=self.single(connection, "culture", CulturalKnowledge, product_id),
            )

    def references(self, connection, product_id, evidence_ids, require_verified=False):
        if len(evidence_ids) != len(set(evidence_ids)):
            fail(422, "duplicate_reference", "Evidence references must be unique")
        product = self.product(connection, product_id)
        for evidence_id in evidence_ids:
            row = connection.execute(
                "SELECT product_id, document FROM evidence WHERE id=?", (str(evidence_id),)
            ).fetchone()
            if row is None or row[0] != str(product_id):
                fail(422, "invalid_evidence", "Evidence must exist and belong to this product")
            evidence = ProductEvidence.model_validate_json(row[1])
            if evidence.synthetic and not product.synthetic:
                fail(
                    422,
                    "synthetic_mismatch",
                    "Synthetic evidence cannot support a non-synthetic product",
                )
            if require_verified and evidence.verification_status != "verified":
                fail(
                    422,
                    "unverified_evidence",
                    "Compliance decisions require manually verified evidence",
                )

    def insert_many(self, kind, records):
        ids = [record.id for record in records]
        if len(ids) != len(set(ids)):
            fail(409, "duplicate_id", "Duplicate identifier within import; nothing imported")
        try:
            with self.database.connect() as connection:
                connection.execute("BEGIN IMMEDIATE")
                for record in records:
                    if kind == "products":
                        # Empty references on first creation; attach after evidence import.
                        self.references_for_new_product(record)
                        connection.execute(
                            "INSERT INTO products VALUES (?, ?)",
                            (str(record.id), record.model_dump_json()),
                        )
                    else:
                        try:
                            product = self.product(connection, record.product_id)
                        except CatalogError:
                            fail(422, "invalid_product", "Referenced product does not exist")
                        if record.synthetic and not product.synthetic:
                            fail(
                                422,
                                "synthetic_mismatch",
                                "Synthetic records require a synthetic product",
                            )
                        connection.execute(
                            f"INSERT INTO {kind} VALUES (?, ?, ?)",
                            (str(record.id), str(record.product_id), record.model_dump_json()),
                        )
        except sqlite3.IntegrityError:
            fail(409, "duplicate_id", "Identifier already exists; nothing imported")
        return ImportResult(imported=len(records), ids=ids)

    def references_for_new_product(self, product):
        if product.evidence_ids:
            fail(
                422,
                "invalid_evidence",
                "Create product first, import evidence, then attach references with PUT",
            )

    def update_product(self, product_id, product):
        if product.id != product_id:
            fail(422, "id_mismatch", "Product ID is immutable and must match the route")
        with self.database.connect() as connection:
            connection.execute("BEGIN IMMEDIATE")
            old = self.product(connection, product_id)
            # Provenance classification cannot be silently laundered via an update.
            if old.synthetic != product.synthetic:
                fail(422, "synthetic_immutable", "Synthetic classification is immutable")
            self.references(connection, product_id, product.evidence_ids)
            connection.execute(
                "UPDATE products SET document=? WHERE id=?",
                (product.model_dump_json(), str(product_id)),
            )
        return product

    def put_single(self, kind, product_id, record):
        if record.product_id != product_id:
            fail(422, "id_mismatch", "Product ID must match the route")
        with self.database.connect() as connection:
            connection.execute("BEGIN IMMEDIATE")
            self.product(connection, product_id)
            decided = isinstance(record, ProductCompliance) and any(
                value not in ("unknown", "pending")
                for value in (
                    record.eligibility_status,
                    record.organizer_approval_status,
                    record.zero_tariff_status,
                    record.customs_status,
                )
            )
            self.references(connection, product_id, record.evidence_ids, require_verified=decided)
            connection.execute(
                f"INSERT INTO {kind} VALUES (?, ?) ON CONFLICT(product_id) DO UPDATE SET document=excluded.document",
                (str(product_id), record.model_dump_json()),
            )
        return record

    def get_single(self, kind, model, product_id):
        with self.database.connect() as connection:
            self.product(connection, product_id)
            return self.single(connection, kind, model, product_id)

    def get_related(self, kind, model, product_id):
        with self.database.connect() as connection:
            self.product(connection, product_id)
            return self.related(connection, kind, model, product_id)
