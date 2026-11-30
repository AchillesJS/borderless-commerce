"""Deterministic aggregation and quote-only factual retrieval, independent of the model runtime."""

import hashlib
import json
import re
from collections import Counter, defaultdict
from datetime import datetime, timezone

from app.schemas import AnalysisReport, ReviewInsight, ReviewExcerpt, EvidenceQuote

VERSION = "commerce-review-v1"
LIMITATION = (
    "Qualitative model interpretation of this sample only; not representative market research."
)
LABELS = {
    "quality": "质量 / Quality",
    "price": "价格 / Price",
    "packaging": "包装 / Packaging",
    "delivery": "物流 / Delivery",
    "usage": "使用 / Usage",
    "taste": "口味 / Taste",
    "design": "设计 / Design",
    "service": "服务 / Service",
    "origin": "产地 / Origin",
    "other": "其他 / Other",
}

STRATEGIES = {
    "quality": "展示已核验的质量参数或演示；不承诺未经证实的效果 / Demonstrate documented quality without unsupported benefits.",
    "price": "解释原价、币种及估价限制；评论价格感受不是市场定价 / Explain canonical price, currency and estimate limits; opinions are not market pricing.",
    "packaging": "展示实际包装与防护方法，核实投诉是否适用当前批次 / Show actual packaging and check whether sample complaints apply to this batch.",
    "delivery": "仅说明核实的配送条款，缺失则明确未知 / Explain documented delivery terms or disclose unknowns.",
    "usage": "根据已核验说明演示使用与保存，缺失则向供应方核实 / Demonstrate verified usage/storage or ask the supplier for missing instructions.",
    "taste": "区分样本主观口味偏好与商品事实 / Distinguish subjective sample taste opinions from product facts.",
    "design": "展示可核验外观特征，避免无依据的适用承诺 / Show documented design without unsupported suitability claims.",
    "service": "核实服务流程后答疑，不擅自承诺 / Check service procedures before promising support.",
    "origin": "引用已核验产地来源，不推导关税资格 / Cite verified origin evidence without inferring tariff eligibility.",
    "other": "澄清顾客问题，再查证后作答 / Clarify the customer question and check evidence before answering.",
}


def fingerprint(reviews):
    documents = [r.model_dump(mode="json") for r in sorted(reviews, key=lambda r: str(r.id))]
    return hashlib.sha256(
        json.dumps(documents, sort_keys=True, ensure_ascii=False).encode()
    ).hexdigest()


def aggregate(product, reviews, observations, provider, run_id):
    ids = {r.id for r in reviews}
    if len(observations) != len(reviews) or {o.review_id for o in observations} != ids:
        raise ValueError("Each analyzed review must have exactly one validated result")
    n = len(reviews)
    distribution = {s: 0 for s in ("positive", "neutral", "negative", "uncertain")}
    groups = defaultdict(dict)
    for observation in observations:
        distribution[observation.sentiment] += 1
        for finding in observation.findings:
            review = next(r for r in reviews if r.id == observation.review_id)
            if finding.excerpt not in review.text:
                raise ValueError("Insight excerpt is not present in supporting review")
            groups[(finding.kind, finding.topic)].setdefault(observation.review_id, finding)
    sentiment = next((s for s, count in distribution.items() if n and count * 2 > n), "uncertain")
    insights = []
    for (kind, topic), support in sorted(
        groups.items(), key=lambda entry: (-len(entry[1]), entry[0])
    ):
        insights.append(
            ReviewInsight(
                kind=kind,
                topic=topic,
                review_ids=list(support),
                supporting_count=len(support),
                sample_size=n,
                proportion_basis_points=len(support) * 10000 // n,
                excerpts=[
                    ReviewExcerpt(review_id=rid, text=f.excerpt) for rid, f in support.items()
                ],
                interpretations=list(dict.fromkeys(f.interpretation for f in support.values()))[:3],
                recommendation=f"卖家建议 / Seller suggestion: {STRATEGIES[topic]}",
                limitation=LIMITATION,
            )
        )
    return AnalysisReport(
        id=run_id,
        product_id=product.id,
        dataset_fingerprint=fingerprint(reviews),
        analyzed_at=datetime.now(timezone.utc),
        provider=provider,
        analysis_version=VERSION,
        synthetic=product.synthetic or any(r.synthetic for r in reviews),
        sample_size=n,
        sentiment=sentiment,
        distribution=distribution,
        aspect_counts=dict(
            Counter(
                topic
                for observation in observations
                for topic in set(f.topic for f in observation.findings)
            )
        ),
        reviews=reviews,
        observations=observations,
        insights=insights,
        limitations=[
            LIMITATION,
            "Counts are unique supporting review IDs, not number of mentions. Percentages are integer basis-point proportions, rounded down.",
            "Sentiment is a strict majority of individual model labels; mixed/tied samples are uncertain.",
            "Only explicitly loaded reviews were analyzed; missing topics are not proof of absence.",
        ],
    )


STOP = set(
    "is this the a an of to for it can does do suitable please product coffee tea shirt our your be in and with from that".split()
)
SENSITIVE = re.compile(
    r"health|cure|diabet|certif|tariff|customs|zero.?tax|organic|visa|passport|治疗|健康|糖尿病|认证|关税|海关|有机|证书",
    re.I,
)
ALIASES = {
    "手冲": "pour over",
    "冲泡": "brewing",
    "包装": "packaging",
    "味道": "taste",
    "价格": "price",
    "产地": "origin",
}


def terms(text):
    for a, b in ALIASES.items():
        text = text.replace(a, b)
    return set(re.findall(r"[a-z0-9]{3,}", text.lower())) - STOP


def retrieve(detail, question, translated):
    # Sensitive claims are never affirmatively inferred from loosely related evidence.
    if SENSITIVE.search(question + " " + translated):
        return []
    query = terms(question + " " + translated)
    candidates = []
    for evidence in detail.evidence:
        if evidence.verification_status != "verified" or (
            evidence.synthetic and not detail.product.synthetic
        ):
            continue
        overlap = query & terms(evidence.factual_statement)
        if overlap:
            candidates.append((len(overlap), evidence))
    candidates.sort(key=lambda pair: (-pair[0], str(pair[1].id)))
    return [
        EvidenceQuote(
            evidence_id=e.id,
            text=e.factual_statement,
            source_title=e.source_title,
            source_reference=e.source_reference,
            synthetic=e.synthetic,
        )
        for _, e in candidates[:3]
    ]


def live_insights(session):
    from app.schemas import LiveQuestionInsights

    viewer_messages = [m for m in session.chat_messages.values() if m.role == "viewer"]
    questions = [m for m in viewer_messages if m.intent in ("product_question", "objection")]
    counts = Counter(t for m in questions for t in set(m.topics))
    return LiveQuestionInsights(
        session_id=session.id,
        retained_message_count=len(session.chat_messages),
        viewer_message_count=len(viewer_messages),
        viewer_question_count=len(questions),
        classified_count=sum(m.classification_status == "ready" for m in viewer_messages),
        topic_counts=dict(counts),
        suggested_topics=[
            f"考虑解释 / Consider explaining: {LABELS[t]}" for t, _ in counts.most_common(3)
        ],
        limitation="Counts cover actual retained viewer messages (last 20 chat messages), not all viewers, market demand or sales. Topics are model interpretations; pending/failed classification is excluded.",
    )
