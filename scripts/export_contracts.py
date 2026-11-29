"""Run with uv run --project backend python scripts/export_contracts.py [--check]."""

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "backend"))
from app.schemas import SharedContracts  # noqa: E402

path = ROOT / "contracts/schema.json"
content = (
    json.dumps(SharedContracts.model_json_schema(mode="serialization"), indent=2, sort_keys=True)
    + "\n"
)
if "--check" in sys.argv:
    if path.read_text() != content:
        raise SystemExit("Contracts are stale: regenerate JSON schema and TypeScript.")
else:
    path.write_text(content)
