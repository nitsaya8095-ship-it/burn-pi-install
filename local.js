/* รุ่นไม่ต้องลงชื่อเข้าใช้: เก็บข้อมูลใน localStorage ของเครื่องนี้ โดยให้ app.js เรียกใช้แบบเดียวกับรุ่น claude.ai */
{
const KEY = 'burnpi.db', subs = new Set();
const rd = () => JSON.parse(localStorage.getItem(KEY) || '{}');
const snap = (id, d) => ({ id, exists: !!d, data: () => d, metadata: { fromCache: false } });
const tell = () => subs.forEach(f => f());
const wr = o => { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch { throw { code: 'quota_exceeded' }; } tell(); };
const db = {
  doc: p => { const id = p.split('/')[1]; return {
    get: async () => snap(id, rd()[id]),
    set: async d => { const o = rd(); o[id] = d; wr(o); },
    delete: async () => { const o = rd(); delete o[id]; wr(o); } }; },
  collection: () => ({ onSnapshot: (next, err) => { const f = () => { try { const o = rd(), docs = Object.keys(o).map(i => snap(i, o[i])); next({ docs, empty: !docs.length, metadata: { fromCache: false } }); } catch (e) { err(e); } }; subs.add(f); setTimeout(f); return () => subs.delete(f); } })
};
addEventListener('storage', e => { if (e.key === KEY) tell(); }); // เปิดหลายแท็บ
const downloads = { async save({ filename, data }) {
  const f = new File([data], filename, { type: filename.endsWith('.csv') ? 'text/csv' : 'application/json' });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [f] })) return navigator.share({ files: [f] });
  const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = filename; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 6e4);
} };
let ok = true; try { localStorage.setItem('burnpi.t', '1'); localStorage.removeItem('burnpi.t'); } catch { ok = false; }
window.BURN_LOCAL = { replaceAll: wr, standalone: !!navigator.standalone || matchMedia('(display-mode: standalone)').matches, install: null };
window.claude = { use: async n => n === 'db' && ok ? db : n === 'downloads' ? downloads : null };
addEventListener('beforeinstallprompt', e => { e.preventDefault(); BURN_LOCAL.install = e; });
navigator.storage?.persist?.().catch(() => {});
if ('serviceWorker' in navigator && location.protocol === 'https:' || location.hostname === '127.0.0.1') navigator.serviceWorker?.register('sw.js').catch(() => {});
}
