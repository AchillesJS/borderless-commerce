import { t, useLocale } from '../design/locale';
import { useEffect, useState } from "react";
import type { ProductSummary } from "../../../contracts/types";
import { api } from "./api";
export default function ProductPicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (id: string) => void;
}) {
  const {locale} = useLocale();
  const [products, setProducts] = useState<ProductSummary[]>([]),
    [error, setError] = useState("");
  useEffect(() => {
    const abort = new AbortController();
    api<ProductSummary[]>("/api/products", { signal: abort.signal })
      .then(setProducts)
      .catch((e) => {
        if (!abort.signal.aborted) setError(String(e));
      });
    return () => abort.abort();
  }, []);
  return (
    <div>
      <label>
        {t("选择商品 / Select product")}<select
          aria-label="Intelligence product"
          value={value}
          onChange={(e) => onChange(e.target.value)}
        >
          <option value="">{t("请选择 / Select")}</option>
          {products.map(({ product: p, review_count }) => (
            <option value={p.id} key={p.id}>
              {p.localized_names[locale] || p.name} · {review_count} reviews{" "}
              {p.synthetic ? "[SYNTHETIC]" : ""}
            </option>
          ))}
        </select>
      </label>
      {!products.length && !error && (
        <p>
          {t("暂无商品或评论，请通过目录导入真实来源数据。 / No products or reviews; import sourced data through the catalog.")}</p>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
