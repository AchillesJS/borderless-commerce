import { useEffect, useState } from "react";
import type { CommerceReadiness } from "../../../contracts/types";
import { api } from "./api";
export default function Readiness({ refresh }: { refresh?: unknown }) {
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
      本地智能模型 / Local commerce model:{" "}
      {error ||
        (value
          ? value.initialized
            ? "已初始化 / Initialized"
            : value.model_present
              ? "已安装，等待显式调用 / Installed; awaiting explicit action"
              : "未安装 / Unavailable"
          : "检查中 / Checking")}{" "}
      {value && `· ${value.pending_calls} pending · ${value.provider}`}
    </p>
  );
}
