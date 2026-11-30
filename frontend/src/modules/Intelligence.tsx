import { AnalysisProgress } from '../design/UI';
import { t, useLocale } from '../design/locale';
import { useEffect, useRef, useState } from "react";
import type { AnalysisStatus } from "../../../contracts/types";
import ProductPicker from "../intelligence/ProductPicker";
import { api } from "../intelligence/api";
import Readiness from "../intelligence/Readiness";

export default function Intelligence() {
  useLocale();
  const [product, setProduct] = useState(""),
    [status, setStatus] = useState<AnalysisStatus | null>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const version = useRef(0),
    abort = useRef<AbortController | null>(null);
  useEffect(() => {
    const generation = ++version.current;
    const controller = new AbortController();
    abort.current?.abort();
    abort.current = controller;
    setStatus(null);
    setError("");
    setBusy(false);
    if (product)
      api<AnalysisStatus | null>(
        `/api/intelligence/products/${product}/analysis`,
        { signal: controller.signal },
      )
        .then((s) => {
          if (generation === version.current) setStatus(s);
        })
        .catch((e) => {
          if (!controller.signal.aborted) setError(String(e));
        });
    return () => controller.abort();
  }, [product]);
  useEffect(() => {
    if (!product || !status || !["running", "queued"].includes(status.state))
      return;
    const generation = version.current;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      api<AnalysisStatus>(`/api/intelligence/products/${product}/analysis`, {
        signal: controller.signal,
      })
        .then((s) => {
          if (generation === version.current) setStatus(s);
        })
        .catch((e) => {
          if (!controller.signal.aborted) {
            setError(String(e));
            setStatus((s) => (s ? { ...s, state: "error" } : s));
          }
        });
    }, 700);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [product, status]);
  async function start() {
    const generation = version.current;
    setError("");
    setBusy(true);
    try {
      const s = await api<AnalysisStatus>(
        `/api/intelligence/products/${product}/analysis`,
        { method: "POST" },
      );
      if (generation === version.current) setStatus(s);
    } catch (e) {
      if (generation === version.current) setError(String(e));
    } finally {
      if (generation === version.current) setBusy(false);
    }
  }
  const running =
      busy || (!!status && ["queued", "running"].includes(status.state)),
    report = status?.state === "complete" ? status.report : null;
  return (
    <section>
      <span className="eyebrow">COMMERCE INTELLIGENCE</span>
      <h2>{t("市场洞察 / Intelligence")}</h2>
      <p>
        {t("从已导入评论提取定性观察；计数来自实际样本，不代表中国市场。 / Qualitative interpretations of imported reviews; counts describe this sample only.")}</p>
      <Readiness refresh={status?.state} />
      <ProductPicker value={product} onChange={setProduct} />
      <button onClick={() => void start()} disabled={!product || running}>
        {running ? t("分析中 / Analyzing…") : t("开始或重新分析 / Analyze reviews")}
      </button>
      {error && <p role="alert">{error}</p>}
      {status && (
        <p data-testid="analysis-status">
          {status.state} · {status.completed}/{status.total}<AnalysisProgress completed={status.completed} total={status.total}/>
        </p>
      )}
      {status?.error && <p role="alert">{status.error}</p>}
      {status?.state === "stale" && (
        <p role="alert">
          {t("评论集已变化，旧结果不再有效，请重新分析。 / Review dataset changed; reanalyze before using results.")}</p>
      )}
      {report && (
        <div data-testid="analysis-report">
          <h3>
            {t("已分析样本 / Analyzed sample:")}{" "}
            <strong data-testid="sample-size">{report.sample_size}</strong>
          </h3>
          <p className="badge">
            {report.synthetic
              ? t("合成测试评论 / SYNTHETIC TEST REVIEWS")
              : t("导入评论，来源不自动核验 / Imported reviews; sources not automatically verified")}
          </p>
          {!report.sample_size && (
            <p>
              {t("没有评论，未运行模型。 / No reviews; no model inference was run.")}</p>
          )}
          <p>
            {t("整体情绪（模型标签多数） / Overall sentiment:")}{report.sentiment}
          </p>
          <div className="sentiment-chart" aria-label="Sentiment distribution">
            {Object.entries(report.distribution).map(([name, count]) => (
              <div key={name}>
                <span>{name}</span>
                <meter
                  min="0"
                  max={report.sample_size || 1}
                  value={count}
                  aria-label={`${name} review count`}
                />
                <strong>{count}</strong>
              </div>
            ))}
          </div>
          <h3>{t("讨论的商品方面 / Discussed aspects")}</h3>
          <table>
            <thead>
              <tr>
                <th>{t("方面 / Aspect")}</th>
                <th>{t("支持评论 / Supporting reviews")}</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(report.aspect_counts)
                .sort((a, b) => b[1] - a[1])
                .map(([topic, count]) => (
                  <tr key={topic}>
                    <td>{topic}</td>
                    <td>
                      {count}/{report.sample_size}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
          <h3>{t("发现、需求与销售策略 / Findings, needs and sales strategy")}</h3>
          {!report.insights.length && (
            <p>{t("没有可支持的发现 / No supported findings")}</p>
          )}
          {report.insights.map((insight, index) => (
            <article className="insight" key={index}>
              <h4>
                {insight.kind} · {insight.topic}
              </h4>
              <p>
                {insight.supporting_count}/{insight.sample_size} ·{" "}
                {Math.trunc(insight.proportion_basis_points / 100)}.
                {String(insight.proportion_basis_points % 100).padStart(2, "0")}
                %
              </p>
              {insight.interpretations.map((text, i) => (
                <p key={i}>{t("模型解读 / Model interpretation:")}{text}</p>
              ))}
              <p>{insight.recommendation}</p>
              <details>
                <summary>
                  {t("查看支持评论 / Inspect supporting reviews (")}{insight.supporting_count})
                </summary>
                {insight.excerpts.map((excerpt) => {
                  const review = report.reviews.find(
                    (r) => r.id === excerpt.review_id,
                  );
                  return (
                    <div className="source-record" key={excerpt.review_id}>
                      <p>
                        Review {excerpt.review_id} · {review?.language} ·{" "}
                        {review?.source}
                        {review?.synthetic ? " · SYNTHETIC" : ""}
                      </p>
                      <p>{t("摘录 / Excerpt:")}{excerpt.text}</p>
                      <blockquote>{review?.text}</blockquote>
                    </div>
                  );
                })}
              </details>
              <small>{insight.limitation}</small>
            </article>
          ))}
          <details>
            <summary>
              {t("全部评论与情绪 / All reviews and individual sentiment")}</summary>
            {report.reviews.map((r) => (
              <article className="source-record" key={r.id}>
                <p>
                  {r.id} · {r.language} ·{" "}
                  {
                    report.observations.find((o) => o.review_id === r.id)
                      ?.sentiment
                  }{" "}
                  · {r.source}
                </p>
                <blockquote>{r.text}</blockquote>
              </article>
            ))}
          </details>
          <p className="muted">
            {report.provider} · {report.analyzed_at} · {report.analysis_version}{" "}
            · {report.dataset_fingerprint}
          </p>
          {report.limitations.map((text, i) => (
            <p className="muted" key={i}>
              {text}
            </p>
          ))}
        </div>
      )}
    </section>
  );
}
