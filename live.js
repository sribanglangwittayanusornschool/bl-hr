/* ระบบบุคลากร หจก.บี.แอล. — สแกนใบหน้าด้วยกล้องสด แบบง่าย (แนวเดียวกับระบบบุคลากรโรงเรียน SBL HR)
 * openLive({kind:'punch'|'self'|'enroll'|'test', title}) → Promise
 *   punch       → { desc, photo }            มองกล้อง ให้หน้าอยู่ในกรอบ ระบบจับเอง
 *   self/enroll → { descs:[3], photos:[3] }  มองกล้องค้างไว้ ระบบเก็บ 3 ภาพเอง
 *   test        → { ok:true }                เปิดกล้องและเห็นใบหน้า
 * หลักที่ใช้: แสดงภาพผ่านผืนวาด (iPhone บางเครื่องวางวิดีโอผิดตำแหน่ง) · ตรวจจากภาพย่อ · เพิ่มระดับการค้นหาเองเมื่อหาไม่เจอ
 *            · ไม่ส่งค่าใบหน้าที่เสีย · อุ่นเครื่องครั้งแรก · ถ้าหน่วยประมวลผลภาพค้างให้สลับโหมด
 */
var LIVE = null, WARMED = null;

/* ---------- ตัวตรวจใบหน้า (แยกไว้ให้ทดสอบแทนได้) ---------- */
var DET_CANVAS = null;
function frameCanvas(v, maxW) {
  var w = v.videoWidth || v.width, h = v.videoHeight || v.height, k = Math.min(1, maxW / w);
  if (!DET_CANVAS) DET_CANVAS = document.createElement('canvas');
  var c = DET_CANVAS; c.width = Math.round(w * k); c.height = Math.round(h * k);
  c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
  return c;
}
var DET_LEVELS = [[224, 0.45], [320, 0.32], [416, 0.25]];
var FaceEngine = {
  /** หาใบหน้าในภาพปัจจุบัน → {cx, cy, size, score} หรือ null · level 0–2 = ค้นละเอียดขึ้น */
  detect: function (v, level) {
    var c = frameCanvas(v, 480), L = DET_LEVELS[level || 0];
    return faceapi.detectSingleFace(c, new faceapi.TinyFaceDetectorOptions({ inputSize: L[0], scoreThreshold: L[1] }))
      .then(function (r) { if (!r) return null; var b = r.box; return { cx: (b.x + b.width / 2) / c.width, cy: (b.y + b.height / 2) / c.height, size: b.width / c.width, score: r.score }; });
  },
  /** ค่าใบหน้า 128 ค่าจากภาพ (ใช้ภาพย่อ 480 จุดเดียวกับที่ตรวจ จึงเร็ว) */
  describe: function (canvas) {
    return faceapi.detectSingleFace(canvas, new faceapi.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: 0.4 })).withFaceLandmarks(true).withFaceDescriptor()
      .then(function (d) { return d ? Array.prototype.slice.call(d.descriptor) : null; });
  },
  /** อุ่นเครื่อง 1 รอบด้วยภาพเปล่า — การสแกนจริงครั้งแรกจะไม่ค้าง */
  warm: function () {
    var c = document.createElement('canvas'); c.width = 160; c.height = 160; var g = c.getContext('2d'); g.fillStyle = '#888'; g.fillRect(0, 0, 160, 160); g.fillStyle = '#ccc'; g.beginPath(); g.arc(80, 80, 50, 0, 7); g.fill();
    var gap = function () { return new Promise(function (r) { setTimeout(r, 60); }); }, safe = function (f) { return function () { try { return Promise.resolve(f()).catch(function () { }); } catch (x) { return Promise.resolve(); } }; };
    return Promise.resolve()
      .then(safe(function () { return faceapi.detectAllFaces(c, new faceapi.TinyFaceDetectorOptions({ inputSize: 224, scoreThreshold: 0.9 })); })).then(gap)
      .then(safe(function () { return faceapi.nets.faceLandmark68TinyNet.detectLandmarks(c); })).then(gap)
      .then(safe(function () { return faceapi.detectAllFaces(c, new faceapi.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: 0.9 })); })).then(gap)
      .then(safe(function () { return faceapi.nets.faceRecognitionNet.computeFaceDescriptor(c); }));
  },
  /** โหลดตัวจดจำใหม่เมื่อได้ค่าเสีย */
  reload: function () { try { var RN = faceapi.nets.faceRecognitionNet; RN.dispose(false); return RN.loadFromUri(MODEL_URL); } catch (x) { return Promise.resolve(); } }
};
function goodDesc(d) {
  if (!d || d.length !== 128) return false;
  var n = 0; for (var i = 0; i < 128; i++) { if (!isFinite(d[i])) return false; n += d[i] * d[i]; }
  n = Math.sqrt(n); return n >= 0.9 && n <= 2;
}

/* ---------- หน้าจอกล้อง ---------- */
function liveUI(on) { $('live').classList.toggle('hide', !on); document.body.style.overflow = on ? 'hidden' : ''; }
function liveMsg(t, cls) { $('lvMsg').textContent = t; $('lvMsg').className = 'lv-msg ' + (cls || ''); }
function liveOval(state) { $('lvOval').className = 'lv-oval ' + (state || ''); }
function liveArrow(t) { $('lvArrow').textContent = t || ''; $('lvArrow').classList.toggle('hide', !t); }
function liveSteps(list, idx) {
  $('lvSteps').innerHTML = list.map(function (s, i) { return '<span class="' + (i < idx ? 'done' : i === idx ? 'now' : '') + '">' + (i < idx ? '✓ ' : '') + esc(s) + '</span>'; }).join('');
}
function liveDbg(t) { var el = $('lvDbg'); if (el) el.textContent = t; }
/* วาดภาพกล้องลงผืนวาด: กลับซ้ายขวาเหมือนกระจก ครอบเต็มกรอบ */
function livePaint(L) {
  var v = $('lvVideo'), view = $('lvView'), box = view.parentNode;
  var RAF = window.requestAnimationFrame || function (f) { return setTimeout(f, 50); };
  (function paint() {
    if (L.dead) return;
    L.raf = RAF(paint);
    try {
      var vw = v.videoWidth, vh = v.videoHeight, cw = box.clientWidth, ch = box.clientHeight; if (!vw || !vh || !cw || !ch) return;
      var pr = Math.min(2, window.devicePixelRatio || 1), W = Math.round(cw * pr), H = Math.round(ch * pr);
      if (view.width !== W || view.height !== H) { view.width = W; view.height = H; }
      var k = Math.max(cw / vw, ch / vh), sw = cw / k, sh = ch / k, cx = view.getContext('2d');
      cx.setTransform(-1, 0, 0, 1, W, 0); cx.drawImage(v, (vw - sw) / 2, (vh - sh) / 2, sw, sh, 0, 0, W, H);
    } catch (x) { }
  })();
}
function liveStop() {
  if (LIVE && LIVE.stream) LIVE.stream.getTracks().forEach(function (t) { try { t.stop(); } catch (e) { } });
  if (LIVE) { LIVE.dead = true; try { (window.cancelAnimationFrame || clearTimeout)(LIVE.raf); } catch (e) { } clearInterval(LIVE.timer); }
  var v = $('lvVideo'); try { v.pause(); v.srcObject = null; } catch (e) { }
  try { var c = $('lvView'); c.getContext('2d').clearRect(0, 0, c.width, c.height); } catch (e) { }
  liveUI(false);
}
function liveCancel() { var L = LIVE; liveStop(); if (L && L.reject) L.reject(Object.assign(new Error('ยกเลิกการสแกน'), { cancel: true, stats: L.st })); }
function liveAlt() { var L = LIVE; liveStop(); if (L && L.reject) L.reject(Object.assign(new Error('ใช้วิธีถ่ายรูปแทน'), { alt: true })); }

function openLive(opt) {
  if (LIVE && !LIVE.dead) liveStop();
  return new Promise(function (resolve, reject) {
    var L = LIVE = { opt: opt, resolve: resolve, reject: reject, dead: false, t0: Date.now(), st: { load: 0, cam: 0, first: 0, frames: 0, noFace: 0, far: 0, off: 0, slow: 0, bad: 0, lvl: 0 } };
    $('lvTitle').textContent = opt.title || 'สแกนใบหน้า';
    $('lvAlt').classList.toggle('hide', !opt.allowAlt);
    var need = (opt.kind === 'self' || opt.kind === 'enroll') ? 3 : 1;
    liveSteps(need > 1 ? ['ภาพ 1', 'ภาพ 2', 'ภาพ 3'] : [], 0); liveArrow(''); liveOval(''); liveDbg('');
    liveUI(true); liveMsg('กำลังเปิดกล้อง…');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return camFail(L, { name: 'NotSupported' });
    livePaint(L);
    /* เปิดกล้องและเตรียมตัวจดจำใบหน้าไปพร้อมกัน */
    var camP = navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } }, audio: false })
      .then(function (stream) {
        if (L.dead) { stream.getTracks().forEach(function (t) { t.stop(); }); return; }
        L.stream = stream; store('blhr_cam', '1');
        var v = $('lvVideo'); v.srcObject = stream; v.setAttribute('playsinline', ''); v.muted = true;
        var pp = v.play(); if (pp && pp.catch) pp.catch(function () { });   // ไม่รอ play() — บางเครื่องค้าง
        return waitVideo(v);
      }).then(function () { L.st.cam = Date.now() - L.t0; if (!L.dead && !L.st.load) liveMsg('กำลังเตรียมระบบจดจำใบหน้า…'); });
    var loadP = loadModels().then(function () {
      L.st.load = Date.now() - L.t0;
      if (!WARMED) { if (!L.dead) liveMsg('กำลังเตรียมระบบจดจำใบหน้า (ครั้งแรกหลังเปิดแอปรอสักครู่)…'); WARMED = FaceEngine.warm(); }
      return WARMED;
    });
    camP.catch(function () { });
    Promise.all([camP, loadP]).then(function () { if (!L.dead) runFlow(L, need); })
      .catch(function (e) { if (!L.dead) { if (e && e.name) camFail(L, e); else { liveStop(); L.reject(e instanceof Error ? e : new Error('โหลดระบบจดจำใบหน้าไม่สำเร็จ ตรวจอินเทอร์เน็ตแล้วลองใหม่')); } } });
  });
}
function waitVideo(v) {
  return new Promise(function (res, rej) {
    (function w(n) {
      if (v.videoWidth > 0) return res();
      if (n === 30) { var pp = v.play(); if (pp && pp.catch) pp.catch(function () { }); }
      if (n > 100) return rej({ name: 'NotReadableError' });
      setTimeout(function () { w(n + 1); }, 100);
    })(0);
  });
}
function camFail(L, e) {
  var n = e && e.name, msg;
  if (n === 'NotAllowedError' || n === 'SecurityError') msg = 'ยังไม่ได้อนุญาตให้ใช้กล้อง';
  else if (n === 'NotFoundError' || n === 'OverconstrainedError') msg = 'ไม่พบกล้องหน้า';
  else if (n === 'NotReadableError') msg = 'กล้องไม่ส่งภาพ — ปิดแอปกล้อง/วิดีโอคอลที่เปิดอยู่ แล้วลองใหม่';
  else if (n === 'NotSupported') msg = 'เบราว์เซอร์นี้เปิดกล้องสดไม่ได้ ให้เปิดด้วย Safari หรือ Chrome';
  else msg = (e && e.message) || 'เปิดกล้องไม่ได้';
  liveStop();
  if (n === 'NotAllowedError' || n === 'SecurityError') { try { showPerm(true); permHelp('cam'); } catch (x) { } }
  L.reject(Object.assign(new Error(msg + (L.opt.allowAlt || !(n === 'NotAllowedError' || n === 'SecurityError') ? '' : ' — ดูวิธีเปิดสิทธิ์ในกรอบ "ตั้งค่าครั้งแรก"')), { camera: true, alt: !!L.opt.allowAlt, stats: L.st }));
}

/* ลูปตรวจใบหน้า: เห็นหน้าในกรอบ 2 ครั้งติด → อ่านค่าใบหน้า → เสร็จ (ลงทะเบียนเก็บ 3 ภาพ ห่างกันครึ่งวินาที) */
function runFlow(L, need) {
  var kind = L.opt.kind, v = $('lvVideo'), ST = L.st;
  var running = false, runAt = 0, seq = 0, good = 0, miss = 0, lvl = 0, offRun = 0, slowTold = false, lastAt = 0, shots = [], finished = false;
  var READY = kind === 'test' ? 'มองกล้อง ให้ใบหน้าอยู่ในกรอบ' : need > 1 ? 'มองตรงที่กล้อง ให้ใบหน้าอยู่ในกรอบ ค้างไว้' : 'มองตรงที่กล้อง ให้ใบหน้าอยู่ในกรอบ';
  liveMsg(READY);
  function hint(k, text) { ST[k]++; good = 0; liveOval(''); liveMsg(text); }
  function done(res) {
    finished = true; clearInterval(L.timer); res.stats = stats();
    liveSteps(need > 1 ? ['ภาพ 1', 'ภาพ 2', 'ภาพ 3'] : [], 3); liveOval('ok'); liveMsg('✓ สำเร็จ', 'ok');
    setTimeout(function () { liveStop(); L.resolve(res); }, 300);
  }
  function stats() { ST.total = Date.now() - L.t0; ST.vw = v.videoWidth; ST.vh = v.videoHeight; try { ST.be = faceapi.tf.getBackend(); } catch (x) { } return ST; }
  function failOut(err) { finished = true; clearInterval(L.timer); liveStop(); err.stats = stats(); L.reject(err); }
  L.timer = setInterval(function () {
    if (L.dead || finished) return clearInterval(L.timer);
    var now = Date.now();
    if (running && now - runAt > 6000 && !slowTold) { slowTold = true; ST.slow++; liveMsg('เครื่องกำลังเตรียมระบบ ครั้งแรกอาจใช้เวลาสักครู่ กรุณารอ ไม่ต้องกดซ้ำ…'); }
    if (running && now - runAt > 20000) {   // หน่วยประมวลผลภาพของเครื่องค้าง → สลับโหมด แล้วทำต่อ
      seq++; running = false; slowTold = false;
      if (!L.triedCpu && window.faceapi && faceapi.tf) {
        L.triedCpu = true; ST.cpu = 1; running = true; runAt = now; liveMsg('กำลังปรับระบบให้เข้ากับมือถือเครื่องนี้…');
        var back = function () { running = false; };
        try { faceapi.tf.setBackend('cpu').then(function () { return faceapi.tf.ready(); }).then(back, back); } catch (x) { back(); }
      } else return failOut(new Error('มือถือประมวลผลภาพช้าเกินไป — ปิดแอปอื่น แล้วเปิดแอปนี้ใหม่อีกครั้ง'));
      return;
    }
    if (running || !v.videoWidth) return;
    running = true; runAt = now; var my = ++seq, t0 = now;
    Promise.resolve().then(function () { return FaceEngine.detect(v, lvl); }).then(function (d) {
      if (my !== seq || L.dead || finished) return null;
      ST.frames++; slowTold = false;
      liveDbg((ST.be || (ST.be = (function () { try { return faceapi.tf.getBackend(); } catch (x) { return ''; } })())) + ' · ' + (Date.now() - t0) + ' ms · ' + ST.frames + (d ? ' · หน้า ✓' : ' · ไม่พบหน้า') + (lvl ? ' · ระดับ ' + lvl : ''));
      if (!d) {
        if (++miss >= 6 && lvl < 2) { lvl++; miss = 0; ST.lvl = lvl; }
        hint('noFace', lvl ? 'ไม่พบใบหน้า — หันหน้าเข้าหาแสง อย่าให้แสงจ้าอยู่ด้านหลัง ถือเครื่องระดับสายตา' : 'ไม่พบใบหน้า — ให้หน้าอยู่ในกรอบ แสงสว่างพอ');
        return null;
      }
      miss = 0; if (!ST.first) ST.first = Date.now() - L.t0;
      if (d.size < 0.2) { hint('far', 'ขยับเข้าใกล้กล้องอีกนิด'); return null; }
      if ((d.cx < 0.22 || d.cx > 0.78) && offRun < 12) { offRun++; hint('off', 'เลื่อนใบหน้าให้อยู่กลางกรอบ'); return null; }
      liveOval('ok');
      if (++good < 2) { liveMsg('ดีมาก ถือนิ่ง ๆ…', 'ok'); return null; }
      if (kind === 'test') { done({ ok: true }); return null; }
      if (need > 1 && Date.now() - lastAt < 500) return null;
      liveMsg(need > 1 ? 'กำลังเก็บภาพ…' : 'กำลังยืนยัน…', 'ok');
      var src = DET_CANVAS || frameCanvas(v, 480);
      return Promise.resolve(FaceEngine.describe(src)).then(function (desc) { return { desc: desc, src: src }; });
    }).then(function (r) {
      if (my !== seq) return;
      running = false;
      if (!r || L.dead || finished) return;
      if (!r.desc) { good = 0; return; }   // เฟรมนี้อ่านไม่ได้ ลองเฟรมถัดไป
      if (!goodDesc(r.desc)) {
        /* ค่าใบหน้าเสีย (เช่น ได้ศูนย์ทั้งชุดเมื่อหน่วยประมวลผลภาพสะดุด): ไม่ส่งเข้าระบบ โหลดตัวจดจำใหม่แล้วอ่านอีกครั้ง */
        ST.bad++; good = 0;
        if (ST.bad === 2) { running = true; runAt = Date.now(); var fin = function () { running = false; }; FaceEngine.reload().then(fin, fin); }
        if (ST.bad >= 5) return failOut(new Error('กล้องอ่านใบหน้าไม่สมบูรณ์ — ปิดแอปแล้วเปิดใหม่ จากนั้นสแกนอีกครั้ง'));
        return liveMsg('กำลังอ่านใบหน้าใหม่ ถือนิ่ง ๆ…');
      }
      var desc = r.desc.map(function (x) { return Math.round(x * 1e5) / 1e5; });
      if (shots.length && fdist(shots[0].desc, desc) > 0.6) { shots = []; good = 0; liveSteps(['ภาพ 1', 'ภาพ 2', 'ภาพ 3'], 0); return liveMsg('ภาพไม่ใช่คนเดียวกัน — เริ่มเก็บใหม่ ให้มีหน้าเดียวในกล้อง', 'warn'); }
      var ph = document.createElement('canvas'), k = Math.min(1, 360 / r.src.width); ph.width = Math.round(r.src.width * k); ph.height = Math.round(r.src.height * k);
      ph.getContext('2d').drawImage(r.src, 0, 0, ph.width, ph.height);
      shots.push({ desc: desc, photo: ph.toDataURL('image/jpeg', 0.72) }); lastAt = Date.now(); good = need > 1 ? 1 : good;
      if (need > 1) { liveSteps(['ภาพ 1', 'ภาพ 2', 'ภาพ 3'], shots.length); if (shots.length < need) liveMsg('ดีมาก ' + shots.length + '/' + need + ' — ขยับหน้าเล็กน้อย แล้วมองกล้องต่อ', 'ok'); }
      if (shots.length >= need) {
        if (need > 1) done({ descs: shots.map(function (x) { return x.desc; }), photos: shots.map(function (x) { return x.photo; }) });
        else done({ desc: shots[0].desc, photo: shots[0].photo, moves: '' });
      }
    }).catch(function () { if (my === seq) running = false; });
  }, 140);
}
