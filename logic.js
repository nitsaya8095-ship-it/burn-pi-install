/* ตรรกะทางคลินิกและการสร้างบันทึก (ไม่มีส่วนที่แตะหน้าจอ เพื่อให้ทดสอบแยกได้)
   src: 'g' = ตามแนวปฏิบัติศิริราช (Update 1 มิ.ย. 2565), 'x' = เพิ่มเติมสำหรับแผลไหม้/HBO */
const MAXP = 30, MAXA = 10, H = 3600e3;

const RESP = ['ETT', 'O2 high flow', 'NIV', 'O2 mask', 'O2 cannula', 'Tracheostomy']; // ลำดับตามเอกสาร
const DEVS = ['Splint', 'Slab/เฝือก', 'Pressure garment'];
const devList = a => [...(a.devs || []), a.devText].filter(Boolean).join(', ');
const FACTORS = [
  ['resp', 'ใส่อุปกรณ์สำหรับช่วยหายใจ/ให้ O2'],
  ['dev', 'ใส่อุปกรณ์การแพทย์อื่น ๆ'],
  ['immobile', 'อยู่บนเตียงตลอดเวลา/มีข้อจำกัดในการเคลื่อนไหว/ช่วยเหลือตัวเองไม่ได้-น้อย'],
  ['loc', 'ไม่รู้สึกตัว/ความรู้สึกตัวเปลี่ยนแปลง เช่น ซึมลง กระสับกระส่าย สับสน'],
  ['incont', 'ควบคุมการขับถ่ายไม่ได้/พบความเปียกชื้นทุกครั้งที่เปลี่ยนท่า'],
  ['stool', 'ถ่ายอุจจาระ ≥ 3 ครั้งต่อวัน (กรณีใส่ผ้าอ้อมสำเร็จรูป)'],
  ['map', 'MAP < 60 mmHg'],
  ['vaso', 'on Dopamine / Norepinephrine']
];
const BURN = [
  ['bpoint', 'แผลไหม้/donor site อยู่บริเวณที่รับแรงกด'],
  ['edema', 'บวมมาก/ระยะ fluid resuscitation'],
  ['splint', 'ใส่ splint หรือผ้าพันแผลที่อาจรัดแน่น'],
  ['graft', 'หลังปลูกถ่ายผิวหนัง ต้องจำกัดท่า'],
  ['exudate', 'สิ่งคัดหลั่งจากแผลซึมมาก ผ้าปิดแผลชุ่ม'],
  ['surgery', 'ผ่าตัด/ทำหัตถการใน 24 ชม.'],
  ['hbo', 'เข้ารับการรักษาด้วย Hyperbaric oxygen (HBO) วันนี้']
];
const NUT = [
  ['wt', 'น้ำหนักลดลงโดยไม่ทราบสาเหตุ นานกว่า 6 เดือน'],
  ['eat', 'รับประทานอาหารได้น้อยกว่าปกติ นานกว่า 7 วัน'],
  ['bmi', 'BMI < 18.5 หรือ ≥ 25.0 kg/m²'],
  ['crit', 'อยู่ในภาวะวิกฤตหรือกึ่งวิกฤต']
];
const SURF = [
  ['lal', 'ที่นอน low air loss', 4],
  ['visco', 'ที่นอนโฟม Viscoelastic / High resilience', 4],
  ['pu15', 'ที่นอน Polyurethane foam หนา ≥ 15 ซม.', 3],
  ['pu', 'ที่นอน Polyurethane foam หนา < 15 ซม.', 2],
  ['air', 'ที่นอนลม', 2],
  ['std', 'ที่นอนธรรมดา/อื่น ๆ', 2]
];
const POS = ['นอนหงายศีรษะสูง 30 องศา', 'ตะแคงซ้ายเอียง 30 องศา', 'ตะแคงขวาเอียง 30 องศา', 'ตะแคงซ้ายเอียง 15 องศา (mini turn)', 'ตะแคงขวาเอียง 15 องศา (mini turn)'];
// id, ชื่อ, x, y บนแผนภาพ (ซ้าย = ด้านหน้า, ขวา = ด้านหลัง)
const SITES = [
  ['nose', 'จมูก', 100, 36], ['lip', 'ริมฝีปาก/มุมปาก', 100, 53], ['neck', 'ลำคอ', 100, 77],
  ['hipR', 'สะโพกขวา', 71, 212], ['hipL', 'สะโพกซ้าย', 129, 212], ['peri', 'perineum/perianal', 100, 230],
  ['kneeR', 'เข่าขวา', 84, 312], ['kneeL', 'เข่าซ้าย', 116, 312],
  ['occ', 'ท้ายทอย', 300, 34], ['earL', 'ใบหูซ้าย', 276, 42], ['earR', 'ใบหูขวา', 324, 42],
  ['scapL', 'สะบักซ้าย', 280, 108], ['scapR', 'สะบักขวา', 320, 108], ['spine', 'กระดูกสันหลัง', 300, 146],
  ['elbL', 'ข้อศอกซ้าย', 245, 158], ['elbR', 'ข้อศอกขวา', 355, 158],
  ['sac', 'ก้นกบ', 300, 194], ['ischL', 'ก้นย้อยซ้าย', 284, 224], ['ischR', 'ก้นย้อยขวา', 316, 224],
  ['malL', 'ตาตุ่มซ้าย', 272, 393], ['malR', 'ตาตุ่มขวา', 328, 393],
  ['heelL', 'ส้นเท้าซ้าย', 285, 417], ['heelR', 'ส้นเท้าขวา', 315, 417],
  ['odev', 'ใต้อุปกรณ์การแพทย์อื่น', 0, 0]
];
const STAGES = ['ระดับ 1', 'ระดับ 2', 'ระดับ 3', 'ระดับ 4', 'Unstageable', 'Deep Tissue Injury'];
const SKIN = [['ok', 'ปกติ'], ['red', 'แดง/ร้อน/เจ็บ กดแล้วจาง'], ['pi', 'แผลกดทับ'], ['iad', 'แดง/ฉีกขาดจากความชื้น'], ['cov', 'ประเมินไม่ได้ (มีแผลไหม้/ผ้าปิดแผล)']];
const EVALS = ['ไม่พบรอยแดงหรือแผลใหม่', 'รอยแดงจางหายหลังลดแรงกด', 'รอยแดงไม่ลดลง', 'แผลกดทับไม่ลุกลาม', 'แผลกดทับลุกลามหรือเกิดเพิ่ม', 'ทนต่อการจัดท่าได้ดี', 'ทนต่อการจัดท่าได้ไม่ดี', 'ผิวหนังแห้ง ไม่เปียกชื้น'];

const siteName = s => (SITES.find(x => x[0] === s) || [0, s])[1];
const fdate = t => new Date(t).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' });
const ftime = t => new Date(t).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit', hour12: false }) + ' น.';
const fdt = t => fdate(t) + ' เวลา ' + ftime(t);
const shift = t => { const h = new Date(t).getHours(); return h >= 8 && h < 16 ? 'เวรเช้า' : h >= 16 ? 'เวรบ่าย' : 'เวรดึก'; };
const num = v => v === '' || v == null || isNaN(v) ? null : +v;
const bmiOf = p => { const w = num(p.wt), h = num(p.ht); return w && h ? +(w / (h / 100) ** 2).toFixed(1) : null; };
const mapOf = v => { if (num(v.map) != null) return num(v.map); const s = num(v.sbp), d = num(v.dbp); return s && d ? Math.round((s + 2 * d) / 3) : null; };

function skinText(id, s, p) {
  let n = id === 'odev' ? 'ใต้อุปกรณ์' + (s.where ? ' (' + s.where + ')' : '') : 'บริเวณ' + siteName(id);
  if (s.k === 'red') n += ' มีรอยแดง/ร้อน/เจ็บปวด ผิวหนังไม่ฉีกขาด Blanching test: กดแล้วรอยแดงจางหาย';
  if (s.k === 'pi') {
    n += ' มีแผลกดทับ' + (s.stage || 'ยังไม่ระบุระดับ');
    if (s.w && s.l) n += ' ขนาด ' + s.w + ' × ' + s.l + ' ซม.';
    n += (p.prior || []).some(x => x.site === id) ? ' (มีก่อนรับไว้ในหอผู้ป่วย)' : ' (เกิดใหม่ในโรงพยาบาล)';
  }
  if (s.k === 'iad') n += ' ผิวหนังแดง/ฉีกขาดจากการสัมผัสความชื้น';
  if (s.k === 'cov') n += ' ประเมินไม่ได้ เนื่องจากมีแผลไหม้/ผ้าปิดแผล';
  return n + (s.note ? ' ' + s.note : '');
}

function compute(a, p) {
  const f = { ...(a.f || {}) }, v = a.v || {}, sk = a.skin || {}, m = mapOf(v);
  const mapLow = m != null ? m < 60 : !!f.map;     // ค่าที่วัดได้มีผลเหนือช่องที่ติ๊ก
  f.map = mapLow;
  const at = a.at || Date.now();
  const stop = !f.vaso && a.vasoStop ? new Date(a.vasoStop).getTime() : null;
  const stopEnd = stop ? stop + 36 * H : null;
  const post = !!stop && at >= stop && at < stopEnd;
  const factors = FACTORS.filter(x => f[x[0]]).map(([k, t]) =>
    k === 'resp' ? 'ใส่อุปกรณ์ช่วยหายใจ/ให้ O2' + ((a.resp || []).length ? ' (' + a.resp.join(', ') + ')' : '')
      : k === 'dev' ? 'ใส่อุปกรณ์การแพทย์' + (devList(a) ? ' (' + devList(a) + ')' : 'อื่น ๆ')
        : (a.fd || {})[k] && k !== 'map' ? ({ immobile: 'จำกัดการเคลื่อนไหว: ', loc: 'ความรู้สึกตัว: ', incont: 'ควบคุมการขับถ่ายไม่ได้/ผิวเปียกชื้น: ', stool: 'ถ่ายอุจจาระ ≥ 3 ครั้งต่อวัน: ', vaso: 'on ' }[k] || '') + a.fd[k]
        : k === 'map' ? 'MAP ' + (m != null ? m : '< 60') + ' mmHg' + (m != null ? ' (< 60)' : '') : t);
  if (post) factors.push('หยุดยา Dopamine/Norepinephrine ยังไม่ครบ 36 ชั่วโมง');
  const risk = factors.length > 0;
  const by = k => Object.keys(sk).filter(s => sk[s].k === k);
  const pi = by('pi'), red = by('red'), iad = by('iad'), cov = by('cov'), ok = by('ok');
  const todo = SITES.filter(s => s[0] !== 'odev' && !(sk[s[0]] && sk[s[0]].k)).map(s => s[0]);
  const newPI = pi.filter(s => !(p.prior || []).some(x => x.site === s));
  const cols = { dev: !!(f.resp || f.dev), mob: !!(f.immobile || f.loc || f.vaso || mapLow || post), moist: !!(f.incont || f.stool) };
  const bmi = bmiOf(p);
  const nut = { ...(a.nut || {}) };
  if (bmi != null) nut.bmi = bmi < 18.5 || bmi >= 25;
  const nutList = NUT.filter(n => nut[n[0]]).map(n => n[0] === 'bmi' && bmi != null ? 'BMI ' + bmi + ' kg/m²' : n[1]);
  const nutRisk = risk && nutList.length >= 2;

  const surf = SURF.find(s => s[0] === a.surf);
  let turn = null, why = '';
  if (cols.mob) {
    turn = surf ? surf[2] : 2;
    why = surf ? surf[1] : 'ยังไม่ระบุชนิดที่นอน ใช้ 2 ชม. ไว้ก่อน';
    if (a.surf === 'std') why = 'แนวปฏิบัติไม่ได้กำหนดสำหรับที่นอนชนิดนี้ ใช้รอบที่ถี่ที่สุดไว้ก่อน';
    if (mapLow || f.vaso || post) { turn = 2; why = mapLow ? 'MAP < 60 mmHg' : f.vaso ? 'on Dopamine/Norepinephrine' : 'ยังไม่ครบ 36 ชม. หลังหยุด Dopamine/Norepinephrine'; }
  }
  if (red.length) { turn = num(a.fast) || 1.5; why = 'พบรอยแดง ต้องพลิกตัวเร็วกว่าทุก 2 ชม.'; }

  // แสดงทุกตัวเลือกเสมอ; rec = แนะนำตามผลประเมินครั้งนี้
  let rec = false;
  const A = [], add = (id, g, t, src = 'g') => A.push({ id, g, t, src, rec: !!rec });
  rec = !risk; add('std', 'gen', 'ให้การดูแลตามมาตรฐาน และประเมินปัจจัยเสี่ยงซ้ำทุก 8 ชั่วโมง');
  rec = cols.dev; {
    add('d1', 'dev', 'ประเมินผิวหนังบริเวณที่มีอุปกรณ์การแพทย์กดทับ');
    add('d2', 'dev', 'ประเมิน fixation device และเปลี่ยนเมื่อรัดแน่นเกินไปหรือเปียกชื้น');
    add('d3', 'dev', 'ใช้ polyurethane foam ปิดผิวหนังบริเวณที่อุปกรณ์การแพทย์กดทับ เปลี่ยนทันทีเมื่อเปียกชื้นหรือบางลง');
  }
  rec = cols.mob; {
    add('m1', 'mob', 'ประเมินผิวหนังบริเวณปุ่มกระดูก');
    add('m2', 'mob', surf && a.surf !== 'std' ? 'ใช้' + surf[1] : 'จัดหาที่นอนกระจายแรงกดทางการแพทย์');
    if (!a.surf || a.surf === 'air') add('m3', 'mob', 'สอดมือตรวจที่นอนลมใต้ปุ่มกระดูก ไม่พบ bottom out');
    if (!red.length) add('m4', 'mob', turn ? 'พลิกตัวทุก ' + turn + ' ชั่วโมง' : 'พลิกตัว/เปลี่ยนท่าตามแผนการดูแล');
    add('m5', 'mob', 'จัดท่านอนหงายศีรษะสูง 30 องศา ปรับระดับเตียงใต้เข่าสูงขึ้นป้องกันการเลื่อนไถล');
    add('m6', 'mob', 'จัดท่าตะแคงเอียง 30 องศา ใช้หมอนคั่นระหว่างเข่าและขา');
    add('m7', 'mob', 'จัดท่าตะแคงเอียง 15 องศา (mini turn) เนื่องจากไม่สามารถตะแคง 30 องศาได้');
    add('m8', 'mob', 'ยกส้นเท้าลอยโดยใช้หมอนหรือผ้ารองใต้น่อง');
    add('m9', 'mob', 'เคลื่อนย้ายโดยใช้ผ้ารองยกตัว ใช้เจ้าหน้าที่ 2-4 คน ไม่ลากดึง');
    add('m10', 'mob', 'ใช้ polyurethane foam ปิดผิวหนังบริเวณปุ่มกระดูก');
  }
  rec = cols.moist; {
    add('w1', 'moist', 'ประเมินผิวหนังบริเวณ perineum และ perianal area');
    add('w2', 'moist', 'ทำความสะอาดด้วยสำลีชุบน้ำเปล่าและ/หรือ skin cleanser โดยไม่ขัดถู และซับให้แห้ง');
    add('w3', 'moist', 'ทาผลิตภัณฑ์ปกป้องผิวหนัง (ปิโตรเลียมเจลลี่/ครีม/ฟิล์ม) ทุกครั้งหลังทำความสะอาด');
    add('w4', 'moist', 'ทาผลิตภัณฑ์ปกป้องผิวหนังที่มี Zinc Oxide ร้อยละ 20-25 (กรณีอุจจาระเหลวเป็นน้ำ และ/หรือผิวหนังแดง ฉีกขาด)');
    add('w5', 'moist', 'ใช้ผ้าอ้อมหรือแผ่นรองซับอย่างหนา เปลี่ยนทุกครั้งที่ขับถ่ายหรือเปียกชื้น');
  }
  rec = red.length; {
    add('r1', 'skin', 'พลิกตัวเร็วกว่าทุก 2 ชั่วโมง' + (red.length ? ' (กำหนดทุก ' + turn + ' ชั่วโมง)' : ''));
    add('r2', 'skin', 'เปลี่ยน/สลับตำแหน่งที่ถูกกดทับจากอุปกรณ์การแพทย์');
  }
  rec = pi.length; {
    add('p1', 'skin', 'ดูแลรักษาแผลกดทับตามมาตรฐาน');
    add('p2', 'skin', 'รายงานทีมการรักษาเรื่องแผลกดทับ');
  }
  const deep = pi.filter(s => ['ระดับ 3', 'ระดับ 4', 'Unstageable', 'Deep Tissue Injury'].includes(sk[s].stage));
  rec = deep.length; add('p3', 'skin', 'ปรึกษาพยาบาลออสโตมีและแผล');
  rec = nutRisk; add('n1', 'nut', 'รายงานทีมการรักษาเรื่องความเสี่ยงต่อภาวะทุพโภชนาการ');
  const b = a.burn || {};
  rec = b.bpoint; add('b1', 'burn', 'จัดท่าหลีกเลี่ยงการนอนทับแผลไหม้และ donor site', 'x');
  rec = b.edema; add('b2', 'burn', 'ตรวจความแน่นของผ้าพันแผล สายรัด และอุปกรณ์ซ้ำตามการบวมที่เปลี่ยนแปลง', 'x');
  rec = b.splint || (f.dev && (a.devs || []).length); add('b3', 'burn', 'ตรวจผิวหนังใต้และรอบขอบ splint/slab/เฝือก/pressure garment/ผ้าพันแผล และจัดตำแหน่งไม่ให้กดปุ่มกระดูก', 'x');
  rec = b.graft; add('b4', 'burn', 'พลิกตัวโดยไม่ให้เกิดแรงเฉือนต่อ skin graft และยืนยันข้อจำกัดท่ากับแพทย์', 'x');
  rec = b.exudate; add('b5', 'burn', 'เปลี่ยนผ้าปิดแผลและแผ่นรองที่ชุ่มสิ่งคัดหลั่ง', 'x');
  rec = b.surgery; add('b6', 'burn', 'ตรวจผิวหนังจุดรับแรงกดก่อนและหลังผ่าตัด/หัตถการ', 'x');
  rec = b.hbo; {
    add('b7', 'burn', 'ตรวจผิวหนังก่อนและหลังเข้าห้อง HBO และลดแรงกดบริเวณก้นกบและส้นเท้าขณะอยู่ในห้อง', 'x');
    add('b8', 'burn', 'ตรวจผลิตภัณฑ์ทาผิวและวัสดุปิดแผลตามเกณฑ์ความปลอดภัยของหน่วย HBO ก่อนเข้าห้อง', 'x');
  }

  const alerts = [];
  if (pi.length) alerts.push('พบแผลกดทับ: Notify ทีมการรักษา' + (deep.length ? ' และพิจารณาปรึกษาพยาบาลออสโตมีและแผล' : ''));
  if (nutRisk) alerts.push('เสี่ยงต่อภาวะทุพโภชนาการ ' + nutList.length + ' ข้อ: Notify ทีมการรักษา');
  if (b.hbo && cols.moist) alerts.push('วันนี้เข้า HBO: ผลิตภัณฑ์ที่มีปิโตรเลียมอาจเป็นวัสดุต้องห้ามในห้อง ให้ตรวจกับเกณฑ์ของหน่วย HBO ก่อนใช้');
  const level = pi.length ? 4 : red.length || iad.length ? 3 : risk ? 2 : 1;
  return { f, map: m, factors, risk, cols, bmi, nut, nutList, nutRisk, turn, why, actions: A, alerts, pi, newPI, red, iad, cov, ok, todo, deep, level, post, burn: BURN.filter(x => b[x[0]]).map(x => x[1]) };
}

const dayNo = (p, t, f = 'admit') => { if (!p[f]) return null; const [y, m, d] = p[f].split('-').map(Number), n = new Date(t); const k = Math.round((new Date(n.getFullYear(), n.getMonth(), n.getDate()) - new Date(y, m - 1, d)) / 864e5) + 1; return k > 0 ? k : null; };
const dayText = (p, t) => [dayNo(p, t) && 'admit วันที่ ' + dayNo(p, t), dayNo(p, t, 'wardIn') && 'รับไว้ในหอผู้ป่วยวันที่ ' + dayNo(p, t, 'wardIn')].filter(Boolean).join(', ');
const burnText = p => [p.dx || 'แผลไหม้', num(p.tbsa) != null ? p.tbsa + '% TBSA' : '', p.depth || '', p.area ? 'บริเวณ' + p.area : ''].filter(Boolean).join(' ');
const vit = v => { const m = mapOf(v); return [v.t && 'T ' + v.t + ' °C', v.p && 'P ' + v.p + '/min', v.r && 'R ' + v.r + '/min', v.sbp && v.dbp && 'BP ' + v.sbp + '/' + v.dbp + ' mmHg', m != null && 'MAP ' + m + ' mmHg', v.spo2 && 'SpO2 ' + v.spo2 + '%', v.gcs && 'GCS ' + v.gcs, v.pain !== '' && v.pain != null && 'Pain ' + v.pain + '/10'].filter(Boolean).join(', '); };
const sp = t => t.replace(/([ก-๙])([A-Za-z])/g, '$1 $2').replace(/([A-Za-z])([ก-๙])/g, '$1 $2');
const numbered = a => a.map((x, i) => (i + 1) + ') ' + x).join('\n   ');

// การเปลี่ยนแปลงเทียบกับการประเมินครั้งก่อน
function diff(a, prev) {
  if (!prev) return [];
  const lab = s => !s || !s.k ? null : s.k === 'pi' ? 'แผลกดทับ' + (s.stage || '') : { ok: 'ปกติ', red: 'รอยแดงกดจาง', iad: 'ผิวหนังแดง/ฉีกขาดจากความชื้น', cov: 'ประเมินไม่ได้' }[s.k];
  return SITES.map(([id, n]) => { const x = lab((prev.skin || {})[id]), y = lab((a.skin || {})[id]); return x && y && x !== y ? n + ' จาก' + x + ' เป็น' + y : ''; }).filter(Boolean);
}

function focusNotes(a, p, prev) {
  const c = compute(a, p), sk = a.skin || {}, did = a.did || {}, e = a.ev || {}, out = [];
  const done = g => c.actions.filter(x => did[x.id] && g.includes(x.g)).map(x => x.t);
  const names = l => l.map(s => s === 'odev' ? 'ใต้อุปกรณ์การแพทย์' : siteName(s)).join(', ');
  const stages = l => l.map(s => (s === 'odev' ? 'ใต้อุปกรณ์การแพทย์' : siteName(s)) + ' ' + (sk[s].stage || 'ยังไม่ระบุระดับ')).join(', ');
  const old = c.pi.filter(s => !c.newPI.includes(s));
  let focus, goal;
  if (c.newPI.length) { focus = 'มีแผลกดทับเกิดใหม่บริเวณ' + stages(c.newPI) + (old.length ? ' ร่วมกับแผลกดทับเดิมบริเวณ' + stages(old) : ''); goal = 'แผลกดทับไม่ลุกลาม และไม่เกิดแผลกดทับตำแหน่งใหม่'; }
  else if (old.length) { focus = 'มีแผลกดทับเดิมบริเวณ' + stages(old); goal = 'แผลกดทับไม่ลุกลาม และไม่เกิดแผลกดทับตำแหน่งใหม่'; }
  else if (c.red.length) { focus = 'เสี่ยงต่อการเกิดแผลกดทับ: มีรอยแดงบริเวณ' + names(c.red); goal = 'รอยแดงจางหาย และไม่เกิดแผลกดทับ'; }
  else if (c.risk || c.burn.length) { focus = 'เสี่ยงต่อการเกิดแผลกดทับ'; goal = 'ไม่เกิดแผลกดทับใหม่ในโรงพยาบาล'; }
  else { focus = 'ความสมบูรณ์ของผิวหนัง: ไม่พบปัจจัยเสี่ยงต่อการเกิดแผลกดทับ'; goal = 'ผิวหนังคงความสมบูรณ์'; }
  const A = [];
  if (a.subj) A.push('ผู้ป่วยบอกว่า "' + a.subj + '"');
  A.push(burnText(p) + (dayText(p, a.at) ? ' (' + dayText(p, a.at) + ')' : ''));
  A.push(c.factors.length ? 'พบปัจจัยเสี่ยง: ' + c.factors.join('; ') : 'ไม่พบปัจจัยเสี่ยงตามแนวปฏิบัติ');
  if (c.burn.length) A.push('ปัจจัยเฉพาะแผลไหม้: ' + c.burn.join('; '));
  if (vit(a.v || {})) A.push(vit(a.v));
  for (const s of [...c.pi, ...c.red]) A.push(skinText(s, sk[s], p));
  if (c.ok.length) A.push('ตรวจแล้วไม่พบรอยแดง ร้อน หรือเจ็บปวดบริเวณ' + names(c.ok));
  if (c.cov.length) A.push('ประเมินไม่ได้เนื่องจากมีแผลไหม้/ผ้าปิดแผล บริเวณ' + names(c.cov));
  const d = diff(a, prev); if (d.length) A.push('เทียบกับครั้งก่อน: ' + d.join('; '));
  const I = done(['gen', 'dev', 'mob', 'skin', 'burn'].concat(c.iad.length ? [] : ['moist'], c.nutRisk ? [] : ['nut']));
  if (a.pos) I.push('จัดท่า' + a.pos + ' เวลา ' + ftime(a.at));
  if (a.iNote) I.push(a.iNote);
  const E = [...(e.list || []), e.note].filter(Boolean);
  const sum = E.length ? (e.at ? 'เวลา ' + ftime(e.at) + ' ' : '') + E.join('; ') : '';
  out.push({ focus, goal, A, I, E: sum });
  if (c.iad.length) out.push({ focus: 'ผิวหนังแดง/ฉีกขาดจากการสัมผัสความชื้นบริเวณ' + names(c.iad), goal: 'ผิวหนังแห้ง รอยแดงลดลง ไม่ฉีกขาดเพิ่ม', A: c.iad.map(s => skinText(s, sk[s], p)).concat(c.factors.filter(x => /ขับถ่าย|อุจจาระ/.test(x))), I: done(['moist']), E: e.moist || '' });
  if (c.nutRisk) out.push({ focus: 'เสี่ยงต่อภาวะทุพโภชนาการ', goal: 'ได้รับการประเมินและดูแลด้านโภชนาการจากทีม', A: ['พบความเสี่ยงด้านโภชนาการ ' + c.nutList.length + ' ข้อ: ' + c.nutList.join('; ')], I: done(['nut']), E: e.nut || '' });
  return out;
}
function focusText(a, p, prev) {
  return sp('บันทึกทางการพยาบาล (Focus note)\n' + p.alias + (p.bed ? '  เตียง ' + p.bed : '') + '\nวันที่ ' + fdt(a.at) + ' (' + shift(a.at) + ')\n\n' +
    focusNotes(a, p, prev).map((n, i, all) => 'Focus' + (all.length > 1 ? ' ' + (i + 1) : '') + ': ' + n.focus + '\nเป้าหมาย: ' + n.goal +
      '\nA: ' + n.A.join('\n   ') + '\nI: ' + (n.I.length ? numbered(n.I) : '(ยังไม่ได้ระบุกิจกรรมที่ทำ)') + '\nE: ' + (n.E || '(รอประเมินผล)')).join('\n\n') +
    '\n\nผู้บันทึก: ' + [a.by, a.role].filter(Boolean).join(' '));
}

function isbarText(a, p, to = 'แพทย์') {
  const c = compute(a, p), sk = a.skin || {}, r = a.rep || {}, L = [];
  const old = c.pi.filter(s => !c.newPI.includes(s)), nm = s => s === 'odev' ? 'ใต้อุปกรณ์การแพทย์' : siteName(s), hand = to === 'พยาบาลเวรถัดไป';
  L.push('รายงานแบบ ISBAR ถึง' + to, 'วันที่ ' + fdt(r.at || a.at), '');
  L.push('I (Identify): ' + [a.by || '(ระบุชื่อผู้รายงาน)', a.role].filter(Boolean).join(' ') + (a.ward ? ' หอผู้ป่วย' + a.ward : '') + ' ขอ' + (hand ? 'ส่งเวร' : 'รายงาน') + 'ผู้ป่วย ' + p.alias + (p.bed ? ' เตียง ' + p.bed : '') + (p.sex ? ' เพศ' + p.sex : '') + (p.age ? ' อายุ ' + p.age + ' ปี' : ''));
  const S = [];
  if (c.newPI.length) S.push('พบแผลกดทับเกิดใหม่ ' + c.newPI.map(s => nm(s) + ' ' + (sk[s].stage || 'ยังไม่ระบุระดับ')).join(', '));
  if (old.length) S.push('มีแผลกดทับเดิม ' + old.map(s => nm(s) + ' ' + (sk[s].stage || 'ยังไม่ระบุระดับ')).join(', '));
  if (c.red.length) S.push('พบรอยแดงกดแล้วจางบริเวณ' + c.red.map(nm).join(', '));
  if (c.iad.length) S.push('พบผิวหนังแดง/ฉีกขาดจากความชื้นบริเวณ' + c.iad.map(nm).join(', '));
  if (c.nutRisk) S.push('เสี่ยงต่อภาวะทุพโภชนาการ');
  if (c.f.map) S.push('MAP ' + (c.map != null ? c.map : '< 60') + ' mmHg');
  if (!S.length) S.push(c.risk || c.burn.length ? 'มีปัจจัยเสี่ยงต่อการเกิดแผลกดทับ ขณะนี้ไม่พบแผลกดทับจากตำแหน่งที่ประเมินได้' : 'ไม่พบปัจจัยเสี่ยงและไม่พบแผลกดทับจากตำแหน่งที่ประเมินได้');
  L.push('S (Situation): ' + S.join('; ') + ' ประเมินเมื่อเวลา ' + ftime(a.at));
  const B = [burnText(p)];
  if (p.admit) B.push('วันที่ admit ' + fdate(p.admit + 'T12:00'));
  if (p.wardIn) B.push('วันที่รับไว้ในหอผู้ป่วย ' + fdate(p.wardIn + 'T12:00') + (p.src === 'รับย้าย' ? ' (รับย้าย)' : ''));
  B.push((p.prior || []).length ? 'แผลกดทับก่อนรับไว้: ' + p.prior.map(x => nm(x.site) + ' ' + x.stage).join(', ') : 'ไม่มีแผลกดทับก่อนรับไว้');
  if (p.ud) B.push('โรคประจำตัว/ข้อมูลสำคัญ: ' + p.ud);
  if (c.burn.length) B.push(c.burn.join('; '));
  L.push('B (Background): ' + B.join('\n   '));
  const A = [];
  if (vit(a.v || {})) A.push(vit(a.v));
  A.push(c.factors.length ? 'ปัจจัยเสี่ยง: ' + c.factors.join('; ') : 'ไม่พบปัจจัยเสี่ยงตามแนวปฏิบัติ');
  for (const s of [...c.pi, ...c.red, ...c.iad]) A.push(skinText(s, sk[s], p));
  if (c.cov.length) A.push('ประเมินไม่ได้ (มีแผลไหม้/ผ้าปิดแผล): ' + c.cov.map(nm).join(', '));
  if (c.nutRisk) A.push('โภชนาการ: ' + c.nutList.join('; '));
  const did = c.actions.filter(x => (a.did || {})[x.id]).map(x => x.t);
  if (did.length) A.push('ให้การพยาบาลแล้ว: ' + did.join('; '));
  const ev = [...((a.ev || {}).list || []), (a.ev || {}).note].filter(Boolean); if (ev.length) A.push('ผลลัพธ์: ' + ev.join('; '));
  L.push('A (Assessment): ' + A.join('\n   '));
  const R = [];
  if (!hand) {
    if (c.pi.length) R.push('ขอให้ร่วมประเมินแผลกดทับและพิจารณาแผนการรักษา');
    if (c.deep.length && to === 'แพทย์') R.push('ขอพิจารณาปรึกษาพยาบาลออสโตมีและแผล');
    if (to === 'แพทย์') {
      if (c.nutRisk) R.push('ขอพิจารณาประเมินและดูแลด้านโภชนาการ');
      if (c.f.map) R.push('ขอแผนการดูแลเรื่อง MAP ต่ำ');
      if ((a.burn || {}).graft) R.push('ขอยืนยันข้อจำกัดในการจัดท่าหลังปลูกถ่ายผิวหนัง');
    }
    if (c.red.length && !c.pi.length) R.push('รายงานเพื่อทราบ จะเฝ้าระวังรอยแดงและรายงานซ้ำหากกดแล้วไม่จาง');
  } else {
    const undone = c.actions.filter(x => x.rec && !(a.did || {})[x.id] && !['m7', 'w4', 'w3'].includes(x.id)).map(x => x.t);
    if (undone.length) R.push('กิจกรรมที่ยังไม่ได้บันทึกว่าทำ: ' + undone.join('; '));
    if (c.todo.length) R.push('ตำแหน่งที่ยังไม่ได้ประเมิน: ' + c.todo.map(nm).join(', '));
  }
  if (c.turn) R.push((hand ? 'ขอให้' : 'แผนการพยาบาล: ') + 'พลิกตัวทุก ' + c.turn + ' ชั่วโมง (' + c.why + ')');
  R.push((hand ? 'ขอให้' : '') + 'ประเมินผิวหนังทุกครั้งที่เปลี่ยนท่า และประเมินปัจจัยเสี่ยงซ้ำทุก 8 ชั่วโมง');
  if (a.rNote) R.push(a.rNote);
  L.push('R (Recommendation): ' + numbered(R));
  L.push('', 'ผู้รับรายงาน: ' + (r.who || '....................') + '  เวลา: ' + (r.at ? ftime(r.at) : '..........'), 'คำสั่ง/การตอบกลับ (ทวนซ้ำแล้ว ' + (r.back ? '✓' : '☐') + '): ' + (r.order || '....................'));
  return sp(L.join('\n'));
}

// สิ่งที่ยังขาด เพื่อให้บันทึกถูกต้องครบถ้วนก่อนใช้
function gaps(a, p) {
  const c = compute(a, p), g = [], sk = a.skin || {};
  if (!a.by) g.push('ชื่อผู้ประเมิน');
  if (a.f && a.f.resp && !(a.resp || []).length) g.push('ชนิดอุปกรณ์ช่วยหายใจ/ให้ O2');
  if (a.f && a.f.dev && !devList(a)) g.push('ชนิดอุปกรณ์การแพทย์อื่น');
  if (c.cols.mob && !a.surf) g.push('ชนิดที่นอน (ใช้กำหนดรอบพลิกตัว)');
  if (c.pi.some(s => !sk[s].stage)) g.push('ระดับแผลกดทับ');
  if (c.pi.some(s => !(sk[s].w && sk[s].l))) g.push('ขนาดแผลกดทับ');
  if (c.todo.length) g.push('ผิวหนังที่ยังไม่ได้ประเมิน ' + c.todo.length + ' ตำแหน่ง');
  if (!c.actions.some(x => (a.did || {})[x.id])) g.push('กิจกรรมพยาบาลที่ทำแล้ว (I)');
  const dd = a.did || {};
  if (!c.pi.length && (dd.p1 || dd.p2 || dd.p3)) g.push('ติ๊กการดูแลแผลกดทับไว้ แต่ผลตรวจผิวหนังไม่มีแผลกดทับ');
  if (!c.red.length && dd.r1) g.push('ติ๊กพลิกตัวเร็วกว่าทุก 2 ชม. ไว้ แต่ผลตรวจผิวหนังไม่มีรอยแดง');
  if (!c.nutRisk && dd.n1) g.push('ติ๊กรายงานเรื่องโภชนาการไว้ แต่ผลประเมินไม่เข้าเกณฑ์เสี่ยง');
  if (!evDone(a)) g.push('ผลลัพธ์ (E)');
  if (c.iad.length && !(a.ev || {}).moist) g.push('ผลลัพธ์ (E) เรื่องผิวหนังจากความชื้น');
  if (c.nutRisk && !(a.ev || {}).nut) g.push('ผลลัพธ์ (E) เรื่องโภชนาการ');
  return g;
}
const evDone = a => !!(a.ev && ((a.ev.list || []).length || a.ev.note));

// จัดเรียง ตัดให้เหลือ 10 ครั้งล่าสุด และคงเหตุการณ์แผลใหม่ไว้แม้ครั้งที่พบจะถูกตัดออกไป
function rebuild(p, removedId) {
  const list = [...(p.as || [])].sort((x, y) => x.at - y.at), ids = new Set(list.map(a => a.id));
  const ev = (p.events || []).filter(e => !ids.has(e.aid) && e.aid !== removedId).map(e => ({ ...e }));
  for (const a of list) for (const s of compute(a, p).newPI) {
    const f = ev.find(e => e.site === s), st = a.skin[s].stage || '';
    if (f) f.last = st; else ev.push({ site: s, stage: st, last: st, at: a.at, aid: a.id });
  }
  return { ...p, events: ev, as: list.slice(-MAXA) };
}
function due(p) {
  const a = (p.as || [])[p.as ? p.as.length - 1 : 0]; if (!a) return {};
  const c = compute(a, p), t = (p.turns || []).slice(-1)[0], base = Math.max(a.pos ? a.at : 0, t ? t.at : 0) || a.at;
  return { c, a, turn: c.turn ? base + c.turn * H : null, re: a.at + 8 * H, pos: t && t.at >= a.at ? t.pos : a.pos || (t && t.pos) || '' };
}
if (typeof module !== 'undefined') module.exports = { compute, focusText, isbarText, gaps, rebuild, due, SITES, mapOf, dayNo, diff, H };
