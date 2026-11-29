"""Small synchronous SQLite foundation; no ORM or private project dependency."""

import sqlite3
from contextlib import contextmanager
from pathlib import Path


class Database:
    def __init__(self, path: Path):
        self.path = path

    @contextmanager
    def connect(self):
        connection = sqlite3.connect(self.path, timeout=5)
        try:
            with connection:
                yield connection
        finally:
            connection.close()

    def initialize(self):
        self.path.parent.mkdir(parents=True, exist_ok=True)
        with self.connect() as connection:
            connection.execute("PRAGMA journal_mode=WAL")
            connection.execute(
                "CREATE TABLE IF NOT EXISTS schema_version "
                "(version INTEGER PRIMARY KEY CHECK (version = 1))"
            )
            connection.execute("INSERT OR IGNORE INTO schema_version VALUES (1)")
            connection.execute(
                "CREATE TABLE IF NOT EXISTS products (id TEXT PRIMARY KEY, document TEXT NOT NULL "
                "CHECK(json_valid(document)))"
            )

    def check(self):
        with self.connect() as connection:
            if connection.execute("SELECT version FROM schema_version").fetchone() != (1,):
                raise RuntimeError("Unsupported database schema")
