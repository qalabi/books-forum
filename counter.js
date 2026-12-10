/* عدّاد زيارات بدون كوكيز ولا معرّف زائر: سطر واحد لكل فتح صفحة.
   مفيش IP متخزّن، ومفيش أي قراءة للبيانات من المتصفح (الصلاحية إدخال بس).
   لو الشبكة أو Supabase وقعوا، الصفحة مكمّلة عادي — الكود كله في try/catch. */
(function () {
  'use strict';
  var SB = 'https://looepytttvyowhtenmnp.supabase.co/rest/v1/pageviews';
  var KEY = 'sb_publishable_plh7kOsXIUyhygzfOLwrGA_udznt6Df';
  var SITE = document.documentElement.getAttribute('data-site') ||
             (location.pathname.split('/')[1] || location.hostname);

  function country() {
    var l = (navigator.languages && navigator.languages[0]) || navigator.language || '';
    var m = /[-_]([A-Za-z]{2})$/.exec(l);
    if (m) return m[1].toUpperCase();
    try {
      var tz = (Intl.DateTimeFormat().resolvedOptions().timeZone || '').split('/');
      if (tz[1]) return tz[1].replace(/_/g, ' ').slice(0, 40);
    } catch (e) {}
    return '';
  }
  function ref() {
    try { return document.referrer ? new URL(document.referrer).hostname.slice(0, 120) : ''; } catch (e) { return ''; }
  }
  function send() {
    try {
      var body = [{
        site: SITE,
        path: (location.pathname + location.search).slice(0, 200),
        country: country(),
        device: (window.matchMedia && matchMedia('(max-width: 640px)').matches) ? 'mobile' : 'desktop',
        referrer: ref()
      }];
      fetch(SB, {
        method: 'POST',
        keepalive: true,
        headers: { apikey: KEY, Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
        body: JSON.stringify(body)
      }).catch(function () {});
    } catch (e) { /* العداد عمره ما يوقف الصفحة */ }
  }
  if (document.readyState === 'complete') setTimeout(send, 1200);
  else window.addEventListener('load', function () { setTimeout(send, 1200); }, { once: true });
})();

/* ---------- جلسة مجهولة صامتة للمنتدى ----------
   المنتدى مفتوح من غير تسجيل دخول ولا حساب بيظهر للزائر. بس القواعد بترفض أي
   كتابة من غير جلسة Firebase، فالصفحة بتفتح جلسة مجهولة في الخلفية، وطلبات
   الكتابة على Firestore بتروح بالتوكن بتاعها. القراءة زي ما هي، مفتوحة للكل.
   لو الجلسة ما اتفتحتش، الصفحة مكمّلة عادي والكتابة بترجع تتحفظ على الجهاز. */
(function () {
  'use strict';
  var KEY = 'AIzaSyBBcWoFINgWYSSEMl_sHoZRvkum2X_nH4o';
  var LS = 'bf-anon-session';
  var SIGNUP = 'https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=';
  var REFRESH = 'https://securetoken.googleapis.com/v1/token?key=';
  var TTL = 60000;

  function read() { try { return JSON.parse(localStorage.getItem(LS) || 'null'); } catch (e) { return null; } }
  function save(v) { try { if (v) localStorage.setItem(LS, JSON.stringify(v)); else localStorage.removeItem(LS); } catch (e) {} }

  function mint() {
    return fetch(SIGNUP + encodeURIComponent(KEY), {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ returnSecureToken: true }), cache: 'no-store'
    }).then(function (r) {
      return r.json().then(function (j) {
        if (!r.ok || !j.idToken) throw new Error('auth');
        var v = { t: j.idToken, rt: j.refreshToken || '', exp: Date.now() + ((+j.expiresIn || 3600) * 1000) - TTL };
        save(v); return v.t;
      });
    });
  }

  function renew(v) {
    return fetch(REFRESH + encodeURIComponent(KEY), {
      method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: 'grant_type=refresh_token&refresh_token=' + encodeURIComponent(v.rt), cache: 'no-store'
    }).then(function (r) {
      return r.json().then(function (j) {
        if (!r.ok || !j.id_token) throw new Error('auth');
        var nv = { t: j.id_token, rt: j.refresh_token || v.rt, exp: Date.now() + ((+j.expires_in || 3600) * 1000) - TTL };
        save(nv); return nv.t;
      });
    });
  }

  var pending = null;
  function token() {
    var v = read();
    if (v && v.t && v.exp && v.exp > Date.now()) return Promise.resolve(v.t);
    if (pending) return pending;
    pending = (v && v.rt ? renew(v).catch(function () { save(null); return mint(); }) : mint())
      .then(function (t) { pending = null; return t; }, function (e) { pending = null; throw e; });
    return pending;
  }

  var orig = window.fetch;
  if (orig) {
    window.fetch = function (input, init) {
      var url = (typeof input === 'string') ? input : ((input && input.url) || '');
      var isDocWrite = /firestore\.googleapis\.com/.test(url) && /\/documents\/[^:]/.test(url);
      if (!isDocWrite) return orig.apply(window, arguments);
      return token().then(function (t) {
        var opts = init || {};
        var h = new Headers(opts.headers || {});
        h.set('Authorization', 'Bearer ' + t);
        opts.headers = h;
        return orig.call(window, input, opts);
      });
    };
  }
  token().catch(function () {});
})();
