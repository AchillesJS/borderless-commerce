import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import type { ProductSummary } from '../../../contracts/types';
import { useLocale } from '../design/locale';
import { Dialog, EmptyState } from '../design/UI';
export default function Overview() {
    const { t, locale } = useLocale();
    const [about, setAbout] = useState(false);
    const [products, setProducts] = useState<ProductSummary[] | null>(null), [error, setError] = useState('');
    useEffect(() => { const abort = new AbortController(); fetch('/api/products?limit=500', { signal: abort.signal }).then(async (r) => { if (!r.ok)
        throw Error(t('无法加载商品 / Could not load catalog')); setProducts(await r.json()); }).catch(e => { if (!abort.signal.aborted)
        setError(String(e)); }); return () => abort.abort(); }, []);
    return <section className="overview"><span className="eyebrow">{t('卖家工作台 / SELLER WORKSPACE')}</span><h2>{t('从洞察，到连接。 / From insight to connection.')}</h2><p className="lead">{t('洞察市场。连接文化。让生意无界。 / Understand markets. Connect cultures. Sell without borders.')}</p>
 <div className="overview-intro"><div><span className="eyebrow">{t('你的工作台 / YOUR WORKSPACE')}</span><h3>{t('准备好，面向世界。 / A considered start. A global reach.')}</h3><p>{t('从商品来源开始，了解客户，再开启一场有准备的直播。 / Begin with product provenance, understand your customers, then go live with confidence.')}</p><Link className="button-link" to="/studio">{t('进入演播室 / Open Studio')} ↗</Link></div><div className="workspace-facts"><h3>{t('目录概况 / Catalog at a glance')}</h3>{error ? <p role="alert">{error}</p> : products === null ? <p role="status">{t('正在加载 / Loading')}</p> : <><strong className="large-number">{products.length}{products.length === 500 ? '+' : ''}</strong><p>{t('已加载商品记录 / Loaded product records')}</p><p>{products.reduce((sum, p) => sum + p.review_count, 0)} {t('条关联评论 / associated reviews')}</p><small>{t('来自当前目录；测试记录保留合成标记。 / From the current catalog; test records retain synthetic labels.')}</small></>}</div></div>
 <div className="workflow-links">{[['01', 'intelligence', '了解客户 / Understand your customers', '分析导入评论，查看支持证据。 / Analyze imported reviews and inspect supporting evidence.'], ['02', 'catalog', '了解商品 / Know your products', '查看来源、特征与合规记录。 / Inspect provenance, characteristics and compliance records.'], ['03', 'copilot', '准备对话 / Prepare the conversation', '以已核验资料为依据，审核每条回复。 / Ground answers in verified sources and review every response.']].map(([n, path, title, desc]) => <Link key={path} to={'/' + path}><span>{n} ↗</span><h3>{t(title)}</h3><p>{t(desc)}</p></Link>)}</div>
 <h3>{t('目录中的商品 / In your catalog')}</h3>{products?.length ? <div className="overview-products">{products.slice(0, 4).map(({ product: p }) => <Link key={p.id} to={'/catalog/' + p.id}><strong>{p.localized_names[locale] || p.name}</strong><span>{p.country_of_origin || t('产地未知 / Origin unknown')}{p.synthetic ? ' · SYNTHETIC' : ''}</span></Link>)}</div> : products && <EmptyState title={t('你的目录从这里开始 / Your catalog starts here')}><p>{t('尚未导入商品。 / No product records have been imported.')}</p><Link to="/catalog">{t('查看商品目录 / Open Product Catalog')} →</Link></EmptyState>}
 <button className="secondary" onClick={() => setAbout(true)}>{t('关于工作台 / About this workspace')}</button><Dialog open={about} title={t('本地工作台 / Local workspace')} onClose={() => setAbout(false)}><p>{t('总览反映当前已加载目录记录。购买均为模拟；商品事实与评论观察分别展示。 / Overview reflects loaded catalog records. Purchases are simulated; product facts and review observations remain distinct.')}</p></Dialog></section>;
}
