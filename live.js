/* ระบบบุคลากร หจก.บี.แอล. — สแกนใบหน้าแบบวิดีโอสด + ตรวจคนจริงด้วยการขยับหน้า
 * openLive({kind:'punch'|'self'|'enroll'|'test', title}) → Promise
 *   punch  → { desc, photo, moves }        (หน้าตรง → 2 ท่าสุ่ม → กลับหน้าตรง)
 *   self/enroll → { descs:[3], photos:[3] } (หน้าตรง → หันซ้าย → หันขวา)
 *   test   → { ok:true }                    (เปิดกล้องและเห็นใบหน้า)
 */
var LIVE = null;
var POSE = {
  YAW: 0.22,        // หันซ้าย/ขวา (หน่วย = ระยะห่างระหว่างตา)
  YAW_SOFT: 0.13,   // หันเล็กน้อย ตอนลงทะเบียน
  UP: 0.06, DOWN: 0.07, // เงย/ก้ม (สัดส่วนจมูกระหว่างตากับคาง)
  BACK_YAW: 0.10, BACK_PITCH: 0.04,
  MOVE_MS: 9000,    // เวลาต่อหนึ่งท่า
  LOST_MS: 1600     // หน้าหายจากกล้องนานเกินนี้ = เริ่มใหม่
};
var MOVES = {
  left: { text: 'หันหน้าไปทางซ้าย', arrow: '⬅️', ok: function (d) { return d.yaw > POSE.YAW; } },
  right: { text: 'หันหน้าไปทางขวา', arrow: '➡️', ok: function (d) { return d.yaw < -POSE.YAW; } },
  up: { text: 'เงยหน้าขึ้น', arrow: '⬆️', ok: function (d) { return d.pitch < -POSE.UP; } },
  down: { text: 'ก้มหน้าลง', arrow: '⬇️', ok: function (d) { return d.pitch > POSE.DOWN; } }
};

/* ---------- ตัวตรวจใบหน้า (แยกไว้ให้ทดสอบแทนได้) ---------- */
var DET_CANVAS = null;
/* วาดภาพจากวิดีโอลง canvas ก่อนตรวจ — iPhone รายงาน video.readyState < 3 ทำให้ face-api รอไม่สิ้นสุด และภาพเล็กลงช่วยให้เร็วขึ้น */
function frameCanvas(v, maxW) {
  var w = v.videoWidth || v.width, h = v.videoHeight || v.height, k = Math.min(1, maxW / w);
  if (!DET_CANVAS) DET_CANVAS = document.createElement('canvas');
  var c = DET_CANVAS; c.width = Math.round(w * k); c.height = Math.round(h * k);
  c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
  return c;
}
var FaceEngine = {
  detect: function (v) {
    var c = frameCanvas(v, 320);
    return faceapi.detectSingleFace(c, new faceapi.TinyFaceDetectorOptions({ inputSize: 224, scoreThreshold: 0.45 })).withFaceLandmarks(true)
      .then(function (r) { return r ? poseOf(r, c.width, c.height) : null; });
  },
  describe: function (canvas) {
    return faceapi.detectSingleFace(canvas, new faceapi.TinyFaceDetectorOptions({ inputSize: 416, scoreThreshold: 0.4 })).withFaceLandmarks(true).withFaceDescriptor()
      .then(function (d) { return d ? Array.prototype.slice.call(d.descriptor) : null; });
  }
};
function avgPt(p, a, b) { var x = 0, y = 0; for (var i = a; i <= b; i++) { x += p[i].x; y += p[i].y; } return { x: x / (b - a + 1), y: y / (b - a + 1) }; }
/** ท่าทางศีรษะจากจุด 68 จุด (ภาพดิบจากกล้อง ไม่กลับด้าน): yaw > 0 = ผู้ใช้หันไปทางซ้ายของตัวเอง, pitch < 0 = เงย */
function poseOf(r, W, H) {
  var p = r.landmarks.positions, b = r.detection.box;
  var le = avgPt(p, 36, 41), re = avgPt(p, 42, 47), mid = { x: (le.x + re.x) / 2, y: (le.y + re.y) / 2 };
  var ed = Math.hypot(re.x - le.x, re.y - le.y) || 1, nose = p[30], chin = p[8];
  return {
    yaw: (nose.x - mid.x) / ed,
    pitch: (nose.y - mid.y) / Math.max(1, chin.y - mid.y),
    cx: (b.x + b.width / 2) / W, cy: (b.y + b.height / 2) / H, size: b.width / W, score: r.detection.score
  };
}

/* ---------- หน้าจอกล้อง ---------- */
function liveUI(on) { $('live').classList.toggle('hide', !on); document.body.style.overflow = on ? 'hidden' : ''; }
function liveMsg(t, cls) { $('lvMsg').textContent = t; $('lvMsg').className = 'lv-msg ' + (cls || ''); }
function liveOval(state) { $('lvOval').className = 'lv-oval ' + (state || ''); }
function liveArrow(t) { $('lvArrow').textContent = t || ''; $('lvArrow').classList.toggle('hide', !t); }
function liveSteps(list, idx) {
  $('lvSteps').innerHTML = list.map(function (s, i) { return '<span class="' + (i < idx ? 'done' : i === idx ? 'now' : '') + '">' + (i < idx ? '✓ ' : '') + esc(s) + '</span>'; }).join('');
}
function liveStop() {
  if (LIVE && LIVE.stream) LIVE.stream.getTracks().forEach(function (t) { try { t.stop(); } catch (e) { } });
  if (LIVE) LIVE.dead = true;
  var v = $('lvVideo'); try { v.pause(); v.srcObject = null; } catch (e) { }
  liveUI(false);
}
function liveCancel() { var L = LIVE; liveStop(); if (L && L.reject) L.reject(Object.assign(new Error('ยกเลิกการสแกน'), { cancel: true })); }
function liveAlt() { var L = LIVE; liveStop(); if (L && L.reject) L.reject(Object.assign(new Error('ใช้วิธีถ่ายรูปแทน'), { alt: true })); }
function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

function openLive(opt) {
  if (LIVE && !LIVE.dead) liveStop();
  return new Promise(function (resolve, reject) {
    var L = LIVE = { opt: opt, resolve: resolve, reject: reject, dead: false };
    $('lvTitle').textContent = opt.title || 'สแกนใบหน้า';
    $('lvAlt').classList.toggle('hide', !opt.allowAlt);
    liveSteps([], 0); liveArrow(''); liveOval('');
    liveUI(true); liveMsg('กำลังเปิดกล้อง…');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return camFail(L, { name: 'NotSupported' });
    navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } }, audio: false })
      .then(function (stream) {
        if (L.dead) { stream.getTracks().forEach(function (t) { t.stop(); }); return; }
        L.stream = stream; store('blhr_cam', '1');
        var v = $('lvVideo'); v.srcObject = stream; v.setAttribute('playsinline', ''); v.muted = true;
        var pp = v.play(); if (pp && pp.catch) pp.catch(function () { });   // ไม่รอ play() — บางเครื่องค้าง
        return waitVideo(v);
      })
      .then(function () {
        if (L.dead) return;
        liveMsg('กำลังเตรียมระบบจดจำใบหน้า…');
        return loadModels().then(function () { if (!L.dead) runFlow(L); });
      })
      .catch(function (e) { if (!L.dead) camFail(L, e); });
  });
}
function waitVideo(v) {
  return new Promise(function (res, rej) {
    (function w(n) {
      if (v.videoWidth > 0) return res();
      if (n === 30) { var pp = v.play(); if (pp && pp.catch) pp.catch(function () { }); }
      if (n > 80) return rej({ name: 'NotReadableError' });
      setTimeout(function () { w(n + 1); }, 100);
    })(0);
  });
}
function camFail(L, e) {
  var n = e && e.name, msg;
  if (n === 'NotAllowedError' || n === 'SecurityError') msg = 'ยังไม่ได้อนุญาตให้ใช้กล้อง';
  else if (n === 'NotFoundError' || n === 'OverconstrainedError') msg = 'ไม่พบกล้องหน้า';
  else if (n === 'NotReadableError') msg = 'กล้องถูกแอปอื่นใช้อยู่ ปิดแอปกล้อง/วิดีโอคอลก่อน';
  else if (n === 'NotSupported') msg = 'เบราว์เซอร์นี้เปิดกล้องสดไม่ได้';
  else msg = (e && e.message) || 'เปิดกล้องไม่ได้';
  liveStop();
  if (n === 'NotAllowedError' || n === 'SecurityError') { try { showPerm(true); permHelp('cam'); } catch (x) { } }
  L.reject(Object.assign(new Error(msg + (L.opt.allowAlt ? '' : ' — ดูวิธีเปิดสิทธิ์ในกรอบ "ตั้งค่าครั้งแรก"')), { camera: true, alt: !!L.opt.allowAlt }));
}

/* ลูปตรวจใบหน้า ~10 ครั้ง/วินาที */
function runFlow(L) {
  var kind = L.opt.kind, v = $('lvVideo');
  var plan;
  if (kind === 'punch') {
    var mv = shuffle([['left', 'right'][Math.random() < .5 ? 0 : 1], ['up', 'down'][Math.random() < .5 ? 0 : 1]]);
    plan = [{ t: 'center', label: 'หน้าตรง' }].concat(mv.map(function (m) { return { t: 'move', m: m, label: MOVES[m].text.replace('หันหน้าไปทาง', 'หัน') }; }), [{ t: 'back', label: 'กลับหน้าตรง' }]);
  } else if (kind === 'test') plan = [{ t: 'center', label: 'หน้าตรง' }];
  else plan = [{ t: 'center', label: 'หน้าตรง' }, { t: 'soft', m: 'left', label: 'หันซ้ายเล็กน้อย' }, { t: 'soft', m: 'right', label: 'หันขวาเล็กน้อย' }];
  var frames = 0, step = 0, good = 0, hist = [], base = null, lastSeen = Date.now(), stepStart = Date.now(), shots = [], busyCap = false;
  var labels = plan.map(function (p) { return p.label; });
  liveSteps(labels, 0);
  function restart(msg) {
    step = 0; good = 0; hist = []; base = null; shots = []; stepStart = Date.now(); liveSteps(labels, 0); liveArrow('');
    liveMsg(msg || 'เริ่มใหม่ — มองตรงที่กล้อง', 'warn'); liveOval('bad');
  }
  function capture() {
    var c = document.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight;
    c.getContext('2d').drawImage(v, 0, 0, c.width, c.height); return c;
  }
  function finishShot(c) {
    busyCap = true;
    return FaceEngine.describe(c).then(function (d) {
      busyCap = false;
      if (!d) { restart('ภาพไม่ชัด ลองใหม่ในที่สว่าง'); return null; }
      var small = scaled(c, 360);
      var shot = { desc: d, photo: small.toDataURL('image/jpeg', 0.72) };
      shots.push(shot); return shot;
    }, function (e) { busyCap = false; throw e; });
  }
  function next() { step++; good = 0; stepStart = Date.now(); liveSteps(labels, step); }
  function done(res) { liveSteps(labels, plan.length); liveArrow('✅'); liveOval('ok'); liveMsg('สำเร็จ', 'ok'); setTimeout(function () { liveStop(); L.resolve(res); }, 450); }

  function tick() {
    if (L.dead) return;
    if (busyCap) return setTimeout(tick, 80);
    var t0 = Date.now();
    withTimeout(FaceEngine.detect(v), frames === 0 ? 25000 : 12000).then(function (d) {
      if (L.dead) return;
      frames++; liveDbg((window.faceapi && faceapi.tf ? faceapi.tf.getBackend() : '') + ' · ' + (Date.now() - t0) + ' ms · ' + frames + (d ? ' · หน้า ✓' : ' · ไม่พบหน้า'));
      var now = Date.now(), cur = plan[step];
      if (step === 0 && frames === 1 && d) liveMsg('วางหน้าในกรอบวงรี มองตรงที่กล้อง');
      if (!d) {
        good = 0; liveOval('');
        if (step > 0 && now - lastSeen > POSE.LOST_MS) restart('หน้าหายจากกล้อง — เริ่มใหม่');
        else if (step === 0) liveMsg('ไม่เห็นใบหน้า — วางหน้าในกรอบวงรี');
        return;
      }
      lastSeen = now;
      if (cur.t === 'center') {
        if (d.size < 0.22) { good = 0; liveOval(''); return liveMsg('เข้ามาใกล้กล้องอีกนิด'); }
        if (d.size > 0.75) { good = 0; liveOval(''); return liveMsg('ถอยออกอีกนิด'); }
        if (Math.abs(d.cx - 0.5) > 0.2 || Math.abs(d.cy - 0.5) > 0.25) { good = 0; liveOval(''); return liveMsg('ขยับหน้าให้อยู่กลางกรอบ'); }
        if (Math.abs(d.yaw) > 0.2) { good = 0; liveOval(''); return liveMsg('มองตรงที่กล้อง'); }
        hist.push(d); if (hist.length > 6) hist.shift();
        good++; liveOval('ok'); liveMsg('ดีมาก นิ่งไว้…', 'ok');
        if (good >= 6) {
          base = { yaw: med(hist.map(function (x) { return x.yaw; })), pitch: med(hist.map(function (x) { return x.pitch; })) };
          return finishShot(capture()).then(function (s) {
            if (!s) return;
            if (kind === 'test') return done({ ok: true });
            next(); showStep();
          });
        }
        return;
      }
      var dd = { yaw: d.yaw - base.yaw, pitch: d.pitch - base.pitch };
      if (cur.t === 'move') {
        if (now - stepStart > POSE.MOVE_MS) return restart('ทำท่าไม่ทันเวลา — เริ่มใหม่');
        if (MOVES[cur.m].ok(dd)) { good++; liveOval('ok'); } else { good = 0; liveOval('go'); }
        if (good >= 2) { next(); showStep(); }
        return;
      }
      if (cur.t === 'soft') {
        if (now - stepStart > POSE.MOVE_MS) return restart('ทำท่าไม่ทันเวลา — เริ่มใหม่');
        var ok = cur.m === 'left' ? dd.yaw > POSE.YAW_SOFT : dd.yaw < -POSE.YAW_SOFT;
        if (ok) { good++; liveOval('ok'); } else { good = 0; liveOval('go'); }
        if (good >= 2) {
          return finishShot(capture()).then(function (s) {
            if (!s) return;
            if (step === plan.length - 1) {
              var a = shots[0].desc;
              if (shots.some(function (x) { return fdist(a, x.desc) > 0.6; })) return restart('ภาพไม่ใช่คนเดียวกัน — เริ่มใหม่');
              return done({ descs: shots.map(function (x) { return x.desc; }), photos: shots.map(function (x) { return x.photo; }) });
            }
            next(); showStep();
          });
        }
        return;
      }
      if (cur.t === 'back') {
        if (now - stepStart > POSE.MOVE_MS) return restart('ทำท่าไม่ทันเวลา — เริ่มใหม่');
        if (Math.abs(dd.yaw) < POSE.BACK_YAW && Math.abs(dd.pitch) < POSE.BACK_PITCH) { good++; liveOval('ok'); } else { good = 0; liveOval('go'); }
        if (good >= 3) {
          return finishShot(capture()).then(function (s) {
            if (!s) return;
            var a = shots[0], b = shots[shots.length - 1];
            if (fdist(a.desc, b.desc) > 0.5) return restart('ภาพไม่ต่อเนื่อง — เริ่มใหม่');
            done({ desc: a.desc, photo: b.photo, moves: plan.filter(function (p) { return p.t === 'move'; }).map(function (p) { return MOVES[p.m].text; }).join(',') });
          });
        }
      }
    }).catch(function (e) {
      if (L.dead) return;
      if (e && e.timeout && !L.triedCpu && window.faceapi && faceapi.tf) {   // GPU ของเครื่องค้าง → สลับไปใช้ CPU แล้วลองต่อ
        L.triedCpu = true; liveMsg('กำลังปรับระบบให้เข้ากับมือถือเครื่องนี้…');
        return faceapi.tf.setBackend('cpu').then(function () { return faceapi.tf.ready(); });
      }
      liveStop(); L.reject(e && e.timeout ? new Error('มือถือประมวลผลภาพช้าเกินไป ลองปิดแอปอื่นแล้วลองใหม่') : e);
    })
      .then(function () { if (!L.dead && !busyCap) setTimeout(tick, 90); });
  }
  function showStep() {
    var cur = plan[step];
    if (!cur) return;
    if (cur.t === 'move') { liveArrow(MOVES[cur.m].arrow); liveMsg(MOVES[cur.m].text, 'go'); }
    else if (cur.t === 'soft') { liveArrow(cur.m === 'left' ? '⬅️' : '➡️'); liveMsg(cur.label + ' (ค้างไว้)', 'go'); }
    else if (cur.t === 'back') { liveArrow('🙂'); liveMsg('กลับมามองตรงที่กล้อง', 'go'); }
  }
  liveMsg('กำลังเริ่มตรวจใบหน้า…'); liveDbg('');
  tick();
}
function withTimeout(p, ms) {
  return new Promise(function (res, rej) {
    var t = setTimeout(function () { rej({ timeout: true }); }, ms);
    p.then(function (x) { clearTimeout(t); res(x); }, function (e) { clearTimeout(t); rej(e); });
  });
}
function liveDbg(t) { var el = $('lvDbg'); if (el) el.textContent = t; }
function med(a) { var s = a.slice().sort(function (x, y) { return x - y; }); return s[Math.floor(s.length / 2)]; }
