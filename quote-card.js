/* منتدى — صورة اقتباس للمشاركة.
   الفكرة من Goodreads (زرار مشاركة لكل اقتباس) ومن تطبيقات الاقتباسات: بدل ما الزائر يعمل
   سكرين شوت بالمقص، بنطلّع له كارت صورة 1080×1080 جاهز للنشر أو التنزيل.
   كل حاجة على جهاز الزائر: canvas محلي، مفيش رفع ولا تتبع ولا طلب شبكة. */
(function () {
  'use strict';

  var AR = {
    make: 'صورة للمشاركة',
    title: 'اقتباس للمشاركة',
    dl: 'تنزيل الصورة',
    share: 'مشاركة',
    close: 'إغلاق',
    site: 'منتدى',
    hint: 'الصورة اتعملت على جهازك — مفيش أي حاجة اترفعت.'
  };
  var EN = {
    make: 'Share as image',
    title: 'Quote card',
    dl: 'Download image',
    share: 'Share',
    close: 'Close',
    site: 'Forum',
    hint: 'Made on your device — nothing was uploaded.'
  };

  function dict() {
    var html = document.documentElement;
    var en = html.getAttribute('lang') === 'en' || /(^|\s)en(\s|$)/.test(document.body.className || '');
    try { en = en || localStorage.getItem('bf-lang') === 'en'; } catch (e) {}
    return en ? EN : AR;
  }

  function txt(el) { return el ? String(el.textContent || '').replace(/\s+/g, ' ').trim() : ''; }

  /* تقسيم النص لسطور على عرض معيّن */
  function wrap(ctx, text, maxW) {
    var words = String(text).split(/\s+/), lines = [], line = '';
    for (var i = 0; i < words.length; i++) {
      var test = line ? line + ' ' + words[i] : words[i];
      if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = words[i]; }
      else line = test;
    }
    if (line) lines.push(line);
    return lines;
  }

  function draw(quote, who, site) {
    var W = 1080, H = 1080, pad = 96;
    var c = document.createElement('canvas');
    c.width = W; c.height = H;
    var x = c.getContext('2d');

    /* خلفية ورقية دافية */
    var g = x.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, '#fbf8f2'); g.addColorStop(1, '#f2ece0');
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    x.strokeStyle = '#c9b79a'; x.lineWidth = 6; x.strokeRect(36, 36, W - 72, H - 72);
    x.fillStyle = '#8c7a5b'; x.fillRect(pad, pad + 6, 90, 8);

    /* علامة تنصيص */
    x.fillStyle = 'rgba(140,122,91,.28)';
    x.font = '700 190px Georgia, "Times New Roman", serif';
    x.textAlign = 'left'; x.fillText('\u201C', pad - 12, pad + 190);

    /* النص */
    var size = 56;
    var maxW = W - pad * 2;
    var lines;
    for (;;) {
      x.font = '400 ' + size + 'px "Segoe UI", Tahoma, system-ui, sans-serif';
      lines = wrap(x, quote, maxW);
      if (lines.length * size * 1.65 <= 560 || size <= 34) break;
      size -= 4;
    }
    x.fillStyle = '#26221c';
    x.textAlign = 'right'; x.direction = 'rtl';
    var lh = Math.round(size * 1.65);
    var y = pad + 300;
    for (var i = 0; i < lines.length; i++) { x.fillText(lines[i], W - pad, y); y += lh; }

    /* الكاتب */
    if (who) {
      x.textAlign = 'right';
      x.fillStyle = '#8c7a5b';
      x.font = '600 40px "Segoe UI", Tahoma, system-ui, sans-serif';
      x.fillText('\u2014 ' + who, W - pad, y + 30);
    }

    /* توقيع الموقع */
    x.textAlign = 'right';
    x.fillStyle = '#6b6357';
    x.font = '600 34px "Segoe UI", Tahoma, system-ui, sans-serif';
    x.fillText(site || '', W - pad, H - pad);
    return c;
  }

  function modal(canvas, d) {
    var old = document.getElementById('qc-modal');
    if (old) old.parentNode.removeChild(old);
    var m = document.createElement('div');
    m.id = 'qc-modal';
    m.setAttribute('role', 'dialog');
    m.setAttribute('aria-label', d.title);
    m.innerHTML = '<div class="qc-box"><img alt="" src="' + canvas.toDataURL('image/png') + '">' +
      '<div class="qc-actions"><button type="button" class="qc-b" data-act="dl">' + d.dl + '</button>' +
      '<button type="button" class="qc-b qc-ghost" data-act="share">' + d.share + '</button>' +
      '<button type="button" class="qc-b qc-ghost" data-act="close">' + d.close + '</button></div>' +
      '<p class="qc-hint">' + d.hint + '</p></div>';
    document.body.appendChild(m);

    function close() { if (m.parentNode) m.parentNode.removeChild(m); }
    m.addEventListener('click', function (e) {
      if (e.target === m) return close();
      var b = e.target.closest && e.target.closest('[data-act]');
      if (!b) return;
      var act = b.getAttribute('data-act');
      if (act === 'close') return close();
      if (act === 'dl') {
        canvas.toBlob(function (blob) {
          var a = document.createElement('a');
          a.href = URL.createObjectURL(blob);
          a.download = 'quote-' + Date.now() + '.png';
          document.body.appendChild(a); a.click();
          setTimeout(function () { URL.revokeObjectURL(a.href); a.parentNode && a.parentNode.removeChild(a); }, 1500);
        }, 'image/png');
      }
      if (act === 'share') {
        canvas.toBlob(function (blob) {
          var file = null;
          try { file = new File([blob], 'quote.png', { type: 'image/png' }); } catch (err) {}
          if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
            navigator.share({ files: [file], title: d.title }).catch(function () {});
          } else {
            b.textContent = d.dl;
            b.setAttribute('data-act', 'dl');
          }
        }, 'image/png');
      }
    });
    return m;
  }

  function style() {
    if (document.getElementById('qc-css')) return;
    var s = document.createElement('style');
    s.id = 'qc-css';
    s.textContent =
      '.qc-btn{margin-inline-start:8px;border:1px solid #d8cdb9;background:#fff;color:#6b6357;border-radius:999px;' +
      'padding:2px 10px;font:600 12px/1.8 system-ui,-apple-system,"Segoe UI",Tahoma,sans-serif;cursor:pointer;position:relative}' +
      '.qc-btn::after{content:"";position:absolute;left:50%;top:50%;width:44px;height:44px;transform:translate(-50%,-50%)}' +
      '.qc-btn:hover{background:#f6f1e6}' +
      '#qc-modal{position:fixed;inset:0;background:rgba(24,20,14,.72);z-index:9999;display:flex;align-items:center;' +
      'justify-content:center;padding:18px;overflow:auto}' +
      '.qc-box{background:#fff;border-radius:16px;padding:14px;max-width:min(520px,94vw);box-shadow:0 20px 60px rgba(0,0,0,.35)}' +
      '.qc-box img{display:block;width:100%;height:auto;border-radius:10px}' +
      '.qc-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px}' +
      '.qc-b{border:0;border-radius:999px;padding:9px 16px;background:#8c7a5b;color:#fff;font:600 14px/1.6 system-ui,sans-serif;cursor:pointer}' +
      '.qc-ghost{background:#f2ece0;color:#6b6357}' +
      '.qc-hint{margin:10px 2px 0;font:400 12px/1.6 system-ui,sans-serif;color:#8a8272}';
    document.head.appendChild(s);
  }

  function decorate() {
    var d = dict();
    var cards = document.querySelectorAll('.quote-card');
    for (var i = 0; i < cards.length; i++) {
      var card = cards[i];
      if (card.querySelector('.qc-btn')) continue;
      var meta = card.querySelector('.quote-meta');
      if (!meta) continue;
      var quote = txt(card.querySelector('.quote-text')).replace(/^[\u00AB\u201C"]|[\u00BB\u201D"]$/g, '').trim();
      var who = txt(card.querySelector('.quote-who'));
      if (!quote) continue;
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'qc-btn';
      b.textContent = d.make;
      b.addEventListener('click', function (q, w) {
        return function () {
          var dd = dict();
          var canvas = draw(q, w, dd.site);
          modal(canvas, dd);
        };
      }(quote, who));
      meta.appendChild(b);
    }
  }

  function start() {
    style();
    decorate();
    var list = document.getElementById('quote-list');
    if (list && window.MutationObserver) {
      new MutationObserver(function () { decorate(); }).observe(list, { childList: true });
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
