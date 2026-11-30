import { t, useLocale } from '../design/locale';
import { useEffect, useState } from "react";
import type { ChatInput, ChatUpdate } from "../../../contracts/types";
import CopilotPanel from "./CopilotPanel";
export default function LiveCommerce({
  role,
  productId,
  chat,
  error,
  active,
  onSend,
}: {
  role: "seller" | "viewer";
  productId: string | null;
  chat: ChatUpdate | null;
  error: string;
  active: boolean;
  onSend: (
    text: string,
    language: ChatInput["language"],
    replyTo: string | null,
  ) => string | undefined;
}) {
  useLocale();
  const [text, setText] = useState(""),
    [language, setLanguage] = useState<ChatInput["language"]>(
      role === "seller" ? "en" : "zh-CN",
    ),
    [selected, setSelected] = useState(""),
    [pending, setPending] = useState<string | null>(null),
    [deliveryError, setDeliveryError] = useState("");
  useEffect(() => {
    setText("");
    setSelected("");
    setPending(null);
    setDeliveryError("");
  }, [productId, active]);
  useEffect(() => {
    if (!pending) return;
    if (chat?.messages.some((m) => m.id === pending)) {
      setPending(null);
      setText("");
      return;
    }
    const timer = setTimeout(() => {
      setPending(null);
      setDeliveryError(
        t("未收到送达确认，草稿已保留 / No delivery confirmation; draft retained"),
      );
    }, 5000);
    return () => clearTimeout(timer);
  }, [pending, chat]);
  useEffect(() => {
    if (error) setPending(null);
  }, [error]);
  const questions = (chat?.messages || []).filter((m) => m.role === "viewer");
  const question =
    selected === "manual"
      ? null
      : questions.find((m) => m.id === selected) || questions.at(-1) || null;
  const context = (chat?.messages || [])
    .filter((m) => m.viewer_id === question?.viewer_id)
    .slice(-6)
    .map((m) => m.text);
  return (
    <div className={`live-commerce ${role === "seller" ? "seller-commerce" : ""}`}>
      <div className="conversation">
      <h3>{t("双语文字交流 / Bilingual text chat")}</h3>
      <p className="muted">
        {t("原文与机器译文分开展示；仅卖家与对应观众可见。 / Original and machine translation shown separately; private seller/viewer conversation.")}</p>
      <div
        className="chat-history"
        data-testid="chat-history"
        aria-live="polite"
      >
        {!chat?.messages.length && <p>{t("暂无消息 / No messages")}</p>}
        {chat?.messages.map((m) => (
          <article key={m.id} data-testid={`chat-message-${m.id}`}>
            <strong>
              {m.role === "seller" ? t("卖家 / Seller") : t("观众 / Viewer")}
            </strong>{" "}
            · <time dateTime={m.created_at}>{m.created_at}</time>
            <p className="chat-original">
              {t("原文 / Original (")}{m.language}): {m.text}
            </p>
            {m.translated_text && (
              <p className="chat-translation">
                {t("机器译文 / Translation (")}{m.target_language}):{" "}
                {m.translated_text}
              </p>
            )}
            <small>
              Translation: {m.translation_status}
              {m.translation_ms !== null
                ? ` · ${Math.round(m.translation_ms)} ms`
                : ""}
            </small>
            {m.translation_error && (
              <p role="status">
                {t("翻译不可用，保留原文 / Translation unavailable; original retained:")}{m.translation_error}
              </p>
            )}
          </article>
        ))}
      </div>
      {role === "seller" && (
        <label>
          {t("回复对象 / Reply to question")}<select
            aria-label="Reply to question"
            value={question?.id || "manual"}
            onChange={(e) => setSelected(e.target.value)}
          >
            <option value="manual">{t("手动准备问题 / Manual preparation")}</option>
            {questions.map((q) => (
              <option key={q.id} value={q.id}>
                {q.text.slice(0, 80)}
              </option>
            ))}
          </select>
        </label>
      )}
      <label>
        {t("消息语言 / Message language")}<select
          aria-label="Chat language"
          value={language}
          onChange={(e) => setLanguage(e.target.value as ChatInput["language"])}
        >
          <option value="en">English</option>
          <option value="zh-CN">简体中文</option>
        </select>
      </label>
      <label>
        {role === "seller" ? t("回复草稿 / Reply draft") : t("消息 / Message")}
        <textarea
          aria-label="Chat message"
          disabled={!!pending}
          maxLength={600}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
      </label>
      <button
        disabled={
          !!pending ||
          !active ||
          !text.trim() ||
          text.length > 600 ||
          (role === "seller" && !question)
        }
        onClick={() => {
          setDeliveryError("");
          const id = onSend(
            text,
            language,
            role === "seller" ? question!.id : null,
          );
          if (id) setPending(id);
        }}
      >
        {role === "seller"
          ? t("审核后发送 / Send message")
          : t("发送消息 / Send message")}
      </button>
      {error && <p role="alert">{error}</p>}
      {deliveryError && <p role="alert">{deliveryError}</p>}
      </div>{role === "seller" && (
        <aside className="assistance">
          <CopilotPanel
            productId={productId}
            question={question}
            context={context}
            onDraft={(draft) => {
              setText(draft);
              setLanguage("en");
            }}
          />
          <details open>
            <summary>{t("现场问题洞察 / Live question insights")}</summary>
            {chat?.insights ? (
              <div data-testid="live-question-insights">
                <p>
                  {t("实际保留观众消息 / Retained viewer messages:")}{" "}
                  {chat.insights.viewer_message_count} {t("· 已分类 / Classified:")}{" "}
                  {chat.insights.classified_count}
                </p>
                {Object.entries(chat.insights.topic_counts).map(
                  ([topic, count]) => (
                    <p key={topic}>
                      {topic}: {count}
                    </p>
                  ),
                )}
                {chat.insights.suggested_topics.map((topic, i) => (
                  <p key={i}>{topic}</p>
                ))}
                <small>{chat.insights.limitation}</small>
              </div>
            ) : (
              <p>{t("没有可统计的问题 / No received questions to count")}</p>
            )}
          </details>
        </aside>
      )}
    </div>
  );
}
