"""Explicit public model download only; application inference never downloads or uploads data."""

import argparse
import hashlib
import json
import time
import urllib.request
from pathlib import Path

from huggingface_hub import snapshot_download


def file_sha256(path):
    # Multi-gigabyte weights must not be copied into one large Python bytes allocation.
    with path.open("rb") as source:
        return hashlib.file_digest(source, "sha256").hexdigest()


MODEL = "mlx-community/Qwen2.5-7B-Instruct-4bit"
REVISION = "c26a38f6a37d0a51b4e9a1eb3026530fa35d9fed"
parser = argparse.ArgumentParser()
parser.add_argument(
    "--directory", type=Path, default=Path(__file__).resolve().parents[1] / ".models"
)
args = parser.parse_args()
root = args.directory.resolve()
start = time.perf_counter()
target = root / "commerce-qwen"
snapshot_download(
    MODEL,
    revision=REVISION,
    local_dir=target,
    cache_dir=root / "hub",
    token=False,
    allow_patterns=["*.json", "*.safetensors", "*.txt", "README.md"],
)
license_url = "https://huggingface.co/Qwen/Qwen2.5-7B-Instruct/raw/main/LICENSE"
license_path = target / "LICENSE"
if not license_path.is_file():
    with urllib.request.urlopen(license_url, timeout=30) as response:
        license_path.write_bytes(response.read())
manifest = {
    "model": MODEL,
    "revision": REVISION,
    "license": "Apache-2.0",
    "license_source": license_url,
    "files": {
        p.name: {"bytes": p.stat().st_size, "sha256": file_sha256(p)}
        for p in target.iterdir()
        if p.is_file() and p.name != "setup-manifest.json"
    },
}
manifest["setup_seconds"] = time.perf_counter() - start
(target / "setup-manifest.json").write_text(json.dumps(manifest, indent=2) + "\n")
print(json.dumps(manifest, indent=2))
