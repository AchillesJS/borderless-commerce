import { useEffect, useState } from 'react';
import { Link, NavLink, Route, Routes, useLocation } from 'react-router';
import type { Health } from '../../contracts/types';
import Catalog, { CatalogDetail } from './modules/Catalog';
import Intelligence from './modules/Intelligence';
import Studio from './modules/Studio';
import Live from './modules/Live';
import Copilot from './modules/Copilot';
import Overview from './modules/Overview';
import { Brand, Icon, LanguageControl, Status } from './design/UI';
import { useLocale } from './design/locale';
const modules = [['', '总览 / Overview', '◫'], ['intelligence', '市场洞察 / Intelligence', '◷'], ['studio', '演播室 / Studio', '▣'], ['copilot', '卖家助手 / Copilot', '✧'], ['catalog', '商品目录 / Product Catalog', '▤']];
export default function App() {
    const { t } = useLocale();
    const location = useLocation();
    const viewer = location.pathname === '/live';
    const studio = location.pathname === '/studio';
    const [health, setHealth] = useState('connecting');
    useEffect(() => { const controller = new AbortController(); const timeout = window.setTimeout(() => controller.abort(), 5000); fetch('/api/health', { signal: controller.signal }).then(async (r) => { if (!r.ok)
        throw Error(); const d: Health = await r.json(); if (d.status !== 'ok' || d.database !== 'ok')
        throw Error(); setHealth('ready'); }).catch(() => setHealth('error')).finally(() => window.clearTimeout(timeout)); return () => { controller.abort(); window.clearTimeout(timeout); }; }, []);
    return <div className={viewer ? 'viewer-shell' : `shell ${studio ? 'studio-shell' : ''}`}><a className="skip-link" href="#main">{t('跳至内容 / Skip to content')}</a>
 {viewer ? <header className="viewer-header"><Brand /><span className="viewer-tag">{t('跨越文化的相遇 / Across cultures, together')}</span><LanguageControl /></header> : <><aside className="sidebar"><Link to="/" className="brand-home" aria-label="Borderless Commerce"><Brand /></Link><span className="workspace-label">{t('无界商贸 / BORDERLESS COMMERCE')}</span><nav aria-label="Modules">{modules.map(([path, label]) => <NavLink end={path === ''} key={path} to={'/' + path}><Icon name={path || 'overview'}/>{t(label)}</NavLink>)}</nav><div className="sidebar-bottom"><a href="/live" target="_blank" rel="noreferrer">{t('打开观众页面 / Open Global Viewer')} ↗</a><p>{t('本地运行 · 由你掌控 / Local-first. In your hands.')}</p></div></aside><header className="workspace-header"><span>{t('卖家工作台 / Seller workspace')} <span className="header-divider">/</span> {t(modules.find(([p]) => p === location.pathname.split('/')[1])?.[1] || '商品目录 / Product Catalog')}</span><LanguageControl /></header></>}
 <main id="main"><Routes><Route path="/" element={<Overview />}/><Route path="/intelligence" element={<Intelligence />}/><Route path="/studio" element={<Studio />}/><Route path="/live" element={<Live />}/><Route path="/copilot" element={<Copilot />}/><Route path="/catalog" element={<Catalog />}/><Route path="/catalog/:productId" element={<CatalogDetail />}/><Route path="*" element={<section><h2>{t('页面不存在 / Page not found')}</h2><Link to="/">{t('返回总览 / Back to Overview')}</Link></section>}/></Routes></main>
 {!viewer && <footer><Status><span role="status">{health === 'ready' ? t('服务与数据库已就绪 / Backend & SQLite ready') : health === 'error' ? t('服务连接失败 / Backend unavailable') : t('正在连接 / Connecting')}</span></Status><span>{t('无界商贸 / Borderless Commerce')} © {new Date().getFullYear()}</span></footer>}</div>;
}
