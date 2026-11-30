import { useEffect, useState } from 'react';
import { NavLink, Navigate, Route, Routes } from 'react-router';
import type { Health } from '../../contracts/types';
import Catalog, { CatalogDetail } from './modules/Catalog';
import Intelligence from './modules/Intelligence';
import Studio from './modules/Studio';
import Live from './modules/Live';
import Copilot from './modules/Copilot';

const modules = [ ['intelligence', '市场洞察', 'Intelligence'], ['studio', '虚拟演播室', 'Studio'], ['live', '多语直播', 'Live'], ['copilot', '卖家助手', 'Copilot'], ['catalog', '商品目录', 'Product Catalog'] ];

export default function App() {
  const [health, setHealth] = useState('正在连接 / Connecting');
  useEffect(() => {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 5000);
    fetch('/api/health', { signal: controller.signal })
      .then(async response => {
        if (!response.ok) throw new Error('Backend unavailable');
        const data: Health = await response.json();
        if (data.status !== 'ok' || data.database !== 'ok') throw new Error('Not ready');
        setHealth('服务与数据库已就绪 / Backend & SQLite ready');
      }).catch(() => setHealth('服务连接失败 / Backend unavailable'))
      .finally(() => window.clearTimeout(timeout));
    return () => { controller.abort(); window.clearTimeout(timeout); };
  }, []);
  return <div className="shell">
    <header><span className="eyebrow">BORDERLESS COMMERCE</span><h1>无界商贸</h1><p>跨境直播商业平台 · Cross-border live commerce</p></header>
    <p role="status" className="health">{health}</p>
    <nav aria-label="Modules">{modules.map(([path, zh, en]) => <NavLink key={path} to={`/${path}`}><strong>{zh}</strong><span>{en}</span></NavLink>)}</nav>
    <main><Routes>
      <Route path="/" element={<Navigate to="/intelligence" replace />} />
      <Route path="/intelligence" element={<Intelligence />} />
      <Route path="/studio" element={<Studio />} />
      <Route path="/live" element={<Live />} />
      <Route path="/copilot" element={<Copilot />} />
      <Route path="/catalog" element={<Catalog />} />
      <Route path="/catalog/:productId" element={<CatalogDetail />} />
      <Route path="*" element={<section><h2>页面不存在 / Page not found</h2></section>} />
    </Routes></main>
    <footer>TASK-006/008 · 商贸洞察与卖家助手 / Commerce intelligence & Copilot · 本地运行 / Local-first</footer>
  </div>;
}
