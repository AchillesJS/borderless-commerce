export type SceneKind = 'product' | 'origin' | 'process' | 'culture';
export interface JourneyScene {
  id: string;
  kind: SceneKind;
  titles: Record<string, string>;
  descriptions: Record<string, string>;
  media: string;
  evidence: string[];
  attribution: string;
  synthetic: boolean;
}
export interface JourneyManifest { version: 1; productId: string; scenes: JourneyScene[] }

// Import is explicit; no scenes or historical claims are generated from product names.
export function parseManifest(input: unknown, productId: string, evidenceIds: string[], syntheticProduct: boolean): JourneyManifest {
  const m = input as JourneyManifest;
  if (!m || m.version !== 1 || m.productId !== productId || !Array.isArray(m.scenes) || m.scenes.length > 24) throw Error('Invalid manifest version/product or scene limit (24)');
  const ids = new Set<string>();
  for (const s of m.scenes) {
    const localized = (v: Record<string,string>) => v && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length > 0 && Object.values(v).every(t => typeof t === 'string' && t.length > 0 && t.length <= 1000);
    if (!s || !/^[a-z0-9-]{1,80}$/.test(s.id) || ids.has(s.id) || s.id === 'camera' || !['product','origin','process','culture'].includes(s.kind) || !localized(s.titles) || !localized(s.descriptions) || typeof s.attribution !== 'string' || !s.attribution.trim() || s.attribution.length > 1000 || typeof s.synthetic !== 'boolean') throw Error('Invalid scene metadata or duplicate ID');
    // Same-origin raster files only: no remote URLs, traversal, SVG scripts or data URLs.
    if (typeof s.media !== 'string' || !/^\/(?:journey-assets|api\/assets\/products)\/[a-zA-Z0-9_/-]+\.(png|jpg|jpeg|webp)$/.test(s.media) || s.media.includes('//') || s.media.includes('..')) throw Error('Use local raster media under /journey-assets/ or /api/assets/products/');
    if (!Array.isArray(s.evidence) || s.evidence.length > 24 || !s.evidence.every(id => typeof id === 'string' && evidenceIds.includes(id)) || (!s.synthetic && !s.evidence.length) || (s.synthetic && !syntheticProduct)) throw Error('Scene requires same-product verified evidence, or a synthetic product/test label');
    ids.add(s.id);
  }
  return m;
}
