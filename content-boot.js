/* ============================================================
   تبصرة — طبقة المحتوى القابل للتحديث من غير بناء نسخة جديدة
   ------------------------------------------------------------
   الملف ده بيتحط في app/src/main/assets/content-boot.js
   وبيتحمّل في index.html قبل سكريبت التطبيق الرئيسي:

     <script src="content-boot.js"></script>

   شغله:
   1) قبل ما التطبيق يشتغل: بيقرأ آخر محتوى محفوظ على الجهاز ويطبّقه
      فورًا (من غير نت) — فالتطبيق بيفتح عادي حتى لو مفيش إنترنت.
   2) بعد ما التطبيق يفتح: بيجيب content.json من الموقع في الخلفية،
      بيتحقق منه، وبيحفظه للفتحة الجاية. لو فيه جديد بيدي زرار تحديث.
   3) لو النت قطع أو الملف باظ: بيكمل بالمحتوى القديم المدمج في التطبيق.
   ============================================================ */
(function () {
  'use strict';

  var KEY = 'tabsira.content.v1';
  var URL_JSON = 'https://tabsira-app.github.io/tabsira-content/content.json';
  var SCHEMA = 1;
  var MAX_BYTES = 950000;
  var K_NOTICE = 'tabsira.notice.dismissed';
  var notice = null;
  var busy = false;

  function ok(x) { return x && typeof x === 'object'; }
  function isArr(a) { return Object.prototype.toString.call(a) === '[object Array]'; }
  function str(v, n) { v = String(v == null ? '' : v); return v.length > n ? v.slice(0, n) : v; }
  function int(v, d) { var n = parseInt(v, 10); return isFinite(n) ? n : d; }
  function store(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function read(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* ---------- تنظيف وتحقق: أي حاجة مش مفهومة بتترمي ---------- */
  function clean(data) {
    if (!ok(data) || int(data.schemaVersion, 0) !== SCHEMA) return null;
    var out = { schemaVersion: SCHEMA, contentVersion: int(data.contentVersion, 0), updatedAt: str(data.updatedAt, 40) };
    var any = false;

    var a = data.adhkar;
    if (ok(a) && isArr(a.categories) && a.categories.length) {
      var cats = [], i, j, c, it, t, r, items;
      for (i = 0; i < a.categories.length; i++) {
        c = a.categories[i];
        if (!ok(c) || !isArr(c.items)) continue;
        items = [];
        for (j = 0; j < c.items.length; j++) {
          it = c.items[j];
          if (!ok(it)) continue;
          t = str(it.t, 6000).replace(/^\s+|\s+$/g, '');
          if (!t) continue;
          r = int(it.r, 1); if (r < 1) r = 1; if (r > 1000) r = 1000;
          items.push({ t: t, r: r });
        }
        if (!items.length) continue;
        cats.push({
          id: int(c.id, 0) || (900 + i),
          title: str(c.title, 160).replace(/^\s+|\s+$/g, '') || ('باب ' + (i + 1)),
          items: items
        });
      }
      if (cats.length) {
        out.adhkar = { source: str(a.source, 300), sourceUrl: str(a.sourceUrl, 300), categories: cats };
        any = true;
      }
    }

    var s = data.sunan;
    if (ok(s) && isArr(s.items)) {
      var si = [], k, h, ht;
      for (k = 0; k < s.items.length; k++) {
        h = s.items[k];
        if (!ok(h)) continue;
        ht = str(h.t, 6000).replace(/^\s+|\s+$/g, '');
        if (!ht) continue;
        si.push({ t: ht, g: str(h.g, 200), s: str(h.s, 200), q: str(h.q, 120) });
      }
      if (si.length) {
        out.sunan = { source: str(s.source, 300), url: str(s.url, 300), items: si };
        any = true;
      }
    }

    var v = data.videos;
    if (ok(v) && isArr(v.items)) {
      var vi = [], m, x, id;
      for (m = 0; m < v.items.length; m++) {
        x = v.items[m];
        if (!ok(x)) continue;
        id = str(x.id, 20).replace(/[^A-Za-z0-9_-]/g, '');
        if (id.length < 6) continue;
        vi.push({ id: id, t: str(x.t, 200), d: str(x.d, 20) });
      }
      out.videos = { channel: str(v.channel, 60) || 'تبصرة', url: str(v.url, 200), items: vi };
      any = true;
    }

    if (ok(data.notice)) {
      out.notice = {
        on: !!data.notice.on,
        text: str(data.notice.text, 600),
        btn: str(data.notice.btn, 60),
        url: str(data.notice.url, 300)
      };
    }
    if (ok(data.strings)) {
      out.strings = { adhanNote: str(data.strings.adhanNote, 2000) };
    }
    return any ? out : null;
  }

  /* ---------- تطبيق المحتوى على بيانات التطبيق ---------- */
  function apply(d) {
    if (!d) return false;
    var did = false;
    try {
      if (d.adhkar && d.adhkar.categories && d.adhkar.categories.length) {
        window.ATHKAR_DATA = {
          source: d.adhkar.source || (window.ATHKAR_DATA && window.ATHKAR_DATA.source) || '',
          sourceUrl: d.adhkar.sourceUrl || '',
          fetched: d.updatedAt || '',
          categories: d.adhkar.categories
        };
        did = true;
      }
      if (d.sunan && d.sunan.items && d.sunan.items.length) {
        window.SUNAN = window.SUNAN || {};
        if (d.sunan.source) window.SUNAN.source = d.sunan.source;
        if (d.sunan.url) window.SUNAN.url = d.sunan.url;
        window.SUNAN.items = d.sunan.items;
        did = true;
      }
      if (d.videos && d.videos.items && d.videos.items.length) {
        window.VIDEOS = window.VIDEOS || {};
        window.VIDEOS.items = d.videos.items;
        if (d.videos.channel) window.VIDEOS.channel = d.videos.channel;
        if (d.videos.url) window.VIDEOS.url = d.videos.url;
        did = true;
      }
      if (d.strings && d.strings.adhanNote) {
        window.ADHAN_NOTE = d.strings.adhanNote;
        did = true;
      }
      if (d.notice) notice = d.notice;
    } catch (e) {}
    return did;
  }

  /* ---------- قراءة الكاش أول حاجة (قبل التطبيق) ---------- */
  try {
    var cached = read(KEY);
    if (cached && cached.length < MAX_BYTES) apply(clean(JSON.parse(cached)));
  } catch (e) {}

  /* ---------- جلب المحتوى الجديد في الخلفية ---------- */
  function req(url, cb) {
    try {
      if (window.fetch && window.AbortController) {
        var ctl = new AbortController();
        var to = setTimeout(function () { try { ctl.abort(); } catch (e) {} }, 12000);
        fetch(url + '?t=' + Date.now(), { cache: 'no-store', signal: ctl.signal })
          .then(function (r) { return r.ok ? r.text() : null; })
          .then(function (t) { clearTimeout(to); cb(t); })
          .catch(function () { clearTimeout(to); cb(null); });
        return;
      }
    } catch (e) {}
    try {
      var x = new XMLHttpRequest();
      x.open('GET', url + '?t=' + Date.now(), true);
      x.timeout = 12000;
      x.onreadystatechange = function () {
        if (x.readyState === 4) cb(x.status === 200 ? x.responseText : null);
      };
      x.onerror = function () { cb(null); };
      x.ontimeout = function () { cb(null); };
      x.send();
    } catch (e) { cb(null); }
  }

  function route() { try { return document.body.getAttribute('data-route') || ''; } catch (e) { return ''; } }

  function bar(id, html, keep) {
    var old = document.getElementById(id);
    if (old && old.parentNode) old.parentNode.removeChild(old);
    var d = document.createElement('div');
    d.id = id;
    d.setAttribute('dir', 'rtl');
    d.style.cssText = 'position:fixed;left:10px;right:10px;bottom:calc(78px + env(safe-area-inset-bottom,0px));' +
      'z-index:4200;background:linear-gradient(180deg,rgba(20,38,54,.98),rgba(13,27,40,.98));' +
      'border:1px solid rgba(216,179,94,.42);border-radius:18px;padding:13px 15px;' +
      'box-shadow:0 12px 30px rgba(0,0,0,.4);font-family:inherit;color:#f3ead6;' +
      'font-size:13.5px;line-height:1.8;text-align:right';
    d.innerHTML = html;
    document.body.appendChild(d);
    if (!keep) setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, 9000);
    return d;
  }

  function showNotice() {
    if (!notice || !notice.on || !notice.text) return;
    if (!/^(|home|adhkar|books|settings)$/.test(route())) return;
    var v = (notice.text || '').length + ':' + (notice.text || '').slice(0, 40);
    if (read(K_NOTICE) === v) return;
    if (document.getElementById('tabsiraNotice')) return;
    var btn = '';
    if (notice.btn && notice.url) {
      btn = '<div style="display:flex;gap:8px;margin-top:10px">' +
        '<a href="' + esc(notice.url) + '" style="flex:1;text-align:center;text-decoration:none;' +
        'background:linear-gradient(180deg,#e2c274,#c9a24a);color:#20180a;border-radius:12px;' +
        'padding:11px 14px;font-weight:700;font-size:13.5px">' + esc(notice.btn) + '</a>' +
        '<button id="tabsiraNoticeNo" style="border:0;background:rgba(255,255,255,.08);color:#c9d7cf;' +
        'border-radius:12px;padding:11px 14px;font-family:inherit;font-size:13.5px">تمام</button></div>';
    } else {
      btn = '<div style="text-align:left;margin-top:8px"><button id="tabsiraNoticeNo" style="border:0;' +
        'background:rgba(255,255,255,.08);color:#c9d7cf;border-radius:10px;padding:8px 14px;' +
        'font-family:inherit;font-size:13px">تمام</button></div>';
    }
    var d = bar('tabsiraNotice', '<div style="font-weight:700;color:#f0d79a;margin-bottom:4px">إشعار</div>' +
      '<div>' + esc(notice.text) + '</div>' + btn, true);
    var no = document.getElementById('tabsiraNoticeNo');
    if (no) no.onclick = function () {
      store(K_NOTICE, v);
      if (d.parentNode) d.parentNode.removeChild(d);
    };
  }

  function pull() {
    if (busy) return;
    busy = true;
    req(URL_JSON, function (txt) {
      busy = false;
      if (!txt || txt.length > MAX_BYTES) return;
      var data;
      try { data = clean(JSON.parse(txt)); } catch (e) { return; }
      if (!data) return;
      var cur = 0;
      try { var c = read(KEY); if (c) cur = int(JSON.parse(c).contentVersion, 0); } catch (e) {}
      if (int(data.contentVersion, 0) <= cur) { notice = data.notice || notice; return; }
      store(KEY, JSON.stringify(data));
      notice = data.notice || null;
      bar('tabsiraFresh',
        '<div style="font-weight:700;color:#f0d79a;margin-bottom:6px">فيه محتوى جديد</div>' +
        '<div style="margin-bottom:10px">نزل تحديث المحتوى من اللوحة. تقدر تشوفه دلوقتي أو لما تفتح التطبيق تاني.</div>' +
        '<div style="display:flex;gap:8px">' +
        '<button id="tabsiraFreshGo" style="flex:1;border:0;background:linear-gradient(180deg,#e2c274,#c9a24a);' +
        'color:#20180a;border-radius:12px;padding:11px 14px;font-family:inherit;font-weight:700;font-size:13.5px">اعرضه دلوقتي</button>' +
        '<button id="tabsiraFreshNo" style="border:0;background:rgba(255,255,255,.08);color:#c9d7cf;' +
        'border-radius:12px;padding:11px 14px;font-family:inherit;font-size:13.5px">بعدين</button></div>', true);
      var go = document.getElementById('tabsiraFreshGo');
      if (go) go.onclick = function () { try { location.reload(); } catch (e) {} };
      var no = document.getElementById('tabsiraFreshNo');
      if (no) no.onclick = function () {
        var el = document.getElementById('tabsiraFresh');
        if (el && el.parentNode) el.parentNode.removeChild(el);
      };
    });
  }

  /* ---------- التشغيل ---------- */
  function start() {
    setTimeout(pull, 2500);
    setTimeout(showNotice, 3600);
    try {
      window.addEventListener('hashchange', function () { setTimeout(showNotice, 400); });
    } catch (e) {}
  }
  if (document.readyState === 'complete' || document.readyState === 'interactive') setTimeout(start, 1200);
  else window.addEventListener('load', function () { setTimeout(start, 1200); });

  window.TabsiraContent = { refresh: pull, version: function () { var c = read(KEY); try { return c ? int(JSON.parse(c).contentVersion, 0) : 0; } catch (e) { return 0; } } };
})();
