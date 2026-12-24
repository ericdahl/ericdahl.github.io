// A canvas that draws nothing but notices nonsense: numbers that are not numbers, and text too small to read.
export const seen = { calls: 0, small: 99, smallText: '', words: [] };
export function pretend(w = 300, h = 150) {
  const c = { width: w, height: h, style: {} }, state = { font: '10px x' }; let depth = 0;
  const g = new Proxy(state, { get(t, k) { if (k === 'canvas') return c; if (k === 'depth') return depth; if (k === 'measureText') return s => ({ width: String(s).length * parseFloat(/([\d.]+)px/.exec(t.font)[1]) * 0.56 }); if (k === 'createLinearGradient') return () => ({ addColorStop() {} }); if (k in t) return t[k]; return (...a) => { seen.calls++; if (k === 'save') depth++; if (k === 'restore') { depth--; if (depth < 0) throw new Error('restore without save'); } for (const v of a) if (typeof v === 'number' && !Number.isFinite(v)) throw new Error(`${String(k)} was given ${a}`); if (k === 'arc' && a[2] < 0) throw new Error('arc with a negative radius'); if (k === 'ellipse' && (a[2] < 0 || a[3] < 0)) throw new Error('ellipse with a negative radius'); if (k === 'fillText') { const z = parseFloat(/([\d.]+)px/.exec(t.font)[1]); if (seen.watch) { seen.words.push([a[0], z]); if (z < seen.small && String(a[0]).trim() && !['DNS', '?'].includes(a[0])) { seen.small = z; seen.smallText = a[0]; } } } }; }, set(t, k, v) { if (typeof v === 'number' && !Number.isFinite(v)) throw new Error(`${String(k)} set to ${v}`); t[k] = v; return true; } });
  c.getContext = () => g; return c;
}
globalThis.Path2D ??= class { moveTo() {} lineTo() {} arcTo(...a) { if (a.some(v => !Number.isFinite(v))) throw new Error('arcTo ' + a); } };
export const shelf = (m = new Map()) => ({ m, getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) });
