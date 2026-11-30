import { useSyncExternalStore } from 'react';
export type Locale = 'en' | 'zh-CN';
const listeners = new Set<() => void>();
let locale: Locale = 'en';
try { if(localStorage.getItem('borderless-ui-language') === 'zh-CN') locale = 'zh-CN'; } catch { /* Storage can be unavailable in private contexts. */ }
export function t(value: string): string {
  const parts = value.split(/\s*\/\s+(?=[A-Za-z])/);
  if (parts.length < 2 || !/[\u3400-\u9fff]/.test(parts[0])) return value;
  const translated = locale === 'zh-CN' ? parts[0] : parts.slice(1).join(' / ');
  return value.endsWith(':') ? translated.replace(/:$/, '') + ': ' : translated;
}
export function useLocale() {
  const value = useSyncExternalStore(listener => { listeners.add(listener); return () => listeners.delete(listener); }, () => locale);
  return { locale: value, t, setLocale(next: Locale) {
    locale = next; try { localStorage.setItem('borderless-ui-language', next); } catch { /* Keep this session usable without storage. */ }
    document.documentElement.lang = next;
    listeners.forEach(listener => listener());
  }};
}
document.documentElement.lang = locale;
