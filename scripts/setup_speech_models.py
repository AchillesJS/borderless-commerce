"""Explicit model setup only. Runtime never downloads weights or sends microphone audio remotely."""

import argparse
import hashlib
import json
import shutil
import time
import urllib.request
import zipfile
from pathlib import Path

parser = argparse.ArgumentParser()
parser.add_argument(
    "--directory", type=Path, default=Path(__file__).resolve().parents[1] / ".models"
)
args = parser.parse_args()
root = args.directory.resolve()
root.mkdir(parents=True, exist_ok=True)
from huggingface_hub import snapshot_download  # noqa: E402
from ctranslate2.converters import MarianConverter  # noqa: E402

start = time.perf_counter()
snapshot_download(
    "Systran/faster-whisper-tiny.en",
    revision="0d3d19a32d3338f10357c0889762bd8d64bbdeba",
    local_dir=root / "whisper-tiny.en",
    allow_patterns=["model.bin", "config.json", "tokenizer.json", "vocabulary.*"],
)
url = "https://object.pouta.csc.fi/Tatoeba-MT-models/eng-zho/opus-2020-07-17.zip"
archive = root / "opus-2020-07-17.zip"
if not archive.exists():
    temporary = root / "opus-download.partial"
    urllib.request.urlretrieve(url, temporary)
    temporary.replace(archive)
digest = hashlib.sha256(archive.read_bytes()).hexdigest()
if digest != "ab90e5583fa3ec46d8c5c50f106cbd65221978cd052c7e2059981439325ae24b":
    raise SystemExit("Model archive SHA256 mismatch; no conversion performed")
source = root / "marian-source"
source.mkdir(exist_ok=True)
model = "opus.spm32k-spm32k.transformer.model1.npz.best-perplexity.npz"
vocab = "opus.spm32k-spm32k.vocab.yml"
with zipfile.ZipFile(archive) as z:
    for name in [model, vocab, "source.spm", "target.spm", "LICENSE", "README.md"]:
        (source / name).write_bytes(z.read(name))
target = root / "marian-en-zh"
if not (target / "model.bin").exists():
    MarianConverter(str(source / model), [str(source / vocab), str(source / vocab)]).convert(
        str(target), quantization="int8"
    )
for name in ["source.spm", "target.spm", "LICENSE", "README.md"]:
    shutil.copyfile(source / name, target / name)
manifest = {
    "whisper_revision": "0d3d19a32d3338f10357c0889762bd8d64bbdeba",
    "marian_source": url,
    "marian_sha256": digest,
    "setup_seconds": time.perf_counter() - start,
    "downloaded_archive_bytes": archive.stat().st_size,
    "model_bytes": sum(
        p.stat().st_size
        for d in [root / "whisper-tiny.en", target]
        for p in d.rglob("*")
        if p.is_file()
    ),
}
(root / "setup-manifest.json").write_text(json.dumps(manifest, indent=2))
print(json.dumps(manifest, indent=2))
