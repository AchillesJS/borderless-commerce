"""Local-only providers. No network requests, model downloads or model reloads per segment."""

import re
import time
from pathlib import Path
from typing import Protocol


class RecognitionProvider(Protocol):
    def initialize(self): ...
    def recognize(self, pcm: bytes, language: str) -> str: ...
    def close(self): ...


class TranslationProvider(Protocol):
    def initialize(self): ...
    def translate(self, text: str, target: str) -> str: ...
    def close(self): ...


class LocalRecognition:
    def __init__(self, path: Path):
        self.path = path
        self.model = None

    def initialize(self):
        if not (self.path / "model.bin").is_file():
            raise RuntimeError("Whisper weights missing; run scripts/setup_speech_models.py")
        from faster_whisper import WhisperModel

        self.model = WhisperModel(
            str(self.path),
            device="cpu",
            compute_type="int8",
            cpu_threads=4,
            num_workers=1,
            local_files_only=True,
        )

    def recognize(self, pcm, language):
        import numpy as np

        if language != "en" or self.model is None:
            raise RuntimeError("English recognition model unavailable")
        samples = np.frombuffer(pcm, dtype="<i2").astype(np.float32) / 32768
        parts, _ = self.model.transcribe(
            samples,
            language="en",
            beam_size=1,
            condition_on_previous_text=False,
            max_new_tokens=128,
        )
        return "".join(part.text for part in parts).strip()

    def close(self):
        self.model = None


class LocalTranslation:
    def __init__(self, path: Path):
        self.path = path
        self.model = None

    def initialize(self):
        import ctranslate2
        import sentencepiece

        self.model = ctranslate2.Translator(
            str(self.path), device="cpu", compute_type="int8", inter_threads=1, intra_threads=4
        )
        self.source = sentencepiece.SentencePieceProcessor(model_file=str(self.path / "source.spm"))
        self.target = sentencepiece.SentencePieceProcessor(model_file=str(self.path / "target.spm"))

    def translate(self, text, target):
        if target == "en":
            return text
        if target != "zh-CN" or self.model is None:
            raise RuntimeError("Translation target unavailable")
        tokens = [">>cmn_Hans<<"] + self.source.encode(text, out_type=str)
        result = self.model.translate_batch(
            [tokens], beam_size=2, max_decoding_length=192, replace_unknowns=True
        )
        translated = self.target.decode(result[0].hypotheses[0])
        if not translated.strip():
            raise RuntimeError("Translation returned empty output")
        # Reject missing numerical facts rather than inventing a replacement translation.
        numbers = re.findall(r"\d+(?:[.,]\d+)?", text)
        if any(number not in translated for number in numbers):
            raise RuntimeError("Translation failed numerical preservation check")
        if "$" in text and not any(unit in translated for unit in ("美元", "美金", "$")):
            raise RuntimeError("Translation omitted explicit dollar currency; original retained")
        return translated

    def close(self):
        self.model = None


class LocalProviders:
    name = "Whisper tiny.en / Marian OPUS eng-zho int8 (local CPU)"

    def __init__(self, directory):
        self.recognition = LocalRecognition(directory / "whisper-tiny.en")
        self.translation = LocalTranslation(directory / "marian-en-zh")
        self.metrics = {}

    def initialize(self):
        start = time.perf_counter()
        self.recognition.initialize()
        self.translation.initialize()
        self.metrics["load_ms"] = (time.perf_counter() - start) * 1000
        start = time.perf_counter()
        self.recognition.recognize(bytes(16000), "en")
        self.translation.translate("Hello.", "zh-CN")
        self.metrics["warmup_ms"] = (time.perf_counter() - start) * 1000

    def close(self):
        self.recognition.close()
        self.translation.close()
