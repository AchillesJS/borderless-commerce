import { t, useLocale } from '../design/locale';
import { useEffect, useState } from "react";
import type { CommerceReadiness } from "../../../contracts/types";
import { api } from "./api";
export default function Readiness({ refresh }: { refresh?: unknown }) {
  useLocale();
  const [value, setValue] = useState<CommerceReadiness | null>(null),
    [error, setError] = useState("");
  useEffect(() => {
    const abort = new AbortController();
    api<CommerceReadiness>("/api/intelligence/status", { signal: abort.signal })
      .then((v) => {
        setValue(v);
        setError("");
      })
      .catch((e) => {
        if (!abort.signal.aborted) setError(String(e));
      });
    return () => abort.abort();
  }, [refresh]);
  return (
    <p className="muted" data-testid="commerce-readiness">
      {t("本地智能模型 / Local commerce model:")}{" "}
      {error ||
        (value
          ? value.initialized
            ? t("已初始化 / Initialized")
            : value.model_present
              ? t("已安装，等待显式调用 / Installed; awaiting explicit action")
              : t("未安装 / Unavailable")
          : t("检查中 / Checking"))}{" "}
      {value && `· ${value.pending_calls} pending · ${value.provider}`}
    </p>
  );
}
