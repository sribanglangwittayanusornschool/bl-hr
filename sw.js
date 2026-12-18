/* เก็บหน้าแอปและตัวจดจำใบหน้าไว้ในเครื่อง — เปิดเร็ว ไม่ต้องโหลด 6 MB ซ้ำ */
var V = 'blhr-v21';
var CORE = ['./', 'index.html', 'live.js?v=11', 'config.js?v=12', 'admin.js?v=18', 'manifest.webmanifest?v=6', 'icons/icon-192.png?v=6', 'icons/logo.png', 'vendor/face-api.js',
  'models/tiny_face_detector_model-weights_manifest.json', 'models/tiny_face_detector_model.bin',
  'models/face_landmark_68_tiny_model-weights_manifest.json', 'models/face_landmark_68_tiny_model.bin',
  'models/face_recognition_model-weights_manifest.json', 'models/face_recognition_model.bin'];
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(V).then(function (c) { return c.addAll(CORE); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k !== V; }).map(function (k) { return caches.delete(k); })); })
    .then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  var heavy = /\/(vendor|models|icons|fonts)\//.test(url.pathname);
  if (heavy) {   // ไฟล์ใหญ่ ไม่ค่อยเปลี่ยน: ใช้ของในเครื่องก่อน
    e.respondWith(caches.match(req).then(function (hit) {
      return hit || fetch(req).then(function (res) { var cp = res.clone(); caches.open(V).then(function (c) { c.put(req, cp); }); return res; });
    }));
    return;
  }
  // หน้าแอป: ดึงของใหม่ก่อน (ได้เวอร์ชันล่าสุด) ถ้าไม่มีเน็ตใช้ของในเครื่อง
  e.respondWith(fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' }).then(function (res) {
    var cp = res.clone(); caches.open(V).then(function (c) { c.put(req, cp); }); return res;
  }).catch(function () { return caches.match(req).then(function (hit) { return hit || caches.match('index.html'); }); }));
});
