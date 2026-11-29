"""Generate test-only English speech on macOS; never a product/research recording."""

import argparse
import subprocess
import wave
from pathlib import Path

TEXT = "Welcome to our store. This shirt is made of cotton. The price is twenty dollars."
parser = argparse.ArgumentParser()
parser.add_argument("--output", type=Path, default=Path("/private/tmp/borderless-test-speech.wav"))
args = parser.parse_args()
aiff = args.output.with_suffix(".aiff")
subprocess.run(["say", "-v", "Samantha", "-r", "145", "-o", str(aiff), TEXT], check=True)
subprocess.run(
    [
        "ffmpeg",
        "-hide_banner",
        "-loglevel",
        "error",
        "-y",
        "-i",
        str(aiff),
        "-af",
        "apad=pad_dur=1.2",
        "-ar",
        "16000",
        "-ac",
        "1",
        str(args.output),
    ],
    check=True,
)
with wave.open(str(args.output)) as f:
    if f.getnframes() < 16000:
        raise SystemExit("System voice produced no usable speech; check OS permissions")
print("SYNTHETIC TEST SPEECH ONLY:", TEXT, "->", args.output)
