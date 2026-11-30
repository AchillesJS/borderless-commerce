import { t, useLocale } from '../design/locale';
import { useEffect, useRef, useState } from "react";
import type { ChatMessage, CopilotSuggestion } from "../../../contracts/types";
import { api } from "./api";
import Readiness from "./Readiness";
export default function CopilotPanel({
  productId,
  question,
  context = [],
  onDraft,
}: {
  productId: string | null;
  question?: ChatMessage | null;
  context?: string[];
  onDraft?: (text: string) => void;
}) {
  useLocale();
  const [text, setText] = useState(""),
    [language, setLanguage] = useState<"en" | "zh-CN">("en");
  const [result, setResult] = useState<CopilotSuggestion | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const abort = useRef<AbortController | null>(null),
    version = useRef(0);
  useEffect(() => {
    version.current++;
    abort.current?.abort();
    setResult(null);
    setBusy(false);
    setError("");
    if (question) {
      setText(question.text);
      setLanguage(question.language);
    }
    return () => {
      version.current++;
      abort.current?.abort();
    };
  }, [productId, question?.id]);
  async function suggest() {
    abort.current?.abort();
    const controller = new AbortController();
    abort.current = controller;
    const generation = ++version.current;
    setBusy(true);
    setError("");
    setResult(null);
    try {
      const value = await api<CopilotSuggestion>("/api/copilot/suggest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          product_id: productId,
          question: text,
          language,
          context: context.slice(-6),
        }),
      });
      if (generation === version.current) setResult(value);
    } catch (e) {
      if (generation === version.current && !controller.signal.aborted)
        setError(String(e));
    } finally {
      if (generation === version.current) setBusy(false);
    }
  }
  const stale = !!question && question.product_id !== productId;
  return (
    <div className="copilot-panel">
      <h3>{t("AI 销售助手 / Sales Copilot")}</h3>
      <Readiness refresh={`${busy}-${result?.id}`} />
      <p className="muted">
        {t("AI 解读问题；事实回复仅引用已核验资料。卖家审核后才能发送。 / AI interprets; factual draft quotes verified evidence. Seller reviews and sends.")}</p>
      <label>
        {t("问题语言 / Question language")}<select
          aria-label="Copilot language"
          value={language}
          onChange={(e) => {
            version.current++;
            abort.current?.abort();
            setBusy(false);
            setLanguage(e.target.value as "en" | "zh-CN");
            setResult(null);
          }}
        >
          <option value="en">English</option>
          <option value="zh-CN">简体中文</option>
        </select>
      </label>
      <label>
        {t("客户问题 / Customer question")}<textarea
          aria-label="Copilot question"
          maxLength={600}
          value={text}
          onChange={(e) => {
            version.current++;
            abort.current?.abort();
            setBusy(false);
            setText(e.target.value);
            setResult(null);
          }}
        />
      </label>
      {stale && (
        <p role="alert">
          {t("该消息属于另一件商品，请明确重新输入当前商品问题。 / Message concerns a different product; enter a current-product question.")}</p>
      )}
      <button
        onClick={() => void suggest()}
        disabled={busy || !productId || !text.trim() || stale}
      >
        {busy ? t("本地推理中 / Local inference…") : t("获取建议 / Get suggestion")}
      </button>
      {error && <p role="alert">{error}</p>}
      {result && (
        <div data-testid="copilot-result">
          <p className="badge">
            {result.synthetic
              ? t("合成测试输入 / SYNTHETIC TEST INPUT")
              : t("手动来源标签 / Supplied provenance")}{" "}
            · {result.grounding}
          </p>
          {result.translated_question && (
            <p>{t("问题译文 / Translated question:")}{result.translated_question}</p>
          )}
          <p>
            {t("问题解读 / Question interpretation (")}{result.interpretation_method}):{" "}
            {result.interpretation.intent} ·{" "}
            {result.interpretation.topics.join(", ")}
          </p>
          <h4>{t("建议回复 / Suggested response")}</h4>
          <blockquote data-testid="suggested-reply">
            {result.suggested_reply}
          </blockquote>
          <h4 className="unknown-heading">{t("未知信息 / Unknown information")}</h4>{result.missing_information.map((s, i) => (
            <p role="status" key={i}>
              {s}
            </p>
          ))}
          <h4>{t("已核验资料摘录 / Verified evidence excerpts")}</h4>
          {!result.facts.length && (
            <p>{t("没有匹配的已核验资料 / No matching verified evidence")}</p>
          )}
          {result.facts.map((f) => (
            <div className="source-record" key={f.evidence_id}>
              <p>{f.text}</p>
              <small>
                Evidence {f.evidence_id} · {f.source_title} ·{" "}
                {f.source_reference}
                {f.synthetic ? " · SYNTHETIC" : ""}
              </small>
            </div>
          ))}
          <h4>{t("评论样本观察 / Review-derived observations")}</h4>
          {!result.review_insights.length && (
            <p>{t("暂无相关且最新的分析 / No relevant current analysis")}</p>
          )}
          {result.review_insights.map((i, index) => (
            <p key={index}>
              {i.kind} / {i.topic}: {i.supporting_count}/{i.sample_size} ·{" "}
              {i.review_ids.join(", ")} · {i.limitation}
            </p>
          ))}
          <details>
            <summary>
              {t("文化背景与合规记录 / Cultural context and compliance record")}</summary>
            <p>
              {t("手动记录，不能自动当作已核验事实。 / Entered context; verified source quotes remain the factual boundary.")}</p>
            <p>
              {result.cultural_knowledge.cultural_context || t("未知 / Unknown")}
            </p>
            <p>{result.cultural_knowledge.origin_story || t("未知 / Unknown")}</p>
            <p>
              {result.cultural_knowledge.production_process || t("未知 / Unknown")}
            </p>
            <p>
              Evidence references:{" "}
              {result.cultural_knowledge.evidence_ids.join(", ") ||
                t("未知 / Unknown")}
            </p>
            <p>
              Organizer: {result.product_compliance.organizer_approval_status} ·
              Tariff: {result.product_compliance.zero_tariff_status} · Customs:{" "}
              {result.product_compliance.customs_status}
            </p>
          </details>
          <h4>{t("销售建议，非商品事实 / Talking points, not product facts")}</h4>
          {result.talking_points.map((s, i) => (
            <p key={i}>{s}</p>
          ))}
          <details>
            <summary>{t("限制与来源 / Limits and provenance")}</summary>
            <p>
              {result.provider} · {result.generated_at}
            </p>
            {result.limitations.map((s, i) => (
              <p key={i}>{s}</p>
            ))}
          </details>
          {onDraft && (
            <button
              disabled={result.suggested_reply.length > 600 || stale}
              onClick={() => onDraft(result.suggested_reply)}
            >
              {t("复制到回复草稿（不发送） / Copy draft, do not send")}</button>
          )}
          {onDraft && result.suggested_reply.length > 600 && (
            <p>
              {t("建议超出聊天长度，请手动摘录并审核。 / Draft exceeds chat length; select and review an excerpt manually.")}</p>
          )}
        </div>
      )}
    </div>
  );
}
