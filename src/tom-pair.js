/* Tom Kit · link a new device with a QR, once (v1.0). Needs qrcode.min.js loaded first.
   Standard: data syncs by itself; linking a device happens once, without copying codes by hand.

   Two ways, so it works even on a PC without a camera:
   1. "Add a device" (on a linked device): TomPair.joinLink(key) -> link with the key in the #fragment.
      Show it as a QR; the new phone scans it with its camera and is linked on open.
   2. "Link this device" (on the new one, e.g. the PC): TomPair.request() shows a QR with a one-time
      code; a linked phone scans it and approves; the key travels encrypted through tom-push /pair
      (AES-GCM with a secret that only lives in the QR) and the PC links itself.

   cfg: window.TOM_PAIR = { worker: 'https://tom-push.….workers.dev', app: 'elevate', base: location (default) }
   API:
     TomPair.qrSvg(text, px)            -> '<svg …>' (dark on white, works in old WebViews)
     TomPair.joinLink(key)              -> 'https://…/#unir=KEY'
     TomPair.request()                  -> { link, cancel(), done: Promise<key> }   (times out in 5 min)
     TomPair.approve(token, key)        -> Promise<true>
     TomPair.fromHash()                 -> { unir: key } | { aprobar: token } | null   (and clears the hash)
   The fragment (#…) never reaches any server. */
(function () {
  'use strict';
  var cfg = window.TOM_PAIR || {};
  var b64u = function (bytes) {
    var s = ''; for (var i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  };
  var unb64u = function (s) {
    s = String(s).replace(/-/g, '+').replace(/_/g, '/');
    var bin = atob(s + '='.repeat((4 - s.length % 4) % 4)), out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  };
  var rnd = function (n) { return crypto.getRandomValues(new Uint8Array(n)); };
  var base = function () { var u = cfg.base || location.href; return u.split('#')[0].split('?')[0]; };
  var worker = function () { return String(cfg.worker || '').replace(/\/$/, ''); };

  function aes(secret) { return crypto.subtle.importKey('raw', secret, 'AES-GCM', false, ['encrypt', 'decrypt']); }

  function qrSvg(text, px) {
    var q = qrcode(0, 'M'); q.addData(text); q.make();
    var n = q.getModuleCount(), m = 4, size = n + m * 2, d = '';
    for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) if (q.isDark(r, c)) d += 'M' + (c + m) + ' ' + (r + m) + 'h1v1h-1z';
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + size + ' ' + size + '" width="' + (px || 220) + '" height="' + (px || 220) +
      '" shape-rendering="crispEdges" role="img" aria-label="QR"><rect width="' + size + '" height="' + size + '" fill="#fff"/><path d="' + d + '" fill="#000"/></svg>';
  }

  function joinLink(key) { return base() + '#unir=' + encodeURIComponent(key); }

  function request() {
    var id = b64u(rnd(16)), secret = rnd(16), stop = false, timer = null;
    var link = base() + '#aprobar=' + id + '.' + b64u(secret);
    var done = new Promise(function (ok, fail) {
      var until = Date.now() + 5 * 60000;
      var poll = function () {
        if (stop) return fail(new Error('cancelled'));
        if (Date.now() > until) return fail(new Error('timeout'));
        fetch(worker() + '/pair/' + id + '?app=' + encodeURIComponent(cfg.app || ''), { cache: 'no-store' })
          .then(function (r) { return r.status === 200 ? r.json() : null; })
          .then(function (j) {
            if (!j || !j.iv) { timer = setTimeout(poll, 2000); return; }
            return aes(secret).then(function (k) {
              return crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64u(j.iv) }, k, unb64u(j.ct));
            }).then(function (pt) { ok(new TextDecoder().decode(pt)); });
          })
          .catch(function () { timer = setTimeout(poll, 3000); });
      };
      poll();
    });
    return { link: link, done: done, cancel: function () { stop = true; clearTimeout(timer); } };
  }

  function approve(token, key) {
    var parts = String(token).split('.'), id = parts[0], secret = unb64u(parts[1] || ''), iv = rnd(12);
    if (!/^[A-Za-z0-9_-]{16,40}$/.test(id) || secret.length !== 16) return Promise.reject(new Error('bad code'));
    return aes(secret).then(function (k) {
      return crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, k, new TextEncoder().encode(key));
    }).then(function (ct) {
      return fetch(worker() + '/pair/' + id, { method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ app: cfg.app, iv: b64u(iv), ct: b64u(new Uint8Array(ct)) }) });
    }).then(function (r) { if (!r.ok) throw new Error('relay ' + r.status); return true; });
  }

  function fromHash() {
    var h = location.hash.replace(/^#/, ''), m = h.match(/^(unir|aprobar)=(.+)$/);
    if (!m) return null;
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}   // keep the key out of history
    var o = {}; o[m[1]] = decodeURIComponent(m[2]); return o;
  }

  window.TomPair = { qrSvg: qrSvg, joinLink: joinLink, request: request, approve: approve, fromHash: fromHash };
})();
