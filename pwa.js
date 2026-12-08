/* DAIKAI: thêm vào màn hình chính (ẩn thanh địa chỉ) + chơi offline. Giao diện nằm ở Setting > Ứng dụng. */
(function () {
  var $ = function (i) { return document.getElementById(i) };
  var ua = navigator.userAgent;
  var ios = /iP(hone|ad|od)/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var android = /Android/.test(ua);
  var standalone = function () {
    return (window.matchMedia && (matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches)) || navigator.standalone === true;
  };
  var dp = null, swOK = 'serviceWorker' in navigator, reg = null, busy = false;
  var addB, addN, offB, offN;

  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); dp = e; ui() });
  window.addEventListener('appinstalled', function () { dp = null; ui() });

  function ui() {
    if (!addB) return;
    if (standalone()) { addB.textContent = 'Đã thêm'; addB.disabled = true; addN.textContent = ''; }
    else { addB.textContent = 'Thêm'; addB.disabled = false; }
  }

  function addClick() {
    if (dp) {
      dp.prompt();
      dp.userChoice.then(function () { dp = null; ui() }, function () {});
      return;
    }
    var m;
    if (ios) m = 'Trên Safari: chạm nút Chia sẻ (ô vuông có mũi tên lên) → "Thêm vào MH chính" → Thêm.';
    else if (android) m = 'Chạm menu ⋮ của trình duyệt → "Thêm vào màn hình chính" (hoặc "Cài đặt ứng dụng").';
    else m = 'Bấm biểu tượng cài đặt ở cuối thanh địa chỉ, hoặc menu ⋮ → "Cài đặt DAIKAI".';
    if (!window.isSecureContext) m = 'Cần mở game bằng https (ví dụ GitHub Pages) mới thêm được.';
    addN.dataset.h = 1; addN.textContent = m;
  }

  function offShow(done, total, extra) {
    if (!swOK || !window.isSecureContext) { offN.textContent = 'Trình duyệt/địa chỉ này chưa hỗ trợ offline (cần https).'; offB.disabled = true; return; }
    if (done >= total) { offN.textContent = 'Sẵn sàng chơi offline ✓'; offB.textContent = 'Đã tải'; offB.disabled = true; return; }
    offB.disabled = busy; offB.textContent = busy ? 'Đang tải…' : 'Tải về máy';
    offN.textContent = (busy ? 'Đang tải ' : 'Đã có ') + done + '/' + total + ' tệp nhạc' + (extra || '');
  }

  function status() {
    if (!swOK || !navigator.serviceWorker.controller) { if (swOK && window.isSecureContext) offN.textContent = 'Đang chuẩn bị… mở lại game sau vài giây.'; return Promise.resolve(null); }
    return new Promise(function (ok) {
      var ch = new MessageChannel(), t = setTimeout(function () { ok(null) }, 2500);
      ch.port1.onmessage = function (e) { clearTimeout(t); ok(e.data) };
      navigator.serviceWorker.controller.postMessage({ t: 'status' }, [ch.port2]);
    }).then(function (s) { if (s) offShow(s.done, s.total); return s });
  }

  function precache() {
    if (busy || !navigator.serviceWorker.controller) return;
    if (!navigator.onLine) { offN.textContent = 'Cần có mạng để tải dữ liệu offline.'; return; }
    busy = true; offShow(0, 1);
    navigator.serviceWorker.controller.postMessage({ t: 'precache' });
  }

  function init() {
    addB = $('apAdd'); addN = $('apNote'); offB = $('apOff'); offN = $('apOffNote');
    if (!addB || !offB) return;
    addB.addEventListener('click', addClick);
    offB.addEventListener('click', precache);
    ui();
    offShow(0, 1);
    if (!swOK) return;

    navigator.serviceWorker.addEventListener('message', function (e) {
      var d = e.data || {};
      if (d.t !== 'prog') return;
      if (d.fin) { busy = false; offShow(d.done, d.total, d.fail ? ' (lỗi ' + d.fail + ', thử lại)' : ''); }
      else { busy = true; offShow(d.done, d.total); }
    });
    $('gear').addEventListener('click', function () { status() });

    if (!window.isSecureContext) { offShow(0, 1); return; }
    navigator.serviceWorker.register('sw.js').then(function (r) {
      reg = r;
      return navigator.serviceWorker.ready;
    }).then(function () {
      var go = function () {
        status().then(function (s) {
          // tự tải khi có wifi/không bật tiết kiệm dữ liệu; mạng di động thì để người chơi bấm nút
          var c = navigator.connection || {};
          if (s && s.done < s.total && navigator.onLine && !c.saveData && c.type !== 'cellular') precache();
        });
      };
      if (navigator.serviceWorker.controller) setTimeout(go, 5000);
      else navigator.serviceWorker.addEventListener('controllerchange', function () { setTimeout(go, 3000) }, { once: true });
    }).catch(function () { offN.textContent = 'Không đăng ký được chế độ offline.' });

    window.addEventListener('online', function () { status() });
    window.addEventListener('offline', function () { status() });
  }

  if (document.readyState === 'complete') init(); else window.addEventListener('load', init);
})();
