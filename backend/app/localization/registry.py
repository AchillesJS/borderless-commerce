"""One validated local snapshot, atomically replaced; no database migration or runtime fetch."""

import os
import tempfile
from pathlib import Path
from threading import RLock

from app.catalog.repository import CatalogError
from app.schemas import ExchangeRateSnapshot


class RateRegistry:
    def __init__(self, path: Path):
        self.path = path
        self.lock = RLock()
        self.snapshot = None
        if path.exists():
            if path.stat().st_size > 262144:
                raise RuntimeError("Rate snapshot file exceeds limit")
            self.snapshot = ExchangeRateSnapshot.model_validate_json(path.read_bytes())

    def get(self):
        with self.lock:
            return self.snapshot

    def replace(self, snapshot):
        with self.lock:
            old = self.snapshot
            if old and snapshot.id == old.id:
                if snapshot == old:
                    return old
                raise CatalogError(
                    409,
                    "localization_snapshot_id",
                    "Snapshot ID already exists with different data",
                )
            if old and snapshot.effective_at < old.effective_at:
                raise CatalogError(
                    409, "localization_snapshot_date", "Refusing an older snapshot replacement"
                )
            self.path.parent.mkdir(parents=True, exist_ok=True)
            descriptor, name = tempfile.mkstemp(
                prefix=".rates-", suffix=".tmp", dir=self.path.parent
            )
            try:
                with os.fdopen(descriptor, "w") as output:
                    output.write(snapshot.model_dump_json(indent=2))
                    output.flush()
                    os.fsync(output.fileno())
                os.replace(name, self.path)
            finally:
                if os.path.exists(name):
                    os.unlink(name)
            self.snapshot = snapshot
            return snapshot
