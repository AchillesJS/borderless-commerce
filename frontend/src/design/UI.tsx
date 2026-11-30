import { useEffect, useRef, type ReactNode } from 'react';
import { useLocale, type Locale } from './locale';
export function Brand() { return <span className="brand"><img src="/brand/mark.svg" alt=""/><span>borderless<span className="brand-dot">.</span></span></span>; }
export function LanguageControl() {
    const { locale, setLocale, t } = useLocale();
    return <label className="interface-language">{t('界面语言 / Interface language')}<select aria-label="Interface language" value={locale} onChange={e => setLocale(e.target.value as Locale)}><option value="en">English</option><option value="zh-CN">简体中文</option></select></label>;
}
export function EmptyState({ title, children }: {
    title: string;
    children?: ReactNode;
}) { return <div className="empty-state"><span aria-hidden="true">○</span><h3>{title}</h3>{children}</div>; }
export function IntegrationSlot({ name }: {
    name: 'scenes' | 'prizes' | 'story';
}) {
    const { t } = useLocale();
    const labels = { scenes: '场景控制 / Scene controls', prizes: '抽奖控制 / Prize draw', story: '文化故事 / Cultural story' };
    return <aside className="integration-slot" data-integration-slot={name} aria-label={t(labels[name])}><span className="eyebrow">{t('即将接入 / Integration reserved')}</span><h3>{t(labels[name])}</h3><p>{t('此区域预留给文化旅程功能。 / Reserved for the cultural journey experience.')}</p></aside>;
}
export function Status({ children }: {
    children: ReactNode;
}) { return <span className="status-indicator">{children}</span>; }
export function Dialog({ open, title, children, onClose }: {
    open: boolean;
    title: string;
    children: ReactNode;
    onClose: () => void;
}) {
    const { t } = useLocale();
    const ref = useRef<HTMLDialogElement>(null);
    useEffect(() => { const dialog = ref.current; if (open && !dialog?.open)
        dialog?.showModal(); if (!open && dialog?.open)
        dialog.close(); }, [open]);
    return <dialog ref={ref} className="design-dialog" aria-label={title} onCancel={onClose} onClose={onClose}><h3>{title}</h3>{children}<button onClick={onClose}>{t('关闭 / Close')}</button></dialog>;
}
export function Icon({ name }: {
    name: string;
}) {
    const paths: Record<string, string> = { overview: 'M3 3h18v18H3z M9 3v18 M9 10h12', intelligence: 'M12 3a9 9 0 1 0 9 9h-9z M15 3v6h6', studio: 'M3 5h18v14H3z M10 9l5 3-5 3z', copilot: 'M12 3l3 6 6 3-6 3-3 6-3-6-6-3 6-3z', catalog: 'M4 3h16v18H4z M8 8h8 M8 12h8 M8 16h5' };
    return <svg className="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name] || paths.overview}/></svg>;
}
export function AnalysisProgress({ completed, total }: {
    completed: number;
    total: number;
}) {
    const { t } = useLocale();
    return <progress aria-label={t('分析进度 / Analysis progress')} value={completed} max={total || 1}/>;
}
