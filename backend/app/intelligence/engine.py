"""One bounded local inference executor shared by preparation and live commerce assistance."""

import asyncio
import time
from collections import OrderedDict
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from threading import Event
from uuid import uuid4

from app.catalog.repository import Catalog, CatalogError
from app.schemas import (
    AnalysisStatus,
    CopilotSuggestion,
    Review,
    ReviewObservation,
    QuestionMeaning,
)
from app.intelligence.domain import aggregate, fingerprint, retrieve, LIMITATION, SENSITIVE


def load_dataset(database, product_id):
    catalog = Catalog(database)
    with database.connect() as connection:
        connection.execute("BEGIN")
        product = catalog.product(connection, product_id)
        count = connection.execute(
            "SELECT count(*) FROM reviews WHERE product_id=?", (str(product_id),)
        ).fetchone()[0]
        if count > 50:
            raise CatalogError(
                422,
                "analysis_dataset_limit",
                "MVP analysis supports at most 50 reviews; no silent sampling",
            )
        reviews = catalog.related(connection, "reviews", Review, product_id)
        if any(len(review.text) > 3000 for review in reviews):
            raise CatalogError(
                422,
                "analysis_text_limit",
                "A review exceeds the 3000-character analysis limit; original data was preserved",
            )
        return product, reviews


class CommerceEngine:
    def __init__(self, database, provider):
        self.database, self.provider = database, provider
        self.executor = ThreadPoolExecutor(max_workers=1, thread_name_prefix="commerce-inference")
        self.futures = set()
        self.stops = set()
        self.jobs = OrderedDict()
        self.tasks = set()
        self.translations = OrderedDict()
        self.questions = OrderedDict()
        self.closed = False

    async def call(self, method, *args):
        if self.closed:
            raise RuntimeError("Commerce inference is closed")
        if len(self.futures) >= 8:
            raise RuntimeError("Commerce inference busy (8 pending calls); original data retained")
        loop = asyncio.get_running_loop()
        stop = Event()

        def invoke():
            if stop.is_set():
                raise RuntimeError("Inference cancelled before execution")
            return getattr(self.provider, method)(*args, cancel=stop)

        future = self.executor.submit(invoke)
        self.futures.add(future)
        self.stops.add(stop)

        def finished(_):
            loop.call_soon_threadsafe(self.futures.discard, future)
            loop.call_soon_threadsafe(self.stops.discard, stop)

        future.add_done_callback(finished)
        try:
            wrapped = asyncio.wrap_future(future)
            # A cancelled caller must still consume late native exceptions after signalling cancellation.
            wrapped.add_done_callback(
                lambda done: done.exception() if not done.cancelled() else None
            )
            return await asyncio.wait_for(asyncio.shield(wrapped), 45)
        except BaseException:
            stop.set()
            # Retain the queue slot until the worker consumes this item; cancelling a Future
            # alone leaves its WorkItem in ThreadPoolExecutor's internal queue.
            raise

    @staticmethod
    def cache_put(cache, key, value):
        cache[key] = value
        cache.move_to_end(key)
        while len(cache) > 128:
            cache.popitem(last=False)

    async def translate(self, text, source, target, cache=True):
        if source == target:
            return text
        if not cache:
            return await self.call("translate", text, source, target)
        key = (text, source, target)
        if key not in self.translations:
            self.cache_put(
                self.translations, key, await self.call("translate", text, source, target)
            )
        return self.translations[key]

    async def meaning(self, english, context=(), cache=True):
        if not cache or context:
            return await self.call(
                "question", {"question": english, "conversation_context": list(context)}
            )
        key = (english, tuple(context))
        if key not in self.questions:
            self.cache_put(
                self.questions,
                key,
                await self.call(
                    "question", {"question": english, "conversation_context": list(context)}
                ),
            )
        return self.questions[key]

    async def analysis(self, product_id):
        product, reviews = await asyncio.to_thread(load_dataset, self.database, product_id)
        job = self.jobs.get(product_id)
        if job and job.report and job.report.dataset_fingerprint != fingerprint(reviews):
            return job.model_copy(update={"state": "stale"})
        return job

    async def start_analysis(self, product_id):
        product, reviews = await asyncio.to_thread(load_dataset, self.database, product_id)
        old = self.jobs.get(product_id)
        if old and old.state in ("queued", "running"):
            raise CatalogError(
                409, "analysis_running", "Analysis is already running for this product"
            )
        if len(self.tasks) >= 4:
            raise CatalogError(429, "analysis_busy", "Maximum four concurrent analysis workflows")
        while len(self.jobs) >= 16 and product_id not in self.jobs:
            candidate = next(
                (
                    key
                    for key, value in self.jobs.items()
                    if value.state not in ("queued", "running")
                ),
                None,
            )
            if candidate is None:
                raise CatalogError(429, "analysis_busy", "Analysis cache is busy")
            self.jobs.pop(candidate)
        job = AnalysisStatus(
            id=uuid4(), product_id=product_id, state="queued", completed=0, total=len(reviews)
        )
        self.jobs[product_id] = job
        task = asyncio.create_task(self._analyze(job, product, reviews))
        self.tasks.add(task)
        task.add_done_callback(self.tasks.discard)
        return job

    async def _analyze(self, job, product, reviews):
        try:
            job.state = "running"
            observations = []
            for review in reviews:
                start = time.perf_counter()
                result = await self.call("review", review.text)
                # Defense in depth for injected providers and future implementations.
                if any(f.excerpt not in review.text for f in result.findings):
                    raise ValueError("Model excerpt does not match source review")
                observations.append(
                    ReviewObservation(
                        **result.model_dump(),
                        review_id=review.id,
                        processing_ms=(time.perf_counter() - start) * 1000,
                    )
                )
                job.completed += 1
            job.report = aggregate(
                product,
                reviews,
                observations,
                self.provider.name if reviews else "No inference: empty dataset",
                job.id,
            )
            _, current = await asyncio.to_thread(load_dataset, self.database, product.id)
            job.state = "complete" if fingerprint(current) == fingerprint(reviews) else "stale"
        except asyncio.CancelledError:
            job.state, job.error = "error", "Analysis cancelled"
        except Exception as error:
            job.state, job.error = "error", str(error)[:300]

    async def suggest(self, request):
        # Canonical facts are captured after inference as well, never from model-generated claims.
        await asyncio.to_thread(Catalog(self.database).detail, request.product_id)
        policy = bool(SENSITIVE.search(request.question))
        english = (
            None
            if policy
            else await self.translate(
                request.question, request.language, "en", cache=not bool(request.context)
            )
        )
        meaning = (
            QuestionMeaning(topics=["other"], intent="product_question", keywords=[])
            if policy
            else await self.meaning(english, request.context)
        )
        detail = await asyncio.to_thread(Catalog(self.database).detail, request.product_id)
        facts = retrieve(detail, request.question, english or "")
        analysis_warning = None
        try:
            job = await self.analysis(request.product_id)
        except CatalogError as error:
            if error.code not in ("analysis_dataset_limit", "analysis_text_limit"):
                raise
            job = None
            analysis_warning = (
                "Review insights unavailable: "
                + error.message
                + "; verified evidence retrieval remains available"
            )
        report = job.report if job and job.state == "complete" else None
        insights = [i for i in report.insights if i.topic in meaning.topics][:5] if report else []
        missing = (
            []
            if facts
            else [
                "缺乏与该问题匹配的已核验资料 / Insufficient verified information to answer this question."
            ]
        )
        if facts:
            reply = "The verified source states:\n" + "\n".join(f"“{f.text}”" for f in facts)
        else:
            reply = "I do not have sufficient verified information to answer that. I will check the product documentation before making a claim."
        return CopilotSuggestion(
            id=uuid4(),
            product_id=detail.product.id,
            question=request.question,
            translated_question=english if request.language != "en" else None,
            interpretation=meaning,
            interpretation_method="safety_policy" if policy else "model",
            facts=facts,
            review_insights=insights,
            cultural_knowledge=detail.culture,
            product_compliance=detail.compliance,
            suggested_reply=reply,
            missing_information=missing,
            talking_points=[i.recommendation for i in insights]
            or [
                "只说明已核验事实，主动说明未知 / Explain verified facts and disclose unknown information."
            ],
            generated_at=datetime.now(timezone.utc),
            provider=self.provider.name,
            synthetic=detail.product.synthetic,
            grounding="related_verified_evidence" if facts else "insufficient_information",
            analysis_fingerprint=report.dataset_fingerprint if report else None,
            limitations=([analysis_warning] if analysis_warning else [])
            + [
                LIMITATION,
                "Verified means manually recorded status, not an authenticity guarantee. Retrieved quotes may not completely answer the question; seller must check scope.",
                "Factual reply is assembled from verbatim evidence, not free-form model claims. Sensitive health/certification/tariff questions require manual verification.",
                "Conversation context is preserved as untrusted context only; it never establishes product facts. No automatic sending.",
            ],
        )

    async def close(self):
        self.closed = True
        for task in self.tasks:
            task.cancel()
        await asyncio.gather(*self.tasks, return_exceptions=True)
        for stop in self.stops:
            stop.set()
        # Existing native work is bounded; no late output can reach removed sessions.
        await asyncio.to_thread(self.executor.shutdown, wait=True, cancel_futures=True)
        self.provider.close()
        self.jobs.clear()
        self.translations.clear()
        self.questions.clear()
