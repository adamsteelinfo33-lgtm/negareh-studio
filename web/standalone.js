/* Negareh Studio — runs only outside Claude (website, installed app, Android, iOS, desktop).
   1) Gives the app a way to save exported files on every platform.
   2) Registers the offline cache and tells the user when a new version is online. */
(function () {
  'use strict';
  if (window.claude) return; // inside Claude the host provides everything

  var BUILD = '__BUILD__';
  var secure = location.protocol === 'https:' || location.hostname === 'localhost';
  var cap = window.Capacitor;
  var isNative = !!(cap && cap.isNativePlatform && cap.isNativePlatform());
  var isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

  var MIME = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', svg: 'image/svg+xml', pdf: 'application/pdf', json: 'application/json', webp: 'image/webp' };
  function mimeOf(name) { var ext = (name.split('.').pop() || '').toLowerCase(); return MIME[ext] || 'application/octet-stream'; }
  function toBlob(data, name) {
    if (data instanceof Blob) return data;
    return new Blob([data], { type: mimeOf(name) });
  }
  function blobToBase64(blob) {
    return new Promise(function (ok, no) {
      var r = new FileReader();
      r.onload = function () { ok(String(r.result).split(',')[1]); };
      r.onerror = no;
      r.readAsDataURL(blob);
    });
  }
  function plugin(name) {
    return (cap.Plugins && cap.Plugins[name]) || (cap.registerPlugin && cap.registerPlugin(name));
  }
  function declined() { var e = new Error('declined'); e.code = 'declined'; return e; }

  async function save(opts) {
    var filename = opts.filename, blob = toBlob(opts.data, filename);
    if (isNative) {
      var fs = plugin('Filesystem'), share = plugin('Share');
      var res = await fs.writeFile({ path: filename, data: await blobToBase64(blob), directory: 'CACHE' });
      try { await share.share({ title: filename, files: [res.uri] }); }
      catch (err) { if (/cancel/i.test(String(err && (err.message || err)))) throw declined(); throw err; }
      return;
    }
    if (isMobile && navigator.canShare) {
      try {
        var file = new File([blob], filename, { type: blob.type });
        if (navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: filename }); return; }
      } catch (err) { if (err && err.name === 'AbortError') throw declined(); }
    }
    var url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = filename; a.rel = 'noopener';
    document.body.appendChild(a); a.click();
    setTimeout(function () { a.remove(); }, 1000);
    setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
  }

  window.claude = {
    use: function (name) {
      if (name === 'downloads') return Promise.resolve({ save: save });
      return Promise.reject(new Error(name + ' is only available inside Claude'));
    }
  };

  /* ---------- updates ---------- */
  var shown = false;
  function banner() {
    if (shown || !document.body) return; shown = true;
    var fa = (document.documentElement.lang || 'fa').indexOf('fa') === 0;
    var bar = document.createElement('div');
    bar.setAttribute('role', 'status');
    bar.style.cssText = 'position:fixed;z-index:2147483647;left:50%;bottom:18px;transform:translateX(-50%);display:flex;gap:12px;align-items:center;' +
      'background:#1c1a18;color:#f3efe9;border:1px solid #3a3530;border-radius:14px;padding:10px 12px 10px 16px;box-shadow:0 10px 30px rgba(0,0,0,.35);' +
      'font:500 14px Vazirmatn,Tahoma,system-ui,sans-serif;direction:' + (fa ? 'rtl' : 'ltr');
    var t = document.createElement('span');
    t.textContent = fa ? 'نسخه تازه نگاره آماده است' : 'A new version of Negareh is ready';
    var b = document.createElement('button');
    b.textContent = fa ? 'به‌روزرسانی' : 'Update';
    b.style.cssText = 'background:#ff4a1c;color:#fff;border:0;border-radius:10px;padding:7px 14px;font:inherit;cursor:pointer';
    b.onclick = function () { location.reload(); };
    var x = document.createElement('button');
    x.textContent = '×'; x.setAttribute('aria-label', fa ? 'بستن' : 'Close');
    x.style.cssText = 'background:none;color:inherit;border:0;font-size:20px;cursor:pointer;opacity:.6';
    x.onclick = function () { bar.remove(); };
    bar.append(t, b, x);
    document.body.appendChild(bar);
  }

  async function check() {
    if (!secure) return;
    try {
      var r = await fetch('version.json?t=' + Date.now(), { cache: 'no-store' });
      if (!r.ok) return;
      var j = await r.json();
      if (j.build && j.build !== BUILD) banner();
    } catch (e) { /* offline */ }
  }

  if (secure && 'serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').then(function (reg) {
        setInterval(function () { reg.update(); }, 30 * 60 * 1000);
      }).catch(function () {});
    });
  }
  setTimeout(check, 5000);
  setInterval(check, 15 * 60 * 1000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) check(); });
})();
