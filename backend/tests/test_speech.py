"""Protocol tests use explicitly fake providers, not inference acceptance evidence."""

import asyncio
import json
import struct
import threading
from collections import Counter
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app
from app.modules.live.sessions import Peer, Session, Sessions, SignalError
from app.modules.speech.pipeline import SpeechPipeline
from app.modules.speech.router import decode_packet
from app.modules.speech.segmentation import Segmenter
from app.schemas import SpeechBind, SpeechControl, SubtitlePreference

SILENCE = bytes(6400)
VOICE = struct.pack("<3200h", *([6000] * 3200))


class Socket:
    def __init__(self):
        self.events = []
        self.closed = False

    async def send_json(self, event):
        self.events.append(event)

    async def close(self, **kwargs):
        self.closed = True


class FakeRecognition:
    def __init__(self, gate=None, fail=False):
        self.calls = 0
        self.gate = gate
        self.fail = fail

    def recognize(self, pcm, language):
        self.calls += 1
        if self.gate:
            self.gate.wait(2)
        if self.fail:
            raise RuntimeError("Explicit fake provider failure")
        return "SYNTHETIC protocol test transcript 20"


class FakeTranslation:
    def __init__(self):
        self.calls = Counter()

    def translate(self, text, target):
        self.calls[target] += 1
        return text if target == "en" else "合成协议测试译文 20"


class FakeProviders:
    name = "EXPLICIT MOCK — protocol testing only"
    metrics = {}

    def __init__(self, gate=None, fail=False):
        self.recognition = FakeRecognition(gate, fail)
        self.translation = FakeTranslation()

    def initialize(self):
        pass

    def close(self):
        pass


def environment(gate=None, fail=False):
    registry = Sessions()
    sid = uuid4()
    seller = Peer(uuid4(), Socket(), sid, "seller")
    viewers = [Peer(uuid4(), Socket(), sid, "viewer") for _ in range(3)]
    viewers[0].subtitle = SubtitlePreference(language="zh-CN", revision=1)
    viewers[1].subtitle = SubtitlePreference(language="zh-CN", revision=1)
    viewers[2].subtitle = SubtitlePreference(language="en", revision=1)
    session = Session(sid, seller, {p.id: p for p in viewers}, "live")
    registry.sessions[sid] = session
    registry.peers = {p.id: p for p in [seller, *viewers]}
    provider = FakeProviders(gate, fail)
    pipeline = SpeechPipeline(registry, provider, Settings(_env_file=None))
    registry.speech = pipeline
    return registry, session, pipeline, provider


async def activate(pipeline, session):
    await pipeline.control(session, SpeechControl(enabled=True, muted=False))
    await pipeline.initialization


async def segment(pipeline, session, start=0):
    state = pipeline.state(session.id)
    await pipeline.ingest(session.id, state, state.generation, SILENCE, start, start + 200, 100000)
    for i in range(1, 5):
        await pipeline.ingest(
            session.id,
            state,
            state.generation,
            VOICE,
            start + i * 200,
            start + (i + 1) * 200,
            100000,
        )
    for i in range(5, 8):
        await pipeline.ingest(
            session.id,
            state,
            state.generation,
            SILENCE,
            start + i * 200,
            start + (i + 1) * 200,
            100000,
        )


def events(peer, kind):
    return [
        e["speech_event"]
        for e in peer.socket.events
        if e["type"] == "speech" and e["speech_event"]["type"] == kind
    ]


def test_segmentation_silence_onset_hangover_and_forced_bounds():
    vad = Segmenter(maximum_ms=2000)
    for i in range(20):
        assert vad.push(SILENCE, i * 200, (i + 1) * 200) is None
    # First voiced onset preceded by silence is retained with bounded pre-roll.
    for i in range(20, 24):
        assert vad.push(VOICE, i * 200, (i + 1) * 200) is None
    result = None
    for i in range(24, 27):
        result = vad.push(SILENCE, i * 200, (i + 1) * 200)
    assert result and result[2] == 4800  # speech end, not inference/silence completion
    assert len(result[0]) <= 32000 * 2
    vad.reset()
    assert (
        vad.push(VOICE, 0, 200) is None and not vad.frames
    )  # incomplete initial sentence discarded
    vad.push(SILENCE, 200, 400)
    forced = None
    for i in range(2, 15):
        output = vad.push(VOICE, i * 200, (i + 1) * 200)
        if output:
            forced = output
    assert forced and len(forced[0]) <= 32000 * 2.2


def packet(bind, **changes):
    metadata = {
        "session_id": str(bind.session_id),
        "generation": bind.generation,
        "sequence": 0,
        "capture_start_ms": 0,
        "capture_end_ms": 200,
        "capture_origin_unix_ms": 100000,
        "sample_rate": 16000,
        "encoding": "pcm_s16le",
        **changes,
    }
    header = json.dumps(metadata).encode()
    return struct.pack("<I", len(header)) + header + VOICE


@pytest.mark.parametrize(
    "changes",
    [
        {"sample_rate": 48000},
        {"encoding": "webm"},
        {"sequence": 2},
        {"capture_end_ms": 1000},
        {"session_id": str(uuid4())},
        {"generation": 2},
        {"capture_start_ms": -1},
        {"sequence": True},
        {"extra": "invalid"},
        {"capture_end_ms": float("nan")},
    ],
)
def test_invalid_audio_metadata_sequence_and_session(changes):
    bind = SpeechBind(session_id=uuid4(), peer_id=uuid4(), capability="x" * 43, generation=1)
    with pytest.raises(ValueError):
        decode_packet(packet(bind, **changes), bind, -1, -1)


def test_pcm_byte_count_size_and_valid_format():
    bind = SpeechBind(session_id=uuid4(), peer_id=uuid4(), capability="x" * 43, generation=1)
    metadata, pcm = decode_packet(packet(bind), bind, -1, -1)
    assert len(pcm) == 6400 and metadata.sample_rate == 16000
    for invalid in [b"x", packet(bind)[:-20], b"x" * 18001, struct.pack("<I", 2000) + b"x" * 3000]:
        with pytest.raises(ValueError):
            decode_packet(invalid, bind, -1, -1)
    with pytest.raises(ValueError):
        decode_packet(packet(bind), bind, 0, 200)


def test_translation_dedup_ordering_preferences_and_session_isolation():
    async def run():
        registry, session, pipeline, provider = environment()
        try:
            await activate(pipeline, session)
            await segment(pipeline, session)
            await pipeline.queue.join()
            assert provider.recognition.calls == 1
            assert provider.translation.calls == {"en": 1, "zh-CN": 1}
            viewers = list(session.viewers.values())
            for p in viewers:
                output = events(p, "subtitle")
                assert (
                    len(output) == 1
                    and output[0]["translation"]["target_language"] == p.subtitle.language
                )
                assert output[0]["session_id"] == str(session.id)
                assert not events(p, "transcript")
            assert len(events(session.seller, "transcript")) == 1
            await pipeline.preference(viewers[0], SubtitlePreference(language="en", revision=2))
            await pipeline.preference(
                viewers[1], SubtitlePreference(language="zh-CN", enabled=False, revision=2)
            )
            await segment(pipeline, session, 2000)
            await pipeline.queue.join()
            assert len(events(viewers[1], "subtitle")) == 1
            assert events(viewers[0], "subtitle")[-1]["preference_revision"] == 2
            assert [e["translation"]["sequence"] for e in events(viewers[2], "subtitle")] == [1, 2]
            assert len(pipeline.state(session.id).cache) <= 32
            foreign = SpeechBind(
                session_id=uuid4(),
                peer_id=session.seller.id,
                capability=session.seller.speech_capability,
                generation=1,
            )
            with pytest.raises(SignalError):
                pipeline.authorize(foreign)
        finally:
            await pipeline.close()

    asyncio.run(run())


def test_mute_late_result_suppression_and_backpressure():
    async def run():
        gate = threading.Event()
        registry, session, pipeline, provider = environment(gate)
        try:
            await activate(pipeline, session)
            await segment(pipeline, session)
            await asyncio.sleep(0.02)
            assert provider.recognition.calls == 1
            await segment(pipeline, session, 2000)
            assert any(
                e["status"] and e["status"]["state"] == "degraded"
                for e in events(session.seller, "status")
            )
            await pipeline.control(session, SpeechControl(enabled=True, muted=True))
            gate.set()
            await pipeline.queue.join()
            assert not events(session.seller, "transcript")
            assert all(not events(p, "subtitle") for p in session.viewers.values())
            assert not pipeline.state(session.id).cache
            with pytest.raises(SignalError):
                await pipeline.ingest(session.id, pipeline.state(session.id), 1, VOICE, 0, 200)
        finally:
            gate.set()
            await pipeline.close()

    asyncio.run(run())


def test_ended_session_cancels_queued_and_late_work():
    async def run():
        gate = threading.Event()
        registry, session, pipeline, provider = environment(gate)
        try:
            await activate(pipeline, session)
            await segment(pipeline, session)
            await asyncio.sleep(0.02)
            await pipeline.end(session)
            registry.sessions.pop(session.id)
            with pytest.raises(SignalError):
                pipeline.authorize(
                    SpeechBind(
                        session_id=session.id,
                        peer_id=session.seller.id,
                        capability=session.seller.speech_capability,
                        generation=1,
                    )
                )
            gate.set()
            await pipeline.queue.join()
            assert not events(session.seller, "transcript") and not pipeline.states
        finally:
            gate.set()
            await pipeline.close()

    asyncio.run(run())


def test_provider_failure_preserves_live_session_and_preferences_validate():
    async def run():
        registry, session, pipeline, provider = environment(fail=True)
        try:
            await activate(pipeline, session)
            await segment(pipeline, session)
            await pipeline.queue.join()
            assert session.state == "live" and session.id in registry.sessions
            assert events(session.seller, "status")[-1]["status"]["state"] == "error"
            assert not events(session.seller, "transcript")
            with pytest.raises(SignalError):
                await pipeline.preference(
                    next(iter(session.viewers.values())), SubtitlePreference(revision=0)
                )
            with pytest.raises(Exception):
                SubtitlePreference(language="ru")
        finally:
            await pipeline.close()

    asyncio.run(run())


def receive(socket, kind):
    for _ in range(40):
        event = socket.receive_json()
        if event["type"] == kind:
            return event
    raise AssertionError(kind)


def test_capability_issued_only_to_seller_and_audio_endpoint_rejects_viewer(tmp_path):
    app = create_app(Settings(db_path=tmp_path / "test.sqlite3", _env_file=None))
    app.state.speech.providers = FakeProviders()
    with TestClient(app) as client, client.websocket_connect("/api/live/signaling") as seller:
        seller.send_json({"type": "register", "role": "seller", "peer_id": str(uuid4())})
        registered = receive(seller, "registered")
        sid = registered["snapshot"]["session_id"]
        assert len(registered["speech_capability"]) >= 32
        seller.send_json({"type": "live"})
        while receive(seller, "snapshot")["snapshot"]["state"] != "live":
            pass
        seller.send_json(
            {"type": "speech.control", "speech_control": {"enabled": True, "muted": False}}
        )
        while True:
            event = receive(seller, "speech")["speech_event"]
            if event["status"] and event["status"]["state"] == "ready":
                break
        with client.websocket_connect("/api/live/signaling") as viewer:
            viewer.send_json(
                {"type": "register", "role": "viewer", "session_id": sid, "peer_id": str(uuid4())}
            )
            joined = receive(viewer, "registered")
            assert joined["speech_capability"] is None
            viewer.send_json(
                {"type": "speech.control", "speech_control": {"enabled": True, "muted": False}}
            )
            assert receive(viewer, "error")["code"] == "speech_role"
            with client.websocket_connect("/api/speech/audio") as audio:
                audio.send_json(
                    {
                        "session_id": sid,
                        "peer_id": joined["peer_id"],
                        "capability": "x" * 43,
                        "generation": 1,
                    }
                )
                assert audio.receive_json()["type"] == "error"
        binding = SpeechBind(
            session_id=sid,
            peer_id=registered["peer_id"],
            capability=registered["speech_capability"],
            generation=1,
        )
        with client.websocket_connect("/api/speech/audio") as audio:
            audio.send_json(binding.model_dump(mode="json"))
            assert audio.receive_json()["type"] == "bound"
            with client.websocket_connect("/api/speech/audio") as duplicate:
                duplicate.send_json(binding.model_dump(mode="json"))
                assert duplicate.receive_json()["type"] == "error"
            audio.send_bytes(packet(binding))
            assert audio.receive_json()["sequence"] == 0
            audio.send_bytes(packet(binding))
            assert audio.receive_json()["type"] == "error"


def test_global_queue_bound_and_cancellation_across_sessions():
    async def run():
        gate = threading.Event()
        registry, first, pipeline, provider = environment(gate)
        sessions = [first]
        try:
            await activate(pipeline, first)
            await segment(pipeline, first)
            await asyncio.sleep(0.02)
            for index in range(5):
                sid = uuid4()
                peer = Peer(uuid4(), Socket(), sid, "seller")
                session = Session(sid, peer, {}, "live")
                registry.sessions[sid] = session
                registry.peers[peer.id] = peer
                sessions.append(session)
                await pipeline.control(session, SpeechControl(enabled=True, muted=False))
                await segment(pipeline, session)
            assert pipeline.queue.qsize() == 4
            assert events(sessions[-1].seller, "status")[-1]["status"]["state"] == "degraded"
            for session in sessions:
                await pipeline.end(session)
            assert pipeline.queue.empty() and not pipeline.states
            gate.set()
            await pipeline.queue.join()
            assert all(not events(session.seller, "transcript") for session in sessions)
        finally:
            gate.set()
            await pipeline.close()

    asyncio.run(run())


def test_translation_failure_is_visible_and_english_continues_without_cross_session_leak():
    async def run():
        registry, session, pipeline, provider = environment()
        sid = uuid4()
        other = Session(sid, Peer(uuid4(), Socket(), sid, "seller"), {}, "live")
        registry.sessions[sid] = other
        original = provider.translation.translate

        def fail_chinese(text, target):
            if target == "zh-CN":
                raise RuntimeError("EXPLICIT fake translation error")
            return original(text, target)

        provider.translation.translate = fail_chinese
        try:
            await activate(pipeline, session)
            await segment(pipeline, session)
            await pipeline.queue.join()
            assert not other.seller.socket.events
            assert session.state == "live"
            assert events(session.seller, "status")[-1]["status"]["state"] == "degraded"
            viewers = list(session.viewers.values())
            assert not events(viewers[0], "subtitle") and len(events(viewers[2], "subtitle")) == 1
        finally:
            await pipeline.close()

    asyncio.run(run())


def test_model_initialization_error_is_explicit():
    async def run():
        registry, session, pipeline, provider = environment()

        def fail():
            raise RuntimeError("EXPLICIT mock missing weights")

        provider.initialize = fail
        try:
            await activate(pipeline, session)
            assert not pipeline.ready and "missing weights" in pipeline.error
            assert events(session.seller, "status")[-1]["status"]["state"] == "error"
            assert session.state == "live"
        finally:
            await pipeline.close()

    asyncio.run(run())
