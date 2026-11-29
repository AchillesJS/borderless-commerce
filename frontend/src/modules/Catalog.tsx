import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import type { Product, ProductCompliance, ProductDetail, ProductSummary } from '../../../contracts/types';

async function read<T>(path: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(path, { signal });
  if (!response.ok) throw new Error(response.status === 404 ? '商品不存在 / Product not found' : '无法加载商品 / Could not load catalog');
  return response.json();
}

function useData<T>(path: string) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    setData(null); setError('');
    read<T>(path, controller.signal).then(setData).catch(error => {
      if (!controller.signal.aborted) setError(error.message);
    });
    return () => controller.abort();
  }, [path]);
  return { data, error };
}

const unknown = '未知 / Unknown';
function value(text: string | null | undefined) { return text || unknown; }
function price(product: Product) {
  return product.price_minor == null ? unknown : `${product.price_minor} ${product.currency}（最小货币单位 / minor units）`;
}
function Classification({ product }: { product: Product }) {
  return <span className="badge">{product.synthetic ? '合成测试数据 / Synthetic test data' : '非合成标记 · 未自动核验 / Non-synthetic label · not automatically verified'}</span>;
}
const statuses: Record<string, string> = {
  unknown, eligible: '符合 / Eligible', ineligible: '不符合 / Ineligible', pending: '待审批 / Pending',
  approved: '已批准（手动记录）/ Approved (manual record)', rejected: '已拒绝 / Rejected',
  compliant: '合规（手动记录）/ Compliant (manual record)', noncompliant: '不合规 / Noncompliant',
};
function Compliance({ record }: { record: ProductCompliance }) {
  return <><dl>
    <dt>商品资格 / Product eligibility</dt><dd>{statuses[record.eligibility_status]}</dd>
    <dt>主办方产品范围审批 / Organizer product-range approval</dt><dd>{statuses[record.organizer_approval_status]}</dd>
    <dt>零关税资格 / Zero-tariff eligibility</dt><dd>{statuses[record.zero_tariff_status]}</dd>
    <dt>海关合规 / Customs compliance</dt><dd>{statuses[record.customs_status]}</dd>
    <dt>核验说明 / Verification notes</dt><dd>{value(record.verification_notes)}</dd>
  </dl><p className="muted">以上为录入状态，不代表系统或主办方核准。产地不会自动决定关税资格。 / Entered records only; origin does not determine tariff eligibility.</p></>;
}

export default function Catalog() {
  const [offset, setOffset] = useState(0);
  const { data, error } = useData<ProductSummary[]>(`/api/products?limit=100&offset=${offset}`);
  return <section><span className="eyebrow">PRODUCT KNOWLEDGE</span><h2>商品目录 / Product Catalog</h2>
    <p>商品事实、来源与核验状态 / Product facts, provenance and verification status</p>
    {error ? <p role="alert">{error}</p> : !data ? <p role="status">正在加载 / Loading</p> : <>
      {data.length === 0 ? <p>暂无商品 / No products yet</p> : <ul className="product-list">{data.map(({ product, compliance, review_count }) => <li key={product.id}>
        <Link to={`/catalog/${product.id}`}>{product.localized_names['zh-CN'] || product.name}</Link>
        <Classification product={product} />
        <p>{price(product)} · 产地 / Origin: {value(product.country_of_origin)} · 评论 / Reviews: {review_count}</p>
        <p>商品资格 / Eligibility: {statuses[compliance.eligibility_status]}</p>
      </li>)}</ul>}
      <div className="pagination"><button disabled={offset === 0} onClick={() => setOffset(offset - 100)}>上一页 / Previous</button><span>{offset / 100 + 1}</span><button disabled={data.length < 100} onClick={() => setOffset(offset + 100)}>下一页 / Next</button></div>
    </>}
  </section>;
}

export function CatalogDetail() {
  const { productId } = useParams();
  const { data, error } = useData<ProductDetail>(`/api/products/${productId}`);
  if (error) return <section><Link to="/catalog">返回商品目录 / Back to catalog</Link><h2>商品详情 / Product detail</h2><p role="alert">{error}</p></section>;
  if (!data) return <section><p role="status">正在加载 / Loading</p></section>;
  const { product, compliance, evidence, culture, review_count } = data;
  const fields = [
    ['商品 ID / Product ID', product.id], ['名称 / Name', product.name],
    ['描述 / Description', product.localized_descriptions['zh-CN'] || product.description],
    ['原产国 / Country of origin', product.country_of_origin], ['地区 / Region', product.region_of_origin],
    ['类别 / Category', product.category], ['制造商 / Manufacturer', product.manufacturer], ['品牌 / Brand', product.brand],
    ['包装 / Packaging', product.packaging], ['数量 / Quantity', product.quantity], ['基础价格 / Base price', price(product)],
  ];
  const verificationLabels = { unverified: '未核验 / Unverified', verified: '已核验（手动记录）/ Verified (manual record)', rejected: '已拒绝 / Rejected' };
  return <section><Link to="/catalog">返回商品目录 / Back to catalog</Link>
    <h2>{product.localized_names['zh-CN'] || product.name}</h2><Classification product={product} />
    <dl>{fields.map(([label, content]) => <div key={label}><dt>{label}</dt><dd>{value(content)}</dd></div>)}</dl>
    <h3>商品特征 / Characteristics</h3>{Object.keys(product.characteristics).length ? <dl>{Object.entries(product.characteristics).map(([key, content]) => <div key={key}><dt>{key}</dt><dd>{content}</dd></div>)}</dl> : <p>{unknown}</p>}
    <h3>使用说明 / Usage instructions</h3>{Object.entries(product.usage_instructions).map(([language, content]) => <p key={language}>{language}: {content}</p>)}{!Object.keys(product.usage_instructions).length && <p>{unknown}</p>}
    <h3>媒体引用 / Media references</h3>{product.media_assets.length ? product.media_assets.map(ref => <p key={ref}>{ref}</p>) : <p>暂无媒体 / No media</p>}
    <h3>证据来源 / Evidence sources</h3>
    {evidence.length === 0 ? <p>暂无证据 / No evidence yet</p> : <ul className="product-list">{evidence.map(item => <li key={item.id}>
      <strong>{item.source_title}</strong> · <span>{verificationLabels[item.verification_status]}</span>
      {item.synthetic && <p className="badge">合成证据 / Synthetic evidence</p>}
      <p>{item.factual_statement}</p><p>来源 / Source ({item.source_type}): {item.source_reference}</p>
      <p>检索日期 / Retrieved: {value(item.retrieval_date)} · {value(item.verification_notes)}</p>
      <p className="muted">ID: {item.id}</p>
    </li>)}</ul>}
    {(Object.keys(product.verified_facts).length > 0 || product.evidence_sources.length > 0) && <p className="muted">此商品含旧版来源或事实字段，未自动核验。 / Legacy claims/source fields are retained and not automatically verified.</p>}
    <h3>文化知识 / Cultural knowledge</h3><dl>
      <dt>国家与地区 / Country and region</dt><dd>{value(culture.country)} · {value(culture.region)}</dd>
      <dt>文化背景 / Cultural context</dt><dd>{value(culture.cultural_context)}</dd>
      <dt>起源故事 / Origin story</dt><dd>{value(culture.origin_story)}</dd>
      <dt>制作工艺 / Production process</dt><dd>{value(culture.production_process)}</dd>
      <dt>证据 ID / Evidence IDs</dt><dd>{culture.evidence_ids.join(', ') || unknown}</dd>
    </dl>
    <h3>合规状态 / Compliance status</h3><Compliance record={compliance} />
    <p>合规证据 ID / Compliance evidence IDs: {compliance.evidence_ids.join(', ') || unknown}</p>
    <h3>客户评论 / Customer reviews</h3><p>评论数量 / Review count: {review_count}</p>
  </section>;
}
