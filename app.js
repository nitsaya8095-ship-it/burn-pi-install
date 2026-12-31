{
const $ = i => document.getElementById(i), app = $('app');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clone = o => JSON.parse(JSON.stringify(o)), uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const pad = n => String(n).padStart(2, '0'), day = (d = new Date()) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const dtl = t => { if (!t) return ''; const d = new Date(t); return day(d) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes()); };
const LV = ['ยังไม่ประเมิน', 'ไม่พบปัจจัยเสี่ยง', 'มีปัจจัยเสี่ยง', 'ผิวหนังผิดปกติ', 'มีแผลกดทับ'];
const COL = { ok: '#2f8f9d', red: '#f08a68', pi: '#c8321a', iad: '#d9a02b', cov: '#6d7f83' };
const NAMES = 'มะลิ กุหลาบ จำปี บัวหลวง ชบา ดาวเรือง ลีลาวดี พุดซ้อน แก้วเจ้าจอม ราชาวดี การเวก ทานตะวัน กล้วยไม้ เฟื่องฟ้า พวงคราม บานชื่น ปีบทอง กันเกรา สารภี พิกุล จันทน์กะพ้อ อินทนิล นนทรี ตะแบก ชมพูพันธุ์ทิพย์ พวงแสด บุหงา ลำดวน กระดังงา โมก สร้อยทอง รสสุคนธ์ เล็บมือนาง ประดู่ ราชพฤกษ์'.split(' ');
let P = [], db = null, mode = 'load', stale = false, dl = null;
let S = { v: 'list', id: null, aid: null, d: null, sites: [], applied: false, tab: 'focus', to: 'แพทย์', q: '', flt: 'active', open: null, arm: null };
let me = {}; try { me = JSON.parse(localStorage.getItem('burnpi.me') || '{}'); } catch {}
const mem = {}, LOCAL = window.BURN_LOCAL || null; // LOCAL = รุ่นไม่ต้องลงชื่อเข้าใช้
let pend = null;

// ---------- ที่เก็บข้อมูล ----------
const keep = () => { try { sessionStorage.setItem('burnpi.s', JSON.stringify(S)); } catch {} };
const sortP = l => l.filter(p => p && p.alias).map(p => ({ ...p, as: p.as || [], events: p.events || [], turns: p.turns || [], prior: p.prior || [] }));
async function put(p) { p = clone(p); if (db) await db.doc('patients/' + p.id).set(p); else mem[p.id] = p; P = P.filter(x => x.id !== p.id).concat(p); }
async function mutate(id, fn) { // อ่านฉบับล่าสุดก่อนเขียน เพื่อไม่ทับข้อมูลจากเครื่องอื่น
  let cur;
  if (db) { const s = await db.doc('patients/' + id).get(); if (!s.exists) throw Error('ไม่พบผู้ป่วยรายนี้แล้ว'); cur = clone(s.data()); } else cur = clone(mem[id]);
  await put(fn(sortP([cur])[0]));
}
async function drop(id) { if (db) await db.doc('patients/' + id).delete(); delete mem[id]; P = P.filter(p => p.id !== id); }
let busy = false;
async function run(fn, ok) {
  if (busy) return; busy = true;
  try { await fn(); if (ok) toast(ok); keep(); } catch (e) { toast('บันทึกไม่สำเร็จ ข้อมูลที่กรอกยังอยู่ กรุณาลองอีกครั้ง' + (e && e.code === 'quota_exceeded' ? ' (พื้นที่เก็บเต็ม)' : e && e.code === 'invalid_argument' ? ' (บัญชีนี้อาจไม่มีสิทธิ์แก้ไข)' : '')); console.error(e); }
  busy = false; render();
}
let tt; const toast = m => { $('toast').textContent = m; clearTimeout(tt); tt = setTimeout(() => $('toast').textContent = '', 4500); };
const cur = () => P.find(p => p.id === S.id), curA = () => (cur()?.as || []).find(a => a.id === S.aid), prevA = (p, a) => [...p.as].filter(x => x.id !== a.id && x.at < (a.at || Date.now())).pop();
const go = (v, o = {}) => { S = { ...S, v, open: null, arm: null, ...o }; keep(); render(); scrollTo(0, 0); };

// ---------- ชิ้นส่วนหน้าจอ ----------
const get = (o, k) => k.split('.').reduce((x, y) => x?.[y], o);
const setp = (o, k, v) => { const a = k.split('.'), l = a.pop(); let x = o; for (const y of a) x = x[y] ??= {}; x[l] = v; };
const inp = (k, l, x = '') => `<label class="f">${l}<input id="i-${k}" data-m="${k}" value="${esc(get(S.d, k))}" ${x}></label>`;
const numI = (k, l, x = '') => inp(k, l, 'type="number" inputmode="decimal" step="any" min="0" ' + x);
const chk = (k, l, x = '') => `<label class="c"><input type="checkbox" id="i-${k}" data-m="${k}" ${get(S.d, k) ? 'checked' : ''} ${x}><span>${l}</span></label>`;
const sel = (k, l, os, e = 'เลือก') => `<label class="f">${l}<select id="i-${k}" data-m="${k}"><option value="">${e}</option>${os.map(o => { const [v, t] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(v)}" ${String(get(S.d, k) ?? '') === String(v) ? 'selected' : ''}>${esc(t)}</option>`; }).join('')}</select></label>`;
const area = (k, l, r = 2) => `<label class="f">${l}<textarea id="i-${k}" data-m="${k}" rows="${r}">${esc(get(S.d, k))}</textarea></label>`;
const b = (a, t, c = '', x = '') => `<button type="button" class="${c}" data-a="${a}" ${x}>${t}</button>`;
const tag = l => `<span class="tag l${l}">${LV[l]}</span>`;
const arm = (k, t, sure) => S.arm === k ? b(k, sure, 'warn') + b('disarm', 'ยกเลิก') : b('arm', t, 'warn', `data-k="${k}"`);
const rel = t => { const m = Math.round((t - Date.now()) / 6e4), a = Math.abs(m), s = a >= 60 ? Math.floor(a / 60) + ' ชม.' + (a % 60 ? ' ' + a % 60 + ' นาที' : '') : a + ' นาที'; return m < 0 ? `<span class="hot">เลยเวลา ${s}</span>` : 'อีก ' + s; };
const body = (sk = {}, act = true) => {
  const fig = x => `<g transform="translate(${x - 100} 0)" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke="light-dark(#e2b79c,#8a6350)"><path d="M69 103Q56 135 54 162L49 208" stroke-width="17"/><path d="M131 103Q144 135 146 162L151 208" stroke-width="17"/><path d="M85 235L83 315L82 405" stroke-width="25"/><path d="M115 235L117 315L118 405" stroke-width="25"/><path d="M82 412L78 422M118 412L122 422" stroke-width="18"/><path d="M100 62V90" stroke-width="20"/><path d="M76 98Q100 86 124 98Q128 150 122 178Q132 205 126 232H74Q68 205 78 178Q72 150 76 98Z" fill="light-dark(#e2b79c,#8a6350)" stroke-width="13"/><ellipse cx="100" cy="40" rx="22" ry="27" fill="light-dark(#e2b79c,#8a6350)" stroke="none"/></g>`;
  return `<svg viewBox="0 0 400 462" role="group" aria-label="แผนภาพจุดเสี่ยงบนร่างกาย">${fig(100)}${fig(300)}<g fill="var(--ink)" font-size="15" text-anchor="middle"><text x="100" y="452">ด้านหน้า</text><text x="300" y="452">ด้านหลัง</text></g>${SITES.filter(s => s[2]).map(([id, n, x, y]) => { const k = sk[id]?.k, on = act && S.sites.includes(id); return `<g class="dot" ${act ? `data-a="site" data-k="${id}" id="s-${id}" role="button" tabindex="0" aria-pressed="${on}"` : ''} aria-label="${n}: ${k ? SKIN.find(z => z[0] === k)[1] : 'ยังไม่ประเมิน'}"><circle cx="${x}" cy="${y}" r="${y < 80 ? 9 : 14}" fill="transparent"/><circle class="v" cx="${x}" cy="${y}" r="${on ? 9 : 6.5}" fill="${k ? COL[k] : '#fff'}" ${k ? '' : 'style="stroke:#11163f"'}/>${on ? `<circle cx="${x}" cy="${y}" r="13" fill="none" stroke="var(--ink)" stroke-width="2"/>` : ''}</g>`; }).join('')}</svg>`;
};

// ---------- หน้ารายชื่อ ----------
function vList() {
  const act = P.filter(p => !p.out), q = S.q.trim();
  let l = P.filter(p => S.flt === 'all' || (S.flt === 'out' ? p.out : !p.out)).filter(p => !q || (p.alias + ' ' + (p.bed || '')).includes(q)).map(p => ({ p, d: due(p) }));
  const next = x => x.p.out ? 9e15 : Math.min(x.d.turn || 9e15, x.d.re || 0);
  l.sort((a, z) => next(a) - next(z));
  if (!P.length) return `<div class="sheet empty"><div><h2>เริ่มจากเพิ่มผู้ป่วยคนแรก</h2><p style="margin:10px 0 18px">ใช้ชื่อสมมติเท่านั้น ระบบสุ่มชื่อดอกไม้ให้ได้ เก็บได้ ${MAXP} คน และเก็บการประเมิน ${MAXA} ครั้งล่าสุดของแต่ละคน</p><div class="row">${b('newp', 'เพิ่มผู้ป่วย', 'pri')}${b('sample', 'ลองด้วยผู้ป่วยตัวอย่าง 3 คน')}</div></div>${body({ sac: { k: 'pi' }, heelL: { k: 'red' }, heelR: { k: 'ok' }, scapL: { k: 'cov' }, hipR: { k: 'ok' } }, false)}</div>` + refs();
  return `<div class="sheet"><div class="row sp"><div class="row" style="flex:1 1 300px"><input id="q" data-q="1" placeholder="ค้นหาชื่อสมมติหรือเตียง" aria-label="ค้นหา" value="${esc(S.q)}" style="max-width:260px">${[['active', 'กำลังดูแล'], ['out', 'จำหน่าย/ย้าย'], ['all', 'ทั้งหมด']].map(([k, t]) => b('flt', t, '', `data-k="${k}" aria-pressed="${S.flt === k}"`)).join('')}</div>${b('newp', 'เพิ่มผู้ป่วย', 'pri')}</div>
  <p class="mut" style="margin:10px 0">เรียงตามกำหนดที่ใกล้ที่สุด ใช้พื้นที่ ${P.length} จาก ${MAXP} คน</p></div>
  ${l.map(({ p, d }) => `<div class="p"><div><h3>${b('open', esc(p.alias) + (p.bed ? ' <span class="mut">เตียง ' + esc(p.bed) + '</span>' : ''), '', `data-k="${p.id}"`)}</h3><p class="mut">${esc(burnText(p))}${p.sample ? ' (ตัวอย่าง)' : ''}</p></div>
  <div>${tag(d.c ? d.c.level : 0)}${p.out ? ` <span class="mut">${p.out.type} ${fdate(p.out.at + 'T12:00')}</span>` : `<p class="mut" style="margin-top:4px">${d.c ? d.c.pi.length || d.c.red.length || d.c.iad.length ? [...d.c.pi, ...d.c.red, ...d.c.iad].map(siteName).join(', ') : d.c.factors.length + ' ปัจจัยเสี่ยง' : 'รอการประเมินครั้งแรก'}${d.a && !evDone(d.a) ? ' · รอผลลัพธ์ (E)' : ''}</p>`}</div>
  <div class="mut">${p.out || !d.a ? '' : `${d.turn ? `พลิกตัว ${rel(d.turn)} <br>` : ''}ประเมินซ้ำ ${rel(d.re)}`}</div>
  <div class="row" style="justify-content:flex-end">${p.out ? "" : (d.turn ? b('turn', 'พลิกตัว', '', `data-k="${p.id}"`) : '') + b('assess', 'ประเมิน', 'pri', `data-k="${p.id}"`)}</div>${S.open === 'turn' + p.id ? turnBox(p) : ''}</div>`).join('') || '<p>ไม่พบผู้ป่วยตามเงื่อนไขนี้</p>'}
  <section><h2>ข้อมูลสำหรับวิเคราะห์</h2><p class="mut">หนึ่งแถวต่อการประเมินหนึ่งครั้ง ใช้ชื่อสมมติ เปิดใน Excel ได้</p><div class="row" style="margin-top:10px">${dl ? b('csv', 'ดาวน์โหลด CSV') : ''}${b('tsv', 'คัดลอกตาราง')}${P.some(p => p.sample) ? arm('delsample', 'ลบผู้ป่วยตัวอย่าง', 'ยืนยันลบตัวอย่าง') : ''}</div></section>` + refs();
}
const turnBox = p => `<div class="note" style="grid-column:1/-1"><b>พลิกตัว ${esc(p.alias)} ตอนนี้ เป็นท่า</b><div class="chips" style="margin-top:8px">${POS.map((t, i) => b('doturn', t, '', `data-k="${p.id}" data-i="${i}"`)).join('')}</div></div>`;
const lastBk = () => { try { return +localStorage.getItem('burnpi.bk') || 0; } catch { return 0; } };
const localBox = () => { if (!LOCAL) return ''; const t = lastBk(), old = P.length && Date.now() - t > 7 * 864e5; return `<section><h2>ข้อมูลเก็บในเครื่องนี้เท่านั้น</h2><p>ไม่ส่งไปที่อื่น และจะหายถ้าล้างข้อมูลเบราว์เซอร์ ลบแอป หรือเครื่องหาย จึงควรสำรองเป็นประจำ</p><p class="${old ? 'hot' : 'mut'}" style="margin-top:6px">${t ? 'สำรองล่าสุด ' + fdt(t) : 'ยังไม่เคยสำรองข้อมูล'}</p>
  <div class="row" style="margin-top:10px">${P.length ? b('backup', 'สำรองข้อมูล', old ? 'pri' : '') : ''}<label class="btn" tabindex="0" id="rst">กู้คืนจากไฟล์<input type="file" id="rstf" data-restore="1" accept=".json,application/json" hidden></label></div>
  ${pend ? `<div class="note" style="margin-top:12px"><b>ไฟล์นี้มีผู้ป่วย ${pend.length} คน</b><p>${pend.filter(x => P.some(p => p.id === x.id)).length} คนมีอยู่ในเครื่องแล้ว ข้อมูลในเครื่องของคนเหล่านี้จะถูกแทนที่ด้วยข้อมูลจากไฟล์ คนอื่นในเครื่องไม่เปลี่ยน</p><div class="row" style="margin-top:8px">${b('dorestore', 'ยืนยันกู้คืน', 'pri')}${b('norestore', 'ยกเลิก')}</div></div>` : ''}</section>
  ${LOCAL.standalone ? '' : `<section><h2>ติดตั้งบนโทรศัพท์</h2>${LOCAL.install ? b('install', 'ติดตั้งบนเครื่องนี้', 'pri') : ''}<p style="margin-top:8px">Android (Chrome): เมนู ⋮ แล้วเลือก “เพิ่มลงในหน้าจอหลัก” หรือ “ติดตั้งแอป”</p><p>iPhone (Safari): ปุ่มแชร์ แล้วเลือก “เพิ่มไปยังหน้าจอโฮม”</p><p class="mut" style="margin-top:6px">บน iPhone ให้ติดตั้งก่อนเริ่มบันทึก เพราะข้อมูลใน Safari กับในแอปที่ติดตั้งแยกกัน</p></section>`}`; };
// ตรวจไฟล์สำรองก่อนใช้ รับเฉพาะโครงสร้างที่แอปรู้จัก
function readBackup(t) {
  const j = JSON.parse(t); if (j.app !== 'burn-pi' || !Array.isArray(j.patients) || !j.patients.length || j.patients.length > MAXP) throw 0;
  const id = v => { if (!/^[\w-]{1,60}$/.test(v)) throw 0; }, at = v => { if (!Number.isFinite(v)) throw 0; }, site = v => { if (!SITES.some(s => s[0] === v)) throw 0; };
  for (const p of j.patients) {
    id(p.id); if (typeof p.alias !== 'string' || !p.alias) throw 0;
    for (const k of ['as', 'events', 'turns', 'prior']) if (!Array.isArray(p[k] ??= [])) throw 0;
    p.as.forEach(a => { id(a.id); at(a.at); Object.keys(a.skin || {}).forEach(site); }); p.as = p.as.slice(-MAXA);
    p.events.forEach(e => { site(e.site); at(e.at); }); p.turns.forEach(e => at(e.at)); p.prior.forEach(x => site(x.site));
    if (p.out && !(['จำหน่าย', 'ย้าย'].includes(p.out.type) && /^\d{4}-\d\d-\d\d$/.test(p.out.at))) throw 0;
  }
  return j.patients;
}
const refs = () => localBox() + `<section><details><summary><b>เกณฑ์ที่ใช้และแหล่งอ้างอิง</b></summary><div style="display:grid;gap:10px;margin-top:10px;max-width:72ch">
<p>ปัจจัยเสี่ยง 8 ข้อ เกณฑ์โภชนาการ รอบพลิกตัว และการดูแลที่ไม่มีป้ายกำกับ มาจากแนวปฏิบัติเพื่อป้องกันการเกิดแผลกดทับ (Siriraj Concurrent Trigger Tool, Update 1 มิถุนายน 2565)</p>
<p>รอบพลิกตัว: low air loss, Viscoelastic, High resilience ทุก 4 ชม.; Polyurethane foam หนา ≥ 15 ซม. ทุก 3 ชม.; หนา < 15 ซม. หรือที่นอนลม ทุก 2 ชม.; MAP < 60, on Dopamine/Norepinephrine หรือภายใน 36 ชม. หลังหยุดยา ทุก 2 ชม.; พบรอยแดง เร็วกว่าทุก 2 ชม.</p>
<p>รายการที่มีป้าย “แผลไหม้/HBO” เป็นข้อเสนอเพิ่มเติมนอกแนวปฏิบัติ และไม่เปลี่ยนรอบพลิกตัว ควรให้หน่วยงานทบทวนก่อนใช้จริง อ้างอิงแนวคิดจาก <a href="https://pubmed.ncbi.nlm.nih.gov/33963756/">การใช้ pressure mapping ในหอผู้ป่วยหนักแผลไหม้</a>, <a href="https://www.hopkinsmedicine.org/-/media/nursing/documents/cni-documents/2024-shine-podium-pdfs/o_024_decreasing-medical-device-related-pressure-injuries-on-the-burn-unit.pdf">การลดแผลกดทับจากอุปกรณ์ในหอผู้ป่วยแผลไหม้</a> และ <a href="https://uihc.org/health-topics/fire-safety-hyperbaric-oxygen-therapy">ความปลอดภัยด้านอัคคีภัยใน HBO</a></p>
<p>รูปแบบบันทึกอ้างอิง <a href="https://www2.si.mahidol.ac.th/division/nursing/sins/download/meeting/focuscharting-meeting_2555_03.pdf">Focus Charting ฝ่ายการพยาบาล รพ.ศิริราช</a> และ <a href="https://medinfo.psu.ac.th/nurse/form_nites/ISBAR.pdf">ISBAR</a></p><p>แอปช่วยเตือนและเรียบเรียง ไม่ใช้แทนการตัดสินใจทางคลินิก พยาบาลต้องตรวจทานข้อความก่อนใช้ทุกครั้ง</p></div></details></section>`;

// ---------- หน้าข้อมูลผู้ป่วย ----------
const DX = ['Flame burn', 'Scald burn', 'Contact burn', 'Electrical burn', 'Chemical burn', 'Radiation burn', 'Friction burn', 'Blast injury', 'Inhalation injury', 'SJS/TEN'];
// ระเบียนเดิมเก็บเป็นข้อความเดียว (dx) จึงแยกกลับเป็นตัวเลือกก่อนแก้ไข
const splitDx = d => { if (d.dxs) return; const l = (d.dx || '').split(',').map(x => x.trim()).filter(Boolean), m = x => DX.find(o => o.toLowerCase() === x.toLowerCase()); d.dxs = DX.filter(o => l.some(x => m(x) === o)); d.dxo = l.filter(x => !m(x)).join(', '); };
function vPform() {
  splitDx(S.d);
  const d = S.d, isNew = !P.some(p => p.id === d.id);
  return `<div class="sheet">${b('back', 'กลับ', 'link')}<h2>${isNew ? 'เพิ่มผู้ป่วย' : 'แก้ไขข้อมูลผู้ป่วย'}</h2><p class="mut" style="margin:6px 0 14px">ห้ามใส่ชื่อจริง HN AN หรือเลขบัตรประชาชน</p>
  <div class="g" style="align-items:end">${inp('alias', 'ชื่อสมมติ (จำเป็น)', 'maxlength="40" autocomplete="off"')}${b('rand', 'สุ่มชื่อให้')}${inp('bed', 'เตียง', 'maxlength="12"')}${sel('sex', 'เพศ', ['ชาย', 'หญิง'], 'ไม่ระบุ')}${numI('age', 'อายุ (ปี)')}</div>
  </div><section><h2>แผลไหม้</h2><h3>การวินิจฉัย/สาเหตุ</h3><p class="mut">เลือกได้มากกว่าหนึ่งข้อ</p><div class="dxs">${subs('dxs', DX)}</div><div style="margin-bottom:16px">${inp('dxo', 'อื่น ๆ (ระบุ)', 'maxlength="80"')}</div><div class="g">${numI('tbsa', '% TBSA', 'max="100"')}${sel('depth', 'ความลึก', ['superficial partial thickness', 'deep partial thickness', 'full thickness', 'mixed partial and full thickness'], 'ไม่ระบุ')}${inp('area', 'บริเวณแผลไหม้')}</div></section>
  <section><h2>วันที่ admit</h2><div class="g">${inp('admit', 'วันที่ admit', 'type="date"')}${inp('wardIn', 'วันที่รับไว้ในหอผู้ป่วย', 'type="date"')}${sel('src', 'ประเภทการรับ', ['Admit', 'รับย้าย'])}${numI('wt', 'น้ำหนักก่อนบวม (กก.)')}${numI('ht', 'ส่วนสูง (ซม.)')}</div><p class="mut" style="margin:8px 0">ใช้น้ำหนักก่อนได้รับสารน้ำ เพื่อไม่ให้ BMI สูงเกินจริงจากการบวม</p>${inp('ud', 'โรคประจำตัว/ข้อมูลสำคัญ')}</section>
  <section><h2>แผลกดทับก่อนรับไว้</h2>${(d.prior || []).map((x, i) => `<div class="g" style="align-items:end;margin-bottom:10px">${sel('prior.' + i + '.site', 'ตำแหน่ง', SITES.map(s => [s[0], s[1]]))}${sel('prior.' + i + '.stage', 'ระดับ', STAGES)}${b('delprior', 'ลบ', 'warn', `data-i="${i}"`)}</div>`).join('') || '<p style="margin-bottom:10px">ไม่มี</p>'}${b('addprior', 'เพิ่มตำแหน่ง')}<p class="mut" style="margin-top:8px">ตำแหน่งในรายการนี้จะไม่ถูกนับเป็นแผลเกิดใหม่ในโรงพยาบาล</p></section>
  <div class="bar"><div class="w"><b>${esc(d.alias || 'ผู้ป่วยใหม่')}</b>${b('savep', 'บันทึกข้อมูลผู้ป่วย')}</div></div>`;
}

function vPatient() {
  const p = cur(); if (!p) return go('list');
  const d = due(p), c = d.c, as = [...p.as].reverse();
  const cell = (on, cl = 'x', t = '●') => `<td class="${on ? cl : ''}">${on ? t : ''}</td>`;
  const M = as.map(a => ({ a, c: compute(a, p) }));
  return `<div class="sheet">${b('list', 'รายชื่อผู้ป่วย', 'link')}<div class="row sp"><div><h2>${esc(p.alias)}${p.bed ? ' เตียง ' + esc(p.bed) : ''} ${tag(c ? c.level : 0)}</h2><p class="mut">${esc([burnText(p), p.sex, p.age && p.age + ' ปี', bmiOf(p) && 'BMI ' + bmiOf(p), !p.out && dayText(p, Date.now())].filter(Boolean).join(' · '))}${p.sample ? ' (ข้อมูลตัวอย่าง)' : ''}</p></div>
  <div class="row">${p.out ? b('reopen', 'รับกลับมาดูแล') : b('assess', 'ประเมินครั้งใหม่', 'pri', `data-k="${p.id}"`) + b('turn', 'บันทึกพลิกตัว', '', `data-k="${p.id}"`)}${b('editp', 'แก้ข้อมูล')}</div></div>
  ${S.open === 'turn' + p.id ? '<div style="margin-top:12px">' + turnBox(p) + '</div>' : ''}
  ${c && !p.out ? `<div class="note" style="margin:16px 0"><div class="g">${c.turn ? `<div><span class="mut">พลิกตัวครั้งถัดไป</span><h3>${ftime(d.turn)}</h3>${rel(d.turn)}<p class="mut">ทุก ${c.turn} ชม. (${esc(c.why)})</p></div>` : ''}<div><span class="mut">ประเมินปัจจัยเสี่ยงซ้ำ</span><h3>${ftime(d.re)}</h3>${rel(d.re)}<p class="mut">ทุก 8 ชม.</p></div><div><span class="mut">ท่าล่าสุด</span><h3>${esc(d.pos || 'ยังไม่บันทึก')}</h3></div></div>${c.alerts.length ? `<ul class="hot">${c.alerts.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}</div>` : ''}
  </div><section><h2>การประเมิน ${p.as.length} ครั้งล่าสุด</h2>${!M.length ? '<p>ยังไม่มีการประเมิน</p>' : `<p class="mut">แตะวันที่เพื่อเปิด Focus note และ ISBAR เมื่อครบ ${MAXA} ครั้ง ครั้งที่เก่าที่สุดจะถูกลบเมื่อบันทึกครั้งใหม่</p><div class="scroll" style="margin-top:10px"><table><thead><tr><th class="name">วันที่ประเมิน</th>${M.map(({ a }) => `<th>${b('doc', new Date(a.at).toLocaleDateString('th-TH', { day: 'numeric', month: 'short' }) + '<br>' + ftime(a.at), '', `data-k="${a.id}"`)}</th>`).join('')}</tr></thead><tbody>
  ${[['อุปกรณ์ช่วยหายใจ/O2', 'resp'], ['อุปกรณ์อื่น', 'dev'], ['จำกัดการเคลื่อนไหว', 'immobile'], ['ความรู้สึกตัวเปลี่ยน', 'loc'], ['กลั้นขับถ่ายไม่ได้/เปียกชื้น', 'incont'], ['อุจจาระ ≥ 3 ครั้ง/วัน', 'stool'], ['MAP < 60', 'map'], ['Dopamine/Norepinephrine', 'vaso']].map(([t, k]) => `<tr><th class="name">${t}</th>${M.map(m => cell(m.c.f[k])).join('')}</tr>`).join('')}
  <tr><th class="name">เสี่ยงทุพโภชนาการ</th>${M.map(m => cell(m.c.nutRisk)).join('')}</tr><tr><th class="name">รอยแดง/ผิวหนังจากความชื้น</th>${M.map(m => cell(m.c.red.length + m.c.iad.length, 'y', [...m.c.red, ...m.c.iad].map(siteName).join('<br>'))).join('')}</tr>
  <tr><th class="name">แผลกดทับ</th>${M.map(m => cell(m.c.pi.length, 'z', m.c.pi.map(s => siteName(s) + ' ' + esc(m.a.skin[s].stage || '')).join('<br>'))).join('')}</tr><tr><th class="name">รอบพลิกตัว</th>${M.map(m => `<td>${m.c.turn ? m.c.turn + ' ชม.' : '-'}</td>`).join('')}</tr><tr><th class="name">ผลลัพธ์ (E)</th>${M.map(m => `<td>${evDone(m.a) ? 'บันทึกแล้ว' : '<span class="hot">รอ</span>'}</td>`).join('')}</tr></tbody></table></div>`}</section>
  <section><h2>แผลกดทับเกิดใหม่ในโรงพยาบาล</h2>${p.events.length ? `<ul>${p.events.map(e => `<li>${siteName(e.site)} พบ ${fdt(e.at)} ${esc(e.stage)}${e.last && e.last !== e.stage ? ' ล่าสุด ' + esc(e.last) : ''}</li>`).join('')}</ul>` : '<p>ไม่มี</p>'}<p class="mut">รายการนี้คงอยู่ แม้การประเมินครั้งที่พบจะพ้น ${MAXA} ครั้งล่าสุดแล้ว</p></section>
  ${p.turns.length ? `<section><h2>การพลิกตัวล่าสุด</h2><ul>${[...p.turns].reverse().slice(0, 12).map(t => `<li>${fdt(t.at)} ${esc(t.pos)}${t.by ? ' โดย ' + esc(t.by) : ''}</li>`).join('')}</ul></section>` : ''}
  <section><h2>สรุปเมื่อจำหน่ายหรือย้าย</h2>${p.out ? `<dl><dt>วันที่</dt><dd>${fdate(p.out.at + 'T12:00')}</dd><dt>ประเภท</dt><dd>${esc(p.out.type)} ${esc(p.out.to)}</dd><dt>แผลกดทับใหม่</dt><dd>${p.events.length ? 'มี ' + p.events.map(e => siteName(e.site) + ' ' + esc(e.last)).join(', ') : 'ไม่มี'}</dd></dl>` : S.open === 'out' ? `<div class="g" style="align-items:end">${inp('at', 'วันที่', 'type="date"')}${sel('type', 'ประเภท', ['จำหน่าย', 'ย้าย'])}${inp('to', 'ย้ายไป')}${b('saveout', 'บันทึกสรุป', 'pri')}</div>` : b('out', 'จำหน่าย/ย้าย')}<div class="row" style="margin-top:14px">${arm('delp', 'ลบผู้ป่วยรายนี้', 'ยืนยันลบถาวร กู้คืนไม่ได้')}</div></section>`;
}

// ---------- แบบประเมิน ----------
const ctx = () => ({ ...S.d, at: S.d.when ? new Date(S.d.when).getTime() : S.d.at || Date.now() });
const IADS = ['peri', 'sac', 'ischL', 'ischR'];
const siteEd = () => { // เลือกได้หลายตำแหน่ง ผลตรวจใส่ให้ทุกตำแหน่งที่เลือก ส่วนระดับและขนาดแผลแยกรายตำแหน่ง
  const l = S.sites, sk = S.d.skin || {}, all = k => l.every(x => sk[x]?.k === k), pi = SITES.map(x => x[0]).filter(x => sk[x]?.k === 'pi');
  const top = !l.length ? '<p>แตะจุดบนแผนภาพหรือชื่อตำแหน่ง เลือกได้มากกว่า 1 ตำแหน่ง แล้วเลือกผลตรวจ</p>' : `<h3>เลือกแล้ว ${l.length} ตำแหน่ง</h3><p>${l.map(siteName).join(', ')}</p>
  <div class="chips" style="margin:10px 0">${SKIN.filter(k => k[0] !== 'iad' || l.every(x => IADS.includes(x))).map(([k, t]) => b('skin', t, '', `data-k="${k}" aria-pressed="${all(k)}"`)).join('')}</div>
  ${S.applied ? '<p class="mut">ใส่ผลตรวจแล้ว แตะตำแหน่งอื่นเพื่อเริ่มเลือกชุดใหม่</p>' : '<p class="mut">แตะเพิ่มเพื่อเลือกหลายตำแหน่ง แตะซ้ำเพื่อเอาออก</p>'}
  ${all('red') ? '<p class="mut">Blanching test: กดรอยแดงแล้วปล่อย ถ้าไม่จาง ให้เลือก “แผลกดทับ”</p>' : ''}
  ${l.filter(x => sk[x]?.k).length ? `<details ${S.det ? 'open' : ''} data-det="1"><summary>รายละเอียดเพิ่มเติมรายตำแหน่ง</summary>${l.filter(x => sk[x]?.k).map(x => inp('skin.' + x + '.note', siteName(x))).join('')}</details>` : ''}
  <div class="row" style="column-gap:18px">${b('unsel', 'ยกเลิกการเลือก', 'link')}${l.some(x => sk[x]) ? b('skin', 'ล้างผลตรวจที่เลือก', 'link', 'data-k=""') : ''}</div>`;
  return `<div class="note">${top}</div>${sk.odev?.k ? inp('skin.odev.where', 'ใต้อุปกรณ์การแพทย์อื่น: ระบุตำแหน่งและอุปกรณ์') : ''}${pi.length ? `<div class="note"><h3>ระดับและขนาดแผลกดทับ</h3>${pi.map(x => `<div style="margin-top:10px"><b>${siteName(x)}</b><div class="g pi">${sel('skin.' + x + '.stage', 'ระดับ', STAGES)}${numI('skin.' + x + '.w', 'กว้าง (ซม.)')}${numI('skin.' + x + '.l', 'ยาว (ซม.)')}</div></div>`).join('')}</div>` : ''}`;
};
const evBox = c => `<div class="g2">${EVALS.map((t, i) => `<label class="c"><input type="checkbox" id="ev${i}" data-ev="${t}" ${(S.d.ev?.list || []).includes(t) ? 'checked' : ''}><span>${t}</span></label>`).join('')}</div>${area('ev.note', 'ผลลัพธ์อื่น')}${c.iad.length ? inp('ev.moist', 'ผลลัพธ์เรื่องผิวหนังจากความชื้น') : ''}${c.nutRisk ? inp('ev.nut', 'ผลลัพธ์เรื่องโภชนาการ เช่น ทีมรับทราบ นัดประเมินวันที่') : ''}`;
const barTxt = c => `<div><b>${LV[c.level]}${c.turn ? ', พลิกตัวทุก ' + c.turn + ' ชม.' : ''}</b><span>${esc(c.turn ? c.why : c.risk ? c.factors.length + ' ปัจจัยเสี่ยง' : 'ดูแลตามมาตรฐาน ประเมินซ้ำใน 8 ชม.')}</span></div>`;
const actBox = c => {
  const G = { gen: 'การดูแลมาตรฐาน', skin: 'เมื่อพบรอยแดงหรือแผลกดทับ', dev: 'อุปกรณ์การแพทย์', mob: 'การเคลื่อนไหวและการจัดท่า', moist: 'การขับถ่ายและความชื้น', nut: 'โภชนาการ', burn: 'แผลไหม้/HBO' };
  return `${c.alerts.length ? `<div class="note"><ul class="hot" style="margin:0">${c.alerts.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}` + Object.keys(G).map(g => { const l = c.actions.filter(x => x.g === g).sort((x, y) => y.rec - x.rec); return l.length ? `<h3 style="margin-top:14px">${G[g]}${g === 'burn' ? ' <span class="src">เพิ่มเติมนอกแนวปฏิบัติ</span>' : ''}</h3><div class="g2">${l.map(x => chk('did.' + x.id, esc(x.t) + (x.rec ? ' <span class="tag l2 rec">แนะนำ</span>' : ''))).join('')}</div>` : ''; }).join('');
};
const nutBox = c => `<div class="g2">${NUT.map(([k, t]) => k === 'bmi' && c.bmi != null ? `<div class="c"><span>${c.nut.bmi ? '●' : '○'} BMI ${c.bmi} kg/m² ${c.nut.bmi ? 'เข้าเกณฑ์เสี่ยง' : 'ไม่เข้าเกณฑ์เสี่ยง'}</span></div>` : chk('nut.' + k, esc(t))).join('')}</div>`;
// ตัวเลือกย่อย เลือกได้หลายข้อ แสดงเสมอ และติ๊กปัจจัยเสี่ยงหลักให้เอง
const subs = (f, l) => `<div class="subs">${l.map(r => `<label class="c"><input type="checkbox" id="${f}-${l.indexOf(r)}" data-sub="${f}" value="${r}" ${(S.d[f] || []).includes(r) ? 'checked' : ''}><span>${r}</span></label>`).join('')}</div>`;
function vForm() {
  const p = cur(); if (!p) return go('list');
  const d = S.d, a = ctx(), c = compute(a, p), pv = prevA(p, a), isNew = !p.as.some(x => x.id === d.id);
  const det = { immobile: 'รายละเอียด เช่น ช่วยพลิกตัวเองไม่ได้', loc: 'รายละเอียด เช่น ซึมลง E3VTM5', incont: 'รายละเอียด', stool: 'จำนวนและลักษณะ เช่น 5 ครั้ง เหลวเป็นน้ำ', vaso: 'ชื่อยาและขนาด' };
  return `<div class="sheet">${b('back', 'กลับโดยไม่บันทึก', 'link')}<div class="row sp"><h2>${isNew ? 'ประเมิน' : 'แก้ไขการประเมิน'} ${esc(p.alias)}${p.bed ? ' เตียง ' + esc(p.bed) : ''}</h2>${pv && isNew ? b('copyprev', 'ใช้ปัจจัยเสี่ยงและที่นอนจากครั้งก่อน') : ''}</div>
  ${isNew && p.as.length >= MAXA ? `<p class="note" style="margin-top:12px">มีครบ ${MAXA} ครั้งแล้ว เมื่อบันทึก ครั้งเก่าที่สุด (${fdt(p.as[0].at)}) จะถูกลบ</p>` : ''}
  </div><section><h2>ปัจจัยเสี่ยง</h2><div class="g2">${FACTORS.map(([k, t]) => `<div>${k === 'map' && c.map != null ? `<div class="c"><span>${c.f.map ? '●' : '○'} MAP ${c.map} mmHg ${c.f.map ? '(< 60 เข้าเกณฑ์เสี่ยง)' : '(ไม่เข้าเกณฑ์)'}</span></div>` : chk('f.' + k, esc(t))}
    ${k === 'resp' ? subs('resp', RESP) : k === 'dev' ? subs('devs', DEVS) + inp('devText', 'อุปกรณ์อื่น (ระบุ)') : ''}${det[k] && d.f?.[k] ? inp('fd.' + k, det[k]) : ''}
    ${k === 'vaso' && !d.f?.vaso ? inp('vasoStop', 'ถ้าเพิ่งหยุดยา ระบุเวลาที่หยุด', 'type="datetime-local"') : ''}</div>`).join('')}</div></section>
  <section class="rose"><h2>ปัจจัยเฉพาะแผลไหม้และ HBO <span class="src">เพิ่มเติมนอกแนวปฏิบัติ</span></h2><div class="g2">${BURN.map(([k, t]) => chk('burn.' + k, esc(t))).join('')}</div></section>
  <section><h2>ภาวะโภชนาการ</h2><p class="mut">ประเมินเมื่อมีปัจจัยเสี่ยงอย่างน้อย 1 ข้อ เสี่ยงเมื่อพบ 2 ข้อขึ้นไป</p><div id="nutb">${nutBox(c)}</div></section>
  <section><h2>ที่นอนและท่า</h2><div class="g">${sel('surf', 'ชนิดที่นอน', SURF.map(s => [s[0], s[1]]))}${sel('pos', 'จัดท่าในครั้งนี้', POS, 'ไม่ได้เปลี่ยนท่า')}${c.red.length ? sel('fast', 'รอบพลิกตัวเมื่อพบรอยแดง', [['1.5', 'ทุก 1.5 ชม.'], ['1', 'ทุก 1 ชม.']], 'ทุก 1.5 ชม. (ค่าเริ่มต้น)') : ''}</div></section>
  <section><h2>ผิวหนังบริเวณจุดเสี่ยง</h2><div class="map">${body(d.skin)}<div style="display:grid;gap:14px">${siteEd()}<div class="chips">${SITES.map(([id, n]) => { const k = (d.skin || {})[id]?.k; return b('site', `<span class="k" style="background:${k ? COL[k] : 'transparent'}"></span>${n}`, '', `data-k="${id}" aria-pressed="${S.sites.includes(id)}"`); }).join('')}</div>${c.todo.length ? b('restok', `อีก ${c.todo.length} จุดที่เหลือ ตรวจแล้วปกติ`) : '<p class="mut">ประเมินครบทุกจุดแล้ว</p>'}</div></div>
  <div style="margin-top:14px">${inp('subj', 'คำบอกเล่าของผู้ป่วย เช่น เจ็บก้นกบเวลานอนหงาย')}</div></section>
  <section><h2>กิจกรรมพยาบาลที่ทำแล้ว (I)</h2><p class="mut">เลือกได้ทุกหมวด ป้าย “แนะนำ” คือรายการที่ตรงกับผลประเมินครั้งนี้ ติ๊กเฉพาะที่ทำจริง รายการที่ไม่ติ๊กจะไม่ลงในบันทึก</p><div id="actb" style="margin-top:10px">${actBox(c)}</div>${area('iNote', 'กิจกรรมอื่นที่ทำ')}</section>
  <section><h2>ผลลัพธ์ (E)</h2><p class="mut">ถ้ายังประเมินผลไม่ได้ ให้เว้นไว้แล้วมาเติมในหน้า Focus note</p>${evBox(c)}</section>
  <section><h2>ผู้ประเมิน</h2><div class="g">${inp('by', 'ชื่อผู้ประเมิน')}${inp('role', 'ตำแหน่ง')}${inp('ward', 'หอผู้ป่วย')}${inp('when', 'วันเวลาที่ประเมิน (เว้นว่าง = เวลาที่กดบันทึก)', 'type="datetime-local"')}</div></section>
  <div class="bar"><div class="w"><div id="sum">${barTxt(c)}</div>${b('savea', 'บันทึก')}</div></div>`;
}

// ---------- Focus note / ISBAR ----------
const TO = ['แพทย์', 'พยาบาลออสโตมีและแผล', 'พยาบาลเวรถัดไป'];
const tkey = () => S.tab === 'focus' ? 'focus' : 'isbar' + TO.indexOf(S.to);
const autoText = (a, p) => S.tab === 'focus' ? focusText(a, p, prevA(p, a)) : isbarText(a, p, S.to);
function vDoc() {
  const p = cur(), a = curA(); if (!p || !a) return go(p ? 'patient' : 'list');
  const c = compute(a, p), g = gaps(a, p), own = a.txt?.[tkey()];
  return `<div class="sheet">${b('open', 'กลับไปหน้า ' + esc(p.alias), 'link', `data-k="${p.id}"`)}<div class="row sp"><div><h2>${esc(p.alias)} ${fdt(a.at)} ${tag(c.level)}</h2>${a.edited ? `<p class="mut">แก้ไขล่าสุด ${fdt(a.edited)}</p>` : ''}</div><div class="row">${b('edita', 'แก้ไขการประเมิน')}${arm('dela', 'ลบครั้งนี้', 'ยืนยันลบ')}</div></div>
  <div class="row" style="margin:16px 0">${b('tab', 'Focus note (A-I-E)', '', `data-k="focus" aria-pressed="${S.tab === 'focus'}"`)}${b('tab', 'ISBAR', '', `data-k="isbar" aria-pressed="${S.tab === 'isbar'}"`)}${S.tab === 'isbar' ? `<select data-to="1" id="to" aria-label="รายงานถึง" style="width:auto">${TO.map(t => `<option ${t === S.to ? 'selected' : ''}>${t}</option>`).join('')}</select>` : ''}</div>
  ${g.length ? `<div class="note" style="margin-bottom:14px"><b>ข้อมูลที่ยังขาดหรือควรตรวจ</b><p>${g.map(esc).join(', ')}</p></div>` : ''}
  <textarea id="txt" aria-label="ข้อความบันทึก" rows="${Math.min(34, (own || autoText(a, p)).split('\n').length + 8)}">${esc(own || autoText(a, p))}</textarea>
  <div class="row" style="margin-top:10px">${b('copy', 'คัดลอกข้อความ', 'pri')}${b('savetxt', 'บันทึกข้อความที่แก้')}${own ? b('resettxt', 'สร้างใหม่จากข้อมูล') : ''}${own ? '<span class="mut">ข้อความนี้แก้ด้วยมือ จะไม่เปลี่ยนตามข้อมูลที่แก้ภายหลัง</span>' : ''}</div>
  </div>${S.tab === 'focus' ? `<section><h2>เติมผลลัพธ์ (E)</h2>${evBox(c)}<div style="margin-top:12px">${b('saveev', 'บันทึกผลลัพธ์', 'pri')}</div></section>` : `<section><h2>การตอบกลับจากผู้รับรายงาน</h2><div class="g">${inp('rep.who', 'ผู้รับรายงาน')}${inp('rep.when', 'เวลาที่รายงาน (เว้นว่าง = ตอนนี้)', 'type="datetime-local"')}</div>${area('rep.order', 'คำสั่งหรือคำตอบ')}${area('rNote', 'ข้อเสนอเพิ่มเติมใน R', 1)}${chk('rep.back', 'ทวนคำสั่งซ้ำกับผู้รับรายงานแล้ว (read-back)')}${b('saverep', 'บันทึกการรายงาน', 'pri')}</section>`}`;
}

// ---------- วาดหน้าจอ ----------
function render() {
  const act = P.filter(p => !p.out), D = act.map(due), now = Date.now();
  $('kpi').innerHTML = [[act.length + '/' + MAXP, 'กำลังดูแล'], [D.filter(d => d.turn && d.turn <= now).length, 'ถึงเวลาพลิกตัว'], [D.filter(d => !d.re || d.re <= now).length, 'ถึงเวลาประเมิน'], [P.filter(p => p.events.length).length, 'เกิดแผลกดทับใหม่ (คน)']].map(([n, t]) => `<div><b>${n}</b><span>${t}</span></div>`).join('');
  if (mode === 'load') return;
  const fid = document.activeElement?.id, y = scrollY;
  const h = { list: vList, pform: vPform, patient: vPatient, form: vForm, doc: vDoc }[S.v]();
  if (typeof h !== 'string') return;
  app.innerHTML = (mode === 'mem' ? '<p class="note hot" style="margin-bottom:16px">เชื่อมต่อที่เก็บข้อมูลไม่ได้ ขณะนี้เป็นโหมดทดลอง ข้อมูลจะหายเมื่อปิดหน้านี้ ' + (LOCAL ? 'ปิดโหมดส่วนตัว หรืออนุญาตให้เว็บนี้เก็บข้อมูล' : 'เปิดหน้านี้ใน claude.ai ด้วยบัญชีของคุณเพื่อบันทึกจริง') + '</p>' : stale ? '<p class="note" style="margin-bottom:16px">ข้อมูลอาจยังไม่เป็นปัจจุบัน กำลังเชื่อมต่ออีกครั้ง</p>' : '') + h;
  scrollTo(0, y); if (fid && $(fid)) $(fid).focus({ preventScroll: true });
}
const live = () => { if (S.v !== 'form') return; const c = compute(ctx(), cur()); $('sum').innerHTML = barTxt(c); $('actb').innerHTML = actBox(c); $('nutb').innerHTML = nutBox(c); };

const csvRows = () => [['ชื่อสมมติ', 'ตัวอย่าง', 'เพศ', 'อายุ', 'การวินิจฉัย', 'TBSA', 'ความลึก', 'BMI', 'วันที่ admit', 'วันที่รับไว้ในหอผู้ป่วย', 'วันเวลาประเมิน', 'ผู้ประเมิน', ...FACTORS.map(f => f[1]), ...BURN.map(f => f[1]), 'ชนิดอุปกรณ์ช่วยหายใจ', 'ชนิดอุปกรณ์อื่น', 'MAP', 'ข้อเสี่ยงโภชนาการ', 'เสี่ยงทุพโภชนาการ', 'ที่นอน', 'รอบพลิกตัว(ชม.)', 'รอยแดงกดจาง', 'ผิวหนังจากความชื้น', 'แผลกดทับ', 'แผลเกิดใหม่', 'ประเมินไม่ได้', 'ยังไม่ประเมิน', 'กิจกรรมที่ทำ', 'ผลลัพธ์', 'แผลใหม่สะสมของผู้ป่วย', 'วันจำหน่าย/ย้าย'],
  ...P.flatMap(p => p.as.map(a => { const c = compute(a, p), n = l => l.map(siteName).join('; '); return [p.alias, p.sample ? 1 : 0, p.sex, p.age, p.dx, p.tbsa, p.depth, c.bmi, p.admit, p.wardIn, dtl(a.at).replace('T', ' '), a.by, ...FACTORS.map(f => c.f[f[0]] ? 1 : 0), ...BURN.map(f => a.burn?.[f[0]] ? 1 : 0), (a.resp || []).join('; '), devList(a), c.map, c.nutList.length, c.nutRisk ? 1 : 0, (SURF.find(s => s[0] === a.surf) || [])[1], c.turn, n(c.red), n(c.iad), c.pi.map(s => siteName(s) + ' ' + (a.skin[s].stage || '')).join('; '), n(c.newPI), n(c.cov), c.todo.length, c.actions.filter(x => a.did?.[x.id]).map(x => x.t).join('; '), [...(a.ev?.list || []), a.ev?.note].filter(Boolean).join('; '), p.events.map(e => siteName(e.site) + ' ' + e.last).join('; '), p.out?.at]; }))];
const safe = v => { v = String(v ?? ''); return /^[=+\-@]/.test(v) && isNaN(v) ? "'" + v : v; };
async function copy(t) { try { await navigator.clipboard.writeText(t); toast('คัดลอกแล้ว'); } catch { const x = $('txt'); if (x) { x.focus(); x.select(); } toast('คัดลอกอัตโนมัติไม่ได้ กด Ctrl/Cmd+C หรือกดค้างเพื่อคัดลอก'); } }
const patchA = (fn, ok) => { const pid = S.id, aid = S.aid; return run(async () => { await mutate(pid, p => { const a = p.as.find(x => x.id === aid); if (!a) throw Error('ไม่พบการประเมิน'); fn(a, p); return rebuild(p); }); S.d = clone(curA()); }, ok); };

function samples() {
  const now = Date.now(), h = n => now - n * H, d = n => day(new Date(now - n * 864e5)), by = { by: 'พยาบาลตัวอย่าง', role: 'RN', ward: 'หน่วยแผลไหม้' };
  const all = o => { const s = {}; for (const x of SITES) if (x[0] !== 'odev') s[x[0]] = { k: 'ok' }; return { ...s, ...o }; }, ok = { list: ['ไม่พบรอยแดงหรือแผลใหม่', 'ทนต่อการจัดท่าได้ดี'] };
  const mk = (p, as) => rebuild({ prior: [], events: [], turns: [], ...p, id: 'ex-' + uid(), sample: true, as: as.map((a, i) => ({ ...by, id: uid() + i, ...a })) });
  const base = { f: { resp: 1, immobile: 1 }, resp: ['ETT'], surf: 'visco', nut: { crit: 1 }, burn: { bpoint: 1, edema: 1 }, did: { d1: 1, d2: 1, m1: 1, m2: 1, m4: 1, m8: 1, m9: 1, b1: 1, b2: 1 }, ev: ok };
  return [
    mk({ alias: 'ลำดวน (ตย.)', bed: 'B1', sex: 'หญิง', age: 52, dx: 'Flame burn', tbsa: 38, depth: 'deep partial thickness', area: 'ลำตัวด้านหลังและแขนขวา', admit: d(4), wardIn: d(4), src: 'Admit', wt: 62, ht: 158 }, [
      ...[9, 8, 7, 6, 5, 4, 3, 2, 1].map(i => ({ ...clone(base), at: h(i * 8 + 1.2), pos: POS[i % 3], ...(i > 6 ? { f: { ...base.f, vaso: 1, map: 1 }, fd: { vaso: 'Norepinephrine 0.1 mcg/kg/min' } } : {}), skin: all({ scapL: { k: 'cov' }, scapR: { k: 'cov' }, spine: { k: 'cov' }, ...(i === 1 ? { sac: { k: 'red' } } : {}) }), ...(i === 1 ? { ev: { list: ['รอยแดงไม่ลดลง'] } } : {}) })),
      { ...clone(base), at: h(1.2), pos: POS[1], nut: { crit: 1, eat: 1 }, skin: all({ scapL: { k: 'cov' }, scapR: { k: 'cov' }, spine: { k: 'cov' }, sac: { k: 'pi', stage: 'ระดับ 1', w: 2, l: 3 } }), did: { ...base.did, p1: 1, p2: 1, n1: 1 }, ev: {} }]),
    mk({ alias: 'กันเกรา (ตย.)', bed: 'B4', sex: 'ชาย', age: 34, dx: 'Electrical burn', tbsa: 12, depth: 'full thickness', area: 'แขนซ้ายและขาซ้าย', admit: d(9), wardIn: d(6), src: 'รับย้าย', wt: 70, ht: 172, prior: [{ site: 'heelR', stage: 'ระดับ 2' }] }, [
      { at: h(3), f: { dev: 1, immobile: 1 }, devText: 'splint ขาซ้าย', surf: 'pu15', burn: { splint: 1, graft: 1, hbo: 1 }, skin: all({ heelR: { k: 'pi', stage: 'ระดับ 2', w: 1.5, l: 1 }, malL: { k: 'cov' } }), did: { d1: 1, d2: 1, m1: 1, m2: 1, m8: 1, p1: 1, p2: 1, b3: 1, b4: 1, b7: 1, b8: 1 }, pos: POS[0], ev: { list: ['แผลกดทับไม่ลุกลาม', 'ทนต่อการจัดท่าได้ดี'] } }]),
    mk({ alias: 'บานชื่น (ตย.)', bed: 'B7', sex: 'หญิง', age: 27, dx: 'Scald burn', tbsa: 6, depth: 'superficial partial thickness', area: 'หน้าขาขวา', admit: d(1), wardIn: d(1), src: 'Admit', wt: 52, ht: 160 }, [
      { at: h(5), f: {}, burn: {}, skin: all({}), did: { std: 1 }, ev: { list: ['ไม่พบรอยแดงหรือแผลใหม่'] } }])];
}

const ACT = {
  list: () => go('list'), back: () => { const p = cur(), v = S.v; if (v === 'form' && p?.as.some(a => a.id === S.d.id)) return ACT.doc(null, S.d.id); go(p ? 'patient' : 'list'); },
  open: (e, k) => go('patient', { id: k }), flt: (e, k) => { S.flt = k; render(); }, arm: (e, k) => { S.arm = k; render(); }, disarm: () => { S.arm = null; render(); },
  newp: () => { if (P.length >= MAXP) return toast(`ครบ ${MAXP} คนแล้ว ลบผู้ป่วยที่จำหน่ายก่อนเพิ่มรายใหม่`); go('pform', { id: null, d: { id: 'p-' + uid(), alias: '', admit: '', prior: [], as: [], events: [], turns: [] } }); },
  editp: () => go('pform', { d: clone(cur()) }),
  rand: () => { const u = new Set(P.map(p => p.alias)), f = NAMES.filter(n => !u.has(n)); S.d.alias = f[Math.floor(Math.random() * f.length)]; render(); },
  addprior: () => { (S.d.prior ??= []).push({ site: '', stage: '' }); render(); }, delprior: (e, k, i) => { S.d.prior.splice(i, 1); render(); },
  savep: () => {
    const d = S.d, n = (d.alias || '').trim(), isNew = !P.some(p => p.id === d.id);
    if (!n) return toast('ใส่ชื่อสมมติก่อนบันทึก');
    if (/^(นาย|นางสาว|นาง(?!แย้ม)|น\.\s?ส\.|ด\.\s?[ชญ]\.|เด็กชาย|เด็กหญิง|mr|mrs|ms)\s*\S/i.test(n) || /\bhn\b|\ban\b|\d{5,}/i.test(n)) return toast('ชื่อนี้ดูเหมือนชื่อจริงหรือ HN ใช้ชื่อสมมติแทน');
    if (P.some(p => p.alias === n && p.id !== d.id)) return toast('มีชื่อสมมตินี้แล้ว ใช้ชื่ออื่น');
    if (isNew && P.length >= MAXP) return toast(`ครบ ${MAXP} คนแล้ว`);
    if (d.prior.some(x => !x.site || !x.stage)) return toast('ระบุตำแหน่งและระดับของแผลเดิมให้ครบ หรือลบแถวที่ว่าง');
    if (d.admit && d.wardIn && d.wardIn < d.admit) return toast('วันที่รับไว้ในหอผู้ป่วยต้องไม่ก่อนวันที่ admit');
    if (num(d.tbsa) > 100) return toast('% TBSA ต้องไม่เกิน 100');
    run(async () => { const { as, events, turns, out, ...f0 } = { ...d, alias: n, dx: [...(d.dxs || []), (d.dxo || '').trim()].filter(Boolean).join(', ') }; const { dxs, dxo, ...f } = f0; if (isNew) await put({ ...f, as: [], events: [], turns: [], created: Date.now() }); else await mutate(d.id, p => rebuild({ ...p, ...f, events: p.events.filter(e => !f.prior.some(x => x.site === e.site)) })); S = { ...S, v: 'patient', id: d.id, d: null }; scrollTo(0, 0); }, 'บันทึกข้อมูลผู้ป่วยแล้ว');
  },
  delp: () => { const id = S.id; run(async () => { await drop(id); S = { ...S, v: 'list', id: null, arm: null }; }, 'ลบแล้ว'); },
  out: () => { S.d = { at: day(), type: 'จำหน่าย', to: '' }; S.open = 'out'; render(); },
  saveout: () => { const o = S.d; if (!o.at || !o.type) return toast('ระบุวันที่และประเภท'); run(async () => { await mutate(S.id, p => ({ ...p, out: { at: o.at, type: o.type, to: o.to || '' } })); S.open = null; }, 'บันทึกสรุปแล้ว'); },
  reopen: () => run(() => mutate(S.id, p => { delete p.out; return p; }), 'รับกลับมาดูแลแล้ว'),
  turn: (e, k) => { S.open = S.open === 'turn' + k ? null : 'turn' + k; render(); },
  doturn: (e, k, i) => run(async () => { await mutate(k, p => ({ ...p, turns: [...p.turns, { at: Date.now(), pos: POS[i], by: me.by || '' }].slice(-30) })); S.open = null; }, 'บันทึกการพลิกตัวแล้ว'),
  assess: (e, k) => { const p = P.find(x => x.id === k), l = p.as[p.as.length - 1]; go('form', { id: k, aid: null, sites: [], applied: false, det: false, d: { id: uid(), f: {}, v: {}, nut: {}, burn: {}, skin: {}, did: {}, ev: {}, vasoStop: l?.vasoStop || '', by: me.by || '', role: me.role || '', ward: me.ward || '' } }); },
  edita: () => { const a = clone(curA()); go('form', { sites: [], applied: false, det: false, d: { ...a, when: dtl(a.at), hadE: evDone(a) } }); },
  copyprev: () => { const l = prevA(cur(), ctx()); if (!l) return; for (const k of ['f', 'fd', 'resp', 'devs', 'devText', 'burn', 'nut', 'surf']) if (l[k]) S.d[k] = clone(l[k]); delete S.d.f.map; delete (S.d.burn || {}).hbo; delete (S.d.burn || {}).surgery; toast('คัดลอกแล้ว ตรวจให้ตรงกับผู้ป่วยขณะนี้'); render(); },
  site: (e, k) => {
    // หลังใส่ผลตรวจแล้ว การแตะครั้งถัดไปเริ่มชุดใหม่ เพื่อไม่ให้ทับผลเดิม
    if (S.applied) { S.sites = [k]; S.applied = false; } else S.sites = S.sites.includes(k) ? S.sites.filter(x => x !== k) : [...S.sites, k];
    keep(); render();
  },
  unsel: () => { S.sites = []; S.applied = false; keep(); render(); },
  skin: (e, k) => {
    const s = S.d.skin ??= {};
    for (const id of S.sites) { if (!k) { delete s[id]; continue; } s[id] = { ...(s[id] || {}), k }; if (k !== 'pi') for (const x of ['stage', 'w', 'l']) delete s[id][x]; }
    S.applied = !!k; keep(); render();
  },
  restok: () => { for (const s of compute(ctx(), cur()).todo) (S.d.skin ??= {})[s] = { k: 'ok' }; render(); },
  savea: () => {
    const p = cur(), { when, hadE, ...a } = clone(S.d), isNew = !p.as.some(x => x.id === a.id), now = Date.now();
    const t = when ? new Date(when).getTime() : now;
    a.at = !isNew && when === dtl(a.at) ? a.at : t;
    if (a.at > now + 5 * 6e4) return toast('เวลาประเมินอยู่ในอนาคต');
    if (isNew && p.as.length >= MAXA && a.at < p.as[0].at) return toast(`เวลานี้เก่ากว่า ${MAXA} ครั้งที่เก็บอยู่ จึงบันทึกไม่ได้`);
    if (!a.by) return toast('ใส่ชื่อผู้ประเมินก่อนบันทึก');
    const c = compute(a, p);
    if (c.pi.some(s => !a.skin[s].stage)) { const l = c.pi.filter(s => !a.skin[s].stage); $('i-skin.' + l[0] + '.stage')?.focus(); return toast('ระบุระดับแผลกดทับ: ' + l.map(siteName).join(', ')); }
    // เก็บเฉพาะกิจกรรมที่ยังตรงกับผลประเมิน
    a.did = Object.fromEntries(c.actions.filter(x => a.did?.[x.id]).map(x => [x.id, 1])); a.f = c.f;
    if (c.f.vaso) a.vasoStop = '';
    if (!isNew) { a.edited = now; if (!hadE && evDone(a)) a.ev.at = now; }
    me = { by: a.by, role: a.role, ward: a.ward }; try { localStorage.setItem('burnpi.me', JSON.stringify(me)); } catch {}
    run(async () => { await mutate(p.id, q => { if (isNew) return rebuild({ ...q, as: [...q.as.filter(x => x.id !== a.id), a] }); return rebuild({ ...q, as: q.as.map(x => x.id === a.id ? a : x) }); }); S = { ...S, v: 'doc', aid: a.id, tab: 'focus', d: clone(a) }; scrollTo(0, 0); }, 'บันทึกการประเมินแล้ว');
  },
  doc: (e, k) => { const a = cur().as.find(x => x.id === k); go('doc', { aid: k, d: clone(a) }); },
  dela: () => { const id = S.aid; run(async () => { await mutate(S.id, p => rebuild({ ...p, as: p.as.filter(a => a.id !== id) }, id)); S = { ...S, v: 'patient', aid: null, arm: null }; }, 'ลบการประเมินแล้ว'); },
  tab: (e, k) => { S.tab = k; render(); },
  copy: () => copy($('txt').value),
  savetxt: () => { const t = $('txt').value, k = tkey(); patchA(a => { a.txt = { ...(a.txt || {}), [k]: t }; }, 'บันทึกข้อความแล้ว'); },
  resettxt: () => { const k = tkey(); patchA(a => { if (a.txt) delete a.txt[k]; }, 'สร้างใหม่แล้ว'); },
  saveev: () => { const e = clone(S.d.ev || {}); patchA(a => { a.ev = { ...e, at: evDone(a) ? a.ev.at : Date.now() }; }, 'บันทึกผลลัพธ์แล้ว'); },
  saverep: () => { const { when, ...r } = clone(S.d.rep || {}), n = S.d.rNote || ''; r.at = when ? new Date(when).getTime() : r.at || Date.now(); patchA(a => { a.rep = r; a.rNote = n; }, 'บันทึกการรายงานแล้ว'); },
  sample: () => run(async () => { for (const p of samples()) if (P.length < MAXP) await put(p); }, 'เพิ่มผู้ป่วยตัวอย่างแล้ว'),
  delsample: () => run(async () => { for (const p of P.filter(p => p.sample)) await drop(p.id); S.arm = null; }, 'ลบตัวอย่างแล้ว'),
  backup: async () => { try { await dl.save({ filename: 'burn-pi-backup-' + day() + '.json', data: JSON.stringify({ app: 'burn-pi', v: 1, at: Date.now(), patients: P }) }); localStorage.setItem('burnpi.bk', Date.now()); toast('สร้างไฟล์สำรองแล้ว เก็บไว้ในที่ปลอดภัย'); render(); } catch { toast('ยังไม่ได้สำรองข้อมูล'); } },
  norestore: () => { pend = null; render(); },
  dorestore: () => { const n = new Set([...P, ...pend].map(p => p.id)).size; if (n > MAXP) return toast(`รวมแล้วเกิน ${MAXP} คน ลบผู้ป่วยบางคนในเครื่องก่อน`); run(async () => { const o = {}; for (const p of [...P, ...pend]) o[p.id] = p; LOCAL.replaceAll(o); P = sortP(Object.values(clone(o))); pend = null; }, 'กู้คืนข้อมูลแล้ว'); },
  install: () => { LOCAL.install?.prompt(); LOCAL.install = null; render(); },
  tsv: () => copy(csvRows().map(r => r.map(v => safe(v).replace(/[\t\n]/g, ' ')).join('\t')).join('\n')),
  csv: async () => { try { await dl.save({ filename: 'burn-pi-' + day() + '.csv', data: '\ufeff' + csvRows().map(r => r.map(v => '"' + safe(v).replace(/"/g, '""') + '"').join(',')).join('\r\n') }); } catch { toast('ไม่ได้ดาวน์โหลด'); } }
};
app.addEventListener('click', e => { const t = e.target.closest('[data-a]'); if (t) ACT[t.dataset.a]?.(e, t.dataset.k, t.dataset.i); });
app.addEventListener('toggle', e => { if (e.target.dataset?.det) S.det = e.target.open; }, true);
app.addEventListener('keydown', e => { if (e.target.id === 'rst' && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); return $('rstf').click(); } const t = e.target.closest('.dot[data-a]'); if (t && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); ACT.site(e, t.dataset.k); } });
app.addEventListener('change', async e => { if (!e.target.dataset.restore) return; const f = e.target.files[0]; if (!f) return; try { pend = readBackup(await f.text()); } catch { pend = null; toast('ไฟล์นี้ไม่ใช่ไฟล์สำรองของแอป หรือไฟล์เสียหาย'); } render(); });
app.addEventListener('input', e => {
  const t = e.target; if (t.dataset.restore) return;
  if (t.dataset.q) { S.q = t.value; const s = t.selectionStart; render(); $('q').setSelectionRange(s, s); return; }
  if (t.dataset.to) { S.to = t.value; return render(); }
  if (t.dataset.ev) { const l = (S.d.ev ??= {}).list ??= [], i = l.indexOf(t.dataset.ev); i < 0 ? l.push(t.dataset.ev) : l.splice(i, 1); return keep(); }
  if (t.dataset.sub) {
    const f = t.dataset.sub, all = { resp: RESP, devs: DEVS, dxs: DX }[f], s = new Set(S.d[f] || []);
    t.checked ? s.add(t.value) : s.delete(t.value); S.d[f] = all.filter(x => s.has(x));
    if (t.checked && f !== 'dxs') (S.d.f ??= {})[f === 'resp' ? 'resp' : 'dev'] = true;
    keep(); return render();
  }
  const k = t.dataset.m; if (!k) return;
  if (k === 'devText' && t.value && !S.d.f?.dev) { (S.d.f ??= {}).dev = true; $('i-f.dev').checked = true; }
  if (k === 'f.resp' && !t.checked) S.d.resp = [];
  if (k === 'f.dev' && !t.checked) { S.d.devs = []; S.d.devText = ''; }
  setp(S.d, k, t.type === 'checkbox' ? t.checked : t.value); keep();
  if (t.type === 'checkbox') { if (/^(f|burn|nut)\./.test(k)) render(); } else if (t.tagName === 'SELECT') { if (S.v === 'form') render(); } else live();
});
setInterval(() => { if (['list', 'patient'].includes(S.v) && !S.arm && S.open !== 'out' && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName)) render(); }, 30000);

function boot(d) {
  try { const s = d && d.v ? d : JSON.parse(sessionStorage.getItem('burnpi.s') || 'null'); if (s && s.v) S = { ...S, ...s, arm: null }; } catch {}
  start();
}
async function start() {
  const C = window.claude;
  if (C?.use) { db = await C.use('db').catch(() => null); C.use('downloads').then(x => { dl = x; if (S.v === 'list' && mode === 'db') render(); }).catch(() => {}); }
  if (!db) { mode = 'mem'; if (S.v !== 'pform' && !P.length) S.v = 'list'; return render(); }
  const t = setTimeout(() => { stale = true; if (mode === 'load') app.innerHTML = '<p class="note">ยังเชื่อมต่อที่เก็บข้อมูลไม่ได้ กำลังลองต่อ</p>'; else render(); }, 10000);
  db.collection('patients').onSnapshot(s => {
    if (s.metadata.fromCache && s.empty) return;
    P = sortP(s.docs.map(x => ({ ...clone(x.data()), id: x.id })));
    if (!s.metadata.fromCache) { clearTimeout(t); stale = false; }
    const first = mode === 'load'; mode = 'db';
    if (first || ['list', 'patient'].includes(S.v) && S.open !== 'out' && !busy) render();
  }, () => { clearTimeout(t); stale = true; if (mode === 'load') app.innerHTML = '<p class="note hot">เปิดข้อมูลไม่ได้ โหลดหน้านี้ใหม่ หรือตรวจว่าบัญชีนี้มีสิทธิ์ใช้งาน</p>'; else render(); });
}
const hot = window.claude?.hot; hot?.snapshot?.(() => S); hot?.ready ? hot.ready(boot) : boot(hot?.data);
}
