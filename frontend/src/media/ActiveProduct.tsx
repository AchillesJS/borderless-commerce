import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import type { ProductDetail } from '../../../contracts/types';

export default function ActiveProduct({ id }: { id: string | null }) {
  const [data, setData] = useState<ProductDetail | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    setData(null); setError('');
    if (!id) return;
    const abort = new AbortController();
    fetch(`/api/products/${id}`, {signal:abort.signal}).then(async response => {
      if (!response.ok) throw new Error('商品信息不可用 / Product unavailable');
      setData(await response.json());
    }).catch(error => { if (!abort.signal.aborted) setError(String(error)); });
    return () => abort.abort();
  }, [id]);
  if (!id) return <aside className="active-product"><h3>当前商品 / Active product</h3><p>未选择商品 / No product selected</p></aside>;
  if (!data) return <aside className="active-product"><p>{error || '正在加载商品 / Loading product'}</p></aside>;
  const {product, compliance} = data;
  const labels: Record<string,string> = {unknown:'未知 / Unknown',eligible:'符合 / Eligible',ineligible:'不符合 / Ineligible',pending:'待审批 / Pending',approved:'已批准（手动记录）/ Approved (manual record)',rejected:'已拒绝 / Rejected',compliant:'合规（手动记录）/ Compliant (manual record)',noncompliant:'不合规 / Noncompliant'};
  return <aside className="active-product" data-testid="active-product"><h3>当前商品 / Active product</h3>
    <h4>{product.localized_names['zh-CN'] || product.name}</h4>
    <p className="badge">{product.synthetic ? '合成测试数据 / Synthetic test data' : '非合成标记 · 未自动核验 / Non-synthetic · not automatically verified'}</p>
    <p>{product.localized_descriptions['zh-CN'] || product.description || '描述未知 / Description unknown'}</p>
    <p>价格 / Price: {product.price_minor == null ? '未知 / Unknown' : `${product.price_minor} ${product.currency}（最小单位 / minor units）`}</p>
    <p>产地 / Origin: {product.country_of_origin || '未知 / Unknown'}</p>
    <dl><dt>商品资格 / Eligibility</dt><dd>{labels[compliance.eligibility_status]}</dd><dt>主办方审批 / Organizer approval</dt><dd>{labels[compliance.organizer_approval_status]}</dd><dt>零关税 / Zero tariff</dt><dd>{labels[compliance.zero_tariff_status]}</dd><dt>海关 / Customs</dt><dd>{labels[compliance.customs_status]}</dd></dl>
    <Link to={`/catalog/${id}`}>查看来源与详情 / Evidence & details</Link>
  </aside>;
}
