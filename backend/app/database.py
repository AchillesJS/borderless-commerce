"""SQLite transactions and non-destructive schema upgrades; no ORM."""

import sqlite3
from contextlib import contextmanager
from pathlib import Path


class Database:
    def __init__(self, path: Path):
        self.path = path

    @contextmanager
    def connect(self):
        connection = sqlite3.connect(self.path, timeout=5)
        connection.execute("PRAGMA foreign_keys=ON")
        try:
            with connection:
                yield connection
        finally:
            connection.close()

    def initialize(self):
        self.path.parent.mkdir(parents=True, exist_ok=True)
        with self.connect() as connection:
            connection.execute("PRAGMA journal_mode=WAL")
            # Explicit transaction includes DDL. Failed upgrades leave v1 intact.
            connection.execute("BEGIN IMMEDIATE")
            present = connection.execute(
                "SELECT 1 FROM sqlite_master WHERE type='table' AND name='schema_version'"
            ).fetchone()
            version = 0
            if present:
                rows = connection.execute("SELECT version FROM schema_version").fetchall()
                if len(rows) != 1 or rows[0][0] not in (1, 2):
                    raise RuntimeError("Unsupported database schema; no changes applied")
                version = rows[0][0]
            if version == 2:
                return
            connection.execute(
                "CREATE TABLE IF NOT EXISTS products (id TEXT PRIMARY KEY, document TEXT NOT NULL "
                "CHECK(json_valid(document)))"
            )
            for table in ("evidence", "reviews"):
                connection.execute(
                    f"CREATE TABLE {table} (id TEXT PRIMARY KEY, product_id TEXT NOT NULL "
                    "REFERENCES products(id), document TEXT NOT NULL CHECK(json_valid(document)))"
                )
                connection.execute(f"CREATE INDEX {table}_product ON {table}(product_id)")
            for table in ("culture", "compliance"):
                connection.execute(
                    f"CREATE TABLE {table} (product_id TEXT PRIMARY KEY REFERENCES products(id), "
                    "document TEXT NOT NULL CHECK(json_valid(document)))"
                )
            if version == 1:
                connection.execute("ALTER TABLE schema_version RENAME TO schema_version_v1")
            connection.execute(
                "CREATE TABLE schema_version (version INTEGER PRIMARY KEY CHECK(version=2))"
            )
            connection.execute("INSERT INTO schema_version VALUES (2)")
            if version == 1:
                connection.execute("DROP TABLE schema_version_v1")

    def check(self):
        with self.connect() as connection:
            rows = connection.execute("SELECT version FROM schema_version").fetchall()
            if len(rows) != 1 or rows[0][0] != 2:
                raise RuntimeError("Unsupported database schema")
