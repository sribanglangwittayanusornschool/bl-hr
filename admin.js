/* หลังบ้านในแอป (แอดมิน/เลขา) — แดชบอร์ด พนักงาน ใบสมัคร เอกสาร เงินเดือน-รายงาน วันขาดคน ตั้งค่า
   ใช้ฟังก์ชันกลางจาก index.html: $, esc, money, api, busy, modal, closeModal, toast, fail, fileData, ME */
var AD = { view: 'dash', staff: null, reg: null, board: null, ym: null, job: '' };
var AD_MENU = [['dash', '📊', 'ภาพรวม'], ['today', '🕘', 'วันนี้รายคน'], ['staff', '👥', 'พนักงาน'], ['reg', '📝', 'ใบสมัคร'], ['docs', '📄', 'เอกสาร'], ['pay', '💰', 'เงินเดือน'],
  ['short', '⚠️', 'ขาดคน'], ['face', '🙂', 'ใบหน้า'], ['sup', '🦺', 'ผู้ควบคุม กฟผ.'], ['set', '⚙️', 'ตั้งค่า']];
var AD_OWNER = [['usage', '📈', 'การใช้งาน'], ['backup', '🗄️', 'สำรอง/ย้อน']];
var JOBS_ALL = ['ช่าง 32', 'อพ.สธ.', 'สำนักงาน'];

function adminOpen(view) {
  if (view) AD.view = view;
  var menu = AD_MENU.concat(ME && ME.isOwner ? AD_OWNER : []);
  if (!menu.some(function (m) { return m[0] === AD.view; })) AD.view = 'dash';
  clearInterval(AD.live);
  $('adSeg').innerHTML = menu.map(function (m) { return '<button class="' + (m[0] === AD.view ? 'on' : '') + '" onclick="adminOpen(\'' + m[0] + '\')"><i>' + m[1] + '</i>' + m[2] + '</button>'; }).join('');
  $('adFace').classList.toggle('hide', AD.view !== 'face');
  $('adView').innerHTML = '';
  $('adVer').textContent = 'แอป ' + (window.FE_VERSION || '') + (ME && ME.version ? ' · ระบบ ' + ME.version : '');
  AD.loading = ({ dash: adDash, staff: adStaff, reg: adReg, docs: adDocs, pay: adPay, short: adShort, face: loadAdmin, sup: adSup, today: adToday, set: adSet, usage: adUsage, backup: adBackup })[AD.view]();
}
function ymNow() { return (ME && ME.today ? ME.today : new Date().toISOString()).slice(0, 7); }
function jobSel(id, val, all) { return '<select id="' + id + '">' + (all ? '<option value="">ทุกงาน</option>' : '') + JOBS_ALL.map(function (j) { return '<option' + (j === val ? ' selected' : '') + '>' + j + '</option>'; }).join('') + '</select>'; }
function downloadFile(f, url) {
  try {
    var bin = atob(f.data), u8 = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    var href = URL.createObjectURL(new Blob([u8], { type: f.mime }));
    var a = document.createElement('a'); a.href = href; a.download = f.name; document.body.appendChild(a); a.click(); a.remove();
    modal('<div class="res"><div class="ic">📄</div><h3>' + esc(f.name) + '</h3><a class="btn" href="' + href + '" target="_blank" download="' + esc(f.name) + '">เปิด / บันทึกไฟล์</a>' +
      (url ? '<a class="btn sec" href="' + esc(url) + '" target="_blank">เปิดใน Google Drive</a>' : '') + '<button class="btn sec" onclick="closeModal()">ปิด</button></div>');
  } catch (e) { fail(e); }
}
function viewFile(action, p) {
  busy('กำลังเปิดไฟล์…');
  api(action, p).then(function (r) {
    var f = r.file;
    if (/^image\//.test(f.mime)) modal('<img src="data:' + f.mime + ';base64,' + f.data + '" style="width:100%;border-radius:8px"><button class="btn sec" onclick="closeModal()">ปิด</button>');
    else downloadFile(f);
  }).catch(fail);
}

/* ---------- ภาพรวม ---------- */
function adDash() {
  busy('กำลังโหลด…');
  AD.bd = AD.bd || { ym: '', job: '' };
  api('dash').then(function (r) {
    closeModal(); var P = r.pending;
    if (AD.view !== 'dash') return;
    var T = { total: 0, on: 0, late: 0, leave: 0, none: 0 };
    r.jobs.forEach(function (j) { T.total += j.total; T.on += j.in - j.late; T.late += j.late; T.leave += j.leave; T.none += j.none; });
    var tiles = [['boss', '✅', 'ใบลา', P.leave], ['boss', '⏱', 'อุทธรณ์/แก้เวลา', P.fix], ['boss', '🙂', 'ใบหน้า', P.face], ['reg', '📝', 'ใบสมัครใหม่', P.reg], ['docs', '📄', 'เอกสารรอตรวจ', P.doc]];
    $('adView').innerHTML =
      (ME.isOwner && r.issues ? '<div class="card" style="border-color:var(--gold2);cursor:pointer" onclick="adminOpen(\'usage\')"><b>📈 มีปัญหาการใช้งานที่ยังไม่ได้แก้ ' + r.issues + ' รายการ</b> <span class="mut">แตะเพื่อดู</span></div>' : '') +
      '<div class="card"><h3>วันนี้ <span class="mut" style="font-weight:400">' + esc(r.today) + ' · ' + esc(r.now) + ' น.</span></h3>' + (r.workday ? '' : '<div class="chip warn" style="margin-bottom:8px">วันหยุด ' + esc(r.holiday || '') + '</div>') +
      (r.jobs.length ? statTiles([{ v: T.on, l: 'ตรงเวลา', s: 'จาก ' + T.total + ' คน', k: 'on' }, { v: T.late, l: 'สาย', s: 'คน', k: 'late' }, { v: T.leave, l: 'ลา', s: 'คน', k: 'lv' }, { v: T.none, l: 'ยังไม่มา', s: 'คน', k: 'none' }]) +
        '<div style="margin-top:10px">' + r.jobs.map(function (j) {
          return hbar(j.job, j.total + ' คน', [['on', j.in - j.late], ['late', j.late], ['lv', j.leave], ['none', j.none]], j.total, (j.in) + '/' + j.total) +
            (j.none && r.workday ? '<details style="margin:-2px 0 6px"><summary class="mut" style="font-size:13px">ยังไม่ลงเวลา ' + j.none + ' คน — ดูรายชื่อ</summary><div class="mut" style="font-size:13.5px">' + j.noneList.map(esc).join('<br>') + '</div></details>' : '');
        }).join('') + '</div>' + lgd(['on', 'late', 'lv', 'none']) : '<div class="mut">ยังไม่มีพนักงานที่เริ่มงาน</div>') + '<button class="btn sec" onclick="adminOpen(\'today\')">🕘 ดูสถานะรายคนทั้งหมด</button></div>' +
      (P.face ? '<div class="card" style="border-color:var(--bad);cursor:pointer" onclick="go(\'boss\')"><b>🙂 มีคำขอลงทะเบียนใบหน้ารออนุมัติ ' + P.face + ' รายการ</b><br><span class="mut" style="font-size:13.5px">พนักงานจะสแกนหน้าลงเวลาไม่ได้จนกว่าจะอนุมัติ — แตะเพื่อไปที่หน้าอนุมัติ</span></div>' : '') +
      '<div id="rdBox"></div>' +
      '<div class="card"><h3>รอดำเนินการ</h3><div class="grid2">' + tiles.map(function (t) {
        return '<button class="tile" onclick="' + (t[0] === 'boss' ? "go('boss')" : "adminOpen('" + t[0] + "')") + '"><i>' + t[1] + '</i>' + t[2] + (t[3] ? '<span class="badge">' + t[3] + '</span>' : '') + '</button>';
      }).join('') + '</div></div>' +
      '<div id="bdBox"><div class="card mut" style="text-align:center"><div class="spin"></div>กำลังสรุปสถิติรายเดือน…</div></div>' +
      '<div class="card mut" style="font-size:13.5px">ลิงก์ใบสมัครงานออนไลน์ (ส่งในกลุ่ม LINE ได้ ข้อมูลเข้าระบบ HR ทันที):<br><input readonly value="' + esc(location.origin + location.pathname.replace(/[^\/]*$/, '') + 'apply/') + '" onclick="this.select()"></div>';
    bdLoad(); rdLoad(P.face);
  }).catch(fail);
}
/* ---------- ความพร้อมก่อนเริ่มงาน: ใครยังไม่ได้ลงทะเบียนใบหน้า (ยังสแกนลงเวลาไม่ได้) ---------- */
function rdLoad(waiting) {
  api('staffList').then(function (r) {
    AD.staff = AD.staff || r;
    var box = $('rdBox'); if (!box || AD.view !== 'dash') return;
    var L = r.list.filter(function (e) { return e.job !== 'สำนักงาน' && e.status !== 'ลาออก' && e.payroll !== 'N'; });
    var no = L.filter(function (e) { return !e.face; });
    if (!L.length || !no.length) { box.innerHTML = ''; return; }
    AD.rdNo = no;
    var by = {}; no.forEach(function (e) { (by[e.job] = by[e.job] || []).push(e); });
    box.innerHTML = '<div class="card" style="border-color:var(--gold2)"><h3>ความพร้อมลงเวลา <span class="badge">' + no.length + '</span></h3>' +
      hbar('ลงทะเบียนใบหน้าแล้ว', L.length + ' คน', [['on', L.length - no.length], ['none', no.length]], L.length, (L.length - no.length) + '/' + L.length) +
      '<div class="mut" style="font-size:13.5px;margin:4px 0 6px">ยังไม่ได้ลงทะเบียนใบหน้า <b>' + no.length + ' คน</b>' + (waiting ? ' (ในนี้ส่งรูปแล้วรออนุมัติ ' + waiting + ' คน)' : '') + ' — คนกลุ่มนี้ยังสแกนลงเวลาไม่ได้</div>' +
      '<details><summary class="mut" style="font-size:13.5px">ดูรายชื่อ</summary><div style="font-size:14px;margin-top:4px">' + Object.keys(by).map(function (j) {
        return '<b>' + esc(j) + ' (' + by[j].length + ')</b><br>' + by[j].map(function (e) { return esc(e.id + ' ' + e.name); }).join('<br>');
      }).join('<br>') + '</div></details>' +
      '<button class="btn sec" onclick="rdCopy()">📋 คัดลอกข้อความแจ้งพนักงาน (ส่งในกลุ่ม LINE)</button></div>';
  }).catch(function () { });
}
function rdCopy() {
  var url = location.origin + location.pathname.replace(/[^\/]*$/, '');
  var t = 'แจ้งพนักงาน หจก.บี.แอล.เอ็นจิเนียร์\nกรุณาลงทะเบียนใบหน้าในระบบลงเวลาให้เสร็จก่อนวันเริ่มงาน\n\n' +
    '1) เปิดลิงก์นี้ด้วย Safari (iPhone) หรือ Chrome (Android)\n' + url + '\n' +
    '2) เข้าสู่ระบบด้วยรหัสพนักงาน (ดูหน้าชื่อด้านล่าง) · PIN ครั้งแรก = เลขบัตรประชาชน 6 หลักท้าย แล้วตั้ง PIN ใหม่\n' +
    '3) กดยินยอมการใช้ข้อมูล แล้วอนุญาต "ตำแหน่ง" และ "กล้อง"\n' +
    '4) กด "ลงทะเบียนใบหน้า" ทำตามที่จอบอก แล้วกดส่ง รอแอดมินอนุมัติ\n\n' +
    'รายชื่อที่ยังไม่ได้ลงทะเบียนใบหน้า (' + AD.rdNo.length + ' คน)\n' + AD.rdNo.map(function (e, i) { return (i + 1) + '. ' + e.id + ' ' + e.name; }).join('\n') +
    '\n\nติดปัญหา แจ้งแอดมินได้เลย';
  var done = function () { toast('คัดลอกแล้ว นำไปวางในกลุ่ม LINE ได้เลย'); };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(done, function () { rdShow(t); }); else rdShow(t);
}
function rdShow(t) { modal('<h3>ข้อความแจ้งพนักงาน</h3><textarea rows="12" onclick="this.select()" style="width:100%">' + esc(t) + '</textarea><button class="btn sec" onclick="closeModal()">ปิด</button>'); }
function bdMove(k) { var ym = AD.bd.ym || ymNow(), y = +ym.slice(0, 4), m = +ym.slice(5) + k; if (m < 1) { m = 12; y--; } if (m > 12) { m = 1; y++; } AD.bd.ym = y + '-' + ('0' + m).slice(-2); bdLoad(); }
function bdJob(j) { AD.bd.job = j; bdLoad(); }
function bdLoad() {
  var box = $('bdBox'); if (!box) return;
  box.style.opacity = .5;
  api('board', { ym: AD.bd.ym, job: AD.bd.job }).then(function (r) {
    var box = $('bdBox'); if (!box || AD.view !== 'dash') return;
    box.style.opacity = 1; AD.bd.ym = r.ym; AD.bd.data = r;
    var t = r.tot, K4 = ['on', 'late', 'lv', 'ab'];
    var maxLate = Math.max.apply(null, r.topLate.map(function (x) { return x.lateMin; }).concat([1])), maxAb = Math.max.apply(null, r.topAbsent.map(function (x) { return x.ab; }).concat([1])),
      maxLv = Math.max.apply(null, r.leaveBy.map(function (x) { return x.days; }).concat([1]));
    var empty = '<div class="mut">ไม่มี</div>';
    box.innerHTML =
      '<div class="card"><h3>สถิติการมาทำงานรายเดือน</h3><div class="mnav"><button onclick="bdMove(-1)" aria-label="เดือนก่อน">‹</button><b>' + esc(r.monthText) + '</b><button onclick="bdMove(1)" aria-label="เดือนถัดไป"' + (r.isCur ? ' disabled' : '') + '>›</button></div>' +
      '<div class="seg">' + [''].concat(r.jobs).map(function (j) { return '<button class="' + (j === r.job ? 'on' : '') + '" onclick="bdJob(\'' + esc(j) + '\')">' + esc(j || 'ทุกงาน') + '</button>'; }).join('') + '</div>' +
      '<div class="bdtop">' + ringSvg(t.rate, 'มาทำงาน') + statTiles([{ v: fmtN(t.on), l: 'ตรงเวลา', s: 'คน-วัน', k: 'on' }, { v: t.late, l: 'สาย', s: 'ครั้ง · ' + t.lateMin + ' นาที', k: 'late' }, { v: fmtN(t.lv), l: 'ลา', s: 'วัน', k: 'lv' }, { v: fmtN(t.ab), l: 'ขาด', s: 'วัน', k: 'ab' }]) + '</div>' +
      '<div class="bdline">พนักงาน <b>' + t.people + '</b> คน · วันทำงานรวม <b>' + t.work + '</b> คน-วัน' + (t.missingOut ? ' · ลืมลงเวลาออก <b>' + t.missingOut + '</b> ครั้ง' : '') + (t.manual ? ' · แก้เวลาย้อนหลัง <b>' + t.manual + '</b> วัน' : '') + '</div></div>' +
      '<div class="card"><h3>รายวันของเดือนนี้ <span class="mut" style="font-weight:400">(จำนวนคน)</span></h3>' + stackBars(r.days.map(function (d) { return { label: d.label, on: d.on, late: d.late, lv: d.lv, ab: d.ab, tip: d.text + ': ' + kindTip(d, 'คน') }; }), K4, 'คน') + '</div>' +
      '<div class="card"><h3>ย้อนหลัง 6 เดือน <span class="mut" style="font-weight:400">(สาย ลา ขาด)</span></h3>' + stackBars(r.months.map(function (m) { return { label: m.label, late: m.late, lv: m.lv, ab: m.ab, tip: m.label + ': สาย ' + m.late + ' ครั้ง (' + m.lateMin + ' นาที) · ลา ' + fmtN(m.lv) + ' วัน · ขาด ' + fmtN(m.ab) + ' วัน' }; }), ['late', 'lv', 'ab'], 'ครั้ง/วัน') + '</div>' +
      (r.byJob.length > 1 ? '<div class="card"><h3>แยกตามงาน</h3>' + r.byJob.map(function (j) {
        return hbar(j.job, j.people + ' คน', [['on', j.present - j.late], ['late', j.late], ['lv', j.lv], ['ab', j.ab]], j.work, (j.work ? Math.round(j.present / j.work * 100) : 0) + '%') +
          '<div class="mut" style="font-size:12.5px;margin:-4px 0 4px">สาย ' + j.late + ' ครั้ง (' + j.lateMin + ' นาที) · ลา ' + fmtN(j.lv) + ' วัน · ขาด ' + fmtN(j.ab) + ' วัน</div>';
      }).join('') + lgd(K4) + '</div>' : '') +
      lateWarnCard(r) +
      '<div class="card"><h3>มาสายมากที่สุด</h3>' + (r.topLate.map(function (x) { return hbar(x.name, x.job, [['late', x.lateMin]], maxLate, x.late + ' ครั้ง · ' + x.lateMin + ' น.'); }).join('') || empty) + '</div>' +
      '<div class="card"><h3>เวลาเข้างานที่สายที่สุด <span class="mut" style="font-weight:400">(เริ่มงาน ' + esc(r.workStart) + ')</span></h3><div class="list">' + (r.lateList.map(function (l) {
        return '<div class="it"><span><b>' + esc(l.name) + '</b><br><small class="k">' + esc(l.d) + ' · ' + esc(l.job) + ' · เข้า ' + esc(l.in) + ' น.</small></span><span class="chip warn">สาย ' + l.min + ' นาที</span></div>';
      }).join('') || empty) + '</div>' + (r.lateCount > r.lateList.length ? '<div class="mut" style="font-size:13px">แสดง ' + r.lateList.length + ' จาก ' + r.lateCount + ' ครั้ง</div>' : '') + '</div>' +
      '<div class="card"><h3>ขาดงาน</h3>' + (r.topAbsent.map(function (x) { return hbar(x.name, x.job, [['ab', x.ab]], maxAb, fmtN(x.ab) + ' วัน'); }).join('') || empty) + '</div>' +
      '<div class="card"><h3>การลาแยกตามประเภท</h3>' + (r.leaveBy.map(function (x) { return hbar(x.name, '', [['lv', x.days]], maxLv, fmtN(x.days) + ' วัน'); }).join('') || empty) +
        (r.topLeave.length ? '<div class="mut" style="font-size:13.5px;margin-top:6px">ลามากที่สุด: ' + r.topLeave.slice(0, 5).map(function (x) { return esc(x.name) + ' ' + fmtN(x.lv) + ' วัน'; }).join(' · ') + '</div>' : '') + '</div>' +
      '<div class="card"><h3>ตารางรายคน</h3><div class="scrollx"><table class="mx"><tr><th>ชื่อ</th><th>งาน</th><th>มา</th><th>สาย<br>(ครั้ง)</th><th>สาย<br>(นาที)</th><th>ลา</th><th>ขาด</th><th>ลืม<br>ลงออก</th><th>เข้าเฉลี่ย</th></tr>' +
      r.people.map(function (x) { var z = function (v) { return +v ? fmtN(v) : '·'; };
        return '<tr><td class="l">' + esc(x.name) + '</td><td>' + esc(x.job) + '</td><td>' + fmtN(x.present) + '/' + x.work + '</td><td>' + z(x.late) + '</td><td' + (r.lateWarn && x.lateMin > r.lateWarn ? ' style="font-weight:700;color:var(--bad)"' : '') + '>' + z(x.lateMin) + '</td><td>' + z(x.lv) + '</td><td' + (x.ab ? ' style="font-weight:700;color:var(--bad)"' : '') + '>' + z(x.ab) + '</td><td>' + z(x.mo) + '</td><td>' + esc(x.avgIn || '·') + '</td></tr>'; }).join('') +
      '</table></div><button class="btn sec" style="margin-top:10px" onclick="bdCsv()">⬇︎ ดาวน์โหลดตาราง (CSV)</button></div>';
  }).catch(function (e) { var box = $('bdBox'); if (box) { box.style.opacity = 1; box.innerHTML = '<div class="card"><b>โหลดสถิติรายเดือนไม่สำเร็จ</b><div class="mut">' + esc(e.message || e) + '</div><button class="btn sec" onclick="bdLoad()">ลองใหม่</button></div>'; } });
}
function bdCsv() {
  var r = AD.bd.data; if (!r) return;
  var q = function (v) { return '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"'; };
  var rows = [['รหัส', 'ชื่อ-สกุล', 'งาน', 'วันทำงาน', 'มา', 'สาย(ครั้ง)', 'สาย(นาที)', 'ลา', 'ขาด', 'ลืมลงออก', 'เข้างานเฉลี่ย']].concat(r.people.map(function (x) { return [x.id, x.name, x.job, x.work, x.present, x.late, x.lateMin, x.lv, x.ab, x.mo, x.avgIn]; }));
  var a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['﻿' + rows.map(function (x) { return x.map(q).join(','); }).join('\r\n')], { type: 'text/csv;charset=utf-8' }));
  a.download = 'สถิติการมาทำงาน-' + r.ym + (r.job ? '-' + r.job : '') + '.csv'; document.body.appendChild(a); a.click(); a.remove();
}

/* ---------- พนักงาน ---------- */
var EMP_FIELDS = [['name', 'ชื่อ-สกุล'], ['job', 'งาน', 'job'], ['position', 'ตำแหน่ง'], ['unit', 'หน่วยงาน กฟผ.', 'unit'], ['edu', 'วุฒิ', 'edu'], ['wage', 'ค่าจ้าง/เดือน', 'num'],
  ['startDate', 'วันเริ่มงาน', 'date'], ['endDate', 'วันสิ้นสุด', 'date'], ['idCard', 'เลขบัตรประชาชน', 'tel'], ['birth', 'วันเกิด', 'date'], ['phone', 'โทร', 'tel'], ['email', 'อีเมล'],
  ['bank', 'ธนาคาร'], ['account', 'เลขบัญชี', 'tel'], ['address', 'ที่อยู่'], ['role', 'บทบาท', 'role'], ['approver', 'ผู้อนุมัติ (รหัส)'], ['sso', 'ประกันสังคม', 'yn'], ['payroll', 'คิดเงินเดือน', 'yn'],
  ['vacation', 'สิทธิพักร้อน (วัน)', 'num'], ['extraDocs', 'ใบรับรองเฉพาะคน', 'docs'], ['status', 'สถานะ', 'status']];
function adStaff() {
  busy('กำลังโหลด…');
  api('staffList').then(function (r) {
    closeModal(); AD.staff = r;
    $('adView').innerHTML = '<div class="card"><div class="row"><input id="stQ" placeholder="ค้นหาชื่อ/รหัส" oninput="stDraw()"><div style="flex:0 0 40%">' + jobSel('stJob', '', true) + '</div></div>' +
      '<button class="btn" onclick="stEdit(\'\')">+ เพิ่มพนักงาน</button><button class="btn sec" onclick="anOpen()">🖨️ ประกาศผลการคัดเลือก / บัญชีรายชื่อ (PDF)</button><div id="stList" class="list"></div></div>';
    $('stJob').onchange = stDraw; stDraw();
  }).catch(fail);
}
function stDraw() {
  var q = ($('stQ').value || '').trim().toLowerCase(), j = $('stJob').value;
  var L = AD.staff.list.filter(function (e) { return (!j || e.job === j) && (!q || (e.id + ' ' + e.name).toLowerCase().indexOf(q) >= 0); });
  $('stList').innerHTML = '<div class="mut" style="font-size:13px">' + L.length + ' คน · ✓หน้า = ลงทะเบียนใบหน้าแล้ว · เอกสาร = ผ่าน/ทั้งหมด</div>' + L.map(function (e) {
    return '<div class="it" onclick="stEdit(\'' + esc(e.id) + '\')" style="cursor:pointer"><div><b>' + esc(e.id) + '</b> ' + esc(e.name) + (e.role === 'เจ้าของ' ? ' <span class="chip warn">เจ้าของ</span>' : e.role === 'แอดมิน' ? ' <span class="chip ok">แอดมิน</span>' : '') + (e.status === 'ลาออก' ? ' <span class="chip">ลาออก</span>' : '') +
      '<br><small class="k">' + esc(e.job + (e.unit ? ' · ' + e.unit : '') + (e.position ? ' · ' + e.position : '')) + '</small></div><div style="text-align:right;flex:0 0 auto">' +
      (e.face ? '<span class="chip ok">✓หน้า</span>' : '<span class="chip">ไม่มีหน้า</span>') + (e.docs ? '<br><span class="chip ' + (e.docsLate ? 'bad' : '') + '">เอกสาร ' + e.docs + '</span>' : '') + '</div></div>';
  }).join('');
}
function stEdit(id) {
  var e = id ? AD.staff.list.filter(function (x) { return x.id === id; })[0] : { job: 'ช่าง 32', role: 'พนักงาน', sso: 'Y', payroll: 'Y', status: 'ทำงาน' };
  var units = AD.staff.units, reqs = AD.staff.docReqs.filter(function (q) { return q.mandatory === 'N'; });
  var inp = function (f) {
    var k = f[0], v = e[k] == null ? '' : e[k], t = f[2];
    if (t === 'job') return '<select id="se_' + k + '">' + JOBS_ALL.map(function (j) { return '<option' + (j === v ? ' selected' : '') + '>' + j + '</option>'; }).join('') + '</select>';
    if (t === 'role') return '<select id="se_' + k + '">' + (ME.isOwner ? ['พนักงาน', 'หัวหน้า', 'แอดมิน', 'เจ้าของ'] : (v === 'แอดมิน' || v === 'เจ้าของ') ? [v] : ['พนักงาน', 'หัวหน้า']).map(function (j) { return '<option' + (j === v ? ' selected' : '') + '>' + j + '</option>'; }).join('') + '</select>';
    if (t === 'yn') return '<select id="se_' + k + '"><option' + (v !== 'N' ? ' selected' : '') + '>Y</option><option' + (v === 'N' ? ' selected' : '') + '>N</option></select>';
    if (t === 'status') return '<select id="se_' + k + '">' + ['ทำงาน', 'ลาออก'].map(function (j) { return '<option' + (j === v ? ' selected' : '') + '>' + j + '</option>'; }).join('') + '</select>';
    if (t === 'edu') return '<select id="se_' + k + '">' + ['', 'ปวส.', 'ต่ำกว่า ปวช.', 'ปวช.', 'ปริญญาตรี'].map(function (j) { return '<option' + (j === v ? ' selected' : '') + '>' + j + '</option>'; }).join('') + '</select>';
    if (t === 'unit') return '<input id="se_' + k + '" list="unitList" value="' + esc(v) + '"><datalist id="unitList">' + units.map(function (u) { return '<option value="' + esc(u.unit) + '">' + esc(u.job) + '</option>'; }).join('') + '</datalist>';
    if (t === 'docs') return reqs.map(function (q) { var on = String(v).split(',').indexOf(q.code) >= 0; return '<label style="display:flex;gap:6px;align-items:center;color:var(--ink);margin:4px 0"><input type="checkbox" class="se_doc" value="' + esc(q.code) + '" style="width:auto"' + (on ? ' checked' : '') + '> ' + esc(q.name) + '</label>'; }).join('');
    return '<input id="se_' + k + '" type="' + (t === 'date' ? 'date' : t === 'num' ? 'number' : 'text') + '"' + (t === 'tel' ? ' inputmode="numeric"' : '') + ' value="' + esc(v) + '">';
  };
  modal('<h3>' + (id ? 'แก้ไข ' + esc(id) : 'เพิ่มพนักงาน') + '</h3>' + EMP_FIELDS.map(function (f) { return '<label>' + esc(f[1]) + '</label>' + inp(f); }).join('') +
    '<button class="btn" onclick="stSave(\'' + esc(id) + '\')">บันทึก</button>' +
    (id ? '<div class="row"><button class="btn sec" onclick="stPin(\'' + esc(id) + '\')">รีเซ็ต PIN</button><button class="btn sec" onclick="stFace(\'' + esc(id) + '\')">ล้างใบหน้า</button></div>' +
      '<button class="btn sec" onclick="dcFor(\'' + esc(id) + '\')">ดู/ส่งเอกสารแทน</button><button class="btn sec" onclick="stApp(\'' + esc(id) + '\')">📄 ใบสมัคร A4 ของพนักงานคนนี้</button>' : '') +
    '<button class="btn sec" onclick="closeModal()">ยกเลิก</button>');
}
function stSave(id) {
  var d = {};
  EMP_FIELDS.forEach(function (f) { if (f[2] === 'docs') return; var el = $('se_' + f[0]); if (el) d[f[0]] = el.value.trim(); });
  d.extraDocs = Array.prototype.map.call(document.querySelectorAll('.se_doc:checked'), function (x) { return x.value; }).join(',');
  busy('กำลังบันทึก…');
  api('staffSave', { id: id || null, data: d }).then(function (r) {
    if (r.pin) modal('<div class="res"><div class="ic">✅</div><h3>เพิ่มพนักงานแล้ว</h3><div>รหัส <b>' + esc(r.id) + '</b> · PIN แรก <b>' + esc(r.pin) + '</b><br><small class="k">เข้าระบบครั้งแรกแล้วระบบจะให้ตั้ง PIN ใหม่</small></div><button class="btn" onclick="adStaff()">ตกลง</button></div>');
    else { toast('บันทึกแล้ว'); adStaff(); }
  }).catch(fail);
}
function stPin(id) {
  if (!confirm('ตั้ง PIN ใหม่ให้ ' + id + ' ?')) return;
  busy(); api('staffResetPin', { empId: id }).then(function (r) { modal('<div class="res"><div class="ic">🔑</div><h3>PIN ใหม่ของ ' + esc(id) + '</h3><div class="clock">' + esc(r.pin) + '</div><div class="mut">แจ้งพนักงาน · เข้าระบบแล้วต้องตั้ง PIN ใหม่</div><button class="btn" onclick="closeModal()">ตกลง</button></div>'); }).catch(fail);
}
function stFace(id) {
  if (!confirm('ล้างใบหน้าของ ' + id + ' ? พนักงานต้องลงทะเบียนใบหน้าใหม่ก่อนลงเวลา')) return;
  busy(); api('faceReset', { empId: id }).then(function () { toast('ล้างใบหน้าแล้ว'); adStaff(); }).catch(fail);
}

/* ---------- ใบสมัคร (ลงทะเบียนออนไลน์) ---------- */
var REG_C = { 'รอตรวจ': 'warn', 'ขาดเอกสาร': 'bad', 'ไม่ผ่าน': 'bad', 'รับเข้าทำงาน': 'ok', 'ยกเลิก': '' };
function adReg() {
  busy('กำลังโหลด…');
  api('regList').then(function (r) {
    closeModal(); AD.reg = r;
    var st = ['รอตรวจ', 'ขาดเอกสาร', 'รับเข้าทำงาน', 'ไม่ผ่าน'];
    $('adView').innerHTML = '<div class="card"><h3>ใบสมัคร / ลงทะเบียนพนักงาน</h3><button class="btn sec mini" onclick="anOpen()">🖨️ ประกาศผลการคัดเลือก (PDF)</button><div class="seg" id="rgSeg">' + [''].concat(st).map(function (s) {
      var n = r.list.filter(function (x) { return !s || x.status === s; }).length;
      return '<button onclick="rgDraw(\'' + s + '\')" data-s="' + s + '">' + (s || 'ทั้งหมด') + ' ' + n + '</button>';
    }).join('') + '</div><div id="rgList" class="list"></div></div>';
    rgDraw('รอตรวจ');
  }).catch(fail);
}
function rgDraw(s) {
  document.querySelectorAll('#rgSeg button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-s') === s); });
  var L = AD.reg.list.filter(function (x) { return !s || x.status === s; });
  $('rgList').innerHTML = L.map(function (x) {
    return '<div class="it" style="cursor:pointer" onclick="rgOpen(\'' + esc(x.no) + '\')"><div><b>' + esc(x.name) + '</b> <small class="k">' + esc(x.no) + '</small><br><small class="k">' + esc(x.job + ' · ' + x.phone + ' · ส่ง ' + String(x.stamp).slice(0, 16) + ' · เอกสาร ' + x.docs.length) + (x.old ? ' · พนักงานเดิม' : '') + '</small></div>' +
      (isReserve(x) ? '<span class="chip warn">สำรอง</span> ' : '') + '<span class="chip ' + (REG_C[x.status] || '') + '">' + esc(x.status) + (x.empId ? ' ' + esc(x.empId) : '') + '</span></div>';
  }).join('') || '<div class="mut">ไม่มีรายการ</div>';
}
function rgOpen(no) {
  var x = AD.reg.list.filter(function (r) { return r.no === no; })[0];
  var units = AD.reg.units.map(function (u) { return u.split('|'); });
  var job = x.job === 'อื่น ๆ' ? 'อื่น ๆ: ' + (x.jobOther || '-') : x.job + (x.dept ? ' · ' + x.dept : '');
  var info = [['งานที่สมัคร', job], ['ตำแหน่ง', x.skill], ['วุฒิ', x.edu], ['เลขบัตร', x.idCard], ['วันเกิด', x.birth + (rgAge(x.birth) !== '' ? ' (อายุ ' + rgAge(x.birth) + ' ปี)' : '')], ['ชื่อเล่น', x.nick],
    ['เชื้อชาติ / สัญชาติ / ศาสนา', [x.race, x.nation, x.religion].filter(String).join(' / ')], ['โรคประจำตัว', x.disease], ['โทร', x.phone], ['อีเมล / LINE', x.line], ['ที่อยู่', x.address],
    ['ผู้ติดต่อฉุกเฉิน', [x.emgName, x.emgRel && '(' + x.emgRel + ')', x.emgPhone].filter(Boolean).join(' ')], ['บัญชี', (x.bank || '') + ' ' + (x.account || '')], ['พนักงานเดิม', x.old ? 'ใช่' : 'ไม่ใช่'], ['หมายเหตุ', x.note]];
  var grid = function (title, head, rows) {
    return rows && rows.length ? '<h3 style="margin-top:10px">' + title + '</h3><div class="scrollx"><table class="mx"><tr>' + head.map(function (h) { return '<th>' + h + '</th>'; }).join('') + '</tr>' +
      rows.map(function (r) { return '<tr>' + r.map(function (c) { return '<td class="l">' + esc(c || '-') + '</td>'; }).join('') + '</tr>'; }).join('') + '</table></div>' : '';
  };
  var unitGuess = x.dept && units.some(function (u) { return u[1] === x.dept; }) ? x.dept : '';
  modal('<h3>' + esc(x.name) + ' <small class="k">' + esc(x.no) + '</small>' + (isReserve(x) ? ' <span class="chip warn">รายชื่อสำรอง</span>' : '') + '</h3>' +
    (x.status !== 'รับเข้าทำงาน' ? '<button class="btn sec" onclick="rgReserve(\'' + esc(x.no) + '\',' + (isReserve(x) ? 'false' : 'true') + ')">' + (isReserve(x) ? '↩️ เอาออกจากรายชื่อสำรอง' : '⭐ ตั้งเป็นรายชื่อสำรอง (ในประกาศรายชื่อ)') + '</button>' : '') +
    '<button class="btn sec" onclick="rgPrint(\'' + esc(x.no) + '\')">🖨️ ดู / พิมพ์ใบสมัคร A4</button>' +
    '<div class="list">' + info.map(function (i) { return '<div class="it"><small class="k">' + esc(i[0]) + '</small><span style="text-align:right">' + esc(i[1] || '-') + '</span></div>'; }).join('') + '</div>' +
    (beHas(6, 8) ? '<details style="margin-top:8px"' + (posInfo(x.skill) ? '' : ' open') + '><summary style="font-weight:700;color:var(--g);cursor:pointer">✏️ แก้ไขงาน / ตำแหน่งในใบสมัคร' + (posInfo(x.skill) ? '' : ' <span class="chip warn">ตำแหน่งไม่ตรงตัวเลือก</span>') + '</summary>' +
      '<div class="row"><div><label>งาน</label><select id="reJob" onchange="reJobChange()">' + AN_JOB.map(function (j) { return '<option' + (j === (AN_JOB.indexOf(x.job) >= 0 ? x.job : 'อื่น ๆ') ? ' selected' : '') + '>' + j + '</option>'; }).join('') + '</select></div>' +
      '<div><label>ตำแหน่ง</label><div id="rePosBox">' + rePosSel(AN_JOB.indexOf(x.job) >= 0 ? x.job : 'อื่น ๆ', x.skill || '') + '</div></div></div>' +
      '<input id="reText" placeholder="พิมพ์ตำแหน่ง" value="' + esc(posInfo(x.skill) ? '' : (x.skill || x.jobOther || '')) + '"' + (posInfo(x.skill) ? ' style="display:none"' : '') + '>' +
      '<button class="btn sec" onclick="reSave(\'' + esc(x.no) + '\')">บันทึกตำแหน่ง</button></details>' :
      '<div class="mut" style="margin-top:8px">✏️ ปุ่มแก้ตำแหน่งในใบสมัครจะขึ้นหลังอัปเดตระบบหลังบ้าน (bl6.8) · ตอนนี้เลือกตำแหน่งได้ตอนกด “รับเข้าทำงาน” และแก้ได้ที่เมนูพนักงาน</div>') +
    grid('การศึกษา', ['วุฒิ', 'สถาบัน', 'สาขา', 'ปีที่จบ'], x.eduList) + grid('ประสบการณ์ทำงาน', ['ระยะเวลา', 'สถานที่ทำงาน', 'ตำแหน่ง', 'เงินเดือน'], x.expList) +
    '<h3 style="margin-top:10px">เอกสารที่แนบ</h3><div>' + (x.docs.length ? x.docs.map(function (c) { return '<button class="btn sec mini" onclick="viewFile(\'regFile\',{no:\'' + esc(x.no) + '\',code:\'' + esc(c) + '\'})">' + esc(c) + '</button>'; }).join('') : '<span class="mut">ไม่มี</span>') + '</div>' +
    (x.status === 'รับเข้าทำงาน' ? '<div class="chip ok" style="margin-top:10px">รับเข้าทำงานแล้ว รหัส ' + esc(x.empId) + '</div><button class="btn sec" onclick="closeModal()">ปิด</button>' :
      '<h3 style="margin-top:12px">รับเข้าทำงาน</h3><label>งาน</label>' + jobSel('rgJob', x.job === 'อื่น ๆ' ? '' : x.job).replace('<select id="rgJob"', '<select id="rgJob" onchange="rgJobChange()"') +
      '<label>หน่วยงาน กฟผ.</label><input id="rgUnit" list="rgUnits" value="' + esc(unitGuess) + '"><datalist id="rgUnits">' + units.map(function (u) { return '<option value="' + esc(u[1]) + '">' + esc(u[0]) + '</option>'; }).join('') + '</datalist>' +
      (x.dept && !unitGuess ? '<div class="mut">ผู้สมัครเลือก: ' + esc(x.dept) + '</div>' : '') +
      '<label>ตำแหน่ง</label><div id="rgPosBox">' + posSelect('rgPos', x.job === 'อื่น ๆ' ? 'ช่าง 32' : x.job, x.skill || '', 'rgPosChange()') + '</div>' +
      '<div class="row"><div><label>วุฒิ (กลุ่มค่าจ้าง)</label><select id="rgEdu" onchange="rgPosChange()">' + ['ปวส.', 'ต่ำกว่า ปวช.'].map(function (e) { return '<option' + (e === (posInfo(x.skill) ? posInfo(x.skill)[3] : x.edu) ? ' selected' : '') + '>' + e + '</option>'; }).join('') + '</select></div>' +
      '<div><label>ค่าจ้าง/เดือน</label><input id="rgWage" type="number" placeholder="15300 / 13000"></div></div>' +
      '<label>วันเริ่มงาน</label><input id="rgStart" type="date" value="2027-01-01">' +
      '<button class="btn in" onclick="rgDecide(\'' + esc(x.no) + '\',\'รับเข้าทำงาน\')">✓ รับเข้าทำงาน (สร้างรหัสพนักงาน)</button>' +
      '<label>หรือแจ้งผู้สมัคร (ผู้สมัครเห็นข้อความนี้ในหน้าตรวจสถานะ)</label><input id="rgNote" value="' + esc(x.note || '') + '" placeholder="เช่น ขอสำเนาทะเบียนบ้านเพิ่ม">' +
      '<div class="row"><button class="btn sec" onclick="rgDecide(\'' + esc(x.no) + '\',\'ขาดเอกสาร\')">ขาดเอกสาร</button><button class="btn bad" onclick="rgDecide(\'' + esc(x.no) + '\',\'ไม่ผ่าน\')">ไม่ผ่าน</button></div>' +
      '<button class="btn sec" onclick="closeModal()">ปิด</button>'));
  if ($('rgPos')) rgPosChange();
}
function rgAge(iso) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || ''); if (!m) return ''; var n = new Date(), a = n.getFullYear() - +m[1]; if (n.getMonth() + 1 < +m[2] || (n.getMonth() + 1 === +m[2] && n.getDate() < +m[3])) a--; return a >= 0 && a < 120 ? a : ''; }
/* หน้า A4 (ใบสมัคร / ประกาศรายชื่อ) ในกรอบเต็มจอภายในแอป: fill(win) เติมข้อมูล · key/val ใช้เปิดหน้าต่างใหม่ */
function a4View(src, fill, back, key, val) {
  closeModal(); var old = $('rgA4'); if (old) old.remove();
  var w = document.createElement('div'); w.id = 'rgA4';
  w.style.cssText = 'position:fixed;inset:0;z-index:60;background:#1f2937;display:flex;flex-direction:column';
  w.innerHTML = '<div style="display:flex;gap:8px;padding:8px;padding-top:calc(8px + env(safe-area-inset-top))"><button class="btn mini" style="margin:0;flex:1" id="rgA4p">🖨️ พิมพ์ / บันทึก PDF</button>' +
    '<button class="btn sec mini" style="margin:0;flex:1" id="rgA4n">เปิดหน้าต่างใหม่</button><button class="btn sec mini" style="margin:0;flex:0 0 auto" id="rgA4c">ปิด</button></div>' +
    '<iframe id="rgA4f" src="' + src + '" style="flex:1;border:0;background:#fff;width:100%"></iframe>';
  document.body.appendChild(w);
  var f = $('rgA4f');
  f.onload = function () { try { fill(f.contentWindow); } catch (e) { toast('เติมข้อมูลไม่ได้ ใช้ปุ่มเปิดหน้าต่างใหม่'); } };
  var isPdf = /^announce\//.test(src);   // ประกาศ/บัญชีรายชื่อ: ออกเป็นไฟล์ PDF จริง (ไม่มีลิงก์ วันที่ ติดมาเหมือนการพิมพ์จากเบราว์เซอร์)
  if (isPdf) $('rgA4p').textContent = '📄 บันทึก / แชร์ PDF';
  $('rgA4p').onclick = function () {
    var cw = f.contentWindow, b = $('rgA4p');
    if (isPdf && cw && cw.blhrSavePdf) {
      if (cw.blhrSavePdf(window)) return;
      b.textContent = '⏳ กำลังสร้าง PDF…';
      return (cw.blhrPdfReady || Promise.resolve()).then(function () { b.textContent = '📄 PDF พร้อมแล้ว แตะเพื่อบันทึก'; });
    }
    try { cw.focus(); cw.print(); } catch (e) { toast('พิมพ์ไม่ได้ ใช้ปุ่มเปิดหน้าต่างใหม่'); }
  };
  $('rgA4c').onclick = function () { w.remove(); if (back) back(); };
  $('rgA4n').onclick = function () {
    try { localStorage.setItem(key, JSON.stringify(val())); } catch (e) { toast('เปิดหน้าต่างใหม่ไม่ได้ (ที่เก็บข้อมูลเต็ม)'); }
    window.open(src.replace(/\?embed=1$/, ''), '_blank');
  };
}
/* ใบสมัคร A4 ของผู้สมัคร (พร้อมรูปถ่ายถ้ามี) */
function rgPrint(no, back) {
  var x = AD.reg.list.filter(function (r) { return r.no === no; })[0]; if (!x) return;
  var show = function (photo) {
    a4View('apply/?embed=1', function (win) { win.fillFromReg(x, photo); }, back || function () { rgOpen(no); },
      'blhr_apply_fill', function () { return { t: Date.now(), r: x, photo: photo || '' }; });
  };
  if (x.docs.indexOf('PHOTO') < 0) return show('');
  busy('กำลังโหลดรูปถ่าย…');
  api('regFile', { no: no, code: 'PHOTO' }).then(function (r) {
    var f = r.file; show(f && /^image\//.test(f.mime) ? 'data:' + f.mime + ';base64,' + f.data : '');
  }).catch(function () { show(''); });
}
/* ตำแหน่งตาม TOR (config.js) */
function posList(job) { return (window.BLHR_POS || []).filter(function (p) { return !job || p[0] === job; }); }
function posInfo(name) { return (window.BLHR_POS || []).filter(function (p) { return p[2] === name; })[0] || null; }
function posSelect(id, job, val, onch) {
  var L = posList(job), has = L.some(function (p) { return p[2] === val; });
  return '<select id="' + id + '"' + (onch ? ' onchange="' + onch + '"' : '') + '><option value=""></option>' + L.map(function (p) {
    return '<option value="' + esc(p[2]) + '"' + (p[2] === val ? ' selected' : '') + '>' + esc(p[2] + ' · ' + p[3] + (p[1] ? ' · ' + p[1] : '')) + '</option>';
  }).join('') + (val && !has ? '<option selected value="' + esc(val) + '">' + esc(val) + ' (ตามใบสมัคร)</option>' : '') + '</select>';
}
function rgPosChange() {
  var pi = posInfo($('rgPos').value), job = $('rgJob').value;
  if (pi) { $('rgEdu').value = pi[3]; if (pi[1] && !$('rgUnit').value) $('rgUnit').value = pi[1]; }
  var w = (window.BLHR_WAGE || {})[job + '|' + $('rgEdu').value]; if (w) $('rgWage').value = w;
}
/* รุ่นหลังบ้านอย่างน้อย blA.B หรือไม่ (ME.version เช่น 'bl6.8') */
function beHas(a, b) { var m = /bl(\d+)\.(\d+)/.exec((typeof ME !== 'undefined' && ME && ME.version) || ''); return !!m && (+m[1] > a || (+m[1] === a && +m[2] >= b)); }
/* แก้งาน/ตำแหน่งในใบสมัคร (หลังบ้าน bl6.8 คำสั่ง regEdit) */
function rePosSel(job, val) {
  var L = posList(job), has = L.some(function (p) { return p[2] === val; });
  return '<select id="rePos" onchange="rePosChange()"><option value=""></option>' + L.map(function (p) {
    return '<option value="' + esc(p[2]) + '"' + (p[2] === val ? ' selected' : '') + '>' + esc(p[2] + ' · ' + p[3]) + '</option>'; }).join('') +
    '<option value="__other"' + (!has ? ' selected' : '') + '>อื่น ๆ (พิมพ์เอง)</option></select>';
}
function rePosChange() { var o = $('rePos').value === '__other'; $('reText').style.display = o ? '' : 'none'; if (o) $('reText').focus(); }
function reJobChange() { $('rePosBox').innerHTML = rePosSel($('reJob').value, ''); rePosChange(); }
function reSave(no) {
  var x = AD.reg.list.filter(function (r) { return r.no === no; })[0], job = $('reJob').value, v = $('rePos').value;
  var skill = v && v !== '__other' ? v : $('reText').value.trim(), pi = posInfo(skill);
  if (!skill) return toast('เลือกหรือพิมพ์ตำแหน่ง');
  var p = { no: no, job: job, skill: skill, dept: pi ? pi[1] : (job === 'ช่าง 32' ? x.dept : ''), edu: pi ? pi[3] : x.edu, jobOther: job === 'อื่น ๆ' ? (x.jobOther && x.job === 'อื่น ๆ' ? x.jobOther : skill) : '' };
  busy('กำลังบันทึก…');
  api('regEdit', p).then(function (r) {
    x.job = p.job; x.skill = p.skill; x.dept = p.dept; x.edu = p.edu || x.edu; x.jobOther = p.jobOther;
    if (r.emp && AD.staff) AD.staff = null;
    toast(r.emp ? 'บันทึกแล้ว (แก้ตำแหน่งของพนักงานด้วย)' : 'บันทึกตำแหน่งแล้ว'); rgOpen(no);
  }).catch(function (e) { closeModal(); toast(/ไม่รู้จัก|unknown|คำสั่ง|ไม่มีสิทธิ์ใช้งานเมนู/i.test(e.message || '') ? 'ระบบหลังบ้านยังไม่รองรับ ต้องอัปเดตหลังบ้านก่อน (bl6.8)' : (e.message || 'บันทึกไม่สำเร็จ'), 5000); setTimeout(function () { rgOpen(no); }, 300); });
}
function rgJobChange() { var cur = $('rgPos').value; $('rgPosBox').innerHTML = posSelect('rgPos', $('rgJob').value, cur, 'rgPosChange()'); rgPosChange(); }
function rgDecide(no, d) {
  var p = { no: no, decision: d, note: $('rgNote') ? $('rgNote').value : '' };
  if (d === 'รับเข้าทำงาน') { p.job = $('rgJob').value; p.unit = $('rgUnit').value; p.position = $('rgPos').value; p.edu = $('rgEdu').value; p.wage = $('rgWage').value; p.startDate = $('rgStart').value; }
  busy('กำลังบันทึก…');
  api('regDecide', p).then(function (r) {
    if (r.id) modal('<div class="res"><div class="ic">✅</div><h3>รับเข้าทำงานแล้ว</h3><div>รหัสพนักงาน <b>' + esc(r.id) + '</b><br>PIN แรก <b>' + esc(r.pin) + '</b> (เลขบัตร 6 หลักท้าย)</div><div class="mut">เอกสารจากใบสมัครย้ายไปที่ "เอกสาร" สถานะรอตรวจ</div><button class="btn" onclick="adReg()">ตกลง</button></div>');
    else { toast('บันทึกแล้ว'); adReg(); }
  }).catch(fail);
}

/* ใบสมัคร A4 ของพนักงาน: ใช้ใบสมัครในระบบ ถ้าไม่มี (เพิ่มพนักงานโดยตรง) พิมพ์จากข้อมูลพนักงาน */
function regLoad() { return AD.reg ? Promise.resolve(AD.reg) : api('regList').then(function (r) { AD.reg = r; return r; }); }
function stApp(id) {
  busy('กำลังโหลดใบสมัคร…');
  regLoad().then(function (R) {
    var x = R.list.filter(function (r) { return r.empId === id; })[0];
    if (x) return rgPrint(x.no, function () { stEdit(id); });
    var e = AD.staff.list.filter(function (s) { return s.id === id; })[0]; if (!e) return closeModal();
    var pi = posInfo(e.position);
    var r = { name: e.name, idCard: e.idCard, birth: e.birth, phone: e.phone, address: e.address, job: e.job, skill: e.position, edu: e.edu, dept: pi ? pi[1] : '', line: e.email || '' };
    toast('ไม่มีใบสมัครในระบบ — แสดงจากข้อมูลพนักงาน ช่องที่ไม่มีข้อมูลจะว่าง', 4500);
    a4View('apply/?embed=1', function (win) { win.fillFromReg(r, ''); }, function () { stEdit(id); }, 'blhr_apply_fill', function () { return { t: Date.now(), r: r, photo: '' }; });
  }).catch(fail);
}
/* ประกาศรายชื่อผู้สมัครทั้งหมด: ใบสมัครทุกใบ + พนักงานที่เพิ่มโดยตรง (ไม่มีใบสมัคร) */
var AN_ST = { 'รอตรวจ': 'รอตรวจ', 'ขาดเอกสาร': 'ขาดเอกสาร', 'ไม่ผ่าน': 'ไม่ผ่าน', 'รับเข้าทำงาน': 'ผ่านการคัดเลือก' };
var AN_JOB = ['ช่าง 32', 'อพ.สธ.', 'อื่น ๆ'];
var AN_TITLE = { 'ช่าง 32': 'งานจ้างเหมาบริการเพื่อทำงานด้านช่าง', 'อพ.สธ.': 'งานจ้างเหมาบริการดูแลรักษาพรรณไม้ (อพ.สธ.) และโครงการชีววิถี', 'อื่น ๆ': 'งานอื่น ๆ' };
var AN_QUOTA = { 'ช่าง 32': 32, 'อพ.สธ.': 3 };   // เกินจำนวนอัตรา = รายชื่อสำรอง
var AN_RANK = { 'รับเข้าทำงาน': 0, 'รอตรวจ': 1, 'ขาดเอกสาร': 2, 'ไม่ผ่าน': 3 };
/* รายชื่อสำรอง: แอดมินกำหนดเองได้ (เก็บเป็นข้อความในหมายเหตุใบสมัคร "อยู่ในรายชื่อสำรอง" ผ่านคำสั่ง regDecide เดิม) */
var RESERVE_MARK = 'อยู่ในรายชื่อสำรอง';
function isReserve(x) { return x.status !== 'รับเข้าทำงาน' && (x.status === 'สำรอง' || /รายชื่อสำรอง/.test(x.note || '')); }
function rgReserve(no, on, back) {
  var x = AD.reg.list.filter(function (r) { return r.no === no; })[0]; if (!x) return;
  if (x.status === 'รับเข้าทำงาน') return toast('รับเข้าทำงานแล้ว ตั้งเป็นรายชื่อสำรองไม่ได้');
  var base = String(x.note || '').replace(/\s*·?\s*อยู่ในรายชื่อสำรอง\s*/g, ' ').replace(/^[\s·]+|[\s·]+$/g, '').trim();
  var note = on ? (base ? base + ' · ' + RESERVE_MARK : RESERVE_MARK) : base;
  var dec = ['รอตรวจ', 'ขาดเอกสาร', 'ไม่ผ่าน'].indexOf(x.status) >= 0 ? x.status : 'รอตรวจ';
  if (dec !== 'รอตรวจ' && !note) note = dec;
  busy('กำลังบันทึก…');
  api('regDecide', { no: no, decision: dec, note: note }).then(function () {
    x.note = note; x.status = dec; toast(on ? 'ตั้งเป็นรายชื่อสำรองแล้ว' : 'ยกเลิกรายชื่อสำรองแล้ว');
    (back || function () { rgOpen(no); })();
  }).catch(fail);
}
/* แบ่งตัวจริง/สำรองของแต่ละงาน: คนที่ตั้งเป็นสำรอง + คนที่เกินจำนวนอัตรา */
function anSplit(rows, quota) {
  var norm = rows.filter(function (x) { return !x.reserve; }), q = quota || norm.length;
  return { main: norm.slice(0, q), reserve: norm.slice(q).concat(rows.filter(function (x) { return x.reserve; })) };
}
function anApplicants(job, noReject, withStaff) {
  var regs = AD.reg ? AD.reg.list : [], staff = AD.staff ? AD.staff.list : [], linked = {}, out = [];
  var byId = {}; staff.forEach(function (e) { byId[e.id] = e; });
  regs.forEach(function (r) {
    if (r.empId) linked[r.empId] = 1;
    if (r.status === 'ยกเลิก' || (noReject && r.status === 'ไม่ผ่าน')) return;
    var x = { job: AN_JOB.indexOf(r.job) >= 0 ? r.job : 'อื่น ๆ', name: r.name, pos: r.skill || r.jobOther || '', unit: r.dept || '', edu: r.edu || '', status: AN_ST[r.status] || r.status || '', rank: AN_RANK[r.status] != null ? AN_RANK[r.status] : 1, no: r.no, reserve: isReserve(r) };
    var e = r.empId && byId[r.empId];
    if (e) { x.job = e.job; x.name = e.name || x.name; x.pos = e.position || x.pos; x.unit = e.unit || x.unit; x.edu = e.edu || x.edu; }
    out.push(x);
  });
  if (withStaff) staff.forEach(function (e) {
    if (e.status === 'ลาออก' || e.job === 'สำนักงาน' || linked[e.id]) return;
    out.push({ job: e.job, name: e.name, pos: e.position || '', unit: e.unit || '', edu: e.edu || '', status: 'ผ่านการคัดเลือก', rank: 0 });
  });
  if (job) out = out.filter(function (x) { return x.job === job; });
  var P = (window.BLHR_POS || []).map(function (p) { return p[2]; });
  out.sort(function (a, b) {
    var ja = AN_JOB.indexOf(a.job), jb = AN_JOB.indexOf(b.job); if (ja !== jb) return ja - jb;
    if (a.rank !== b.rank) return a.rank - b.rank;   // ผ่านการคัดเลือกขึ้นก่อน คนที่เกินอัตราเป็นรายชื่อสำรอง
    var pa = P.indexOf(a.pos), pb = P.indexOf(b.pos); pa = pa < 0 ? 99 : pa; pb = pb < 0 ? 99 : pb; if (pa !== pb) return pa - pb;
    return String(a.name).replace(/^(นางสาว|นาย|นาง)/, '').localeCompare(String(b.name).replace(/^(นางสาว|นาย|นาง)/, ''), 'th');
  });
  return out;
}
/* ---------- ประกาศผลการคัดเลือก / บัญชีรายชื่อ (PDF) ---------- */
function anPeople(job) {
  return (AD.staff ? AD.staff.list : []).filter(function (e) { return e.status !== 'ลาออก' && e.job !== 'สำนักงาน' && (!job || e.job === job); });
}
function anOpen() {
  if (!AD.staff) { busy('กำลังโหลดรายชื่อ…'); return api('staffList').then(function (r) { AD.staff = r; anOpen(); }).catch(fail); }
  if (!AD.reg) { busy('กำลังโหลดใบสมัคร…'); return regLoad().then(function () { anOpen(); }).catch(fail); }
  var today = new Date(), iso = today.getFullYear() + '-' + ('0' + (today.getMonth() + 1)).slice(-2) + '-' + ('0' + today.getDate()).slice(-2);
  var y = today.getMonth() >= 9 ? today.getFullYear() + 544 : today.getFullYear() + 543;
  modal('<h3>🖨️ ประกาศผลการคัดเลือก / บัญชีรายชื่อ</h3><div class="mut" style="font-size:13px">“ประกาศรายชื่อผู้สมัครทั้งหมด” = ทุกคนที่ส่งใบสมัคร (พิมพ์/บันทึก PDF จากหน้าจอ) · “ประกาศผลการคัดเลือก” และ “บัญชีรายชื่อ” = พนักงานที่รับเข้าทำงานแล้ว · ทุกแบบใช้ฟอนต์ TH SarabunPSK 16 pt</div>' +
    '<label>รูปแบบ</label><select id="anKind" onchange="anPrev()"><option value="applicants">ประกาศรายชื่อผู้สมัครทั้งหมด (A4 แนวตั้ง · ทุกคนที่สมัคร)</option><option value="announce">ประกาศผลการคัดเลือก (A4 แนวตั้ง มีตราและช่องลงนาม)</option><option value="list">บัญชีรายชื่อ + ช่องลงชื่อรับทราบ (A4 แนวนอน)</option></select>' +
    '<div class="row"><div><label>งาน</label><select id="anJob" onchange="anPrev()"><option value="">ทุกงาน</option><option>ช่าง 32</option><option>อพ.สธ.</option></select></div><div><label>ประจำปี (พ.ศ.)</label><input id="anYear" type="number" value="' + y + '"></div></div>' +
    '<div class="row"><div><label>วันที่ประกาศ</label><input id="anDate" type="date" value="' + iso + '"></div><div><label>ระยะเวลาจ้าง</label><input id="anPeriod" value="1 มกราคม ' + y + ' ถึงวันที่ 31 ธันวาคม ' + y + '"></div></div>' +
    '<div id="anAppBox"><div class="mut" style="font-size:13px">ตาราง 3 ช่อง: ลำดับที่ · ชื่อ–สกุล · ตำแหน่งที่สมัคร · คนที่ผ่านการคัดเลือกเรียงก่อน · เกินจำนวนอัตรา (ช่าง 32 · อพ.สธ. 3) เป็นรายชื่อสำรอง · แก้ตำแหน่งได้ที่ ใบสมัคร › เปิดชื่อ › แก้ไขงาน/ตำแหน่ง</div>' +
    '<label style="display:flex;gap:8px;align-items:center;color:var(--ink)"><input type="checkbox" id="anNoRej" style="width:auto" onchange="anPrev()"> ไม่รวมผู้ที่ไม่ผ่าน</label>' +
    '<label style="display:flex;gap:8px;align-items:center;color:var(--ink)"><input type="checkbox" id="anStaff" checked style="width:auto" onchange="anPrev()"> รวมพนักงานที่เพิ่มในระบบโดยตรง (ไม่มีใบสมัคร)</label></div>' +
    '<div id="anNoteBox"><label>ข้อความแจ้งผู้ผ่านการคัดเลือก (ไม่บังคับ)</label><textarea id="anNote" rows="3">ให้ผู้ผ่านการคัดเลือกเข้าร่วมประชุมพนักงานเพื่อเตรียมความพร้อมและรับเอกสารสัญญาจ้าง ในวันอังคารที่ 15 ธันวาคม 2569 เวลา 13.30 – 16.00 น. ณ ห้องประชุมอาคารอัลอัสฮาณ โรงเรียนศรีบางลางวิทยานุสรณ์ โดยนำบัตรประจำตัวประชาชนและสมุดบัญชีธนาคารกรุงไทยมาด้วย</textarea></div>' +
    '<div class="row"><div><label>ผู้ลงนาม</label><input id="anSigner" value="นายอิสมาแอ ยูโซะ"></div><div><label>ตำแหน่ง</label><input id="anTitle" value="หุ้นส่วนผู้จัดการ"></div></div>' +
    '<div id="anPrev" class="list" style="max-height:200px;overflow:auto;margin-top:8px"></div>' +
    '<button class="btn" onclick="anMake()">📄 สร้าง PDF</button><button class="btn sec" onclick="closeModal()">ปิด</button>');
  anPrev();
}
function anPrev() {
  if ($('anKind').value === 'applicants') {
    $('anNoteBox').style.display = 'none'; $('anAppBox').style.display = '';
    var A = anApplicants($('anJob').value, $('anNoRej').checked, $('anStaff').checked), bj = {};
    A.forEach(function (e) { bj[e.job] = (bj[e.job] || 0) + 1; });
    var h = '';
    AN_JOB.forEach(function (j) {
      var R = A.filter(function (x) { return x.job === j; }); if (!R.length) return;
      var S = anSplit(R, AN_QUOTA[j]), row = function (e, n, res) {
        return '<div class="it"><span>' + n + '. ' + esc(e.name) + (res ? ' <span class="chip warn">สำรอง</span>' : '') + '<br><small class="k">' + esc([e.pos, e.status].filter(Boolean).join(' · ')) + '</small></span>' +
          (e.no && e.status !== 'ผ่านการคัดเลือก' ? '<button class="btn sec mini" style="margin:0;flex:0 0 auto" onclick="rgReserve(\'' + esc(e.no) + '\',' + (e.reserve ? 'false' : 'true') + ',anOpen)">' + (e.reserve ? 'เอาออกจากสำรอง' : 'ตั้งเป็นสำรอง') + '</button>' : '') + '</div>';
      };
      h += '<h3 style="margin-top:10px">' + esc(j) + ' · ตัวจริง ' + S.main.length + (S.reserve.length ? ' · สำรอง ' + S.reserve.length : '') + '</h3>' +
        S.main.map(function (e, i) { return row(e, i + 1, false); }).join('') + S.reserve.map(function (e, i) { return row(e, S.main.length + i + 1, true); }).join('');
    });
    $('anPrev').innerHTML = '<div class="mut" style="font-size:13px">ผู้สมัครทั้งหมด ' + A.length + ' คน' + (A.length ? '' : ' — ยังไม่มีใบสมัคร') + ' · กด “ตั้งเป็นสำรอง” เพื่อย้ายไปรายชื่อสำรอง (ช่าง เกิน 32 · อพ.สธ. เกิน 3 เป็นสำรองให้เอง)</div>' + h;
    return;
  }
  $('anAppBox').style.display = 'none';
  var L = anPeople($('anJob').value), by = {};
  L.forEach(function (e) { by[e.job] = (by[e.job] || 0) + 1; });
  $('anNoteBox').style.display = $('anKind').value === 'announce' ? '' : 'none';
  $('anPrev').innerHTML = '<div class="mut" style="font-size:13px">จะมีรายชื่อ ' + L.length + ' คน' + (L.length ? ' (' + Object.keys(by).map(function (j) { return j + ' ' + by[j]; }).join(' · ') + ')' : ' — เพิ่มพนักงานหรือรับเข้าทำงานจากใบสมัครก่อน') + '</div>' +
    L.map(function (e, i) { return '<div class="it"><span>' + (i + 1) + '. ' + esc(e.name) + '</span><small class="k">' + esc(e.job + (e.position ? ' · ' + e.position : '') + (e.unit ? ' · ' + e.unit : '')) + '</small></div>'; }).join('');
}
function anMake() {
  if ($('anKind').value === 'applicants') {
    var A = anApplicants($('anJob').value, $('anNoRej').checked, $('anStaff').checked);
    if (!A.length) return toast('ยังไม่มีรายชื่อผู้สมัคร');
    var d = { year: $('anYear').value, date: $('anDate').value, site: 'โรงไฟฟ้าเขื่อนบางลาง จังหวัดยะลา', signer: $('anSigner').value.trim(), signerTitle: $('anTitle').value.trim(),
      groups: AN_JOB.map(function (j) {
        var S = anSplit(A.filter(function (x) { return x.job === j; }), AN_QUOTA[j]), m = function (x) { return { name: x.name, pos: x.pos }; };
        return { title: AN_TITLE[j], quota: AN_QUOTA[j] || 0, main: S.main.map(m), reserve: S.reserve.map(m), rows: S.main.concat(S.reserve).map(m) };
      }).filter(function (g) { return g.rows.length; }) };
    return a4View('announce/?embed=1', function (win) { win.fillList(d); }, anOpen, 'blhr_announce_fill', function () { return { t: Date.now(), d: d }; });
  }
  // ประกาศผลการคัดเลือก / บัญชีรายชื่อ: พิมพ์จากหน้า announce/ (TH SarabunPSK 16 pt) แทน Google Docs
  var kind = $('anKind').value === 'list' ? 'list' : 'result', P = anSorted($('anJob').value);
  if (!P.length) return toast('ยังไม่มีรายชื่อพนักงานในงานที่เลือก');
  var base = { kind: kind, year: $('anYear').value, date: $('anDate').value, period: $('anPeriod').value.trim(), site: 'โรงไฟฟ้าเขื่อนบางลาง จังหวัดยะลา',
    note: kind === 'result' ? $('anNote').value.trim() : '', signer: $('anSigner').value.trim(), signerTitle: $('anTitle').value.trim() };
  if (kind === 'list') base.rows = P.map(function (e) { return { id: e.id, name: e.name, job: e.job, pos: e.position, unit: e.unit, edu: e.edu, start: e.startDate }; });
  else {
    var js = []; P.forEach(function (e) { if (js.indexOf(e.job) < 0) js.push(e.job); });
    base.groups = js.map(function (j) { return { title: AN_TITLE[j] || j, quota: AN_QUOTA[j] || 0, rows: P.filter(function (e) { return e.job === j; }).map(function (e) { return { name: e.name, pos: e.position }; }) }; });
  }
  return a4View('announce/?embed=1', function (win) { win.fillList(base); }, anOpen, 'blhr_announce_fill', function () { return { t: Date.now(), d: base }; });
}
/** เรียงแบบเดียวกับหลังบ้าน: งาน → ลำดับหน่วยงาน → รหัส */
function anSorted(job) {
  var jobs = (AD.staff && AD.staff.jobs || AN_JOB).filter(function (j) { return j !== 'สำนักงาน'; }), uo = {};
  ((AD.staff && AD.staff.units) || []).forEach(function (u, i) { var k = u.job + '|' + u.unit; if (uo[k] == null) uo[k] = i; });
  var ji = function (j) { var i = jobs.indexOf(j); return i < 0 ? 99 : i; }, ui = function (e) { var i = uo[e.job + '|' + e.unit]; return i == null ? 999 : i; };
  return anPeople(job).slice().sort(function (a, b) { return ji(a.job) - ji(b.job) || ui(a) - ui(b) || String(a.id).localeCompare(String(b.id)); });
}

/* ---------- เอกสาร ---------- */
var DOC_MIN = { CONFINED: 15, HEIGHT: 12, ELEC: 7, JPT: 1 };
function adDocs() {
  busy('กำลังโหลด…');
  return api('docBoard', { job: AD.job }).then(function (r) {
    closeModal(); AD.board = r;
    var cnt = Object.keys(DOC_MIN).map(function (k) { var c = r.cols.filter(function (q) { return q.code === k; })[0]; return c ? '<span class="chip ' + ((r.count[k] || 0) >= DOC_MIN[k] ? 'ok' : 'warn') + '">' + esc(c.name.replace('ใบรับรอง', '').replace('วุฒิบัตร ', '')) + ' ' + (r.count[k] || 0) + '/' + DOC_MIN[k] + '</span>' : ''; }).join('');
    var late = r.rows.filter(function (x) { return x.sum.overdue; }).length, full = r.rows.filter(function (x) { return x.sum.done === x.sum.total; }).length;
    $('adView').innerHTML = '<div class="card"><div class="row"><div>' + jobSel('dcJob', AD.job, true) + '</div></div>' +
      '<div class="kpi" style="margin-top:8px"><div><b style="color:var(--ok)">' + full + '</b>ครบทุกอย่าง</div><div><b style="color:var(--bad)">' + late + '</b>มีรายการเลยกำหนด</div><div><b style="color:var(--warn)">' + r.waiting.length + '</b>รอตรวจ</div></div>' +
      '<div style="margin-top:6px"><small class="k">ใบรับรองงานช่าง (ผ่าน/ขั้นต่ำ TOR):</small> ' + cnt + '</div></div>' +
      '<div class="card"><h3>รอตรวจ</h3><div class="list">' + (r.waiting.map(function (w) {
        return '<div class="it" style="display:block"><b>' + esc(w.name) + '</b> <small class="k">' + esc(w.empId) + '</small> · ' + esc(w.docName) + '<br><small class="k">ส่ง ' + esc(String(w.stamp).slice(0, 16)) + ' โดย ' + esc(w.by || '') + '</small>' +
          '<div>' + (w.hasFile ? '<button class="btn sec mini" onclick="viewFile(\'docFile\',{no:\'' + esc(w.no) + '\'})">👁 ดูไฟล์</button>' : '') +
          '<button class="btn in mini" onclick="dcDecide(\'' + esc(w.no) + '\',true)">ผ่าน</button><button class="btn bad mini" onclick="dcDecide(\'' + esc(w.no) + '\',false)">ไม่ผ่าน</button></div></div>';
      }).join('') || '<div class="mut">ไม่มีเอกสารรอตรวจ</div>') + '</div></div>' +
      '<div class="card"><h3>ตารางเอกสารรายคน</h3><div class="mut" style="font-size:13px">✓ ผ่าน · ⏳ รอตรวจ · ✗ ไม่ผ่าน/หมดอายุ · ! เลยกำหนด · ว่าง = ยังไม่มี · แตะชื่อเพื่อส่ง/บันทึกแทน</div><div class="scrollx"><table class="mx"><tr><th>ชื่อ</th>' +
      r.cols.map(function (c) { return '<th title="' + esc(c.name) + '">' + esc(c.code) + '</th>'; }).join('') + '<th>ครบ</th></tr>' +
      r.rows.map(function (x) {
        var by = {}; x.items.forEach(function (i) { by[i.code] = i; });
        return '<tr><td class="l"><a href="#" onclick="dcPerson(\'' + esc(x.id) + '\');return false">' + esc(x.id + ' ' + x.name) + '</a></td>' + r.cols.map(function (c) {
          var i = by[c.code]; if (!i) return '<td style="background:#F3EFE3"></td>';
          var sym = i.state === 'ผ่าน' ? '✓' : i.state === 'รอตรวจ' ? '⏳' : (i.state === 'ไม่ผ่าน' || i.state === 'หมดอายุ') ? '✗' : '';
          if (i.overdue) sym += '!';
          return '<td style="' + (i.state === 'ผ่าน' ? 'color:var(--ok)' : i.overdue ? 'background:#FBE9E7;color:var(--bad)' : '') + '">' + sym + '</td>';
        }).join('') + '<td>' + x.sum.done + '/' + x.sum.total + '</td></tr>';
      }).join('') + '</table></div><div class="mut" style="font-size:12.5px;margin-top:6px">' + r.cols.map(function (c) { return esc(c.code) + ' = ' + esc(c.name) + (c.ref ? ' (' + esc(c.ref) + ')' : ''); }).join('<br>') + '</div></div>';
    $('dcJob').onchange = function () { AD.job = this.value; adDocs(); };
  }).catch(fail);
}
function dcFor(id) { closeModal(); AD.job = ''; adminOpen('docs'); if (AD.loading && AD.loading.then) AD.loading.then(function () { dcPerson(id); }); }
function dcDecide(no, ok) {
  var note = '', exp = '';
  if (!ok) { note = (prompt('เหตุผลที่ไม่ผ่าน (พนักงานเห็นข้อความนี้)') || '').trim(); if (!note) return toast('ต้องใส่เหตุผล'); }
  else exp = (prompt('วันหมดอายุของเอกสาร (ถ้ามี) เช่น 2028-12-31 — เว้นว่างได้') || '').trim();
  busy(); api('docDecide', { no: no, pass: ok, note: note, expire: exp }).then(function (r) { toast('บันทึก: ' + r.status); adDocs(); }).catch(fail);
}
function dcPerson(id) {
  var x = AD.board && AD.board.rows.filter(function (r) { return r.id === id; })[0];
  if (!x) return toast('ไม่พบในตาราง (ตรวจตัวกรองงาน)');
  var names = {}; AD.board.cols.forEach(function (c) { names[c.code] = c.name; });
  modal('<h3>' + esc(x.id + ' ' + x.name) + '</h3><div class="mut">' + esc(x.job + (x.unit ? ' · ' + x.unit : '') + (x.start ? ' · เริ่มงาน ' + x.start : '')) + '</div>' +
    x.items.map(function (i) {
      return '<div class="doc" style="display:block"><div><b>' + esc(names[i.code] || i.code) + '</b> <span class="chip ' + (i.state === 'ผ่าน' ? 'ok' : i.overdue ? 'bad' : i.state === 'รอตรวจ' ? 'warn' : '') + '">' + esc(i.state) + '</span><br><small class="k">' + (i.overdue ? 'เลยกำหนด ' + esc(i.due) : 'กำหนด ' + esc(i.due)) + (i.expire ? ' · หมดอายุ ' + esc(i.expire) : '') + (i.note ? ' · ' + esc(i.note) : '') + '</small></div><div>' +
        (i.no ? '<button class="btn sec mini" onclick="viewFile(\'docFile\',{no:\'' + esc(i.no) + '\'})">👁</button>' : '') +
        '<button class="btn sec mini" onclick="dcUpload(\'' + esc(x.id) + '\',\'' + esc(i.code) + '\',true)">📎 แนบ+ผ่าน</button>' +
        (i.state !== 'ผ่าน' ? '<button class="btn in mini" onclick="dcUpload(\'' + esc(x.id) + '\',\'' + esc(i.code) + '\',false)">✓ มีตัวจริงแล้ว</button>' : '') + '</div></div>';
    }).join('') + '<button class="btn sec" onclick="closeModal()">ปิด</button>');
}
function dcUpload(empId, code, withFile) {
  var go2 = function (file) {
    var date = (prompt('วันที่ในเอกสาร (เช่น 2026-12-15) — เว้นว่างได้') || '').trim();
    busy('กำลังบันทึก…');
    api('uploadDoc', { empId: empId, code: code, file: file || null, pass: true, date: date, note: file ? '' : 'แอดมินตรวจตัวจริงแล้ว' })
      .then(function () { toast('บันทึกแล้ว'); adDocs(); }).catch(fail);
  };
  if (!withFile) return go2(null);
  var inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*,application/pdf';
  inp.onchange = function () { if (inp.files[0]) fileData(inp, 1800).then(go2).catch(fail); };
  inp.click();
}

/* ---------- เงินเดือน / รายงาน ---------- */
function adPay() {
  AD.ym = AD.ym || ymNow();
  $('adView').innerHTML = '<div class="card"><h3>เงินเดือนและรายงาน</h3><div class="row"><div><label>เดือน</label><input id="pyYm" type="month" value="' + AD.ym + '"></div><div><label>งาน (สำหรับรายงานส่งมอบ/KTB)</label>' + jobSel('pyJob', 'ช่าง 32', true) + '</div></div>' +
    '<div class="grid2" style="margin-top:8px">' +
    [['calc', '🧮', '1) คำนวณเงินเดือน'], ['list', '📋', 'ดู/แก้ตาราง'], ['confirm', '🔒', '2) ยืนยัน (ให้เห็นสลิป)'], ['unlock', '🔓', 'ปลดล็อก'], ['slips', '🧾', '3) สลิป PDF'],
      ['report', '📊', '4) รายงานบุคลากร'], ['delivery', '📑', 'รายงานส่งมอบงาน กฟผ.'], ['ktb', '🏦', '5) ไฟล์โอน KTB']].map(function (b) {
      return '<button class="tile" onclick="pyDo(\'' + b[0] + '\')"><i>' + b[1] + '</i>' + b[2] + '</button>';
    }).join('') + '</div><div class="mut" style="font-size:13px;margin-top:8px">รายงานส่งมอบงาน = ใบสรุปการลงเวลาแยกหน่วยงาน (มีช่องลงนามผู้ควบคุมงาน กฟผ.) + สรุปรายคน/คนทำงานแทน + ใบขอเบิกค่าล่วงเวลา/วันหยุด/เบี้ยเลี้ยง/ที่พัก ตามอัตรา TOR — ใช้แนบใบส่งมอบงานรายเดือน (TOR ข้อ 23.2)</div></div><div id="pyOut"></div>';
}
function pyDo(what) {
  AD.ym = $('pyYm').value; var job = $('pyJob').value;
  if (!AD.ym) return toast('เลือกเดือน');
  if (what === 'list') return pyList();
  if (what === 'confirm' && !confirm('ยืนยันเงินเดือน ' + AD.ym + ' ? พนักงานจะเห็นสลิปทันที')) return;
  if (what === 'unlock' && !confirm('ปลดล็อกเงินเดือน ' + AD.ym + ' ? สลิปจะหายจากแอปพนักงานจนกว่าจะยืนยันใหม่')) return;
  busy(what === 'calc' || what === 'confirm' || what === 'unlock' ? 'กำลังทำงาน…' : 'กำลังสร้างไฟล์ (10–60 วินาที)…');
  api('payAction', { ym: AD.ym, what: what, job: job }).then(function (r) {
    if (r.file) downloadFile(r.file, r.url);
    else { closeModal(); toast(r.msg || 'เสร็จแล้ว', 4500); if (what !== 'unlock') pyList(); }
  }).catch(fail);
}
function pyList() {
  busy('กำลังโหลด…');
  api('payList', { ym: AD.ym }).then(function (r) {
    closeModal();
    var tot = r.list.reduce(function (a, x) { return a + x.net; }, 0);
    $('pyOut').innerHTML = '<div class="card"><h3>เงินเดือน ' + esc(r.monthText) + ' <small class="k">' + r.list.length + ' คน · สุทธิ ' + money(tot) + '</small></h3>' + (r.list.length ? '<div class="scrollx"><table class="mx"><tr><th>รหัส</th><th>ชื่อ</th><th>มา</th><th>สาย</th><th>ลา</th><th>ขาด</th><th>หัก</th><th>OT</th><th>เบี้ยฯ</th><th>ปกส.</th><th>เบิก</th><th>สุทธิ</th><th>สถานะ</th></tr>' +
      r.list.map(function (x) {
        return '<tr onclick="pyEdit(\'' + esc(x.empId) + '\')" style="cursor:pointer"><td>' + esc(x.empId) + '</td><td class="l">' + esc(x.name) + '</td><td>' + x.present + '</td><td>' + x.late + '</td><td>' + x.leave + '</td><td>' + x.absent + '</td><td>' + money(x.deduct) + '</td><td>' + money(x.ot) + '</td><td>' + money(x.perDiem + x.lodging) + '</td><td>' + money(x.sso) + '</td><td>' + money(x.advance) + '</td><td><b>' + money(x.net) + '</b></td><td>' + esc(x.status) + '</td></tr>';
      }).join('') + '</table></div><div class="mut" style="font-size:13px">แตะแถวเพื่อใส่ เบิกล่วงหน้า / ภาษี / รายได้อื่น / หักอื่น</div>' : '<div class="mut">ยังไม่มี — กด 1) คำนวณเงินเดือน</div>') + '</div>';
    AD.pay = r.list;
  }).catch(fail);
}
function pyEdit(id) {
  var x = AD.pay.filter(function (p) { return p.empId === id; })[0];
  if (x.status === 'ยืนยัน') return toast('ยืนยันแล้ว — ปลดล็อกก่อนแก้');
  modal('<h3>' + esc(x.empId + ' ' + x.name) + '</h3>' + [['otherIncome', 'รายได้อื่น'], ['advance', 'เบิกล่วงหน้า'], ['tax', 'ภาษีหัก ณ ที่จ่าย'], ['otherDeduct', 'หักอื่น']].map(function (f) {
    return '<label>' + f[1] + '</label><input id="pe_' + f[0] + '" type="number" step="0.01" value="' + (x[f[0]] || '') + '">';
  }).join('') + '<label>หมายเหตุ (แสดงบนสลิป)</label><input id="pe_note" value="' + esc(x.note || '') + '">' +
    '<button class="btn" onclick="pySave(\'' + esc(id) + '\')">บันทึกและคำนวณใหม่</button><button class="btn sec" onclick="closeModal()">ยกเลิก</button>');
}
function pySave(id) {
  var p = { ym: AD.ym, empId: id };
  ['otherIncome', 'advance', 'tax', 'otherDeduct', 'note'].forEach(function (k) { p[k] = $('pe_' + k).value; });
  busy('กำลังบันทึก…'); api('payEdit', p).then(function () { closeModal(); toast('บันทึกแล้ว'); pyList(); }).catch(fail);
}

/* ---------- วันขาดคน (ตรวจภายใน — ค่าปรับ TOR) ---------- */
function adShort() {
  AD.ym = AD.ym || ymNow();
  $('adView').innerHTML = '<div class="card"><h3>วันที่ขาดคนโดยไม่มีคนแทน</h3><div class="mut" style="font-size:13.5px">TOR ช่าง 32 ข้อ 12: ไม่มีคนมาทำงานครบ ปรับวันละ 0.20% ของค่าบริการคนนั้นทั้งปี · ใส่ชื่อคนทำงานแทนเพื่อตัดออก · หน้านี้ใช้ตรวจภายใน ไม่ต้องส่ง กฟผ.</div>' +
    '<div class="row"><div><label>เดือน</label><input id="shYm" type="month" value="' + AD.ym + '"></div><div><label>งาน</label>' + jobSel('shJob', '', true) + '</div></div><button class="btn" onclick="shLoad()">ตรวจ</button></div><div id="shOut"></div>';
  shLoad();
}
function shLoad() {
  AD.ym = $('shYm').value;
  busy('กำลังตรวจ…');
  api('shortCheck', { ym: AD.ym, job: $('shJob').value }).then(function (r) {
    closeModal();
    $('shOut').innerHTML = '<div class="card"><h3>' + esc(r.monthText) + ' · ค่าปรับประมาณ <span style="color:' + (r.total ? 'var(--bad)' : 'var(--ok)') + '">' + money(r.total) + '</span> บาท</h3>' +
      (r.countLeave ? '<div class="mut" style="font-size:13px">นับวันลาที่ไม่มีคนแทนด้วย (เปลี่ยนได้ที่ ตั้งค่า › PENALTY_COUNT_LEAVE)</div>' : '') +
      (r.list.length ? r.list.map(function (x) {
        return '<div style="border-top:1px solid var(--line);padding-top:8px;margin-top:8px"><b>' + esc(x.id + ' ' + x.name) + '</b> <small class="k">' + esc(x.job + (x.unit ? ' · ' + x.unit : '')) + '</small>' +
          (x.shortUnits ? ' <span class="chip bad">ขาดคน ' + x.shortUnits + ' วัน ≈ ' + money(x.penalty) + '</span>' : ' <span class="chip ok">มีคนแทนครบ</span>') +
          x.days.map(function (d) {
            return '<div class="row" style="align-items:center;margin-top:4px"><div style="flex:0 0 42%;font-size:14px">' + esc(d.d) + ' · ' + esc(d.why) + (d.units < 1 ? ' (½)' : '') + '</div><input id="cv_' + esc(x.id) + '_' + d.date + '" value="' + esc(d.cover || '') + '" placeholder="ชื่อคนทำงานแทน"><button class="btn sec mini" style="flex:0 0 auto" onclick="shCover(\'' + esc(x.id) + '\',\'' + d.date + '\')">บันทึก</button></div>';
          }).join('') + '</div>';
      }).join('') : '<div class="mut">ไม่มีวันที่ขาดคน 👍</div>') + '</div>';
  }).catch(fail);
}
function shCover(id, d) {
  busy(); api('coverSave', { empId: id, date: d, cover: $('cv_' + id + '_' + d).value }).then(function () { toast('บันทึกแล้ว'); shLoad(); }).catch(fail);
}

/* ---------- ตั้งค่า (แก้ตารางในแอป) ---------- */
var SET_TABLES = [['settings', 'ตั้งค่าทั่วไป'], ['sites', 'จุดลงเวลา (พิกัด)'], ['holidays', 'วันหยุด'], ['units', 'หน่วยงาน/ผู้ควบคุม กฟผ.'], ['rates', 'อัตราตาม TOR'], ['docreqs', 'รายการเอกสาร'], ['leavetypes', 'ประเภทลา']];
function adSet(t) {
  AD.table = t || AD.table || 'sites';
  busy('กำลังโหลด…');
  api('tableGet', { table: AD.table }).then(function (r) {
    closeModal(); AD.tbl = r;
    $('adView').innerHTML = '<div class="seg">' + SET_TABLES.map(function (x) { return '<button class="' + (x[0] === AD.table ? 'on' : '') + '" onclick="adSet(\'' + x[0] + '\')">' + x[1] + '</button>'; }).join('') + '</div>' +
      '<div class="card"><h3>' + esc((SET_TABLES.filter(function (x) { return x[0] === AD.table; })[0] || [])[1]) + '</h3>' + setHelp(AD.table) +
      '<div class="scrollx ed"><table class="mx" id="edT"><tr>' + r.head.map(function (h) { return '<th>' + esc(h) + '</th>'; }).join('') + (AD.table === 'settings' ? '' : '<th></th>') + '</tr>' +
      r.rows.map(edRow).join('') + '</table></div>' + (AD.table === 'settings' ? '' : '<button class="btn sec" onclick="edAdd()">+ เพิ่มแถว</button>') +
      (AD.table === 'sites' ? '<button class="btn sec" onclick="edHere()">📍 เพิ่มจุดจากตำแหน่งที่ฉันยืนอยู่</button>' : '') +
      '<button class="btn" onclick="edSave()">บันทึก</button></div>';
  }).catch(fail);
}
function setHelp(t) {
  var h = { settings: 'แก้เฉพาะคอลัมน์ "ค่า" · เวลาใช้รูปแบบ 08:00', sites: 'รัศมีอย่างน้อย 30 ม. · ใช้กับงาน ว่าง = ทุกงาน', holidays: 'วันที่รูปแบบ 2027-02-11 (ค.ศ.) ตามประกาศวันหยุด กฟผ.',
    units: '1 แถวต่อหน่วยงานที่ผู้ควบคุมงาน กฟผ. ลงนามรับรองรายงาน — ชื่อจะพิมพ์ในช่องลงนาม', rates: 'ค่าบริการ/คน/เดือน (รวม VAT) ใช้คิดค่าปรับ · อัตรา OT ว่าง = คิดจากค่าจ้าง',
    docreqs: 'บังคับทุกคน N = เฉพาะคนที่ติ๊กในข้อมูลพนักงาน · กำหนดส่ง 0 = ก่อนเริ่มงาน', leavetypes: 'สิทธิลาตามกฎหมาย/สัญญา' };
  return '<div class="mut" style="font-size:13px;margin-bottom:6px">' + esc(h[t] || '') + '</div>';
}
function edRow(r) {
  var ro = AD.table === 'settings';
  return '<tr>' + r.map(function (v, i) { return '<td><input value="' + esc(v) + '"' + (ro && i !== 1 ? ' readonly style="background:var(--cream);min-width:' + (i === 2 ? 260 : 130) + 'px"' : '') + '></td>'; }).join('') + (ro ? '' : '<td><button class="btn bad mini" onclick="this.closest(\'tr\').remove()">ลบ</button></td>') + '</tr>';
}
function edAdd() { $('edT').insertAdjacentHTML('beforeend', edRow(AD.tbl.head.map(function () { return ''; }))); }
function edHere() {
  busy('กำลังหาพิกัด…');
  freshPos().then(function (p) { closeModal(); edAdd(); var tr = $('edT').rows[$('edT').rows.length - 1].querySelectorAll('input'); tr[0].value = 'จุดใหม่'; tr[1].value = p.lat.toFixed(7); tr[2].value = p.lng.toFixed(7); tr[3].value = 150; toast('เพิ่มแล้ว (แม่นยำ ±' + Math.round(p.acc) + ' ม.) แก้ชื่อแล้วกดบันทึก', 5000); }).catch(fail);
}
function edSave() {
  var rows = Array.prototype.slice.call($('edT').rows, 1).map(function (tr) { return Array.prototype.map.call(tr.querySelectorAll('input'), function (i) { return i.value.trim(); }); });
  busy('กำลังบันทึก…');
  api('tableSave', { table: AD.table, rows: rows }).then(function (r) { closeModal(); toast('บันทึก ' + r.count + ' แถว'); adSet(); }).catch(fail);
}

/* ---------- เจ้าของ: ข้อมูลการใช้งานและปัญหา (อัปเดตเองทุก 30 วินาที) ---------- */
var IS_C = { 'ใหม่': 'bad', 'เกิดซ้ำ': 'bad', 'แก้แล้ว': 'ok' };
function adUsage() {
  $('adView').innerHTML = '<div id="usBox"><div class="card"><div class="spin"></div></div></div>';
  usLoad(true);
  AD.live = setInterval(function () { if (AD.view === 'usage' && !$('pAdmin').classList.contains('hide') && document.visibilityState === 'visible' && $('ov').classList.contains('hide')) usLoad(); else if (AD.view !== 'usage') clearInterval(AD.live); }, 30000);
}
function usLoad(logs) {
  api('usageGet', { logs: !!(logs || AD.usLogs) }).then(function (r) { AD.usage = r; if (r.logs && r.logs.length) AD.usLogs = r.logs; usDraw(); }).catch(function (e) { var b = $('usBox'); if (b && !AD.usage) b.innerHTML = '<div class="card">' + esc(e.message) + '</div>'; });
}
function usDraw() {
  var r = AD.usage, box = $('usBox'); if (!box || !r) return;
  var sum = function (d, e) { return r.stats.filter(function (x) { return x.d === d && x.e === e; }).reduce(function (a, x) { return a + x.n; }, 0); };
  var ok = sum(r.today, 'ลงเวลาสำเร็จ'), bad = sum(r.today, 'ลงเวลาไม่ผ่าน'), opens = sum(r.today, 'เปิดแอป');
  var sc = r.stats.filter(function (x) { return x.d === r.today && x.e === 'สแกนหน้าสำเร็จ'; }), scN = sc.reduce(function (a, x) { return a + x.n; }, 0), scMs = sc.reduce(function (a, x) { return a + x.ms; }, 0);
  var days = []; for (var i = 6; i >= 0; i--) { var d = new Date(Date.parse(r.today + 'T00:00:00Z') - i * 86400000).toISOString().slice(0, 10); days.push(d); }
  var mx = Math.max.apply(null, days.map(function (d) { return sum(d, 'ลงเวลาสำเร็จ') + sum(d, 'ลงเวลาไม่ผ่าน'); }).concat([1]));
  var bars = days.map(function (d) {
    var a = sum(d, 'ลงเวลาสำเร็จ'), b = sum(d, 'ลงเวลาไม่ผ่าน');
    return '<div style="flex:1;text-align:center;font-size:11.5px"><div style="height:70px;display:flex;flex-direction:column;justify-content:flex-end"><div style="background:var(--bad);height:' + Math.round(b / mx * 70) + 'px;border-radius:4px 4px 0 0"></div><div style="background:var(--g2);height:' + Math.round(a / mx * 70) + 'px;' + (b ? '' : 'border-radius:4px 4px 0 0') + '"></div></div>' + (+d.slice(8)) + '<br><b>' + a + '</b>' + (b ? '<span style="color:var(--bad)">/' + b + '</span>' : '') + '</div>';
  }).join('');
  var ev = {}; r.stats.filter(function (x) { return x.d === r.today; }).forEach(function (x) { var o = ev[x.e] || (ev[x.e] = { n: 0, ms: 0, dev: {} }); o.n += x.n; o.ms += x.ms; o.dev[x.dev] = (o.dev[x.dev] || 0) + x.n; });
  var DEVN = { 'ios-chrome': 'iPhone Chrome', 'ios-safari': 'iPhone Safari', android: 'Android', inapp: 'ในแอป LINE/FB', other: 'คอมฯ/อื่น', '-': '-' };
  var open = r.issues.filter(function (i) { return i.status !== 'แก้แล้ว'; }), done = r.issues.filter(function (i) { return i.status === 'แก้แล้ว'; });
  var item = function (i) {
    return '<div class="it" style="display:block"><span class="chip ' + (IS_C[i.status] || '') + '">' + esc(i.status) + '</span> <b>' + esc(i.type) + '</b> <span class="chip">' + i.count + ' ครั้ง</span>' +
      '<div style="margin:3px 0;word-break:break-word">' + esc(i.msg) + '</div><small class="k">ล่าสุด ' + esc(String(i.last).slice(5, 16)) + ' · ' + esc(i.user || '') + (i.users && i.users.indexOf(',') > 0 ? ' · พบ ' + i.users.split(',').length + ' คน' : '') +
      (i.dev ? ' · ' + esc(i.dev.split(',').map(function (d) { return DEVN[d] || d; }).join(', ')) : '') + (i.ver ? ' · ' + esc(i.ver) : '') + (i.note ? ' · หมายเหตุ: ' + esc(i.note) : '') + (i.fixer ? ' · แก้โดย ' + esc(i.fixer) : '') + '</small><div>' +
      (i.status === 'แก้แล้ว' ? '<button class="btn sec mini" onclick="usSet(\'' + esc(i.key) + '\',\'ใหม่\')">เปิดใหม่</button>' : '<button class="btn in mini" onclick="usSet(\'' + esc(i.key) + '\',\'แก้แล้ว\')">✓ แก้แล้ว</button>') + '</div></div>';
  };
  box.innerHTML = '<div class="card"><h3>การใช้งานวันนี้ <small class="k" style="font-weight:400">อัปเดต ' + esc(r.now) + ' น. · รีเฟรชเองทุก 30 วินาที</small></h3>' +
    '<div class="kpi"><div><b>' + opens + '</b>เปิดแอป</div><div><b style="color:var(--ok)">' + ok + '</b>ลงเวลาสำเร็จ</div><div><b style="color:var(--bad)">' + bad + '</b>ไม่ผ่าน</div><div><b>' + (scN ? (scMs / scN / 1000).toFixed(1) : '–') + '</b>วินาที/สแกน</div></div>' +
    '<div class="mut" style="margin:10px 0 2px;font-size:13px">ลงเวลา 7 วันล่าสุด (เขียว = สำเร็จ · แดง = ไม่ผ่าน)</div><div style="display:flex;gap:4px;align-items:flex-end">' + bars + '</div>' +
    '<details style="margin-top:8px"><summary class="mut">รายละเอียดเหตุการณ์วันนี้</summary><div class="list">' + (Object.keys(ev).sort(function (a, b) { return ev[b].n - ev[a].n; }).map(function (k) {
      var o = ev[k]; return '<div class="it"><span>' + esc(k) + '<br><small class="k">' + Object.keys(o.dev).map(function (d) { return esc(DEVN[d] || d) + ' ' + o.dev[d]; }).join(' · ') + '</small></span><span><b>' + o.n + '</b>' + (o.ms ? ' <small class="k">เฉลี่ย ' + (o.ms / o.n / 1000).toFixed(1) + ' วิ</small>' : '') + '</span></div>';
    }).join('') || '<div class="mut">ยังไม่มีข้อมูลวันนี้</div>') + '</div></details></div>' +
    '<div class="card"><h3>ปัญหาที่ยังไม่ได้แก้ <span class="badge">' + open.length + '</span></h3><div class="mut" style="font-size:13px">ปัญหาเดียวกันรวมเป็นรายการเดียวและนับจำนวนครั้ง · กด "แก้แล้ว" เมื่อจัดการเสร็จ ถ้าเกิดอีกจะขึ้น "เกิดซ้ำ"</div><div class="list">' + (open.map(item).join('') || '<div class="mut">ไม่มีปัญหาค้าง 👍</div>') + '</div></div>' +
    '<div class="card"><h3>แก้แล้ว <span class="chip ok">' + done.length + '</span></h3>' + (done.length ? '<details><summary class="mut">ดูรายการ</summary><div class="list">' + done.map(item).join('') + '</div></details><button class="btn sec" onclick="usPurge()">🗑 ลบรายการที่แก้แล้วทั้งหมด</button><div class="mut" style="font-size:13px">แนะนำ: เก็บไว้ 1–2 สัปดาห์เพื่อดูว่าเกิดซ้ำหรือไม่ แล้วค่อยลบ</div>' : '<div class="mut">ยังไม่มี</div>') + '</div>' +
    '<div class="card"><h3>บันทึกระบบล่าสุด</h3><details><summary class="mut">ดู 60 รายการล่าสุด (ใครทำอะไร เมื่อไร)</summary><div class="list">' + (AD.usLogs || []).map(function (l) { return '<div class="it" style="display:block"><small class="k">' + esc(String(l.t).slice(5, 16)) + ' · ' + esc(l.u) + '</small> <b>' + esc(l.a) + '</b> ' + esc(l.d) + '</div>'; }).join('') + '</div></details></div>';
}
function usSet(key, st) {
  var note = st === 'แก้แล้ว' ? (prompt('แก้อย่างไร (บันทึกไว้ดูภายหลัง — เว้นว่างได้)') || '') : '';
  busy(); api('issueSet', { key: key, status: st, note: note }).then(function () { closeModal(); toast(st === 'แก้แล้ว' ? 'ทำเครื่องหมายแก้แล้ว' : 'เปิดใหม่แล้ว'); usLoad(); }).catch(fail);
}
function usPurge() {
  if (!confirm('ลบรายการที่แก้แล้วทั้งหมด? (ลบแล้วเรียกคืนได้จากชุดสำรองเท่านั้น)')) return;
  busy(); api('issuePurge').then(function (r) { closeModal(); toast('ลบ ' + r.count + ' รายการ'); usLoad(); }).catch(fail);
}

/* ---------- เจ้าของ: สำรองข้อมูล / ย้อนกลับ ---------- */
function adBackup() {
  busy('กำลังโหลด…');
  api('backupList').then(function (r) {
    closeModal(); AD.bk = r;
    $('adView').innerHTML = '<div class="card"><h3>สำรองข้อมูล</h3><div class="mut" style="font-size:14px">ระบบสำรองทั้งชีตอัตโนมัติวันละครั้ง (เมื่อเจ้าของหรือแอดมินเปิดหน้าภาพรวม) เก็บ ' + r.keep + ' ชุดล่าสุดในโฟลเดอร์ "สำรองข้อมูล" · ควรกดสำรองเองก่อนแก้ข้อมูลครั้งใหญ่ เช่น ก่อนยืนยันเงินเดือน</div>' +
      '<button class="btn" onclick="bkNow()">💾 สำรองตอนนี้</button></div>' +
      '<div class="card"><h3>ย้อนกลับข้อมูล</h3><div class="mut" style="font-size:14px">เลือกชุดสำรอง แล้วเลือกตารางที่จะย้อน · ก่อนย้อน ระบบจะสำรองสถานะปัจจุบันไว้ให้อีกชุดเสมอ จึงย้อนกลับมาได้</div><div class="list">' +
      (r.list.map(function (b) { return '<div class="it"><span><b>' + esc(b.at) + '</b><br><small class="k">' + esc(b.name.replace(/^สำรอง [^—]*— /, '')) + '</small></span><button class="btn sec mini" onclick="bkPick(\'' + esc(b.id) + '\')">ย้อนกลับ…</button></div>'; }).join('') || '<div class="mut">ยังไม่มีชุดสำรอง</div>') + '</div></div>' +
      '<div class="card mut" style="font-size:13.5px"><b>ย้อนรุ่นของแอป:</b> หน้าแอปและโค้ดหลังบ้านเก็บประวัติทุกรุ่นไว้ ถ้ารุ่นใหม่มีปัญหา แจ้ง Claude ให้ย้อนกลับไปรุ่นก่อนหน้าได้ (ข้อมูลในชีตไม่หาย)</div>';
  }).catch(fail);
}
function bkNow() { busy('กำลังสำรอง…'); api('backupNow').then(function () { toast('สำรองแล้ว'); adBackup(); }).catch(fail); }
function bkPick(id) {
  var b = AD.bk.list.filter(function (x) { return x.id === id; })[0];
  modal('<h3>ย้อนกลับจากชุด ' + esc(b.at) + '</h3><div class="note">ข้อมูลในตารางที่เลือกจะกลับไปเป็นเหมือนเวลา ' + esc(b.at) + ' — สิ่งที่บันทึกหลังจากนั้นในตารางนั้นจะหายไป (เช่น การลงเวลาหลังเวลานั้น ถ้าเลือกตาราง "ลงเวลา")</div>' +
    AD.bk.tables.map(function (t) { return '<label style="display:flex;gap:8px;align-items:center;color:var(--ink);margin:6px 0"><input type="checkbox" class="bk_t" value="' + esc(t) + '" style="width:auto"> ' + esc(t) + '</label>'; }).join('') +
    '<label>พิมพ์คำว่า <b>ย้อนกลับ</b> เพื่อยืนยัน</label><input id="bkOk"><button class="btn bad" onclick="bkGo(\'' + esc(id) + '\')">ย้อนกลับข้อมูลที่เลือก</button><button class="btn sec" onclick="closeModal()">ยกเลิก</button>');
}
function bkGo(id) {
  var t = Array.prototype.map.call(document.querySelectorAll('.bk_t:checked'), function (x) { return x.value; });
  if (!t.length) return toast('เลือกตารางอย่างน้อย 1 ตาราง');
  if ($('bkOk').value.trim() !== 'ย้อนกลับ') return toast('พิมพ์คำว่า ย้อนกลับ ให้ตรง');
  busy('กำลังย้อนกลับ… อย่าปิดหน้านี้');
  api('restore', { id: id, tables: t }).then(function (r) {
    modal('<div class="res"><div class="ic">↩️</div><h3>ย้อนกลับแล้ว</h3><div>' + esc(r.done.join(', ')) + (r.skip.length ? '<br><small class="k">ไม่มีในชุดสำรอง: ' + esc(r.skip.join(', ')) + '</small>' : '') + '</div><div class="mut" style="margin-top:6px">สถานะก่อนย้อนเก็บไว้ในชุด "' + esc(r.safety.replace(/^สำรอง /, '')) + '"</div><button class="btn" onclick="closeModal();adBackup()">ตกลง</button></div>');
  }).catch(fail);
}

/* ---------- bl6.10: สายสะสมเกินเกณฑ์ (ข้อบังคับ ปี 2570: เกิน 400 นาที/เดือน ออกหนังสือเตือน) ---------- */
function lateWarnCard(r) {
  if (!r.lateWarn) return '';
  var over = r.people.filter(function (x) { return x.lateMin > r.lateWarn; }).sort(function (a, b) { return b.lateMin - a.lateMin; });
  var near = r.people.filter(function (x) { return x.lateMin > r.lateWarn * 0.75 && x.lateMin <= r.lateWarn; });
  if (!over.length && !near.length) return '';
  return '<div class="card"' + (over.length ? ' style="border-color:var(--bad)"' : '') + '><h3>สายสะสมเกิน ' + r.lateWarn + ' นาที/เดือน</h3>' +
    (over.length ? '<div class="list">' + over.map(function (x) { return '<div class="it"><span><b>' + esc(x.name) + '</b><br><small class="k">' + esc(x.job) + ' · สาย ' + x.late + ' ครั้ง</small></span><span class="chip bad">' + x.lateMin + ' นาที</span></div>'; }).join('') +
      '</div><div class="mut" style="font-size:13.5px;margin-top:6px">ต้องออกหนังสือเตือนเป็นลายลักษณ์อักษร (แบบ ค) ตามข้อบังคับ</div>' : '<div class="mut">เดือนนี้ยังไม่มีใครเกินเกณฑ์</div>') +
    (near.length ? '<div class="mut" style="font-size:13.5px;margin-top:6px">ใกล้ถึงเกณฑ์: ' + near.map(function (x) { return esc(x.name) + ' ' + x.lateMin + ' นาที'; }).join(' · ') + '</div>' : '') + '</div>';
}

/* ---------- bl6.10: บัญชีผู้ควบคุมงาน กฟผ. ---------- */
function supUrl() { return location.href.replace(/[?#].*$/, '').replace(/index\.html$/, '').replace(/\/?$/, '/') + 'egat/'; }
function adSup() {
  if (!beHas(6, 10)) { $('adView').innerHTML = '<div class="card"><h3>ผู้ควบคุมงาน กฟผ.</h3><div class="mut">ระบบหลังบ้านยังไม่ได้อัปเดตเป็นรุ่น bl6.10 เมนูนี้จะใช้ได้หลังอัปเดต</div></div>'; return; }
  busy('กำลังโหลด…');
  return api('supList').then(function (r) {
    closeModal(); AD.sup = r;
    var noUnit = r.units.filter(function (u) { return !u.unit; }).reduce(function (a, u) { return a + u.people; }, 0);
    $('adView').innerHTML = '<div class="card"><h3>ผู้ควบคุมงาน กฟผ.</h3><div class="mut" style="font-size:14px">วิศวกรหรือหัวหน้าหน่วยงานของ กฟผ. เข้าดูการมาทำงานของลูกทีมวันนี้ และกด "รับทราบ" ใบลา · ไม่เห็นค่าจ้าง เลขบัตร เบอร์โทร หรือไฟล์แนบ</div>' +
      '<button class="btn" onclick="spEdit(\'\')">+ เพิ่มผู้ควบคุมงาน</button><button class="btn sec" onclick="spLink()">🔗 คัดลอกลิงก์สำหรับผู้ควบคุมงาน</button>' +
      (noUnit ? '<div class="chip warn" style="display:block;white-space:normal;margin:6px 0">พนักงาน ' + noUnit + ' คนยังไม่ได้ระบุหน่วยงาน — ผู้ควบคุมที่กำหนดเฉพาะหน่วยงานจะไม่เห็นคนกลุ่มนี้ (แก้ที่เมนู พนักงาน)</div>' : '') +
      '<div class="list">' + (r.list.map(function (s) {
        return '<div class="it" onclick="spEdit(\'' + esc(s.id) + '\')" style="cursor:pointer"><div><b>' + esc(s.id) + '</b> ' + esc(s.name) + (s.status === 'ปิด' ? ' <span class="chip">ปิด</span>' : '') +
          '<br><small class="k">' + esc((s.position ? s.position + ' · ' : '') + (s.job || 'ทุกงาน') + ' · ' + (s.units.length ? s.units.join(', ') : 'ทุกหน่วยงาน')) + '</small></div>' +
          '<div style="text-align:right;flex:0 0 auto"><span class="chip ' + (s.last ? 'ok' : '') + '">' + (s.last ? 'เข้าใช้ ' + esc(String(s.last).slice(5, 16)) : 'ยังไม่เคยเข้า') + '</span></div></div>';
      }).join('') || '<div class="mut">ยังไม่มีบัญชี</div>') + '</div></div>';
  }).catch(fail);
}
function spLink() {
  var u = supUrl();
  var done = function () { toast('คัดลอกลิงก์แล้ว'); };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(u).then(done, function () { prompt('ลิงก์สำหรับผู้ควบคุมงาน', u); }); else prompt('ลิงก์สำหรับผู้ควบคุมงาน', u);
}
function spUnits(job, picked) {
  var us = AD.sup.units.filter(function (u) { return u.unit && (!job || u.job === job); });
  if (!us.length) return '<div class="mut" style="font-size:13.5px">ยังไม่มีพนักงานที่ระบุหน่วยงาน' + (job ? 'ในงานนี้' : '') + ' — ผู้ควบคุมจะเห็นทุกคน' + (job ? 'ของงานนี้' : '') + '</div>';
  return us.map(function (u) { return '<label style="display:flex;gap:8px;align-items:center;padding:6px 0"><input type="checkbox" class="spU" value="' + esc(u.unit) + '"' + (picked.indexOf(u.unit) >= 0 ? ' checked' : '') + ' style="width:22px;height:22px;flex:0 0 auto"><span>' + esc(u.unit) + ' <small class="k">' + esc(u.job) + ' · ' + u.people + ' คน</small></span></label>'; }).join('') +
    '<div class="mut" style="font-size:13px">ไม่เลือกเลย = เห็นทุกหน่วยงาน' + (job ? 'ของงานนี้' : '') + '</div>';
}
function spEdit(id) {
  var s = id ? AD.sup.list.filter(function (x) { return x.id === id; })[0] : { name: '', position: '', job: '', units: [], status: 'ใช้งาน', note: '' };
  if (!s) return;
  AD.supPick = s.units.slice();
  modal('<h3>' + (id ? 'แก้ไข ' + esc(id) : 'เพิ่มผู้ควบคุมงาน กฟผ.') + '</h3>' +
    '<label>ชื่อ-สกุล</label><input id="spName" value="' + esc(s.name) + '">' +
    '<label>ตำแหน่ง</label><input id="spPos" value="' + esc(s.position) + '" placeholder="เช่น วิศวกร ระดับ 7">' +
    '<label>งานที่ดูแล</label><select id="spJob" onchange="AD.supPick=spPicked();$(\'spUnitBox\').innerHTML=spUnits(this.value,AD.supPick)"><option value="">ทุกงาน</option>' + AD.sup.jobs.map(function (j) { return '<option' + (j === s.job ? ' selected' : '') + '>' + esc(j) + '</option>'; }).join('') + '</select>' +
    '<label>หน่วยงานที่ดูแล</label><div id="spUnitBox">' + spUnits(s.job, s.units) + '</div>' +
    (id ? '<label>สถานะ</label><select id="spSt"><option' + (s.status !== 'ปิด' ? ' selected' : '') + '>ใช้งาน</option><option' + (s.status === 'ปิด' ? ' selected' : '') + '>ปิด</option></select>' : '') +
    '<label>หมายเหตุ</label><input id="spNote" value="' + esc(s.note) + '">' +
    '<button class="btn" onclick="spSave(\'' + esc(id) + '\')">บันทึก</button>' +
    (id ? '<button class="btn sec" onclick="spPin(\'' + esc(id) + '\')">🔑 ออก PIN ใหม่</button>' : '') +
    '<button class="btn sec" onclick="closeModal()">ยกเลิก</button>');
}
function spPicked() { return Array.prototype.slice.call(document.querySelectorAll('.spU')).filter(function (c) { return c.checked; }).map(function (c) { return c.value; }); }
function spShowPin(id, pin, isNew) {
  modal('<div class="res"><div class="ic">🔑</div><h3>' + (isNew ? 'สร้างบัญชี ' : 'PIN ใหม่ของ ') + esc(id) + '</h3><div class="mut">รหัสผู้ใช้</div><div class="clock" style="font-size:30px">' + esc(id) + '</div><div class="mut">PIN ครั้งแรก</div><div class="clock">' + esc(pin) + '</div>' +
    '<div class="mut">จด PIN นี้แล้วแจ้งผู้ควบคุมงานโดยตรง · PIN จะไม่แสดงอีก · เข้าครั้งแรกแล้วระบบให้ตั้ง PIN ใหม่เอง</div><button class="btn sec" onclick="spLink()">🔗 คัดลอกลิงก์เข้าใช้</button><button class="btn" onclick="closeModal();adminOpen(\'sup\')">ตกลง</button></div>');
}
function spSave(id) {
  var p = { id: id, name: $('spName').value.trim(), position: $('spPos').value.trim(), job: $('spJob').value, units: spPicked(), note: $('spNote').value.trim(), status: $('spSt') ? $('spSt').value : 'ใช้งาน' };
  if (!p.name) return toast('กรอกชื่อ-สกุล');
  busy('กำลังบันทึก…');
  api('supSave', p).then(function (r) { if (r.pin) spShowPin(r.id, r.pin, true); else { closeModal(); toast('บันทึกแล้ว'); adminOpen('sup'); } }).catch(fail);
}
function spPin(id) {
  if (!confirm('ออก PIN ใหม่ให้ ' + id + ' ? PIN เดิมจะใช้ไม่ได้')) return;
  busy(); api('supResetPin', { id: id }).then(function (r) { spShowPin(r.id, r.pin, false); }).catch(fail);
}

/* ---------- bl6.10: แดชบอร์ดผู้จัดการ — สถานะการมาทำงานวันนี้ รายคน ทุกคน ---------- */
function tdKind(e, T) {
  if (e.leave) return 'lv';
  if (!e.in) return 'none';
  var late = e.late != null ? e.late : Math.max(0, tdMin(e.in) - tdMin(T.start || '08:00'));
  e._late = late; return late > 0 ? 'late' : 'on';
}
function tdMin(t) { var m = /^(\d{1,2}):(\d{2})/.exec(String(t || '')); return m ? +m[1] * 60 + +m[2] : 0; }
function adToday(keep) {
  if (!keep) { busy('กำลังโหลด…'); AD.td = AD.td || { job: '', k: '', q: '' }; }
  return api('team').then(function (r) {
    if (!keep) closeModal();
    if (AD.view !== 'today') return;
    r.start = (ME && ME.workStart) || '08:00';
    r.list = r.list.filter(function (e) { return e.job !== 'สำนักงาน' && e.payroll !== false; });
    r.list.forEach(function (e) { e._k = tdKind(e, r); });
    AD.tdData = r; tdDraw();
    clearTimeout(AD.tdTimer);
    AD.tdTimer = setTimeout(function () { if (AD.view === 'today' && !document.hidden && $('tdList')) adToday(true); }, 60000);
  }).catch(function (e) { if (!keep) fail(e); });
}
function tdSet(f, v) { AD.td[f] = v; tdDraw(); }
function tdDraw() {
  var r = AD.tdData, F = AD.td, box = $('adView'); if (!r || !box) return;
  var jobs = []; r.list.forEach(function (e) { if (jobs.indexOf(e.job) < 0) jobs.push(e.job); });
  var L = r.list.filter(function (e) { return !F.job || e.job === F.job; });
  var c = { all: L.length, on: 0, late: 0, lv: 0, none: 0, out: 0, noface: 0, noapp: 0 };
  L.forEach(function (e) { c[e._k]++; if (e.out) c.out++; if (!e.face) c.noface++; if (!e.consent) c.noapp++; });
  var off = r.workday === false;
  var q = (F.q || '').trim().toLowerCase();
  var V = L.filter(function (e) {
    if (q && (e.name + ' ' + e.id + ' ' + (e.unit || '') + ' ' + (e.position || '')).toLowerCase().indexOf(q) < 0) return false;
    return !F.k || (F.k === 'in' ? (e._k === 'on' || e._k === 'late') : F.k === 'noface' ? !e.face : F.k === 'noapp' ? !e.consent : e._k === F.k);
  });
  var ord = { none: 0, late: 1, on: 2, lv: 3 };
  V.sort(function (a, b) { return ord[a._k] - ord[b._k] || (a._k === 'late' ? b._late - a._late : 0) || (a.job < b.job ? -1 : a.job > b.job ? 1 : 0) || ((a.unit || '') < (b.unit || '') ? -1 : (a.unit || '') > (b.unit || '') ? 1 : 0) || (a.id < b.id ? -1 : 1); });
  var seg = function (f, items) { return '<div class="seg">' + items.map(function (x) { return '<button class="' + ((F[f] || '') === x[0] ? 'on' : '') + '" onclick="tdSet(\'' + f + '\',\'' + x[0] + '\')">' + esc(x[1]) + '</button>'; }).join('') + '</div>'; };
  var keepQ = document.activeElement && document.activeElement.id === 'tdQ';
  box.innerHTML = '<div class="card"><h3>วันนี้รายคน <span class="mut" style="font-weight:400">' + esc(r.today) + (r.now ? ' · ' + esc(r.now) + ' น.' : '') + '</span></h3>' +
    (off ? '<div class="chip warn" style="margin-bottom:8px">วันนี้เป็นวันหยุด</div>' : '') +
    statTiles([{ v: c.on, l: 'ตรงเวลา', s: 'จาก ' + c.all + ' คน', k: 'on' }, { v: c.late, l: 'สาย', s: 'คน', k: 'late' }, { v: c.lv, l: 'ลา', s: 'คน', k: 'lv' }, { v: c.none, l: off ? 'ไม่ได้ลงเวลา' : 'ยังไม่มา', s: 'คน', k: 'none' }]) +
    '<div class="mut" style="font-size:13.5px;margin:8px 0 2px">ลงเวลาออกแล้ว ' + c.out + ' คน · ยังไม่ลงทะเบียนใบหน้า ' + c.noface + ' คน · ยังไม่เคยเข้าแอป ' + c.noapp + ' คน</div>' +
    '<button class="btn sec" onclick="adToday()">🔄 รีเฟรช</button><div class="mut" style="font-size:13px;text-align:center;margin-top:4px">อัปเดตเองทุก 1 นาที</div></div>' +
    '<div class="card">' + (jobs.length > 1 ? seg('job', [['', 'ทุกงาน']].concat(jobs.map(function (j) { return [j, j]; }))) : '') +
    seg('k', [['', 'ทั้งหมด ' + c.all], ['none', (off ? 'ไม่ได้ลงเวลา ' : 'ยังไม่มา ') + c.none], ['late', 'สาย ' + c.late], ['in', 'มาแล้ว ' + (c.on + c.late)], ['lv', 'ลา ' + c.lv], ['noface', 'ยังไม่มีใบหน้า ' + c.noface], ['noapp', 'ยังไม่เข้าแอป ' + c.noapp]]) +
    '<input id="tdQ" placeholder="ค้นหาชื่อ รหัส หรือหน่วยงาน" value="' + esc(F.q || '') + '" oninput="AD.td.q=this.value;tdDraw()" style="margin-bottom:6px">' +
    '<div class="list" id="tdList">' + (V.map(function (e) {
      var st = e._k === 'lv' ? '<span class="chip">' + esc(e.leaveName || ('ลา' + e.leave)) + '</span>' :
        e._k === 'none' ? '<span class="chip ' + (off ? '' : 'bad') + '">' + (off ? 'ไม่ได้ลงเวลา' : 'ยังไม่ลงเวลา') + '</span>' :
        e._k === 'late' ? '<span class="chip warn">สาย ' + e._late + ' นาที</span>' : '<span class="chip ok">มาแล้ว</span>';
      return '<div class="it"><div><b>' + esc(e.name) + '</b><br><small class="k">' + esc([e.id, e.position, e.unit || e.job].filter(Boolean).join(' · ')) + '</small>' +
        (!e.consent ? '<br><span class="chip">ยังไม่เคยเข้าแอป</span>' : !e.face ? '<br><span class="chip">ยังไม่ลงทะเบียนใบหน้า</span>' : '') + '</div>' +
        '<div style="text-align:right;flex:0 0 auto">' + st + (e.in ? '<br><small class="k">เข้า ' + esc(e.in) + (e.out ? ' · ออก ' + esc(e.out) : '') + '</small>' : '') + '</div></div>';
    }).join('') || '<div class="mut">ไม่มีรายการ</div>') + '</div></div>';
  if (keepQ) { var i = $('tdQ'); i.focus(); try { i.setSelectionRange(i.value.length, i.value.length); } catch (x) { } }
}
