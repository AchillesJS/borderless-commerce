"""Opt-in actual offline model acceptance. Never replaced by a mock provider."""

import json
import os
import resource
import time
import wave
from pathlib import Path

import pytest

from app.modules.speech.providers import LocalProviders


@pytest.mark.skipif(
    os.getenv("SPEECH_INFERENCE") != "1",
    reason="Opt-in local weights and generated English speech required",
)
def test_genuine_english_recognition_and_chinese_translation():
    root = Path(__file__).resolve().parents[2]
    provider = LocalProviders(root / ".models")
    fixture = Path(os.getenv("SPEECH_FIXTURE", "/private/tmp/borderless-test-speech.wav"))
    with wave.open(str(fixture)) as f:
        assert f.getframerate() == 16000 and f.getnchannels() == 1 and f.getsampwidth() == 2
        pcm = f.readframes(f.getnframes())
    try:
        provider.initialize()
        identity = id(provider.recognition.model)
        start = time.perf_counter()
        text = provider.recognition.recognize(pcm, "en")
        recognition = (time.perf_counter() - start) * 1000
        start = time.perf_counter()
        translated = provider.translation.translate(text, "zh-CN")
        translation = (time.perf_counter() - start) * 1000
        assert "cotton" in text.lower() and "20" in text
        assert "棉" in translated and "20" in translated and "美元" in translated
        assert provider.translation.translate(text, "en") == text
        assert id(provider.recognition.model) == identity
        result = {
            "synthetic_test_speech": True,
            "original": text,
            "zh-CN": translated,
            "audio_seconds": len(pcm) / 32000,
            "recognition_ms": recognition,
            "translation_ms": translation,
            **provider.metrics,
            "peak_rss_bytes_macos": resource.getrusage(resource.RUSAGE_SELF).ru_maxrss,
        }
        Path("/private/tmp/borderless-task004-direct-inference.json").write_text(
            json.dumps(result, indent=2, ensure_ascii=False)
        )
        print(json.dumps(result, ensure_ascii=False))
    finally:
        provider.close()
