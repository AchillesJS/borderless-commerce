"""Bounded, generation-aware segmented inference. Native work never runs on the event loop."""

import asyncio
import secrets
import time
from collections import OrderedDict
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass, field
from datetime import datetime, timezone
from uuid import uuid4

from app.modules.live.sessions import SignalError, send
from app.modules.speech.segmentation import Segmenter
from app.schemas import (
    SpeechEvent,
    SpeechStatus,
    SignalEvent,
    TranscriptSegment,
    TranslationSegment,
)


@dataclass
class State:
    generation: int = 0
    enabled: bool = False
    muted: bool = False
    pending: bool = False
    sequence: int = 0
    socket: object = None
    segmenter: object = None
    cache: OrderedDict = field(default_factory=OrderedDict)


class SpeechPipeline:
    def __init__(self, registry, providers, settings):
        self.registry, self.providers, self.settings = registry, providers, settings
        self.states = {}
        self.queue = asyncio.Queue(maxsize=4)
        self.executor = ThreadPoolExecutor(max_workers=1, thread_name_prefix="local-speech")
        self.ready = False
        self.error = ""
        self.initialization = self.worker = None
        self.closed = False

    def state(self, sid):
        if sid not in self.states:
            self.states[sid] = State(
                segmenter=Segmenter(
                    self.settings.speech_threshold,
                    self.settings.speech_silence_ms,
                    self.settings.speech_maximum_ms,
                )
            )
        return self.states[sid]

    def valid(self, sid, state, generation):
        session = self.registry.sessions.get(sid)
        return (
            not self.closed
            and session is not None
            and session.state == "live"
            and self.states.get(sid) is state
            and state.enabled
            and not state.muted
            and state.generation == generation
        )

    async def event(self, peer, event):
        await send(peer, SignalEvent(type="speech", speech_event=event))

    async def status(self, session, label=None, message=""):
        state = self.state(session.id)
        label = label or (
            "disabled"
            if not state.enabled
            else "ready"
            if self.ready
            else "error"
            if self.error
            else "initializing"
        )
        targets = sorted(
            {p.subtitle.language for p in session.viewers.values() if p.subtitle.enabled}
        )
        status = SpeechStatus(
            state=label,
            message=message or self.error,
            queue_depth=self.queue.qsize(),
            targets=targets,
            provider=self.providers.name,
            **getattr(self.providers, "metrics", {}),
        )
        event = SpeechEvent(
            type="status", session_id=session.id, generation=state.generation, status=status
        )
        await asyncio.gather(
            *(self.event(peer, event) for peer in [session.seller, *session.viewers.values()])
        )

    async def clear(self, session):
        state = self.state(session.id)
        await asyncio.gather(
            *(
                self.event(
                    peer,
                    SpeechEvent(
                        type="clear",
                        session_id=session.id,
                        generation=state.generation,
                        preference_revision=peer.subtitle.revision,
                    ),
                )
                for peer in [session.seller, *session.viewers.values()]
            )
        )

    def discard(self, sid):
        kept = []
        while not self.queue.empty():
            job = self.queue.get_nowait()
            self.queue.task_done()
            if job[0] != sid:
                kept.append(job)
        for job in kept:
            self.queue.put_nowait(job)

    async def invalidate(self, session):
        state = self.state(session.id)
        state.generation += 1
        state.pending = False
        state.segmenter.reset()
        state.cache.clear()
        self.discard(session.id)
        socket = state.socket
        state.socket = None
        if socket:
            try:
                await socket.close(code=1000)
            except (RuntimeError, OSError):
                pass
        await self.clear(session)

    async def control(self, session, control):
        state = self.state(session.id)
        await self.invalidate(session)
        state.enabled, state.muted = control.enabled, control.muted
        if control.enabled and not self.initialization:
            self.initialization = asyncio.create_task(self.initialize())
        await self.status(session, message="Microphone muted" if state.muted else "")

    async def initialize(self):
        try:
            await asyncio.get_running_loop().run_in_executor(
                self.executor, self.providers.initialize
            )
            self.ready = True
            self.worker = asyncio.create_task(self.work())
        except Exception as error:
            self.error = f"Local models unavailable: {error}"[:500]
        if not self.closed:
            for session in list(self.registry.sessions.values()):
                if self.state(session.id).enabled:
                    await self.status(session)

    async def preference(self, peer, preference):
        if preference.revision <= peer.subtitle.revision:
            raise SignalError("speech_preference", "Preference revision must increase")
        peer.subtitle = preference
        session = self.registry.sessions[peer.session_id]
        await self.event(
            peer,
            SpeechEvent(
                type="clear",
                session_id=session.id,
                generation=self.state(session.id).generation,
                preference_revision=preference.revision,
            ),
        )
        await self.status(session)

    def authorize(self, bind):
        peer = self.registry.peers.get(bind.peer_id)
        session = self.registry.sessions.get(bind.session_id)
        if (
            not peer
            or peer.role != "seller"
            or not session
            or session.state != "live"
            or session.seller is not peer
            or peer.session_id != bind.session_id
            or not secrets.compare_digest(bind.capability, peer.speech_capability)
        ):
            raise SignalError("speech_authorization", "Active seller capability required")
        state = self.state(session.id)
        if not self.ready or not self.valid(session.id, state, bind.generation) or state.socket:
            raise SignalError(
                "speech_unavailable", "Speech not ready, muted, stale, or already bound"
            )
        return state

    async def ingest(self, sid, state, generation, pcm, start, end, origin=0):
        if not self.valid(sid, state, generation):
            raise SignalError("speech_stale", "Speech ingestion is no longer active")
        segment = state.segmenter.push(pcm, start, end)
        if segment:
            session = self.registry.sessions[sid]
            if state.pending or self.queue.full():
                await self.status(
                    session,
                    "degraded",
                    "Speech queue full; segment dropped, original media continues",
                )
                return
            state.sequence += 1
            state.pending = True
            self.queue.put_nowait((sid, state, generation, state.sequence, origin, *segment))
            await self.status(session, "processing")

    def recognize(self, pcm):
        start = time.perf_counter()
        text = self.providers.recognition.recognize(pcm, "en")
        return text, (time.perf_counter() - start) * 1000

    def translate(self, text, language, protected):
        start = time.perf_counter()
        result = self.providers.translation.translate(text, language)
        if language != "en" and any(
            term.casefold() in text.casefold() and term.casefold() not in result.casefold()
            for term in protected
        ):
            raise RuntimeError(
                "Translation changed a mentioned product name/brand; original retained"
            )
        return result, (time.perf_counter() - start) * 1000

    async def work(self):
        loop = asyncio.get_running_loop()
        while True:
            job = await self.queue.get()
            sid, state, generation, sequence, origin, pcm, start, end = job
            job = None
            try:
                if not self.valid(sid, state, generation):
                    continue
                text, duration = await loop.run_in_executor(self.executor, self.recognize, pcm)
                # Drop references to raw packet bytes after inference; no recordings/cache on disk.
                pcm = None
                if not self.valid(sid, state, generation):
                    continue
                session = self.registry.sessions[sid]
                if not text.strip():
                    await self.status(session, "ready", "No recognized speech in segment")
                    continue
                transcript = TranscriptSegment(
                    segment_id=uuid4(),
                    session_id=sid,
                    generation=generation,
                    sequence=sequence,
                    text=text,
                    capture_start_ms=start,
                    capture_end_ms=end,
                    capture_end_unix_ms=origin + end,
                    recognized_at=datetime.now(timezone.utc),
                    recognition_ms=duration,
                )
                await self.event(
                    session.seller,
                    SpeechEvent(
                        type="transcript",
                        session_id=sid,
                        generation=generation,
                        transcript=transcript,
                    ),
                )
                protected = []
                if session.product_id:
                    from app.catalog.repository import Catalog

                    try:
                        detail = await asyncio.to_thread(
                            Catalog(self.registry.database).detail, session.product_id
                        )
                        p = detail.product
                        protected = [
                            x
                            for x in (p.brand, p.manufacturer, p.name, p.localized_names.get("en"))
                            if x
                        ]
                    except Exception:
                        pass
                targets = sorted(
                    {
                        peer.subtitle.language
                        for peer in session.viewers.values()
                        if peer.subtitle.enabled
                    }
                )
                translation_failed = False
                for language in targets:
                    if not self.valid(sid, state, generation):
                        break
                    try:
                        translated, elapsed = await loop.run_in_executor(
                            self.executor, self.translate, text, language, protected
                        )
                        if not self.valid(sid, state, generation):
                            break
                        translation = TranslationSegment(
                            segment_id=transcript.segment_id,
                            session_id=sid,
                            generation=generation,
                            sequence=sequence,
                            target_language=language,
                            translated_text=translated,
                            capture_start_ms=start,
                            capture_end_ms=end,
                            capture_end_unix_ms=origin + end,
                            translated_at=datetime.now(timezone.utc),
                            translation_ms=elapsed,
                            provider=self.providers.name,
                        )
                        state.cache[(str(transcript.segment_id), language)] = translation
                        while len(state.cache) > 32:
                            state.cache.popitem(last=False)
                        for peer in list(session.viewers.values()):
                            preference = peer.subtitle
                            if not preference.enabled or preference.language != language:
                                continue
                            if preference.include_original:
                                await self.event(
                                    peer,
                                    SpeechEvent(
                                        type="transcript",
                                        session_id=sid,
                                        generation=generation,
                                        preference_revision=preference.revision,
                                        transcript=transcript,
                                    ),
                                )
                            if self.valid(sid, state, generation):
                                await self.event(
                                    peer,
                                    SpeechEvent(
                                        type="subtitle",
                                        session_id=sid,
                                        generation=generation,
                                        preference_revision=preference.revision,
                                        translation=translation,
                                    ),
                                )
                    except Exception as error:
                        translation_failed = True
                        if self.valid(sid, state, generation):
                            await self.status(
                                session,
                                "degraded",
                                f"Translation failed ({language}): {error}"[:500],
                            )
                if self.valid(sid, state, generation) and not translation_failed:
                    await self.status(session, "ready")
            except Exception as error:
                if self.valid(sid, state, generation):
                    await self.status(
                        self.registry.sessions[sid], "error", f"Recognition failed: {error}"[:500]
                    )
            finally:
                pcm = None
                if state.generation == generation:
                    state.pending = False
                self.queue.task_done()
                job = None

    async def end(self, session):
        if session.id in self.states:
            await self.invalidate(session)
            self.states.pop(session.id, None)

    async def close(self):
        self.closed = True
        for session in list(self.registry.sessions.values()):
            await self.end(session)
        if self.worker:
            self.worker.cancel()
            await asyncio.gather(self.worker, return_exceptions=True)
        if self.initialization:
            await asyncio.gather(self.initialization, return_exceptions=True)
        await asyncio.get_running_loop().run_in_executor(self.executor, self.providers.close)
        self.executor.shutdown(wait=False, cancel_futures=True)
