"""Private viewer/seller conversations; original delivery never waits for model inference."""

import asyncio
import time
from datetime import datetime, timezone

from app.intelligence.domain import live_insights
from app.modules.live.sessions import SignalError, send
from app.schemas import ChatMessage, ChatUpdate, SignalEvent


class LiveChat:
    def __init__(self, registry, engine):
        self.registry, self.engine = registry, engine
        self.tasks = {}

    async def history(self, session, peer):
        messages = list(session.chat_messages.values())
        if peer.role == "viewer":
            messages = [m for m in messages if m.viewer_id == peer.id]
        await send(
            peer,
            SignalEvent(
                type="chat.update",
                chat_update=ChatUpdate(
                    session_id=session.id,
                    messages=messages,
                    insights=live_insights(session) if peer.role == "seller" else None,
                ),
            ),
        )

    async def publish(self, session, message):
        if self.registry.sessions.get(session.id) is not session:
            return
        targets = [session.seller]
        viewer = session.viewers.get(message.viewer_id)
        if viewer:
            targets.append(viewer)
        await asyncio.gather(*(self.history(session, p) for p in targets))

    async def accept(self, session, peer, value):
        if session.state != "live":
            raise SignalError("chat_state", "Chat requires an active live session")
        old = session.chat_messages.get(value.id)
        if old:
            if old.sender_id == peer.id and (old.text, old.language, old.reply_to) == (
                value.text,
                value.language,
                value.reply_to,
            ):
                await self.history(session, peer)
                return
            raise SignalError("chat_duplicate", "Message ID already used")
        if value.id in session.chat_ids:
            raise SignalError(
                "chat_duplicate", "Message ID was already used outside retained history"
            )
        if session.chat_count >= 200 or time.monotonic() - peer.last_chat_at < 1:
            raise SignalError(
                "chat_limit", "Limit: one message/second/peer and 200 messages/session"
            )
        if peer.role == "seller":
            original = session.chat_messages.get(value.reply_to)
            if (
                not original
                or original.role != "viewer"
                or original.viewer_id not in session.viewers
            ):
                raise SignalError(
                    "chat_recipient",
                    "Reply must reference a retained message from a connected viewer",
                )
            viewer_id, target = original.viewer_id, original.language
        else:
            if value.reply_to is not None:
                raise SignalError(
                    "chat_reply", "Viewer sends a new message; seller replies explicitly"
                )
            viewer_id, target = peer.id, "en"
        peer.last_chat_at = time.monotonic()
        message = ChatMessage(
            id=value.id,
            session_id=session.id,
            sender_id=peer.id,
            role=peer.role,
            viewer_id=viewer_id,
            product_id=original.product_id if peer.role == "seller" else session.product_id,
            text=value.text,
            language=value.language,
            reply_to=value.reply_to,
            created_at=datetime.now(timezone.utc),
            target_language=target,
            classification_status="pending" if peer.role == "viewer" else "not_applicable",
        )
        session.chat_messages[message.id] = message
        session.chat_count += 1
        session.chat_ids.add(message.id)
        while len(session.chat_messages) > 20:
            session.chat_messages.popitem(last=False)
        if len(self.tasks) >= 4:
            message.translation_status = "error"
            message.translation_error = (
                "Chat inference busy (4 tasks); original retained. Retry later."
            )
            message.classification_status = "error" if peer.role == "viewer" else "not_applicable"
            await self.publish(session, message)
            return
        await self.publish(session, message)
        task = asyncio.create_task(self.process(session, message))
        self.tasks[task] = session.id
        task.add_done_callback(lambda done: self.tasks.pop(done, None))

    def current(self, session, message):
        return (
            self.registry.sessions.get(session.id) is session
            and session.chat_messages.get(message.id) is message
        )

    async def process(self, session, message):
        try:
            start = time.perf_counter()
            try:
                translated = await self.engine.translate(
                    message.text, message.language, message.target_language, cache=False
                )
                if not self.current(session, message):
                    return
                message.translated_text = (
                    translated if message.language != message.target_language else None
                )
                message.translation_status = (
                    "ready" if message.language != message.target_language else "unchanged"
                )
                message.translation_ms = (time.perf_counter() - start) * 1000
            except Exception as error:
                if not self.current(session, message):
                    return
                message.translation_status, message.translation_error = "error", str(error)[:200]
            await self.publish(session, message)
            if message.role == "viewer":
                try:
                    english = message.text if message.language == "en" else message.translated_text
                    if english is None:
                        raise ValueError(
                            "Question classification unavailable without English translation"
                        )
                    result = await self.engine.meaning(english, cache=False)
                    if not self.current(session, message):
                        return
                    message.topics = list(dict.fromkeys(result.topics))
                    message.intent = result.intent
                    message.classification_status = "ready"
                except Exception:
                    if self.current(session, message):
                        message.classification_status = "error"
                await self.publish(session, message)
        except asyncio.CancelledError:
            pass

    async def end(self, session):
        tasks = [task for task, sid in self.tasks.items() if sid == session.id]
        for task in tasks:
            task.cancel()
        await asyncio.gather(*tasks, return_exceptions=True)
        session.chat_messages.clear()
        session.chat_count = 0
        session.chat_ids.clear()
