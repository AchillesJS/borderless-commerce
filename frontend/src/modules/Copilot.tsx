import { t, useLocale } from '../design/locale';
import { useState } from "react";
import ProductPicker from "../intelligence/ProductPicker";
import CopilotPanel from "../intelligence/CopilotPanel";
export default function Copilot() {
  useLocale();
  const [product, setProduct] = useState("");
  return (
    <section>
      <span className="eyebrow">SALES COPILOT</span>
      <h2>{t("卖家助手 / Copilot")}</h2>
      <p>
        {t("直播前准备；与演播室共用资料检索及智能引擎。 / Prepare before live with the same grounded engine as Studio.")}</p>
      <ProductPicker value={product} onChange={setProduct} />
      <CopilotPanel productId={product || null} />
    </section>
  );
}
