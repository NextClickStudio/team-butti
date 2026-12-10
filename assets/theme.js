/* TEAM BUTTI — theme behaviour. Depends on assets/tb-jersey.js (window.TBJersey). */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var TB = window.TB || { routes: { cart: '/cart', cartAdd: '/cart/add', cartChange: '/cart/change' }, strings: {} };
  var J = window.TBJersey;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };

  /* ---------------- toast ---------------- */
  var toastT;
  function toast(msg) {
    var t = $('#toast'); if (!t) return;
    t.textContent = msg; t.classList.add('on');
    clearTimeout(toastT); toastT = setTimeout(function () { t.classList.remove('on'); }, 2600);
  }

  /* ---------------- overlay, drawer, modal ---------------- */
  function lock(on) { document.body.classList.toggle('lock', !!on); }
  function closeAll() {
    ['#ov', '#CartDrawer', '#modal'].forEach(function (s) { var el = $(s); if (el) { el.classList.remove('on'); el.setAttribute('aria-hidden', 'true'); if (s !== '#ov') el.inert = true; } });
    lock(false);
  }
  function openCart() {
    var d = $('#CartDrawer');
    if (!d || !TB.cartDrawer) { window.location.href = TB.routes.cart; return; }
    closeAll(); toggleMenu(false);
    d.classList.add('on'); d.setAttribute('aria-hidden', 'false'); d.inert = false; $('#ov').classList.add('on'); lock(true);
    var x = $('.x', d); if (x) x.focus();
  }
  function setCount(n) {
    $$('[data-cart-count]').forEach(function (el) { el.textContent = n; el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); });
  }
  function renderDrawer(html) {
    var d = $('#CartDrawer'); if (!d || !html) return;
    var doc = new DOMParser().parseFromString(html, 'text/html');
    var fresh = $('.drawer__inner', doc), cur = $('.drawer__inner', d);
    if (fresh && cur) { cur.replaceWith(fresh); setCount(fresh.dataset.count); J && J.hydrate(fresh); }
  }
  function refreshDrawer() {
    return fetch(TB.routes.cart + '?sections=cart-drawer').then(function (r) { return r.json(); }).then(function (data) { renderDrawer(data['cart-drawer']); });
  }
  // Cart AJAX API: add, then render the drawer section in the same request (Section Rendering API)
  function addToCart(form, btn, err) {
    var fd = new FormData(form);
    if (TB.cartDrawer) fd.append('sections', 'cart-drawer');
    btn.classList.add('is-loading'); if (err) err.hidden = true;
    return fetch(TB.routes.cartAdd + '.js', { method: 'POST', headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' }, body: fd })
      .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
      .then(function (res) {
        if (!res.ok) throw new Error(res.j.description || res.j.message || 'Error');
        if (!TB.cartDrawer) { window.location.href = TB.routes.cart; return; }
        if (res.j.sections && res.j.sections['cart-drawer']) renderDrawer(res.j.sections['cart-drawer']);
        else return refreshDrawer();
      })
      .then(function () { if (TB.cartDrawer) openCart(); })
      .catch(function (e) { if (err) { err.textContent = e.message; err.hidden = false; } })
      .finally(function () { btn.classList.remove('is-loading'); });
  }
  // one tap, one variant (the stickers offered in the bag); outside the drawer the page reloads with the new line
  function addVariant(id, btn) {
    var fd = new FormData(); fd.append('id', id); fd.append('quantity', 1);
    var inDrawer = TB.cartDrawer && btn.closest('#CartDrawer');
    if (inDrawer) fd.append('sections', 'cart-drawer');
    btn.classList.add('is-loading');
    return fetch(TB.routes.cartAdd + '.js', { method: 'POST', headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' }, body: fd })
      .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
      .then(function (res) {
        if (!res.ok) throw new Error(res.j.description || res.j.message || 'Error');
        if (!inDrawer) { window.location.reload(); return; }
        if (res.j.sections && res.j.sections['cart-drawer']) renderDrawer(res.j.sections['cart-drawer']); else return refreshDrawer();
      })
      .catch(function () { btn.classList.add('nudge'); setTimeout(function () { btn.classList.remove('nudge'); }, 500); })
      .finally(function () { btn.classList.remove('is-loading'); });
  }
  function changeLine(line, qty) {
    var d = $('#CartDrawer'); if (d) d.classList.add('is-loading');
    return fetch(TB.routes.cartChange + '.js', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ line: +line, quantity: +qty, sections: ['cart-drawer'] }) })
      .then(function (r) { return r.json(); })
      .then(function (j) { if (j.sections) renderDrawer(j.sections['cart-drawer']); else return refreshDrawer(); })
      .finally(function () { if (d) d.classList.remove('is-loading'); });
  }

  /* ---------------- mobile menu ---------------- */
  function toggleMenu(force) {
    var m = $('#MobileMenu'); if (!m) return;
    var open = m.classList.toggle('open', force);
    $$('[data-menu-toggle]').forEach(function (b) { b.setAttribute('aria-expanded', open); if (TB.strings.menu) b.textContent = open ? TB.strings.close : TB.strings.menu; });
    if (force === undefined) lock(open);
  }

  /* ---------------- quick view ---------------- */
  function openQuick(url) {
    var modal = $('#modal'); if (!modal) { window.location.href = url; return; }
    // only this store's own product pages go into the modal; anything else is a plain link
    var u; try { u = new URL(url, window.location.href); } catch (e) { return; }
    if (!/^https?:$/.test(u.protocol)) return;
    if (u.origin !== window.location.origin) { window.location.href = u.href; return; }
    fetch(url + (url.indexOf('?') > -1 ? '&' : '?') + 'section_id=quick-view')
      .then(function (r) { if (!r.ok) throw new Error(); return r.text(); })
      .then(function (html) {
        var doc = new DOMParser().parseFromString(html, 'text/html');
        var qv = $('.qv', doc); if (!qv) throw new Error();
        modal.innerHTML = qv.innerHTML;
        closeAll(); toggleMenu(false);
        modal.classList.add('on'); modal.setAttribute('aria-hidden', 'false'); modal.inert = false; $('#ov').classList.add('on'); lock(true);
        init(modal);
        initProduct(modal);
      })
      .catch(function () { window.location.href = url; });
  }

  /* ---------------- global listeners (once) ---------------- */
  document.addEventListener('click', function (e) {
    var t = e.target;
    if (t.closest('[data-menu-toggle]')) { toggleMenu(); return; }
    if (t.closest('#MobileMenu a')) { toggleMenu(false); return; }
    var open = t.closest('[data-cart-open]');
    if (open && TB.cartDrawer && $('#CartDrawer')) { e.preventDefault(); openCart(); return; }
    if (t.closest('[data-close]') || t.id === 'ov') { closeAll(); return; }
    var line = t.closest('[data-line]');
    if (line) { changeLine(line.dataset.line, line.dataset.qty); return; }
    var ups = t.closest('[data-ups-add]');
    if (ups) { e.preventDefault(); addVariant(ups.dataset.upsAdd, ups); return; }
    var card = t.closest('[data-quick]');
    if (card && !e.metaKey && !e.ctrlKey && !e.shiftKey && $('#modal')) { e.preventDefault(); openQuick(card.dataset.quick); }
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { closeAll(); toggleMenu(false); } });
  document.addEventListener('submit', function (e) {
    var f = e.target;
    if (f.matches('[data-product-form]')) {
      if (!TB.cartDrawer) return;
      e.preventDefault();
      addToCart(f, $('[data-add]', f), $('[data-error]', f));
    }
  });

  /* ---------------- product forms (variant picking) ---------------- */
  function initProduct(root) {
    $$('[data-pform]', root).forEach(function (pf) {
      if (pf.dataset.ready) return; pf.dataset.ready = '1';
      var json = $('[data-variants]', pf); if (!json) return;
      var variants = JSON.parse(json.textContent);
      var scope = pf.closest('[data-tb="product"]') || root;
      var form = $('[data-product-form]', pf), btn = $('[data-add]', pf), idIn = $('input[name="id"]', form);
      function update() {
        var sel = $$('[data-opt]', pf).map(function (o) { var on = $('.size.on', o); return on ? on.dataset.v : null; });
        var v = variants.filter(function (x) { return sel.every(function (s, i) { return s === null || x.options[i] === s; }); })[0];
        if (!v || sel.indexOf(null) > -1) { btn.disabled = true; btn.textContent = v ? TB.strings.chooseSize : TB.strings.unavailable; return; }
        idIn.value = v.id;
        btn.disabled = !v.available;
        btn.textContent = v.available ? TB.strings.add + (v.price ? ' — ' + v.price : '') : TB.strings.soldOut;
        var price = $('[data-price]', scope); if (price) price.innerHTML = v.price || (v.available ? '' : TB.strings.soldOut);
        if (scope.classList.contains('pdp')) history.replaceState(null, '', '?variant=' + v.id);
      }
      pf.addEventListener('click', function (e) {
        var b = e.target.closest('.size'); if (!b || b.classList.contains('na')) return;
        $$('.size', b.parentNode).forEach(function (x) { x.classList.toggle('on', x === b); });
        update(); syncBar();
      });
      // phones: a bar at the bottom keeps "add to bag" in reach while the photos and the details scroll by
      var bar = scope.classList.contains('pdp') ? $('[data-pbar]', scope) : null, barBtn = bar && $('[data-pbar-btn]', bar), barPrice = bar && $('[data-pbar-price]', bar);
      function syncBar() {
        if (!bar) return;
        var ready = !btn.disabled;
        barBtn.textContent = ready ? TB.strings.add : btn.textContent.trim();
        barBtn.disabled = !ready && btn.textContent.trim() !== TB.strings.chooseSize;
        var price = $('[data-price]', scope); if (price && barPrice) barPrice.innerHTML = price.innerHTML;
      }
      if (bar) {
        syncBar();
        barBtn.addEventListener('click', function () {
          if (!btn.disabled) { btn.click(); return; }
          var opt = $('[data-opt]', pf) || pf; opt.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
          opt.classList.remove('nudge'); void opt.offsetWidth; opt.classList.add('nudge');
        });
        // in once the real button has scrolled away above, so on arrival it never covers the name and the price
        var barOn = false;
        var barCheck = function () {
          var off = form.getBoundingClientRect().bottom < 0; if (off === barOn) return; barOn = off;
          bar.classList.toggle('on', off); bar.setAttribute('aria-hidden', off ? 'false' : 'true'); barBtn.tabIndex = off ? 0 : -1;
        };
        window.addEventListener('scroll', function () { requestAnimationFrame(barCheck); }, { passive: true }); barCheck();
      }
    });
    $$('[data-stage]', root).forEach(function (stage) {
      if (stage.dataset.ready || !J) return; stage.dataset.ready = '1';
      var flip = $('[data-flip]', stage); if (!flip) return;
      var rot = J.rotator(stage, flip);
      var turn = $('[data-turn]', stage); if (turn) turn.addEventListener('click', function () { rot.toggle(); });
    });
  }

  /* ---------------- car rig: the Team Butti Cadillac (SVG or Higgsfield sprite) ----------------
     set(x, dist, dt): x = horizontal position in px, dist = road travelled in px (spins the wheels).
     Speed drives the trail, exhaust and suspension (squat on throttle, dive on brake). */
  function carRig(car) {
    var wheels = $$('.wh', car), sprite = $('[data-car-sprite]', car), body = $('.car__body', car) || sprite, fx = $$('.car__fx i', car), ghosts = $$('.cad__ghost', car);
    // speed lines: fixed length, scaled with a transform (no layout per frame)
    function sizeFx() { var cw = car.offsetWidth || 1; fx.forEach(function (l, i) { l.style.width = (cw * [0.62, 0.42, 0.3][i]).toFixed(0) + 'px'; }); }
    sizeFx(); window.addEventListener('resize', sizeFx);
    var sp = sprite ? { n: +sprite.dataset.frames || 1, c: +sprite.dataset.cols || 1, r: +sprite.dataset.rows || 1, step: +sprite.dataset.step || 14 } : null;
    var lastDist = null, v = 0, vPrev = 0, pitch = 0, pv = 0, puffAcc = 0;
    function puff(x) {
      if (reduce || !car.parentNode) return;
      var p = document.createElement('i'), w = car.offsetWidth, h = car.offsetHeight;
      p.className = 'puff';
      p.style.left = (x + (car.classList.contains('rev') ? w * 0.95 : w * 0.03)) + 'px';
      p.style.top = (car.offsetTop + h * 0.72) + 'px';
      car.parentNode.appendChild(p); setTimeout(function () { p.remove(); }, 1150);
    }
    return {
      set: function (x, dist, dt) {
        dt = Math.min(0.05, Math.max(0.001, dt || 0.016));
        var w = car.offsetWidth || 1;
        if (lastDist === null) lastDist = dist;
        var raw = (dist - lastDist) / dt; lastDist = dist;
        vPrev = v; v += (raw - v) * 0.2;
        var acc = (v - vPrev) / dt, s = Math.abs(v), dir = v < 0 ? -1 : 1;
        car.style.transform = 'translate3d(' + x.toFixed(1) + 'px,0,0)';
        if (sp) {
          var f = ((Math.floor(dist / sp.step) % sp.n) + sp.n) % sp.n, col = f % sp.c, row = Math.floor(f / sp.c);
          sprite.style.backgroundPosition = (sp.c > 1 ? col / (sp.c - 1) * 100 : 0) + '% ' + (sp.r > 1 ? row / (sp.r - 1) * 100 : 0) + '%';
        } else {
          var deg = dist / (w * 40 / 720) * 57.2958;
          wheels.forEach(function (wh) { wh.style.transform = 'rotate(' + deg.toFixed(1) + 'deg)'; });
        }
        if (reduce) return;
        // suspension: spring towards a pitch set by acceleration, plus road bumps at speed
        var target = Math.max(-2.6, Math.min(2.6, -acc * 0.0008));
        pv += ((target - pitch) * 140 - pv * 14) * dt; pitch += pv * dt;
        var bump = Math.sin(dist / 37) * Math.min(1.6, s / 900) + Math.sin(dist / 13) * Math.min(0.6, s / 2500);
        if (body) body.style.transform = 'translateY(' + bump.toFixed(2) + 'px) rotate(' + pitch.toFixed(2) + 'deg)';
        // speed trail ("scia") + chromatic ghost
        car.classList.toggle('rev', v < -30);
        var k = Math.min(1, s / 1400);
        fx.forEach(function (l, i) { l.style.transform = 'scaleX(' + k.toFixed(3) + ')'; l.style.opacity = (k * [1, 0.9, 0.7][i]).toFixed(2); });
        // chromatic ghost trail: two silhouettes behind the car, moved and faded (was a per-frame filter)
        var g = Math.min(34, s * 0.02);
        ghosts.forEach(function (gh, i) { gh.style.transform = 'translate3d(' + (-dir * g * (i ? 0.8 : 1)).toFixed(1) + 'px,0,0)'; gh.style.opacity = g > 3 ? '1' : '0'; });
        puffAcc += Math.abs(raw * dt);
        if (s > 120 && puffAcc > 70) { puffAcc = 0; puff(x); }
      }
    };
  }
  // run fn(dt) on every frame while el is on screen
  function whileVisible(el, fn) {
    var on = false, t0 = 0;
    function loop(t) { if (!on) return; var dt = t0 ? (t - t0) / 1000 : 0.016; t0 = t; fn(dt); requestAnimationFrame(loop); }
    if (!('IntersectionObserver' in window)) { on = true; requestAnimationFrame(loop); return; }
    new IntersectionObserver(function (es) {
      var vis = es[0].isIntersecting;
      if (vis && !on) { on = true; t0 = 0; requestAnimationFrame(loop); } else if (!vis) on = false;
    }).observe(el);
    fn(0.016);
  }

  /* ---------------- section initialisers ---------------- */
  var VIBE_PATTERNS = {
    halftone: 'radial-gradient(circle,rgba(0,0,0,.28) 1.3px,transparent 1.8px) 0 0/9px 9px',
    'halftone-pink': 'radial-gradient(circle,rgba(255,46,147,.35) 1.3px,transparent 1.8px) 0 0/9px 9px',
    leopard: 'url("data:image/svg+xml,' + encodeURIComponent("<svg xmlns='http://www.w3.org/2000/svg' width='140' height='140'><g fill='#a8621c' stroke='#140c05' stroke-width='6' stroke-dasharray='16 7' stroke-linecap='round'><circle cx='22' cy='26' r='12'/><circle cx='86' cy='18' r='10'/><circle cx='118' cy='70' r='13'/><circle cx='54' cy='78' r='11'/><circle cx='18' cy='116' r='10'/><circle cx='92' cy='120' r='12'/></g><g fill='#140c05'><circle cx='60' cy='40' r='4'/><circle cx='120' cy='26' r='3'/><circle cx='30' cy='70' r='3'/><circle cx='70' cy='110' r='4'/><circle cx='130' cy='120' r='3'/></g></svg>") + '") 0 0/140px 140px',
    none: 'none'
  };

  // drop countdown: every [data-lock] shows days / hours / minutes / seconds to the unlock; at zero the page reloads and the shop is open.
  (function () {
    var boxes = $$('[data-lock]');
    if (!boxes.length) return;
    function pad(n) { return (n < 10 ? '0' : '') + n; }
    var offset = 0;
    function tick() {
      var left = Math.max(0, Math.floor(+boxes[0].dataset.lock - (Date.now() / 1000 + offset)));
      var v = { d: Math.floor(left / 86400), h: Math.floor(left % 86400 / 3600), m: Math.floor(left % 3600 / 60), s: left % 60 };
      boxes.forEach(function (b) {
        $$('[data-lu]', b).forEach(function (u) {
          var t = pad(v[u.dataset.lu]);
          if (u.textContent !== t) { u.textContent = t; if (u.dataset.lu === 's') { u.classList.remove('lk-tick'); void u.offsetWidth; u.classList.add('lk-tick'); } }
        });
      });
      if (left <= 0) { setTimeout(function () { location.replace(location.pathname + '?open=' + Date.now()); }, 1200); return; }
      setTimeout(tick, 1000 - Date.now() % 1000);
    }
    tick();
  })();

  var inits = {
    hero: function (hero) {
      var vibes = $$('[data-vibe]', hero).map(function (v) { return { n: v.dataset.name, bg: v.dataset.bg, fg: v.dataset.fg, p: VIBE_PATTERNS[v.dataset.pattern] || 'none', j: v.dataset.j.split('|'), ph: (v.dataset.ph || '').split('|') }; });
      var line = $('[data-line]', hero), rope = $('[data-rope]', hero);
      var pegs = $$('[data-peg]', hero).map(function (el, k) {
        var j = $('.peg__j', el);
        j.innerHTML = J.svg(el.dataset.type, el.dataset.side, { num: el.dataset.num, name: el.dataset.name, capt: true });
        return { el: el, j: j, t: [0.2, 0.5, 0.8][k], s: J.swing($('.peg__swing', el), { k: 36, c: 1.5, wind: 2.4, max: 30 }) };
      });
      // floating jerseys (approved concept): parallax + bob
      var floats = $$('[data-float]', hero).map(function (el) {
        var inn = $('.hero__float-in', el);
        inn.innerHTML = J.svg(el.dataset.type, el.dataset.side, { num: el.dataset.num, name: el.dataset.name, capt: true });
        // real still life (per vibe) over the drawn jersey
        var img = document.createElement('img'); img.className = 'hero__photo'; img.alt = ''; img.decoding = 'async'; inn.appendChild(img);
        return { el: el, j: inn, img: img, depth: +el.dataset.depth || 10 };
      });
      // the other vibes' photos load once the page is idle, so the switch is instant
      setTimeout(function () { vibes.forEach(function (v) { v.ph.forEach(function (u) { if (u) { var im = new Image(); im.decoding = 'async'; im.src = u; } }); }); }, 2500);
      function layout() {
        if (!line) return;
        var W = line.clientWidth, y0 = 14, S = Math.min(56, W * 0.035);
        rope.setAttribute('viewBox', '0 0 ' + W + ' ' + (y0 + 2 * S + 8));
        rope.style.height = (y0 + 2 * S + 8) + 'px';
        rope.innerHTML = '<path d="M-10 ' + y0 + ' Q' + (W / 2) + ' ' + (y0 + 2 * S) + ' ' + (W + 10) + ' ' + y0 + '" fill="none" stroke="currentColor" stroke-width="2.5"/>';
        var ts = pegs.length === 1 ? [0.5] : pegs.length === 2 ? [0.25, 0.75] : [0.2, 0.5, 0.8];
        pegs.forEach(function (p, i) { var t = ts[i]; p.el.style.left = (-10 + t * (W + 20)) + 'px'; p.el.style.top = (y0 + 4 * S * t * (1 - t)) + 'px'; });
      }
      layout(); window.addEventListener('resize', layout);
      var vi = 0;
      function setVibe(i) {
        var v = vibes[i]; if (!v) return;
        hero.style.setProperty('--hero-bg', v.bg); hero.style.setProperty('--hero-fg', v.fg); hero.style.setProperty('--hero-pattern', v.p);
        var name = $('[data-vibe-name]', hero); if (name) name.textContent = name.textContent.split(':')[0] + ': ' + v.n;
        pegs.forEach(function (p, k) { J.apply(p.j, J.parse(v.j[k])); p.s.kick((k % 2 ? 1 : -1) * (60 + Math.random() * 60)); });
        floats.forEach(function (f, k) {
          var ph = v.ph[k];
          if (ph) { if (f.img.getAttribute('src') !== ph) f.img.src = ph; f.el.classList.add('has-photo'); }
          else f.el.classList.remove('has-photo');
          J.apply(f.j, J.parse(v.j[k]));
          if (!reduce && f.j.animate && hero.dataset.ready) f.j.animate([{ transform: 'scale(1) rotate(0)' }, { transform: 'scale(1.12) rotate(' + (k % 2 ? 8 : -8) + 'deg)' }, { transform: 'scale(1) rotate(0)' }], { duration: 520, easing: 'cubic-bezier(.2,1.6,.4,1)' });
        });
      }
      setVibe(0);
      hero.dataset.ready = '1';
      hero._setVibe = function (i) { vi = i; setVibe(i); };
      var btn = $('[data-vibe-btn]', hero);
      if (btn) btn.addEventListener('click', function (e) { e.stopPropagation(); vi = (vi + 1) % vibes.length; setVibe(vi); hero._hop(); });
      hero.addEventListener('pointermove', function (e) {
        if (reduce) return;
        var hr = hero.getBoundingClientRect();
        var dx = (e.clientX - hr.left) / hr.width - 0.5, dy = (e.clientY - hr.top) / hr.height - 0.5;
        floats.forEach(function (f) { f.el.style.transform = 'translate(' + (dx * f.depth * 2) + 'px,' + (dy * f.depth * 2) + 'px)'; });
        pegs.forEach(function (p) {
          var r = p.el.getBoundingClientRect();
          var f = Math.max(0, 1 - Math.abs(e.clientX - (r.left + r.width / 2)) / 280);
          if (f > 0) p.s.kick((e.movementX || 0) * 1.3 * f);
        });
      });
      // rotating badge: spread the text evenly around the circle, whatever its length
      $$('.spin-badge__t', hero).forEach(function (t) {
        var fit = function () {
          try {
            var n = t.textContent.length, len = t.getComputedTextLength(); if (!n || !len) return;
            var ls = parseFloat(getComputedStyle(t).letterSpacing) || 0;
            t.style.letterSpacing = Math.max(0, ls + (2 * Math.PI * 80 - 2 - len) / n) + 'px';
          } catch (e) {}
        };
        if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit); else fit();
      });
      // countdown button: counts down to the date of the countdown section at the bottom (#countdown), gone the day after
      var hc = $('[data-hero-count]', hero), hcd = $('#countdown [data-countdown]');
      if (hc && hcd) {
        var hcT = new Date(hcd.dataset.countdown).getTime(), hcOut = $('[data-hero-count-t]', hc), hcIv = 0;
        var hcPad = function (n) { return String(n).padStart(2, '0'); };
        var hcTick = function () {
          var diff = hcT - Date.now();
          hc.hidden = isNaN(diff) || diff < -864e5;
          if (hc.hidden || diff <= 0) { if (!hc.hidden) hcOut.textContent = TB.strings.today; clearInterval(hcIv); return; }
          var d = Math.floor(diff / 864e5);
          hcOut.textContent = (d ? d + TB.strings.daysShort + ' ' : '') + hcPad(Math.floor(diff % 864e5 / 36e5)) + ':' + hcPad(Math.floor(diff % 36e5 / 6e4)) + ':' + hcPad(Math.floor(diff % 6e4 / 1e3));
        };
        hcTick(); if (!hc.hidden) hcIv = setInterval(hcTick, 1000);
      }
      // Cadillac crossing the panorama: hops on every vibe change
      var heroCar = $('[data-hero-car]', hero);
      hero._hop = function () {
        if (!heroCar || reduce) return;
        heroCar.classList.remove('hop'); void heroCar.offsetWidth; heroCar.classList.add('hop');
      };
      // BRAAAP
      var words = (hero.dataset.braps || '').split(',').map(function (w) { return w.trim(); }).filter(Boolean);
      var pop = ['#ffd400', '#39ff14', '#f4f1ea', '#ff2e93', '#1d3fbf', '#e3191b'];
      hero.addEventListener('click', function (e) {
        if (!words.length || e.target.closest('a,button')) return;
        var r = hero.getBoundingClientRect(), b = document.createElement('span');
        b.className = 'brap'; b.textContent = words[Math.floor(Math.random() * words.length)];
        b.style.left = (e.clientX - r.left) + 'px'; b.style.top = (e.clientY - r.top) + 'px';
        var bg = (vibes[vi] || {}).bg || '';
        var cols = pop.filter(function (c) { return c.toLowerCase() !== bg.toLowerCase(); });
        b.style.color = cols[Math.floor(Math.random() * cols.length)];
        b.style.setProperty('--r', (Math.random() * 24 - 12) + 'deg');
        hero.appendChild(b); setTimeout(function () { b.remove(); }, 950);
      });
    },

    tapes: function (root) {
      var tapes = $$('[data-tape]', root); if (!tapes.length) return;
      var x = 0, lastY = window.scrollY, vel = 0, w = tapes[0].scrollWidth / 2;
      window.addEventListener('resize', function () { w = tapes[0].scrollWidth / 2; });
      if (reduce) return;
      whileVisible(root, function (dt) {
        var dy = window.scrollY - lastY; lastY = window.scrollY; vel += (dy - vel) * 0.1;
        x -= (0.6 + Math.abs(vel) * 0.25) * Math.min(3, dt * 60);
        if (-x > w) x += w;
        tapes.forEach(function (t) { t.style.transform = 'translate3d(' + (t.hasAttribute('data-reverse') ? (-w - x) : x).toFixed(1) + 'px,0,0)'; });
      });
    },

    grid: function (root) {
      var tabs = $('[data-tabs]', root);
      if (tabs) tabs.addEventListener('click', function (e) {
        var t = e.target.closest('.tab'); if (!t) return;
        $$('.tab', tabs).forEach(function (x) { x.classList.toggle('on', x === t); });
        var all = t.dataset.f === 'all';
        root.classList.toggle('is-filtered', !all);
        $$('.card', root).forEach(function (c) { c.style.display = (all || c.dataset.type === t.dataset.f) ? '' : 'none'; });
      });
      $$('.card__m', root).forEach(function (m) {
        var detailed = document.documentElement.getAttribute('data-jersey-style') === 'detailed';
        var hang = $('[data-swing]', m), sw = hang && J && detailed ? J.swing(hang, { k: 46, c: 2.2, max: 16 }) : null;
        m.addEventListener('pointerenter', function (e) { if (sw) { var r = m.getBoundingClientRect(); sw.kick(((e.clientX - r.left) / r.width - 0.5) * -110); } });
        m.addEventListener('pointermove', function (e) {
          if (sw) sw.kick((e.movementX || 0) * 0.35);
          var r = m.getBoundingClientRect();
          m.style.setProperty('--gx', ((e.clientX - r.left) / r.width * 100) + '%');
          m.style.setProperty('--gy', ((e.clientY - r.top) / r.height * 100) + '%');
        });
      });
    },

    // archive of a past drop: the grid's filters and card effects; every card click is published for the analytics pixels
    archive: function (root) {
      inits.grid(root);
      var coll = root.dataset.archColl;
      root.addEventListener('click', function (e) {
        var c = e.target.closest('[data-arch]'); if (!c) return;
        try {
          var ev = { collection: coll, handle: c.dataset.arch, title: c.dataset.archTitle, position: $$('[data-arch]', root).indexOf(c) + 1 };
          if (window.Shopify && Shopify.analytics && Shopify.analytics.publish) Shopify.analytics.publish('archivio_click', ev);
          if (window.dataLayer) window.dataLayer.push(Object.assign({ event: 'archivio_click' }, ev));
        } catch (err) {}
      });
    },

    // archive bin: the lid pops and the jerseys jump out once it is on screen (again on hover, in CSS)
    bin: function (root) {
      if (reduce || !('IntersectionObserver' in window)) { root.classList.add('on'); return; }
      new IntersectionObserver(function (es, o) { if (es[0].isIntersecting) { root.classList.add('on'); o.disconnect(); } }, { threshold: 0.45 }).observe(root);
    },

    // mini Cadillac towing the Instagram button onto the road, once the strip is on screen
    insta: function (root) {
      if (reduce || !('IntersectionObserver' in window)) { root.classList.add('go', 'parked'); return; }
      var rig = $('[data-ig-rig]', root);
      if (rig) rig.addEventListener('animationend', function (e) { if (e.target === rig) root.classList.add('parked'); });
      new IntersectionObserver(function (es, o) { if (es[0].isIntersecting) { root.classList.add('go'); o.disconnect(); } }, { threshold: 0.55 }).observe(root);
    },

    manifesto: function (root) {
      var box = $('[data-words]', root); if (!box || box.dataset.ready) return; box.dataset.ready = '1';
      // split into words; <em> words get highlighted
      var out = [];
      (function walk(node, hl) {
        node.childNodes.forEach(function (n) {
          if (n.nodeType === 3) n.textContent.split(/\s+/).filter(Boolean).forEach(function (w) { out.push('<span class="w' + (hl ? ' hl' : '') + '">' + esc(w) + '</span>'); });
          else if (n.nodeType === 1) walk(n, hl || /^(EM|I|STRONG|B)$/.test(n.tagName));
        });
      })(box, false);
      box.innerHTML = out.join(' ');
      var words = $$('.w', box);
      function onScroll() {
        var r = root.getBoundingClientRect(), vh = window.innerHeight;
        var p = Math.min(1, Math.max(0, (vh * 0.85 - r.top) / (r.height * 0.8)));
        var lit = Math.floor(p * words.length);
        words.forEach(function (w, i) { w.classList.toggle('on', i < lit); });
      }
      window.addEventListener('scroll', function () { requestAnimationFrame(onScroll); }, { passive: true });
      onScroll();
      var stks = $$('.stk', root);
      function fit() {
        var W = root.clientWidth, H = root.clientHeight, m = 6;
        stks.forEach(function (s) {
          if (s.dataset.moved) return;
          s.style.left = s._l; s.style.top = s._t;
          var w = s.offsetWidth, h = s.offsetHeight;
          if (s.offsetLeft + w > W - m) s.style.left = Math.max(m, W - m - w) + 'px';
          else if (s.offsetLeft < m) s.style.left = m + 'px';
          if (s.offsetTop + h > H - m) s.style.top = Math.max(m, H - m - h) + 'px';
        });
      }
      stks.forEach(function (s) { s._l = s.style.left; s._t = s.style.top; $$('img', s).forEach(function (i) { if (!i.complete) i.addEventListener('load', fit); }); });
      fit(); window.addEventListener('resize', fit); window.addEventListener('load', fit);
      stks.forEach(function (s) {
        var sx, sy, ox, oy;
        s.addEventListener('pointerdown', function (e) {
          s.setPointerCapture(e.pointerId);
          var r = s.getBoundingClientRect(), pr = s.offsetParent.getBoundingClientRect();
          ox = r.left - pr.left; oy = r.top - pr.top; sx = e.clientX; sy = e.clientY;
          s.style.left = ox + 'px'; s.style.top = oy + 'px'; s.style.zIndex = 10;
          s.dataset.moved = '1'; // after the px position is set, so leaving the phone layout does not make it jump
        });
        s.addEventListener('pointermove', function (e) {
          if (!s.hasPointerCapture(e.pointerId)) return;
          s.style.left = (ox + e.clientX - sx) + 'px'; s.style.top = (oy + e.clientY - sy) + 'px';
          s.style.rotate = ((e.clientX - sx) * 0.08) + 'deg';
        });
      });
    },

    ride: function (root) {
      var track = $('[data-ride-track]', root), car = $('[data-car]', root), bar = $('[data-ride-bar]', root), road = $('.road', root);
      var rig = car ? carRig(car) : null, shown = -1;
      function progress() {
        var r = root.getBoundingClientRect(), total = root.offsetHeight - window.innerHeight;
        return total > 0 ? Math.min(1, Math.max(0, -r.top / total)) : 0;
      }
      whileVisible(root, function (dt) {
        var p = progress(); shown = shown < 0 || reduce ? p : shown + (p - shown) * Math.min(1, dt * 9);
        var W = window.innerWidth, travel = track.scrollWidth - W;
        track.style.transform = 'translate3d(' + (-shown * travel).toFixed(1) + 'px,0,0)';
        bar.style.width = (shown * 100) + '%';
        if (road) road.style.setProperty('--road-x', (-shown * travel * 0.35).toFixed(1) + 'px');
        if (rig) { var x = W * 0.03 + shown * (W - car.offsetWidth - W * 0.06); rig.set(x, x + shown * travel * 0.35, dt); }
      });
    },

    vbig: function (root) {
      // the horizontal video as a short film: the frame opens with the scroll, everything else follows the video's own clock
      var fr = $('[data-vbig-frame]', root), v = $('video', root), tc = $('[data-vb-tc]', root), lt = $('[data-vb-lt]', root);
      var no = $('[data-vb-no]', root), ti = $('[data-vb-title]', root), su = $('[data-vb-sub]', root);
      var chs = $$('[data-vb-ch]', root), stk = $$('[data-vb-stk]', root), cur = -1;
      var from = chs.map(function (c) { return +c.dataset.from || 0; });
      function setChapter(i) {
        if (i === cur) return; cur = i;
        chs.forEach(function (c, k) { c.classList.toggle('on', k === i); });
        if (i < 0 || !lt) return;
        if (no) no.textContent = String(i + 1).padStart(2, '0');
        ti.textContent = chs[i].dataset.title; su.textContent = chs[i].dataset.sub;
        lt.classList.remove('sw'); void lt.offsetWidth; lt.classList.add('sw');
      }
      chs.forEach(function (c, i) { c.addEventListener('click', function () { if (v) { try { v.currentTime = from[i] + 0.05; v.play().catch(function () {}); } catch (e) {} } }); });
      function expand() {
        var r = root.getBoundingClientRect(), tot = r.height - window.innerHeight, p = tot > 0 ? Math.max(0, Math.min(1, -r.top / tot)) : 1;
        fr.style.setProperty('--o', Math.min(1, p / 0.3).toFixed(3));
      }
      window.addEventListener('scroll', expand, { passive: true }); window.addEventListener('resize', expand); expand();
      if (!v) return;
      v.muted = true;
      var pad = function (n) { return String(n).padStart(2, '0'); };
      new IntersectionObserver(function (es) { if (es[0].isIntersecting) { if (!reduce) v.play().catch(function () {}); } else v.pause(); }, { threshold: 0.25 }).observe(root);
      whileVisible(root, function () {
        var t = v.currentTime || 0, dur = v.duration || 0, k = -1, s = Math.floor(t);
        for (var i = 0; i < from.length; i++) if (t >= from[i]) k = i;
        setChapter(k);
        chs.forEach(function (c, i) {
          var a = from[i], b = i + 1 < from.length ? from[i + 1] : (dur || a + 1);
          c.firstElementChild.style.setProperty('--f', Math.max(0, Math.min(1, (t - a) / Math.max(0.1, b - a))).toFixed(3));
        });
        stk.forEach(function (el) { el.classList.toggle('on', t >= +el.dataset.from && t < +el.dataset.to); });
        if (tc) tc.textContent = '00:' + pad(Math.floor(s / 60)) + ':' + pad(s % 60);
      });
    },
    lift: function (root) {
      var stage = $('.lift__s', root), track = $('[data-lift-track]', root), cards = $$('[data-lift-c]', root), cable = $('[data-lift-cable]', root);
      var alt = $('[data-lift-alt]', root), bar = $('[data-lift-bar]', root);
      if (!track || !cards.length) return;
      var vids = cards.map(function (c) { return $('video', c); });
      // the clips only start downloading when the section is about to come into view (they were all fetched on page load)
      new IntersectionObserver(function (es, io) { if (es[0].isIntersecting) { vids.forEach(function (v) { if (v) v.preload = 'metadata'; }); io.disconnect(); } }, { rootMargin: '900px 0px' }).observe(root);
      // tap a clip to play / pause it (also the only way to play in the reduced-motion layout)
      cards.forEach(function (c, i) {
        c.addEventListener('click', function () { var v = vids[i]; if (!v) return; if (v.paused) { v.play().catch(function () {}); v._manual = 1; } else { v.pause(); v._manual = 0; } });
      });
      if (reduce) { root.classList.add('lift--flat'); return; }
      root.classList.add('lift--pin');
      var shown = -1, lastTx = 0, sway = 0, active = -1, clock = 0, W = 0, H = 0, S = -0.055, line = cable ? $('line', cable) : null;
      function setCable() {
        W = window.innerWidth; H = stage.clientHeight;
        if (!cable) return;
        cable.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
        var ty = W < 700 ? 0.27 : 0.33, y0 = H * ty; line.setAttribute('x1', -20); line.setAttribute('y1', y0 + S * -20); line.setAttribute('x2', W + 20); line.setAttribute('y2', y0 + S * (W + 20));
        track.style.top = (H * ty) + 'px';
      }
      function setActive(i) {
        if (i === active) return; active = i;
        cards.forEach(function (c, k) {
          var on = k === i, v = vids[k]; c.classList.toggle('on', on);
          if (!v) return;
          if (on) { v.play().catch(function () {}); } else if (!v._manual) { v.pause(); }
        });
      }
      new IntersectionObserver(function (es) { if (!es[0].isIntersecting) { active = -1; vids.forEach(function (v) { if (v) { v.pause(); v._manual = 0; } }); cards.forEach(function (c) { c.classList.remove('on'); }); } }).observe(root);
      window.addEventListener('resize', setCable); setCable();
      whileVisible(root, function (dt) {
        dt = Math.max(0.001, Math.min(0.05, dt)); clock += dt;
        var r = root.getBoundingClientRect(), tot = r.height - window.innerHeight, p = tot > 0 ? Math.max(0, Math.min(1, -r.top / tot)) : 0;
        shown = shown < 0 ? p : shown + (p - shown) * Math.min(1, dt * 8);
        var cw = cards[0].offsetWidth, tx0 = W * 0.62, tx1 = -(track.scrollWidth - W * 0.38);
        var tx = tx0 + (tx1 - tx0) * shown, v = (tx - lastTx) / dt; lastTx = tx;
        track.style.transform = 'translate3d(' + tx.toFixed(1) + 'px,0,0)';
        // the cars swing opposite to the way the cable pulls them, then settle
        sway += (Math.max(-9, Math.min(9, -v * 0.0045)) - sway) * Math.min(1, dt * 6);
        var best = 0, bd = 1e9;
        cards.forEach(function (c, i) {
          var cx = tx + c.offsetLeft + cw / 2, y = S * cx, d = Math.abs(cx - W / 2);
          if (d < bd) { bd = d; best = i; }
          c.style.transform = 'translate3d(0,' + y.toFixed(1) + 'px,0) rotate(' + (sway * (1 + 0.12 * Math.sin(i * 2.3)) + 1.3 * Math.sin(clock * 1.5 + i * 1.7)).toFixed(2) + 'deg)';
        });
        setActive(best);
        stage.style.setProperty('--sx', (-shown * 160).toFixed(1) + 'px'); stage.style.setProperty('--sun', (shown * 70).toFixed(1) + 'px'); stage.style.setProperty('--dusk', Math.max(0, Math.min(1, (shown - 0.45) * 2)).toFixed(3));
        if (alt) alt.textContent = String(Math.round(1250 + shown * 1180)).padStart(4, '0');
        if (bar) bar.style.width = (shown * 100).toFixed(1) + '%';
      });
    },
    vscroll: function (root) {
      var video = $('video', root), bar = $('[data-vbar]', root), journey = $('[data-journey]', root);
      function progress() {
        var r = root.getBoundingClientRect(), total = root.offsetHeight - window.innerHeight;
        return total > 0 ? Math.min(1, Math.max(0, -r.top / total)) : 0;
      }
      if (video) {
        video.pause(); video.muted = true;
        var vShown = 0;
        whileVisible(root, function (dt) {
          var p = progress(); vShown += (p - vShown) * (reduce ? 1 : Math.min(1, dt * 11));
          bar.style.width = (vShown * 100) + '%';
          if (video.duration) { try { video.currentTime = vShown * (video.duration - 0.05); } catch (e) {} }
        });
        return;
      }
      if (!journey) return;
      var car = $('[data-car]', journey), rig = carRig(car), far = $('[data-far]', journey), mid = $('[data-mid]', journey);
      var dash = $('[data-road] i', journey), skies = $$('[data-sky]', journey), sun = $('[data-sun]', journey);
      var kmOut = $('[data-km-out]', journey), placeOut = $('[data-place]', journey);
      var places = (root.dataset.places || '').split(',').map(function (x) { return x.trim(); }).filter(Boolean), kmTot = +root.dataset.km || 300;
      var shown = -1, lastPlace = '';
      var clamp01 = function (x) { return Math.max(0, Math.min(1, x)); };
      whileVisible(root, function (dt) {
        var p = progress(); shown = shown < 0 || reduce ? p : shown + (p - shown) * Math.min(1, dt * 7);
        var W = journey.clientWidth, cw = car.offsetWidth;
        // the car crosses the screen while the landscape scrolls by (parallax: far < mid < road)
        var x = W * 0.02 + shown * (W - cw - W * 0.04);
        var farT = shown * Math.max(0, far.offsetWidth - W), midT = shown * Math.max(0, mid.offsetWidth - W), roadT = midT * 1.5;
        far.style.transform = 'translate3d(' + (-farT).toFixed(1) + 'px,0,0)';
        mid.style.transform = 'translate3d(' + (-midT).toFixed(1) + 'px,0,0)';
        dash.style.transform = 'translate3d(' + (-(roadT % 140)).toFixed(1) + 'px,0,0)';
        rig.set(x, x + roadT, dt);
        // day → golden hour → Milano pink night
        skies[1].style.opacity = clamp01(1 - Math.abs(shown - 0.5) * 2.6).toFixed(3);
        skies[2].style.opacity = clamp01((shown - 0.55) * 2.6).toFixed(3);
        sun.style.transform = 'translate3d(' + (shown * 8) + 'vw,' + (shown * 34) + 'vh,0)';
        root.classList.toggle('is-dusk', shown > 0.62);
        bar.style.width = (shown * 100) + '%';
        if (kmOut) kmOut.textContent = String(Math.round(shown * kmTot)).padStart(3, '0');
        if (placeOut && places.length) {
          var pl = places[Math.min(places.length - 1, Math.floor(shown * places.length))];
          if (pl !== lastPlace) { lastPlace = pl; placeOut.textContent = pl; }
        }
      });
    },

    reel: function (root) {
      var frame = $('[data-reel-frame]', root), clips = $$('[data-clip]', root), chips = $$('[data-chip]', root);
      // start fetching the first clip a little before the section is on screen
      var firstV = clips[0] && $('video', clips[0]);
      if (firstV) new IntersectionObserver(function (es, io) { if (es[0].isIntersecting) { if (firstV.preload === 'none') firstV.preload = 'auto'; io.disconnect(); } }, { rootMargin: '1200px 0px' }).observe(root);
      var tc = $('[data-tc]', root), placeOut = $('[data-place-out]', root), dateOut = $('[data-date-out]', root), sound = $('[data-sound]', root);
      var auto = (+root.dataset.auto || 0) * 1000, cur = 0, muted = true, visible = false, timer = 0, t0 = performance.now(), lastTc = '', bubT = [];
      root.style.setProperty('--auto', (auto / 1000) + 's');
      var vid = function (i) { return clips[i] ? $('video', clips[i]) : null; };
      var pad = function (n) { return String(Math.floor(n)).padStart(2, '0'); };
      function playCur() {
        clips.forEach(function (c, i) {
          var v = vid(i); if (!v) return;
          if (i === cur && visible) {
            v.muted = muted;
            var pr = v.play();
            if (pr && pr.then) pr.then(function () { frame.classList.remove('vid-wait'); }, function () { frame.classList.add('vid-wait'); });
          } else v.pause();
        });
      }
      function runChip() {
        chips.forEach(function (c, k) {
          var bar = $('i', c); if (!bar) return;
          bar.classList.remove('run'); if (k === cur && auto && clips.length > 1) { void bar.offsetWidth; bar.classList.add('run'); }
        });
      }
      function schedule() {
        clearTimeout(timer);
        if (auto && clips.length > 1 && visible) timer = setTimeout(function () { show(cur + 1); }, auto);
      }
      // comic bubbles: they keep changing. At most two on screen, each one pops in, stays a couple of seconds and goes away, the next one follows.
      function bubbles() {
        bubT.forEach(function (t) { clearTimeout(t); clearInterval(t); }); bubT = [];
        $$('[data-bub]', root).forEach(function (b) { b.classList.remove('on'); });
        if (!visible) return;
        var bs = $$('[data-bub]', clips[cur]), n = bs.length, i = 0, q = [];
        if (!n) return;
        function step() {
          var b = bs[i++ % n];
          if (n === 1) { b.classList.toggle('on'); return; }
          b.classList.add('on'); q.push(b);
          if (q.length > 2) q.shift().classList.remove('on');
        }
        bubT.push(setTimeout(function () { step(); bubT.push(setInterval(step, 1900)); }, 500));
      }
      // stickers take turns: one at a time it slaps onto a free spot of the frame, stays a few seconds and peels off.
      // Never over the clip's bubbles (shown or still to come), the HUD, the sound and shop buttons, the chips or the scroll hint.
      var stks = $$('[data-reel-stk]', root), stkI = Math.floor(Math.random() * 8), stkT = 0, stkOn = null;
      var SLOTS = [[4, 16], [66, 14], [5, 40], [70, 40], [28, 18], [48, 58], [6, 62], [36, 36], [58, 24], [20, 66], [74, 60]];
      function stkBox(el) { // frame space (unscaled): offsets of the frame's own children
        var x = 0, y = 0, n = el;
        while (n && n !== frame) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent; }
        return { l: x, t: y, r: x + el.offsetWidth, b: y + el.offsetHeight };
      }
      function stickers(next) {
        clearTimeout(stkT);
        if (stkOn) { stkOn.classList.remove('on'); stkOn = null; }
        if (!stks.length || reduce || !visible) return;
        stkT = setTimeout(function place() {
          var fr = frame.getBoundingClientRect(), k = fr.width / frame.offsetWidth, pad = 14;
          var busy = $$('[data-bub]', clips[cur]).map(stkBox); // all of the clip's bubbles, the ones still to come too
          $$('.reel__rec, .reel__tc, .reel__bat, .reel__meta, .reel__kicker, .reel__sound, .reel__cta, .reel__chips, .reel__more', root).forEach(function (el) {
            var b = el.getBoundingClientRect(); if (!b.width || getComputedStyle(el).opacity === '0') return;
            busy.push({ l: (b.left - fr.left) / k, t: (b.top - fr.top) / k, r: (b.right - fr.left) / k, b: (b.bottom - fr.top) / k });
          });
          stkI = (stkI + 1) % stks.length;
          var s = stks[stkI], slots = SLOTS.slice().sort(function () { return Math.random() - 0.5; });
          for (var i = 0; i < slots.length; i++) {
            s.style.left = slots[i][0] + '%'; s.style.top = slots[i][1] + '%';
            var a = stkBox(s);
            if (a.r > frame.offsetWidth - 8 || a.b > frame.offsetHeight - 8) continue;
            if (busy.some(function (o) { return a.l < o.r + pad && o.l < a.r + pad && a.t < o.b + pad && o.t < a.b + pad; })) continue;
            s.style.setProperty('--r', (Math.random() * 24 - 12).toFixed(1) + 'deg');
            s.classList.add('on'); stkOn = s;
            stkT = setTimeout(function () { stickers(true); }, 2900);
            return;
          }
          stkT = setTimeout(place, 1500);
        }, next ? 1300 : 1800);
      }
      function show(i) {
        cur = (i + clips.length) % clips.length;
        clips.forEach(function (c, k) { c.classList.toggle('on', k === cur); });
        chips.forEach(function (c, k) { c.classList.toggle('on', k === cur); c.setAttribute('aria-pressed', k === cur ? 'true' : 'false'); });
        if (placeOut) placeOut.textContent = clips[cur].dataset.place || '';
        if (dateOut) dateOut.textContent = clips[cur].dataset.date || '';
        if (!reduce) { frame.classList.remove('glitch'); void frame.offsetWidth; frame.classList.add('glitch'); }
        var v = vid(cur); if (v) { try { v.currentTime = 0; } catch (e) {} }
        t0 = performance.now(); playCur(); runChip(); schedule(); bubbles(); stickers();
      }
      root._show = show;
      chips.forEach(function (c) { c.addEventListener('click', function (e) { e.stopPropagation(); show(+c.dataset.chip); }); });
      function toggleSound() {
        if (!sound) return;
        muted = !muted; sound.setAttribute('aria-pressed', muted ? 'false' : 'true');
        $('[data-label-off]', sound).hidden = !muted; $('[data-label-on]', sound).hidden = muted;
        playCur();
      }
      if (sound) sound.addEventListener('click', function (e) { e.stopPropagation(); toggleSound(); });
      document.addEventListener('tb:gesture', function () { if (frame.classList.contains('vid-wait')) playCur(); });
      frame.addEventListener('click', toggleSound);
      var cta = $('[data-reel-cta]', root);
      if (cta) cta.addEventListener('click', function (e) { e.stopPropagation(); });
      if ('IntersectionObserver' in window) {
        new IntersectionObserver(function (es) {
          var was = visible; visible = es[0].isIntersecting; playCur();
          if (visible) { runChip(); schedule(); if (!was) { bubbles(); stickers(); } } else { clearTimeout(timer); bubbles(); stickers(); }
        }, { threshold: 0.25 }).observe(frame);
      } else { visible = true; playCur(); schedule(); bubbles(); stickers(); }
      // scroll: the frame grows from a card to full screen; HUD timecode follows the clip.
      // Once it is full screen the "keep scrolling" hint shows, its bar filling until the page moves on.
      var more = $('[data-reel-more]', root), moreOn = false, lastMp = -1, full = null;
      whileVisible(root, function () {
        var r = root.getBoundingClientRect(), total = root.offsetHeight - window.innerHeight;
        var p = total > 0 ? Math.min(1, Math.max(0, -r.top / (total * 0.7))) : 1;
        var x = reduce ? 1 : 1 - Math.pow(1 - p, 3);
        root.style.setProperty('--x', x.toFixed(4));
        if ((x > 0.8) !== full) { full = x > 0.8; root.classList.toggle('is-full', full); }
        if (more) {
          var on = x > 0.55;
          if (on !== moreOn) { moreOn = on; root.classList.toggle('more-on', on); }
          var mp = total > 0 ? Math.min(1, Math.max(0, -r.top / total)) : 1;
          if (Math.abs(mp - lastMp) > 0.004) { lastMp = mp; more.style.setProperty('--mp', mp.toFixed(3)); }
        }
        if (!reduce) frame.style.transform = 'translateY(' + ((1 - x) * 5).toFixed(3) + 'vh) scale(' + (0.7 + 0.3 * x).toFixed(4) + ')';
        var v = vid(cur), s = v && !v.paused ? v.currentTime : (performance.now() - t0) / 1000;
        var out = pad(s / 60) + ':' + pad(s % 60) + ':' + pad((s % 1) * 25);
        if (out !== lastTc) { lastTc = out; tc.textContent = out; }
      });
    },

    mxs: function (root) {
      var world = $('[data-mxs-world]', root), ground = $('[data-mxs-ground]', root), far = $('[data-mxs-far]', root);
      var bike = $('[data-mxs-bike]', root), bar = $('[data-mxs-bar]', root), sticky = $('.mxs__s', root);
      var wheels = $$('.mx__wh', bike), body = $('.mx__body', bike), rider = $('.mx__rider', bike), shadow = $('.mx__shadow', bike);
      // Higgsfield sprite instead of the drawn bike: frames advance with the distance ridden
      var spr = $('[data-bike-sprite]', bike), sp = spr ? { n: +spr.dataset.frames || 1, c: +spr.dataset.cols || 1, r: +spr.dataset.rows || 1, step: +spr.dataset.step || 10 } : null;
      // illustrated bike (snippets/mx-bike-art.liquid): its geometry comes with it, as a share of its size
      var art = spr ? null : $('[data-bike-art]', bike), arm = $('[data-bike-arm]', bike), ad = art ? art.dataset : {};
      var GROUND = spr ? (+spr.dataset.ground || 92) / 100 : art ? +ad.ground : 0.967;
      var CX = sp ? 0.5 : art ? +ad.cx : 0.488, WB = art ? +ad.wb : 226 / 420, WR = art ? +ad.r : 48 / 420, ARM = art ? +ad.arm : 0;
      var braap = root.dataset.braap || '';
      var chEls = $$('.mxs__ch', root), chapters = chEls.length || 1, lastCh = -1;
      var dirt = getComputedStyle(root).getPropertyValue('--mxs-dirt').trim() || '#d2a55c';
      var STEP = 2, G, Y, ANG, AIR, LAND = [], TAKE = [], PROPS = [], W = 0, H = 0, VW = 0, gx = 0, wb = 0, hu = 0, L = 0;
      // seeded random: the same track on every visit, but every chapter is different
      function rng(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
      var ease = function (t) { return t * t * (3 - 2 * t); };
      // cubic Hermite between (x0,h0,m0) and (x1,h1,m1), slopes in height per px
      var herm = function (x, x0, h0, m0, x1, h1, m1) {
        var d = x1 - x0, t = (x - x0) / d, t2 = t * t, t3 = t2 * t;
        return (2 * t3 - 3 * t2 + 1) * h0 + (t3 - 2 * t2 + t) * d * m0 + (-2 * t3 + 3 * t2) * h1 + (t3 - t2) * d * m1;
      };
      var idx = function (x) { return Math.max(0, Math.min(G.length - 1, Math.round(x / STEP))); };
      var hAt = function (x) { var f = x / STEP, i = Math.max(0, Math.min(G.length - 2, Math.floor(f))), r = Math.min(1, Math.max(0, f - i)); return G[i] * (1 - r) + G[i + 1] * r; };
      var T = function (x) { return H * 0.8 - hAt(x); };
      var S = function (x) { return (T(x - wb / 2) + T(x + wb / 2)) / 2; };

      /* ---- track builder: continuous ground segments; jumps compute their flight first, the ground under it is built from the flight ---- */
      var FL = [];
      var Sg = function (x) { return (hAt(x - wb / 2) + hAt(x + wb / 2)) / 2; };
      function seg(x0, x1, fn) { for (var i = Math.max(0, Math.ceil(x0 / STEP)); i <= Math.min(G.length - 1, Math.floor(x1 / STEP)); i++) G[i] = fn(i * STEP); }
      function Track(R) { this.x = VW * 0.36; this.h = 0; this.R = R; }
      Track.prototype.flat = function (len) { var h = this.h; seg(this.x, this.x + len, function () { return h; }); this.x += len; return this; };
      Track.prototype.waves = function (len, n, amp) {
        var x0 = this.x, h = this.h;
        seg(x0, x0 + len, function (x) { return h + amp * (1 - Math.cos(2 * Math.PI * n * (x - x0) / len)) / 2; });
        this.x += len; return this;
      };
      Track.prototype.climb = function (len, dh) {
        var x0 = this.x, h = this.h; seg(x0, x0 + len, function (x) { return herm(x, x0, h, 0, x0 + len, h + dh, 0); });
        this.x += len; this.h += dh; return this;
      };
      Track.prototype.prop = function (t, dx) { PROPS.push({ t: t, x: this.x + (dx || 0) }); return this; };
      // kind: table | double | dune | drop ; o.h lip height, o.s take-off slope, o.land landing height (share of the apex)
      Track.prototype.jump = function (kind, o) {
        var R = this.R, x0 = this.x, h0 = this.h, hl = hu * o.h * (0.9 + R() * 0.2), s = o.s * (0.95 + R() * 0.1);
        var ramp = 1.7 * hl / s, xL = x0 + ramp, hLip = h0 + hl;
        var rampH = function (x) { return x <= x0 ? h0 : herm(Math.min(x, xL), x0, h0, 0, xL, hLip, s); };
        seg(x0, xL + STEP, rampH);
        // flight from the bike's support (mean of both wheels) when the front wheel reaches the lip
        var xT = xL - wb / 2, sup = function (x) { return (rampH(x - wb / 2) + rampH(x + wb / 2)) / 2; };
        var hT = sup(xT), sT = (sup(xT) - sup(xT - 4)) / 4;
        var f = function (x) { return hT + sT * (x - xT) - gx / 2 * (x - xT) * (x - xT); };
        var xa = xT + sT / gx, hA = f(xa), hd = Math.max(hu * 0.03, (hA - 0) * o.land), xD = xa + Math.sqrt(2 * (hA - hd) / gx), mD = -gx * (xD - xT) + sT;
        var clr = hu * 0.06, span = xD - xL;
        // clearance: zero on the lip, opens up quickly, closes to zero at the landing (tangent touch-down)
        var under = function (x) { return f(x) - clr * Math.min(1, (x - xL) / (span * 0.12)) * Math.pow(Math.max(0, xD - x) / span, 1.2); };
        var shape;
        if (kind === 'table') shape = function () { return hLip; };
        else if (kind === 'drop') shape = function () { return h0 + hl * 0.25; };
        else {
          // gap after the lip (a pit for doubles, a saddle for dunes), then a sloped face up to the landing
          var pit = kind === 'double' ? h0 - hu * (o.pit || 0.04) : h0 + hl * 0.4;
          var xp0 = xL + Math.min(span * 0.24, hu * 0.3), xp1 = Math.max(xp0 + 4, xL + span * 0.4), xf = Math.max(xp1 + span * 0.25, xL + span * 0.78);
          var hF = under(xf), dF = (under(xf + 2) - under(xf - 2)) / 4;
          shape = function (x) {
            if (x < xp0) return herm(x, xL, hLip, 0, xp0, pit, 0);
            if (x < xp1) return pit;
            if (x < xf) return herm(x, xp1, pit, 0, xf, hF, dF);
            return under(x);
          };
        }
        seg(xL + STEP, xD, function (x) { return Math.min(shape(x), under(x)); });
        var xE = xD + Math.min(hu * 1.2, 2 * hd / Math.max(0.15, -mD));
        seg(xD, xE, function (x) { return hd * Math.pow((xE - x) / (xE - xD), 2); });
        FL.push({ xT: xT, f: f, xD: xD });
        PROPS.push({ t: 'flag', x: xL - 6 });
        PROPS.push({ t: kind === 'double' ? 'tyres' : 'hay', x: xE + hu * 0.12 });
        this.x = xE; this.h = 0; return this;
      };

      var PLANS = [
        function (t) { return t.flat(L * 0.05).waves(L * 0.26, 3, hu * 0.035).flat(L * 0.05).jump('table', { h: 0.12, s: 0.6, land: 0.45 }); },
        function (t) { return t.flat(L * 0.04).waves(L * 0.3, 6, hu * 0.02).prop('cones', -L * 0.15).flat(L * 0.05).jump('double', { h: 0.16, s: 0.72, land: 0.4, pit: 0.05 }); },
        function (t) { return t.flat(L * 0.04).climb(L * 0.26, hu * 0.18).flat(L * 0.06).prop('hay', -L * 0.03).jump('drop', { h: 0.04, s: 0.38, land: 0.1 }); },
        function (t) { return t.flat(L * 0.05).waves(L * 0.14, 1, hu * 0.05).flat(L * 0.04).jump('dune', { h: 0.21, s: 0.8, land: 0.42 }); },
        function (t) { return t.flat(L * 0.04).jump('double', { h: 0.1, s: 0.55, land: 0.45, pit: 0.03 }).flat(L * 0.04).waves(L * 0.2, 5, hu * 0.018).flat(L * 0.06).prop('finish', L * 0.1); }
      ];

      function buildTrack() {
        G = new Float32Array(Math.ceil(W / STEP) + 2); PROPS = []; FL = [];
        var t = new Track(rng(1969)), CH = (W - VW * 0.6) / chapters;
        for (var k = 0; k < chapters; k++) {
          if (t.x > W - L * 0.6) break;
          if (t.x < k * CH + L * 0.25) t.flat(k * CH + L * 0.25 - t.x);
          PLANS[k % PLANS.length](t);
        }
        if (t.x < W) t.flat(W - t.x + STEP);
      }

      function buildPath() {
        var n = G.length; Y = new Float32Array(n); ANG = new Float32Array(n); AIR = new Uint8Array(n); LAND = []; TAKE = [];
        var base = H * 0.8;
        for (var i = 0; i < n; i++) { var x = i * STEP; Y[i] = base - Sg(x); ANG[i] = Math.atan2(hAt(x - wb / 2) - hAt(x + wb / 2), wb); }
        FL.forEach(function (fl) {
          var i0 = Math.ceil(fl.xT / STEP), j = i0 + 4;
          // land where the flight meets the support again, after the apex
          while (j < n && (fl.f(j * STEP) > Sg(j * STEP) || j * STEP < fl.xT + 40)) j++;
          var a0 = ANG[i0 - 1] || 0, a1 = ANG[Math.min(n - 1, j)], len = j - i0;
          TAKE.push(i0);
          for (var q = i0; q < j && q < n; q++) {
            var t = (q - i0) / len;
            Y[q] = base - fl.f(q * STEP); AIR[q] = 1; ANG[q] = a0 + (a1 - a0) * ease(t) - Math.sin(Math.PI * t) * 0.05;
          }
          var vf = fl.f(j * STEP) - fl.f(j * STEP - 2), vg = Sg(j * STEP) - Sg(j * STEP - 2);
          LAND.push({ i: j, v: Math.min(1, 0.3 + Math.abs(vf - vg) * 0.8) });
        });
      }

      function drawGround() {
        var pts = [], rut = [], grass = '', props = '';
        var Td = function (x) { return (T(x - 8) + T(x - 4) + T(x) + T(x + 4) + T(x + 8)) / 5; };
        for (var xx = 0; xx <= W; xx += 6) { var ty = Td(xx); pts.push(xx.toFixed(0) + ' ' + ty.toFixed(1)); rut.push(xx.toFixed(0) + ' ' + (ty + H * 0.03).toFixed(1)); }
        var R = rng(77);
        for (var gq = VW * 0.05; gq < W; gq += VW * (0.05 + R() * 0.08)) { var gy = Td(gq); grass += 'M' + gq.toFixed(0) + ' ' + gy.toFixed(0) + 'l-4 -12M' + gq.toFixed(0) + ' ' + gy.toFixed(0) + 'l2 -15M' + gq.toFixed(0) + ' ' + gy.toFixed(0) + 'l7 -10'; }
        var u = Math.max(0.7, H / 900);
        PROPS.forEach(function (p) {
          var x = p.x, y = Td(x);
          if (p.t === 'flag') props += '<g transform="translate(' + x.toFixed(0) + ' ' + y.toFixed(0) + ') scale(' + u + ')"><path d="M0 0V-70" stroke="#0d0d0d" stroke-width="3"/><path d="M0 -70L30 -62L0 -54Z" fill="#ff2e93" stroke="#0d0d0d" stroke-width="2.5" stroke-linejoin="round"/></g>';
          if (p.t === 'hay') props += '<g transform="translate(' + x.toFixed(0) + ' ' + y.toFixed(0) + ') scale(' + u + ')"><rect x="-34" y="-34" width="68" height="36" rx="8" fill="#e8c66f" stroke="#0d0d0d" stroke-width="2.5"/><path d="M-26 -24h52M-26 -14h52" stroke="#b98d35" stroke-width="2"/><rect x="-14" y="-31" width="28" height="22" fill="#f4f1ea" stroke="#0d0d0d" stroke-width="2"/><text x="0" y="-14" text-anchor="middle" font-family="Anton,Impact,sans-serif" font-size="16" fill="#0d0d0d">69</text></g>';
          if (p.t === 'tyres') props += '<g transform="translate(' + x.toFixed(0) + ' ' + y.toFixed(0) + ') scale(' + u + ')"><g fill="#1a1a1a" stroke="#0d0d0d" stroke-width="2"><rect x="-26" y="-14" width="52" height="15" rx="7"/><rect x="-24" y="-27" width="48" height="14" rx="7"/><rect x="-22" y="-40" width="44" height="14" rx="7"/></g><path d="M-20 -33h40M-22 -20h44" stroke="#ffd400" stroke-width="3"/></g>';
          if (p.t === 'cones') for (var c = -1; c <= 1; c++) props += '<path transform="translate(' + (x + c * VW * 0.09).toFixed(0) + ' ' + Td(x + c * VW * 0.09).toFixed(0) + ') scale(' + u + ')" d="M-8 0L0 -24L8 0Z" fill="#ff7a1a" stroke="#0d0d0d" stroke-width="2" stroke-linejoin="round"/>';
          if (p.t === 'finish') props += '<g transform="translate(' + x.toFixed(0) + ' ' + y.toFixed(0) + ') scale(' + u + ')"><path d="M-110 0V-150M110 0V-150" stroke="#0d0d0d" stroke-width="6"/><rect x="-118" y="-170" width="236" height="44" fill="#ff2e93" stroke="#0d0d0d" stroke-width="3"/><text x="0" y="-136" text-anchor="middle" font-family="Anton,Impact,sans-serif" font-size="30" fill="#0d0d0d">TEAM BUTTI</text><g fill="#0d0d0d">' + (function () { var s = ''; for (var q = 0; q < 12; q++) s += '<rect x="' + (-118 + q * 19.7).toFixed(1) + '" y="' + (q % 2 ? -126 : -118) + '" width="19.7" height="8"/>'; return s; })() + '</g></g>';
        });
        ground.setAttribute('viewBox', '0 0 ' + W + ' ' + H); ground.setAttribute('width', W); ground.setAttribute('height', H);
        ground.innerHTML = '<defs><linearGradient id="mxs-dirt-' + root.id + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + dirt + '"/><stop offset="1" stop-color="#8a5a2b"/></linearGradient></defs>' +
          '<path d="M0 ' + H + 'L' + pts.join('L') + 'L' + W + ' ' + H + 'Z" fill="url(#mxs-dirt-' + root.id + ')"/>' +
          '<path d="M' + pts.join('L') + '" fill="none" stroke="#0d0d0d" stroke-width="3"/>' +
          '<path d="M' + rut.join('L') + '" fill="none" stroke="rgba(90,56,22,.35)" stroke-width="3" stroke-dasharray="26 18"/>' +
          '<path d="' + grass + '" fill="none" stroke="#5f6f2e" stroke-width="3" stroke-linecap="round"/>' + props;
      }

      // far Tuscany, generated: rolling hills with borghi, cypress alleys, farmhouses, pines, vineyards and hay rolls
      function drawFar() {
        if (!far) return;
        var fw = far.offsetWidth, fh = far.offsetHeight; if (!fw || !fh) return;
        var R = rng(2019), back = [], front = [], items = '', bi = '', vines = '';
        var hill = function (x, ph, amp, base) { return fh * base - fh * amp * (0.55 * Math.sin(x / (fw * 0.07) + ph) + 0.3 * Math.sin(x / (fw * 0.031) + ph * 2.1) + 0.15 * Math.sin(x / (fw * 0.013) + ph * 3.7)); };
        for (var x = 0; x <= fw; x += 8) { back.push(x + ' ' + hill(x, 0.4, 0.16, 0.42).toFixed(1)); front.push(x + ' ' + hill(x, 2.2, 0.12, 0.7).toFixed(1)); }
        var cyp = function (cx, by, h, col) { cx = +cx; by = +by; var w = h * 0.13, n = function (v) { return v.toFixed(1); }; return '<path d="M' + n(cx) + ' ' + n(by) + 'C' + n(cx - w) + ' ' + n(by - h * 0.32) + ' ' + n(cx - w * 0.6) + ' ' + n(by - h * 0.86) + ' ' + n(cx) + ' ' + n(by - h) + 'C' + n(cx + w * 0.6) + ' ' + n(by - h * 0.86) + ' ' + n(cx + w) + ' ' + n(by - h * 0.32) + ' ' + n(cx) + ' ' + n(by) + 'Z" fill="' + col + '"/>'; };
        for (var px = fw * 0.03; px < fw; px += fw * (0.06 + R() * 0.07)) {
          var kind = Math.floor(R() * 6), by = hill(px, 0.4, 0.16, 0.42) + 3, fy = hill(px, 2.2, 0.12, 0.7) + 3, s = fh / 300;
          if (kind === 0) { // borgo with towers on the back hill
            var t = '';
            for (var q = 0; q < 5; q++) { var tw = (8 + R() * 6) * s, th = (30 + R() * 50) * s, tx = px + q * 14 * s; t += '<rect x="' + tx.toFixed(1) + '" y="' + (by - th).toFixed(1) + '" width="' + tw.toFixed(1) + '" height="' + (th + 6).toFixed(1) + '"/>'; }
            bi += '<g fill="#b3b97f">' + t + '<rect x="' + (px - 6 * s).toFixed(1) + '" y="' + (by - 18 * s).toFixed(1) + '" width="' + (84 * s).toFixed(1) + '" height="' + (24 * s).toFixed(1) + '"/></g>';
          } else if (kind === 1) { // cypress alley climbing to a villa
            for (var c = 0; c < 6; c++) { var cx = px + c * 16 * s; items += cyp(cx.toFixed(1), (hill(cx, 2.2, 0.12, 0.7) + 4).toFixed(1), (38 + c * 4) * s, '#5c6f30'); }
            items += '<path d="M' + (px + 100 * s) + ' ' + (fy + 2) + 'v' + (-26 * s) + 'l' + (22 * s) + ' ' + (-12 * s) + 'l' + (22 * s) + ' ' + (12 * s) + 'v' + (26 * s) + 'Z" fill="#6d7c3a"/>';
          } else if (kind === 2) { // umbrella pine pair
            for (var pp = 0; pp < 2; pp++) { var ux = px + pp * 46 * s, uy = hill(ux, 2.2, 0.12, 0.7) + 4; items += '<path d="M' + (ux - 2 * s) + ' ' + uy + 'l' + (2 * s) + ' ' + (-34 * s) + 'h' + (4 * s) + 'l' + (2 * s) + ' ' + (34 * s) + 'Z" fill="#4f6129"/><ellipse cx="' + (ux + 2 * s) + '" cy="' + (uy - 38 * s) + '" rx="' + (30 * s) + '" ry="' + (10 * s) + '" fill="#4f6129"/>'; }
          } else if (kind === 3) { // vineyard rows on the front hill
            for (var v = 0; v < 7; v++) vines += 'M' + (px + v * 9 * s).toFixed(1) + ' ' + (fy + 14 * s).toFixed(1) + 'l' + (26 * s).toFixed(1) + ' ' + (-20 * s).toFixed(1);
          } else if (kind === 4) { // hay rolls
            for (var hr = 0; hr < 3; hr++) { var hx = px + hr * 24 * s; items += '<circle cx="' + hx.toFixed(1) + '" cy="' + (hill(hx, 2.2, 0.12, 0.7) - 6 * s).toFixed(1) + '" r="' + (8 * s).toFixed(1) + '" fill="#d8b866" stroke="#a88a3f" stroke-width="2"/>'; }
          } else { // lone cypress pair on the back hill
            items += cyp(px.toFixed(1), (by + 2).toFixed(1), 40 * s, '#97a160') + cyp((px + 12 * s).toFixed(1), (by + 2).toFixed(1), 32 * s, '#97a160');
          }
        }
        far.style.background = 'none';
        far.innerHTML = '<svg width="' + fw + '" height="' + fh + '" viewBox="0 0 ' + fw + ' ' + fh + '" aria-hidden="true" focusable="false" style="display:block">' +
          '<path d="M0 ' + fh + 'L' + back.join('L') + 'L' + fw + ' ' + fh + 'Z" fill="#c3c68e"/>' + bi +
          '<path d="M0 ' + fh + 'L' + front.join('L') + 'L' + fw + ' ' + fh + 'Z" fill="#93a057"/>' +
          '<path d="' + vines + '" stroke="#6f7f3a" stroke-width="3" stroke-linecap="round"/>' + items + '</svg>';
      }

      var size = '';
      function build() {
        // everything scales with the bike: same jumps (relative to the bike) on a phone and on a big screen
        VW = window.innerWidth; H = sticky.clientHeight; W = world.offsetWidth;
        // u = width of the drawn bike with the same wheelbase: the track is the same whichever bike rides it
        var bw0 = bike.offsetWidth || 300, u = bw0 * WB / (226 / 420); wb = bw0 * WB; L = u * 4.5; hu = Math.min(H * 0.95, u * 3.2); gx = 0.62 / u;
        size = [VW, H, W, bike.offsetWidth].join('x');
        buildTrack(); buildPath(); drawGround(); drawFar();
      }
      build();
      // the track is rebuilt whenever the section really changes size: window resize, phone rotation,
      // or a stylesheet that was applied after this ran (the first build would have measured an unstyled page)
      var rz;
      function rebuild() { clearTimeout(rz); rz = setTimeout(function () { if ([window.innerWidth, sticky.clientHeight, world.offsetWidth, bike.offsetWidth].join('x') !== size) { build(); last = -1; } }, 150); }
      window.addEventListener('resize', rebuild);
      if ('ResizeObserver' in window) { var ro = new ResizeObserver(rebuild); ro.observe(sticky); ro.observe(world); ro.observe(bike); }
      var shown = -1, last = -1, comp = 0, compV = 0, roostAcc = 0;
      function fx(cls, x, y, vars, ms) {
        if (reduce) return;
        var el = document.createElement('i'); el.className = cls; el.style.left = x + 'px'; el.style.top = y + 'px';
        Object.keys(vars || {}).forEach(function (k) { el.style.setProperty(k, vars[k]); });
        sticky.appendChild(el); setTimeout(function () { el.remove(); }, ms || 900);
      }
      function progress() {
        var r = root.getBoundingClientRect(), total = root.offsetHeight - window.innerHeight;
        return total > 0 ? Math.min(1, Math.max(0, -r.top / total)) : 0;
      }
      whileVisible(root, function (dt) {
        dt = Math.min(0.05, dt || 0.016);
        var p = progress(); shown = shown < 0 || reduce ? p : shown + (p - shown) * Math.min(1, dt * 8);
        var travel = Math.max(0, W - VW), tx = shown * travel;
        world.style.transform = 'translate3d(' + (-tx).toFixed(1) + 'px,0,0)';
        far.style.transform = 'translate3d(' + (-shown * Math.max(0, far.offsetWidth - VW)).toFixed(1) + 'px,0,0)';
        bar.style.width = (shown * 100) + '%';
        // phones: the chapters are far apart, so the current one stays pinned on screen and cross-fades
        if (VW < 800) {
          var CH = (W - VW * 0.6) / chapters, act = Math.max(0, Math.min(chapters - 1, Math.floor((tx + VW * 0.5) / CH)));
          chEls.forEach(function (c, k) { c.style.transform = 'translate3d(' + (tx - k * CH).toFixed(1) + 'px,0,0)'; if (act !== lastCh) c.classList.toggle('on', k === act); });
          lastCh = act;
        } else if (lastCh !== -1) { chEls.forEach(function (c) { c.style.transform = ''; c.classList.remove('on'); }); lastCh = -1; }
        var bw = bike.offsetWidth, u = bw * WB / (226 / 420), bx = VW * (VW < 800 ? 0.3 : 0.24), wx = tx + bx;
        var i = idx(wx), y = Y[i], ang = ANG[i] * 57.2958, inAir = AIR[i] === 1;
        // events while riding forward: take-off (BRAAAP), landing (suspension + dust), roost on the ground
        if (last >= 0 && i > last && i - last < 400) {
          TAKE.forEach(function (t) { if (t > last && t <= i && braap) fx('braap', bx + u * 0.1, y - u * 0.6, null, 1000); });
          LAND.forEach(function (l) {
            if (l.i > last && l.i <= i) {
              compV += 260 * l.v;
              for (var q = 0; q < 4; q++) fx('dustb', bx + (q - 1.5) * u * 0.22, y - 4, { '--dx': ((q - 1.5) * 34) + 'px', '--sz': (u * (0.28 + l.v * 0.22)).toFixed(0) + 'px' }, 1100);
            }
          });
          roostAcc += (i - last) * STEP;
          if (!inAir && roostAcc > 26) {
            roostAcc = 0;
            for (var r = 0; r < 3; r++) fx('roost', bx - wb / 2, y - 8 - Math.random() * 10, { '--dx': (-60 - Math.random() * 90) + 'px', '--dy': (-30 - Math.random() * 60) + 'px', '--sz': (5 + Math.random() * 7) + 'px', '--c': ['#a9783a', '#8a5a2b', '#c9a46a'][r] }, 700);
          }
        }
        last = i;
        compV += (-comp * 180 - compV * 16) * dt; comp += compV * dt; comp = Math.max(-6, Math.min(16, comp));
        var bump = inAir ? 0 : Math.sin(wx / 23) * 1.2;
        bike.style.transform = 'translate3d(' + (bx - bw * CX).toFixed(1) + 'px,' + (y - bike.offsetHeight * GROUND).toFixed(1) + 'px,0) rotate(' + ang.toFixed(2) + 'deg)';
        if (sp) {
          var fr = ((Math.floor(wx / sp.step) % sp.n) + sp.n) % sp.n, col = fr % sp.c, row = Math.floor(fr / sp.c);
          spr.style.backgroundPosition = (sp.c > 1 ? col / (sp.c - 1) * 100 : 0) + '% ' + (sp.r > 1 ? row / (sp.r - 1) * 100 : 0) + '%';
        }
        // chassis, rider and wheels are separate layers: only transforms change, nothing is repainted
        var bodyY = comp * 0.5 + bump;
        // illustrated bike: the body only ever goes down (the fork tubes slide into the lowers, no gap opens),
        // travel scales with the bike, and the swingarm follows its pivot by turning around the rear axle
        if (art) bodyY = Math.max(0, comp) * bw / 900 + (inAir ? 0 : (1 + Math.sin(wx / 23)) * bw / 500);
        if (body) body.style.transform = 'translate3d(0,' + bodyY.toFixed(2) + 'px,0)';
        if (arm) arm.style.transform = 'rotate(' + (Math.atan2(bodyY, ARM * bw) * 57.2958).toFixed(3) + 'deg)';
        if (shadow) shadow.style.opacity = inAir ? '0' : '';
        if (rider) rider.style.transform = inAir ? 'translate3d(0,' + (bodyY - 3).toFixed(2) + 'px,0) rotate(-4deg)' : 'translate3d(0,' + (bodyY + comp * 0.4).toFixed(2) + 'px,0)';
        var deg = wx / (bw * WR) * 57.2958;
        wheels.forEach(function (w) { w.style.transform = 'rotate(' + deg.toFixed(1) + 'deg)'; });
      });
      root._mx = { get: function () { return { G: G, Y: Y, AIR: AIR, TAKE: TAKE, LAND: LAND, FL: FL, W: W, STEP: STEP, base: H * 0.8, S: S, T: T, Sg: Sg, gx: gx, wb: wb, hu: hu }; } };
    },

    story: function (root) {
      var frame = $('[data-story-frame]', root), play = $('[data-story-play]', root);
      if (frame && !reduce && window.matchMedia('(hover:hover)').matches) {
        frame.addEventListener('pointermove', function (e) {
          var r = frame.getBoundingClientRect();
          var x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
          frame.style.transform = 'perspective(1200px) rotateY(' + (x * 6).toFixed(2) + 'deg) rotateX(' + (-y * 6).toFixed(2) + 'deg)';
        });
        frame.addEventListener('pointerleave', function () { frame.style.transform = ''; });
      }
      // the video (several MB) is fetched only when the section gets close, then plays muted in a loop; it pauses off screen
      var lazy = $('[data-lazy-video] video', root);
      if (lazy && 'IntersectionObserver' in window) {
        lazy.muted = true;
        new IntersectionObserver(function (es) {
          es.forEach(function (e) {
            if (lazy._manual) return;
            if (e.isIntersecting) { if (reduce) return; lazy.preload = 'auto'; var pr = lazy.play(); if (pr && pr.catch) pr.catch(function () {}); }
            else lazy.pause();
          });
        }, { rootMargin: '300px 0px' }).observe(root);
      }
      if (!play) return;
      play.addEventListener('click', function () {
        var video = $('[data-story-media] video', root), embed = $('[data-story-embed]', root);
        if (video) {
          video._manual = true; video.muted = false; video.loop = false; video.controls = true; video.currentTime = 0;
          var pr = video.play(); if (pr && pr.catch) pr.catch(function () {});
        } else if (embed) {
          var id = encodeURIComponent(embed.dataset.id), src = embed.dataset.provider === 'vimeo'
            ? 'https://player.vimeo.com/video/' + id + '?autoplay=1'
            : 'https://www.youtube-nocookie.com/embed/' + id + '?autoplay=1&rel=0&modestbranding=1';
          embed.innerHTML = '<iframe src="' + src + '" title="Video" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen></iframe>';
        }
        root.classList.add('is-playing');
      });
    },

    crew: function (root) {
      var rows = $$('[data-crew-row]', root), pols = $$('[data-pol]', root), lb = $('[data-crew-lb]', root);
      if (root.dataset.motion === 'false' || reduce) root.classList.add('crew--static');
      else {
        // first row slides left, second row right, as the wall crosses the screen
        var shown = -1;
        whileVisible(root, function (dt) {
          var r = root.getBoundingClientRect(), vh = window.innerHeight;
          var p = Math.min(1, Math.max(0, (vh - r.top) / (vh + r.height)));
          shown = shown < 0 ? p : shown + (p - shown) * Math.min(1, dt * 8);
          var W = root.clientWidth;
          rows.forEach(function (row) {
            var travel = Math.max(0, row.scrollWidth - W), x = row.hasAttribute('data-reverse') ? -travel * (1 - shown) : -travel * shown;
            row.style.transform = 'translate3d(' + x.toFixed(1) + 'px,0,0)';
          });
        });
      }
      if (!lb || !lb.showModal) return;
      var img = $('[data-lb-img]', lb), cap = $('[data-lb-cap]', lb), fig = $('.crew__lbf', lb), cur = 0, sx = null;
      function show(i) {
        cur = (i + pols.length) % pols.length;
        var b = pols[cur]; img.width = +b.dataset.iw || 4; img.height = +b.dataset.ih || 5; img.src = b.dataset.full; img.alt = b.dataset.cap || ''; cap.textContent = b.dataset.cap || '';
        fig.style.animation = 'none'; void fig.offsetWidth; fig.style.animation = '';
      }
      pols.forEach(function (b, i) { b.addEventListener('click', function () { show(i); lb.showModal(); }); });
      lb.addEventListener('click', function (e) {
        var st = e.target.closest('[data-lb-step]');
        if (st) show(cur + +st.dataset.lbStep);
        else if (e.target === lb || e.target.closest('[data-lb-close]')) lb.close();
      });
      lb.addEventListener('keydown', function (e) { if (e.key === 'ArrowRight') show(cur + 1); else if (e.key === 'ArrowLeft') show(cur - 1); });
      fig.addEventListener('pointerdown', function (e) { sx = e.clientX; });
      fig.addEventListener('pointerup', function (e) { if (sx !== null && Math.abs(e.clientX - sx) > 50) show(cur + (e.clientX < sx ? 1 : -1)); sx = null; });
    },

    mix: function (root) {
      var rows = $$('[data-mix-row]', root), float = $('[data-mix-float]', root);
      var fine = window.matchMedia('(hover:hover) and (min-width:801px)').matches;
      if (fine && float) {
        var x = 0, y = 0, tx = 0, ty = 0, run = false, rot = -6;
        var tick = function () {
          x += (tx - x) * 0.18; y += (ty - y) * 0.18;
          float.style.transform = 'translate3d(' + (x - float.offsetWidth / 2).toFixed(1) + 'px,' + (y - float.offsetHeight * 0.6).toFixed(1) + 'px,0) rotate(' + rot + 'deg)';
          if (Math.abs(tx - x) + Math.abs(ty - y) > 0.5) requestAnimationFrame(tick); else run = false;
        };
        root.addEventListener('pointermove', function (e) {
          var r = root.getBoundingClientRect(); tx = e.clientX - r.left; ty = e.clientY - r.top;
          if (!run) { run = true; requestAnimationFrame(tick); }
        });
        rows.forEach(function (row, i) {
          var pic = $('[data-mix-pic] img', row);
          row.addEventListener('pointerenter', function () {
            if (!pic) return;
            float.innerHTML = ''; float.appendChild(pic.cloneNode(true));
            rot = i % 2 ? 5 : -6; float.classList.add('on');
          });
          row.addEventListener('pointerleave', function () { float.classList.remove('on'); });
        });
      } else if ('IntersectionObserver' in window) {
        // phones: the word crossing the middle of the screen opens its photo
        var io2 = new IntersectionObserver(function (es) {
          es.forEach(function (e) { e.target.classList.toggle('on', e.isIntersecting); });
        }, { rootMargin: '-49% 0px -49% 0px' });
        rows.forEach(function (r) { io2.observe(r); });
      }
    },

    // Chi siamo lines: words rise one by one, highlighted words get a highlighter stroke, photos drift slightly
    about: function (root) {
      if (!reduce) {
        root.classList.add('ab--words');
        $$('.ab__l', root).forEach(function (l) {
          var k = 0;
          (function wrap(node) {
            Array.prototype.slice.call(node.childNodes).forEach(function (n) {
              if (n.nodeType === 3) {
                var f = document.createDocumentFragment();
                n.textContent.split(/(\s+)/).forEach(function (w) {
                  if (!w) return;
                  if (/^\s+$/.test(w)) { f.appendChild(document.createTextNode(w)); return; }
                  var o = document.createElement('span'), i = document.createElement('span');
                  o.className = 'w'; i.textContent = w; i.style.setProperty('--d', k++); o.appendChild(i); f.appendChild(o);
                });
                n.parentNode.replaceChild(f, n);
              } else if (n.nodeType === 1 && n.tagName !== 'BR') wrap(n);
            });
          })(l);
          l.style.setProperty('--n', k);
        });
      }
      var pics = $$('.ab__pic', root);
      // phones: one column, a drifting photo would slide over the lines above and below it
      if (reduce || !pics.length || window.matchMedia('(max-width: 800px)').matches) return;
      whileVisible(root, function () {
        var vh = window.innerHeight;
        pics.forEach(function (p, i) {
          var r = p.getBoundingClientRect(); if (r.bottom < -100 || r.top > vh + 100) return;
          p.style.translate = '0 ' + (((r.top + r.height / 2) - vh / 2) * (i % 2 ? -0.09 : -0.14)).toFixed(1) + 'px';
        });
      });
    },

    // Il Ranch: the road from Chianni to Milano draws itself with the scroll
    ranch: function (root) {
      var map = $('[data-ranch-map]', root), road = $('[data-ranch-road]', root), car = $('[data-ranch-car]', root), kmOut = $('[data-ranch-km]', root);
      if (!map || !road || !road.getTotalLength) return;
      var L = road.getTotalLength(), km = +root.dataset.km || 390, shown = -1, lastKm = '';
      var stops = $$('[data-stop]', root).map(function (g) {
        var m = /translate\(([\d.-]+)[ ,]+([\d.-]+)\)/.exec(g.getAttribute('transform')) || [0, 0, 0], best = 0, bd = 1e9;
        for (var i = 0; i <= 160; i++) { var q = road.getPointAtLength(L * i / 160), dd = (q.x - m[1]) * (q.x - m[1]) + (q.y - m[2]) * (q.y - m[2]); if (dd < bd) { bd = dd; best = i / 160; } }
        return { g: g, at: best };
      });
      road.style.strokeDasharray = L; road.style.strokeDashoffset = L;
      whileVisible(root, function (dt) {
        var r = map.getBoundingClientRect(), vh = window.innerHeight;
        var p = reduce ? 1 : Math.max(0, Math.min(1, (vh * 0.85 - r.top) / (r.height * 0.7)));
        shown = shown < 0 || reduce ? p : shown + (p - shown) * Math.min(1, dt * 6);
        road.style.strokeDashoffset = (L * (1 - shown)).toFixed(1);
        var q = road.getPointAtLength(L * shown);
        car.setAttribute('transform', 'translate(' + q.x.toFixed(1) + ' ' + q.y.toFixed(1) + ')');
        stops.forEach(function (s) { s.g.classList.toggle('is-on', shown >= s.at - 0.004); });
        var k = String(Math.round(shown * km)).padStart(3, '0');
        if (k !== lastKm) { lastKm = k; kmOut.textContent = k; }
        root.classList.toggle('is-arrived', shown > 0.995);
      });
    },

    product: function (root) {
      initProduct(root);
      // phones: the photos swipe sideways, the dots say which one you're on
      var media = $('[data-pdp-media]', root), dots = $$('[data-pdp-dots] i', root), cur = 0;
      if (media && dots.length) media.addEventListener('scroll', function () {
        var i = Math.round(media.scrollLeft / Math.max(1, media.clientWidth));
        if (i !== cur && dots[i]) { dots[cur].classList.remove('on'); dots[i].classList.add('on'); cur = i; }
      }, { passive: true });
    },

    footer: function (root) {
      var fw = $('[data-fit]', root); if (!fw) return;
      if (!fw.dataset.ready) {
        fw.dataset.ready = '1';
        fw.innerHTML = fw.textContent.split('').map(function (ch) { return ch === ' ' ? '<i>&nbsp;</i>' : '<i>' + esc(ch) + '</i>'; }).join('');
      }
      function fit() { fw.style.fontSize = '100px'; var w = fw.getBoundingClientRect().width; if (w) fw.style.fontSize = Math.floor(100 * fw.parentElement.clientWidth / w * 0.99) + 'px'; }
      fit(); window.addEventListener('resize', fit); if (document.fonts) document.fonts.ready.then(fit);
    }
  };

  /* ---------------- generic: countdown, reveal ---------------- */
  function initCountdowns(root) {
    $$('[data-countdown]', root).forEach(function (cd) {
      var target = new Date(cd.dataset.countdown).getTime(); if (isNaN(target)) { cd.hidden = true; return; }
      var pad = function (n) { return String(n).padStart(2, '0'); };
      function tick() {
        var diff = Math.max(0, target - Date.now());
        var v = { d: Math.floor(diff / 864e5), h: Math.floor(diff % 864e5 / 36e5), m: Math.floor(diff % 36e5 / 6e4), s: Math.floor(diff % 6e4 / 1e3) };
        $$('[data-u]', cd).forEach(function (b) { b.textContent = pad(v[b.dataset.u]); });
      }
      tick(); setInterval(tick, 1000);
    });
  }
  var io = 'IntersectionObserver' in window ? new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
  }, { threshold: 0.12 }) : null;

  /* ---------------- videos: muted autoplay only while on screen, retried on the first tap ---------------- */
  // Every decoding video costs CPU/GPU, so off-screen ones are paused. If the browser refuses autoplay
  // (iOS Low Power Mode, data saver) the next tap anywhere starts the videos on screen.
  var blocked = [];
  function playVideo(v) {
    if (v._manual) return;
    v.muted = true; v.playsInline = true;
    var pr = v.play();
    if (pr && pr.catch) pr.then(function () { v.parentNode && v.parentNode.classList.remove('vid-wait'); }, function () {
      if (blocked.indexOf(v) < 0) blocked.push(v);
      if (v.parentNode) v.parentNode.classList.add('vid-wait');
    });
  }
  var vio = 'IntersectionObserver' in window ? new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      var v = e.target; v._vis = e.isIntersecting;
      if (e.isIntersecting) playVideo(v); else if (!v.paused && !v._manual) v.pause();
    });
  }, { rootMargin: '150px 0px', threshold: 0.01 }) : null;
  function initVideos(root) {
    $$('video[autoplay]', root).forEach(function (v) {
      if (v._tbv || v.closest('[data-tb="reel"]')) return;
      v._tbv = 1; v.removeAttribute('autoplay'); v.muted = true; v.setAttribute('muted', ''); v.setAttribute('playsinline', '');
      if (vio) vio.observe(v); else playVideo(v);
    });
  }
  TB.retryVideos = function () {
    var list = blocked; blocked = [];
    list.forEach(function (v) { if (v._vis !== false) playVideo(v); });
    document.dispatchEvent(new CustomEvent('tb:gesture'));
  };
  ['touchend', 'click', 'keydown'].forEach(function (ev) { document.addEventListener(ev, function () { if (blocked.length) TB.retryVideos(); else document.dispatchEvent(new CustomEvent('tb:gesture')); }, { passive: true }); });

  function init(root) {
    if (J) J.hydrate(root);
    initVideos(root);
    $$('[data-tb]', root).concat(root.matches && root.matches('[data-tb]') ? [root] : []).forEach(function (el) {
      var fn = inits[el.dataset.tb];
      if (fn && !el.dataset.tbInit) { el.dataset.tbInit = '1'; try { fn(el); } catch (err) { console.error('[TB]', el.dataset.tb, err); } }
    });
    initCountdowns(root);
    splitTitles(root);
    $$('.rv', root).forEach(function (el, i) { el.style.transitionDelay = ((i % 4) * 70) + 'ms'; if (io) io.observe(el); else el.classList.add('in'); });
  }

  /* ---------------- effects: split titles, magnetic buttons, page wipe ---------------- */
  var html = document.documentElement;
  var splitIO = 'IntersectionObserver' in window ? new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('split-in'); splitIO.unobserve(e.target); } });
  }, { threshold: 0.2 }) : null;
  function splitTitles(root) {
    if (!html.hasAttribute('data-split-titles') || reduce) return;
    $$('.sec__title, .poster__t, .stop__t, .vscroll__t', root).forEach(function (h) {
      if (h.dataset.split) return; h.dataset.split = '1';
      var i = 0;
      (function walk(node) {
        Array.prototype.slice.call(node.childNodes).forEach(function (n) {
          if (n.nodeType === 3) {
            var frag = document.createDocumentFragment();
            n.textContent.split(/(\s+)/).forEach(function (word) {
              if (!word) return;
              if (/^\s+$/.test(word)) { frag.appendChild(document.createTextNode(word)); return; }
              var w = document.createElement('span'); w.className = 'wd';
              word.split('').forEach(function (ch) {
                var c = document.createElement('span'); c.className = 'ch'; c.textContent = ch; c.style.setProperty('--i', i++);
                w.appendChild(c);
              });
              frag.appendChild(w);
            });
            n.replaceWith(frag);
          } else if (n.nodeType === 1 && n.tagName !== 'BR') walk(n);
        });
      })(h);
      h.classList.add('split');
      if (splitIO) splitIO.observe(h); else h.classList.add('split-in');
    });
  }
  function magnetic() {
    if (!html.hasAttribute('data-magnetic') || reduce || !window.matchMedia('(hover:hover)').matches) return;
    document.addEventListener('pointermove', function (e) {
      var b = e.target.closest && e.target.closest('.btn');
      $$('.btn.is-mag').forEach(function (x) { if (x !== b) { x.classList.remove('is-mag'); x.style.translate = ''; } });
      if (!b) return;
      var r = b.getBoundingClientRect();
      b.classList.add('is-mag');
      b.style.translate = ((e.clientX - r.left - r.width / 2) * 0.18).toFixed(1) + 'px ' + ((e.clientY - r.top - r.height / 2) * 0.3).toFixed(1) + 'px';
    });
  }
  function pageWipe() {
    var wipe = $('#wipe'); if (!wipe || reduce) { if (wipe) wipe.remove(); return; }
    requestAnimationFrame(function () { wipe.classList.add('out'); });
    document.addEventListener('click', function (e) {
      var a = e.target.closest('a[href]');
      if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
      if (a.target && a.target !== '_self') return;
      if (a.hasAttribute('download') || a.closest('[data-quick]') || a.hasAttribute('data-cart-open')) return;
      var url = new URL(a.href, location.href);
      if (url.origin !== location.origin || (url.pathname === location.pathname && url.hash)) return;
      if (/^\/(checkout|account|cart\/change)/.test(url.pathname)) return;
      e.preventDefault();
      wipe.classList.remove('out'); wipe.classList.add('in');
      setTimeout(function () { location.href = url.href; }, 420);
    });
    window.addEventListener('pageshow', function (e) { if (e.persisted) { wipe.classList.remove('in'); wipe.classList.add('out'); } });
  }

  /* ---------------- loader + cursor ---------------- */
  // opening: the Team Butti snowboarder rides a snow park track drawn to fit the screen (kicker, jump with a backflip and a grab,
  // landing, finish arch), throws powder and leaves its line; at the finish the snow cloud covers everything and settles on the page
  // the snowboarder of the loader: a small skeleton (two-bone legs and arms, torso, head, board) drawn into snippets/snow-rider.liquid
  var RIDER = {
    ride: { hx: -2, hy: -62, tl: 24, bx: 0, by: -6, br: 0, fx: 46, fy: -76, rx: -22, ry: -80 },
    load: { hx: -8, hy: -46, tl: 40, bx: 0, by: -6, br: 0, fx: 44, fy: -58, rx: -32, ry: -62 },
    pop: { hx: 4, hy: -76, tl: -4, bx: 0, by: -6, br: -8, fx: 34, fy: -132, rx: -32, ry: -124 },
    tuckIn: { hx: 6, hy: -66, tl: 30, bx: 8, by: -30, br: 6, fx: 40, fy: -52, rx: -30, ry: -96 },
    tuck: { hx: 4, hy: -68, tl: 52, bx: 14, by: -44, br: -6, fx: 40, fy: -50, rx: -34, ry: -112 },
    open: { hx: 2, hy: -78, tl: 6, bx: 0, by: -10, br: -2, fx: 62, fy: -104, rx: -52, ry: -110 },
    land: { hx: -6, hy: -48, tl: 34, bx: 0, by: -6, br: 0, fx: 44, fy: -62, rx: -30, ry: -66 }
  };
  function riderRig(svg) {
    var q = function (k) { return svg.querySelector('[data-r="' + k + '"]'); };
    var E = { board: q('board'), legB: q('legB'), legF: q('legF'), shoeB: q('shoeB'), shoeF: q('shoeF'), armB: q('armB'), armF: q('armF'), torso: q('torso'), tt: q('tt'), neck: q('neck'), head: q('head') };
    if (!E.board || !E.head) return null;
    var T = 34, TO = 46, U1 = 28, U2 = 27, rad = Math.PI / 180;
    function ik(ax, ay, bx, by, l1, l2, dir) {
      var dx = bx - ax, dy = by - ay, d = Math.sqrt(dx * dx + dy * dy), mx = l1 + l2 - 0.5;
      if (d > mx) { dx *= mx / d; dy *= mx / d; d = mx; bx = ax + dx; by = ay + dy; }
      if (d < 10) d = 10;
      var a = Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)))), k = Math.atan2(dy, dx) + dir * a;
      return [ax + l1 * Math.cos(k), ay + l1 * Math.sin(k), bx, by];
    }
    var f = function (v) { return v.toFixed(1); };
    function limb(g, ax, ay, kx, ky, bx, by, hand) {
      var d = 'M' + f(ax) + ' ' + f(ay) + 'L' + f(kx) + ' ' + f(ky) + 'L' + f(bx) + ' ' + f(by);
      g.querySelector('[data-k="ink"]').setAttribute('d', d); g.querySelector('[data-k="fill"]').setAttribute('d', d);
      if (hand) { var h = g.querySelector('[data-k="hand"]'); h.setAttribute('cx', f(bx)); h.setAttribute('cy', f(by)); }
    }
    return function (P) {
      var br = P.br * rad, cb = Math.cos(br), sb = Math.sin(br), tl = P.tl * rad;
      E.board.setAttribute('transform', 'translate(' + f(P.bx) + ' ' + f(P.by) + ') rotate(' + f(P.br) + ')');
      var foot = function (lx) { return [P.bx + lx * cb + 12 * sb, P.by + lx * sb - 12 * cb]; };
      var fB = foot(-26), fF = foot(26);
      E.shoeB.setAttribute('transform', 'translate(' + f(fB[0]) + ' ' + f(fB[1] + 3) + ') rotate(' + f(P.br) + ')');
      E.shoeF.setAttribute('transform', 'translate(' + f(fF[0]) + ' ' + f(fF[1] + 3) + ') rotate(' + f(P.br) + ')');
      var k1 = ik(P.hx, P.hy, fB[0], fB[1], T, T, -1), k2 = ik(P.hx, P.hy, fF[0], fF[1], T, T, -1);
      limb(E.legB, P.hx, P.hy, k1[0], k1[1], k1[2], k1[3]); limb(E.legF, P.hx, P.hy, k2[0], k2[1], k2[2], k2[3]);
      var sx = P.hx + TO * Math.sin(tl), sy = P.hy - TO * Math.cos(tl);
      var d = 'M' + f(P.hx) + ' ' + f(P.hy) + 'L' + f(sx) + ' ' + f(sy);
      E.torso.querySelector('[data-k="ink"]').setAttribute('d', d); E.torso.querySelector('[data-k="fill"]').setAttribute('d', d);
      E.tt.setAttribute('transform', 'translate(' + f((P.hx + sx) / 2) + ' ' + f((P.hy + sy) / 2 - 2) + ') rotate(' + f(P.tl + 6) + ')');
      var a1 = ik(sx, sy, P.rx, P.ry, U1, U2, 1), a2 = ik(sx, sy, P.fx, P.fy, U1, U2, 1);
      limb(E.armB, sx, sy, a1[0], a1[1], a1[2], a1[3], 1); limb(E.armF, sx, sy, a2[0], a2[1], a2[2], a2[3], 1);
      var ha = P.tl * 0.5 * rad, hx = sx + 20 * Math.sin(ha), hy = sy - 20 * Math.cos(ha);
      E.neck.setAttribute('d', 'M' + f(sx) + ' ' + f(sy) + 'L' + f(hx) + ' ' + f(hy + 8));
      E.head.setAttribute('transform', 'translate(' + f(hx) + ' ' + f(hy) + ') rotate(' + f(P.tl * 0.5) + ')');
    };
  }
  function riderMix(a, b, t) { var o = {}; for (var k in a) o[k] = a[k] + (b[k] - a[k]) * t; return o; }
  // the pose in the air: pop, tuck in, grab the board, open up for the landing (t 0..1 along the jump)
  function riderAir(t) {
    var K = [[0, RIDER.pop], [0.16, RIDER.tuckIn], [0.3, RIDER.tuck], [0.7, RIDER.tuck], [0.86, RIDER.open], [1, RIDER.open]];
    for (var i = 1; i < K.length; i++) if (t <= K[i][0]) { var u = (t - K[i - 1][0]) / (K[i][0] - K[i - 1][0]); return riderMix(K[i - 1][1], K[i][1], u * u * (3 - 2 * u)); }
    return RIDER.open;
  }
  function loader() {
    var l = $('#loader'); if (!l) return;
    var out = false, done = function () {
      if (out) return; out = true;
      l.classList.add('done'); lock(false); setTimeout(function () { l.remove(); }, 900);
    };
    if (reduce || window.Shopify && window.Shopify.designMode) { l.remove(); return; }
    try { sessionStorage.setItem('tb-loader', '1'); } catch (e) {}
    lock(true);
    l.addEventListener('click', done);
    setTimeout(done, 6500);
    var bike = $('[data-lbike]', l), fx = $('[data-lsand]', l), scene = $('[data-lscene]', l), art = $('.rider', bike), draw = riderRig(art), cur = riderMix(RIDER.ride, RIDER.ride, 0);
    var W = l.clientWidth, H = l.clientHeight, bw = bike.offsetWidth, bh = bw * 220 / 240;
    var WB = bw * 0.62, CX = bw * 0.5, GY = bh * (206 / 220), u = bw;
    var comH = 62 * bw / 240; // the rider turns around the middle of the body, not around the board
    bike.style.transformOrigin = CX + 'px ' + (GY - comH) + 'px';
    if (draw) draw(cur);
    // track: everything in px, scaled to the rider so the jump looks the same on a phone and on a big screen
    var y0 = H * (H > W * 1.1 ? 0.7 : 0.82), s = Math.min(1, W * 0.95 / (3.25 * u));
    l.style.setProperty('--ly', y0 + 'px');
    var kL = 1.15 * u * s, kH = 0.4 * u * s, gap = 0.95 * u * s, lL = 1.2 * u * s, lH = 0.32 * u * s, face = 0.1 * u * s;
    var lip = W * 0.42, k0 = lip - kL, l0 = lip + gap, l1 = l0 + lL;
    var sm = function (t) { return t * t * (3 - 2 * t); };
    var kick = function (x) { var t = (x - k0) / kL; return y0 - kH * t * t * (1.7 - 0.7 * t); };
    var lipY = kick(lip), lipSlope = (lipY - kick(lip - 2)) / 2;
    function g(x) {
      if (x <= k0) return y0;
      if (x <= lip) return kick(x);
      if (x < l0) return lipY + lipSlope * (x - lip);
      if (x < l1) return y0 - lH * (1 - sm((x - l0) / lL));
      return y0;
    }
    // airborne from the moment the board leaves the lip until it is back on the landing ramp
    var A = lip + WB / 2, B = l0 + Math.max(0.42 * lL, WB / 2 + 4);
    var yA = lipY + lipSlope * WB / 2, yB = (g(B - WB / 2) + g(B + WB / 2)) / 2, peak = 0.62 * u * s * (H > W * 1.1 ? 2.2 : 1.25);
    var aA = Math.atan(lipSlope), aB = Math.atan2(g(B + WB / 2) - g(B - WB / 2), WB);
    function pose(xc) {
      if (xc > A && xc < B) {
        var t = (xc - A) / (B - A);
        // a full backflip: the rider turns once around while the board follows the flight path
        return { y: yA + (yB - yA) * t - peak * 4 * t * (1 - t), a: aA + (aB - aA) * t - 2 * Math.PI * sm(t), ab: aA + (aB - aA) * t, air: true, t: t };
      }
      var yr = g(xc - WB / 2), yf = g(xc + WB / 2);
      var ag = Math.atan2(yf - yr, WB); return { y: (yr + yf) / 2, a: ag, ab: ag, air: false, t: 0 };
    }
    // scene
    var n = function (v) { return v.toFixed(1); };
    var ground = 'M0 ' + n(H);
    for (var x = 0; x <= W; x += 6) {
      if (x > lip && x < l0) continue;
      ground += 'L' + n(x) + ' ' + n(g(x));
      if (x <= lip && x + 6 > lip) ground += 'L' + n(lip) + ' ' + n(lipY) + 'L' + n(lip + face) + ' ' + n(y0) + 'L' + n(l0 - face) + ' ' + n(y0) + 'L' + n(l0) + ' ' + n(g(l0));
    }
    ground += 'L' + n(W) + ' ' + n(H) + 'Z';
    var surf = function (from, to) { var d = ''; for (var x = from; x <= to; x += 6) d += (d ? 'L' : 'M') + n(x) + ' ' + n(g(x) + 0.03 * u); return d; };
    var seed = 7, rnd = function () { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    var clods = '';
    for (var q = 0; q < Math.round(W * (H - y0) / 3200); q++) clods += '<ellipse cx="' + n(rnd() * W) + '" cy="' + n(y0 + 16 + rnd() * (H - y0 - 20)) + '" rx="' + n(4 + rnd() * 9) + '" ry="' + n(1.5 + rnd() * 2.5) + '"/>';
    var su = u / 300, as = Math.min(su * 1.5, W * 0.42 / 264), fin = Math.min(W * 0.86, W - 140 * as - 6), pine = k0 - 0.5 * u;
    var tree = function (px, k) { return '<g transform="translate(' + n(px) + ' ' + n(g(px)) + ') scale(' + n(su * k) + ')"><path d="M-6 0V-14H6V0Z" fill="#5b3a1e" stroke="#0d0d0d" stroke-width="3"/><path d="M-34 -10L0 -78L34 -10Z" fill="#2f7d4f" stroke="#0d0d0d" stroke-width="4" stroke-linejoin="round"/><path d="M-26 -44L0 -104L26 -44Z" fill="#3a9560" stroke="#0d0d0d" stroke-width="4" stroke-linejoin="round"/><path d="M-12 -86L0 -104L12 -86Q0 -80 -12 -86Z" fill="#fff" stroke="#0d0d0d" stroke-width="2.5" stroke-linejoin="round"/></g>'; };
    var props =
      // start flag
      '<g transform="translate(' + n(W * 0.03) + ' ' + n(g(W * 0.03)) + ') scale(' + n(su * 1.2) + ')"><path d="M0 0V-120" stroke="#0d0d0d" stroke-width="5"/><path d="M0 -120L64 -104L0 -88Z" fill="#ff2e93" stroke="#0d0d0d" stroke-width="4" stroke-linejoin="round"/></g>' +
      (pine > W * 0.14 ? tree(pine, 1.25) : '') + (pine > W * 0.26 ? tree(pine - 0.55 * u, 0.95) : '') +
      (fin + 140 * as + 0.45 * u < W ? tree(fin + 140 * as + 0.3 * u, 1.3) : '') +
      // finish arch: the rider goes under it
      '<g transform="translate(' + n(fin) + ' ' + n(y0) + ') scale(' + n(as) + ')"><path d="M-120 0V-200M120 0V-200" stroke="#0d0d0d" stroke-width="8"/><rect x="-132" y="-226" width="264" height="52" fill="#7cc7ff" stroke="#0d0d0d" stroke-width="4"/><text x="0" y="-188" text-anchor="middle" font-family="Anton,Impact,sans-serif" font-size="36" fill="#0d0d0d">TEAM BUTTI</text><g fill="#0d0d0d">' + (function () { var r = ''; for (var k = 0; k < 13; k++) r += '<rect x="' + n(-132 + k * 20.3) + '" y="' + (k % 2 ? -174 : -165) + '" width="20.3" height="9"/>'; return r; })() + '</g></g>';
    scene.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    scene.innerHTML =
      '<defs><linearGradient id="lsnow" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#b9d9ee"/></linearGradient></defs>' +
      props +
      '<path d="' + ground + '" fill="url(#lsnow)" stroke="#0d0d0d" stroke-width="5" stroke-linejoin="round"/>' +
      '<g fill="rgba(110,160,200,.35)">' + clods + '</g>' +
      '<path d="' + surf(0, lip) + surf(l0, W) + '" fill="none" stroke="#9cc6e6" stroke-width="3" opacity=".9"/>';
    // camera: track, line, shadow, rider and powder move together (zoom on the jump, shake on the landing)
    var cam = document.createElement('div'); cam.className = 'loader__cam';
    l.insertBefore(cam, $('.loader__pano', l));
    // the line the board draws in the snow, revealed behind the board by two opposite translations (no repaint per frame)
    var ruts = document.createElement('div'); ruts.className = 'loader__ruts';
    ruts.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '" focusable="false"><g fill="none" stroke="rgba(90,140,185,.6)" stroke-width="' + n(0.035 * u) + '" stroke-linecap="round"><path d="' + surf(0, lip) + '"/><path d="' + surf(B - WB / 2, W) + '"/></g></svg>';
    var rutsIn = ruts.firstChild;
    var shadow = document.createElement('div'); shadow.className = 'loader__shadow';
    var shW = WB * 1.3, shH = Math.max(8, WB * 0.16);
    shadow.style.width = n(shW) + 'px'; shadow.style.height = n(shH) + 'px';
    [$('.loader__pano', l), scene, ruts, shadow, bike, fx].forEach(function (el) { cam.appendChild(el); });
    // powder: a fixed pool of puffs animated on the compositor, recycled oldest first
    var cols = ['#ffffff', '#eef8ff', '#d6ecfa', '#f7fbff'], pool = [], pi = 0, base = u * 0.2, anim = !!fx.animate;
    if (anim) for (var q2 = 0; q2 < 56; q2++) {
      var e = document.createElement('i'); e.className = 'lp';
      e.style.width = n(base) + 'px'; e.style.background = cols[q2 % cols.length];
      fx.appendChild(e); pool.push(e);
    }
    function puff(x, y, sz, dx, dy) {
      if (!anim) {
        var p = document.createElement('i');
        p.style.cssText = 'left:' + n(x) + 'px;top:' + n(y) + 'px;width:' + n(sz) + 'px;background:' + cols[Math.floor(Math.random() * cols.length)] + ';--dx:' + n(dx) + 'px;--dy:' + n(dy) + 'px';
        fx.appendChild(p); return;
      }
      var el = pool[pi++ % pool.length], k = sz / base;
      if (el._a) el._a.cancel();
      el._a = el.animate([
        { transform: 'translate(' + n(x) + 'px,' + n(y) + 'px) translate(-50%,-50%) scale(' + (k * 0.3).toFixed(3) + ')', opacity: 0.95 },
        { transform: 'translate(' + n(x + dx) + 'px,' + n(y + dy) + 'px) translate(-50%,-50%) scale(' + (k * 2.6).toFixed(3) + ')', opacity: 0.3 }
      ], { duration: 1000 + Math.random() * 400, easing: 'cubic-bezier(.15,.7,.3,1)', fill: 'forwards' });
    }
    var clamp01 = function (v) { return v < 0 ? 0 : v > 1 ? 1 : v; };
    var floor = function (x) { return x > lip && x < l0 ? y0 : g(x); };
    // speed along the track, px/s: builds up to the kicker, holds through the air, pulls away after the landing
    var Vb = (W + 1.5 * u) / 2.15, vLip = 1.2 * Vb;
    function vel(x) {
      if (x <= lip) return Vb * (0.85 + 0.35 * sm(clamp01((x + 0.7 * u) / (lip + 0.7 * u))));
      if (x < B) return vLip;
      return vLip * (0.95 + 0.3 * sm(clamp01((x - B) / Math.max(1, W - B))));
    }
    function ride() {
      if (ride.on || out) return; ride.on = true;
      var x = -0.7 * u, last = 0, clock = 0, acc = 0, wasAir = false, shout = false, dust = false, pre = false, tLand = -9;
      var ang = null, zoom = 1;
      bike.style.visibility = 'visible';
      requestAnimationFrame(function step(now) {
        if (out) return;
        var dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60; last = now; clock += dt;
        // slow motion at the top of the jump
        var p0 = pose(x), ta = p0.air ? (x - A) / (B - A) : 0, ts = p0.air ? 1 - 0.55 * Math.pow(Math.sin(Math.PI * ta), 2) : 1;
        var dx = vel(x) * ts * dt; x += dx;
        var ps = pose(x), xr = x - WB / 2;
        // the angle is followed smoothly on the ground; in the air it is exact (the flip must close its full turn)
        if (!ps.air && ang !== null && ang < -Math.PI) ang += 2 * Math.PI;
        ang = ps.air || ang === null ? ps.a : ang + (ps.a - ang) * (1 - Math.exp(-dt * 26));
        var ab = ps.air ? ps.ab : ang;
        bike.style.transform = 'translate3d(' + n(x - CX + comH * Math.sin(ab)) + 'px,' + n(ps.y - GY + comH * (1 - Math.cos(ab))) + 'px,0) rotate(' + (ang * 180 / Math.PI).toFixed(2) + 'deg)';
        if (draw) {
          // which pose the rider wants: ride, crouch before the kicker, pop on the lip, tuck and grab in the air, absorb the landing
          var want = ps.air ? riderAir(ps.t) : clock - tLand < 0.16 ? RIDER.land : x > lip - 0.3 * u ? RIDER.pop : x > lip - 1.6 * u ? RIDER.load : RIDER.ride;
          cur = riderMix(cur, want, 1 - Math.exp(-dt * (ps.air ? 34 : 13)));
          var bob = ps.air ? 0 : Math.sin(clock * 13) * 1.4; cur.hy += bob; draw(cur); cur.hy -= bob;
        }
        // shadow on the ground, smaller and lighter the higher the rider flies
        var hgt = Math.max(0, floor(x) - ps.y), sk = Math.max(0.35, 1 - hgt / (1.8 * bh));
        shadow.style.transform = 'translate3d(' + n(x - shW / 2) + 'px,' + n(floor(x) - shH / 2) + 'px,0) scale(' + sk.toFixed(3) + ')';
        shadow.style.opacity = (0.8 * sk).toFixed(2);
        // the line in the snow behind the board
        var rx = Math.max(0, Math.min(W, xr));
        ruts.style.transform = 'translate3d(' + n(rx - W) + 'px,0,0)'; rutsIn.style.transform = 'translate3d(' + n(W - rx) + 'px,0,0)';
        if (!ps.air) {
          acc += dx;
          // powder from the tail of the board
          while (acc > 0.06 * u) { acc -= 0.06 * u; puff(xr, g(xr) - 4, u * (0.09 + Math.random() * 0.14), -0.12 * u - Math.random() * 0.35 * u, -0.05 * u - Math.random() * 0.4 * u); }
        }
        // the board loads up on the kicker face
        if (!pre && x > lip - 0.28 * u) { pre = true; art.classList.remove('land'); void art.getBoundingClientRect(); art.classList.add('land'); }
        if (ps.air && !shout) {
          shout = true;
          var bb = document.createElement('b'); bb.className = 'loader__braap'; bb.textContent = 'SEND IT!';
          bb.style.left = n(lip) + 'px'; bb.style.top = n(lipY - 1.15 * bh) + 'px'; fx.appendChild(bb);
        }
        if (wasAir && !ps.air) {
          // landing: a big burst of powder, the camera shakes
          for (var k = 0; k < 18; k++) puff(x + (k % 2 ? 1 : -1) * Math.random() * WB * 0.6, g(x) - 6, u * (0.16 + Math.random() * 0.24), (k % 2 ? 1 : -1) * (0.1 + Math.random() * 0.55) * u, -0.1 * u - Math.random() * 0.45 * u);
          art.classList.remove('land'); void art.getBoundingClientRect(); art.classList.add('land');
          tLand = clock;
        }
        wasAir = ps.air;
        // camera: pushes in on the rider in the air, eases back after; a damped shake on the landing
        zoom += ((ps.air ? 1 + (H > W * 1.1 ? 0.1 : 0.075) * Math.sin(Math.PI * clamp01((x - A) / (B - A))) : 1) - zoom) * (1 - Math.exp(-dt * 7));
        var st = clock - tLand, amp = st < 0.6 ? (W < 700 ? 5 : 8) * Math.exp(-st / 0.11) : 0;
        var ox = x, oy = ps.y - bh * 0.45;
        cam.style.transform = 'translate3d(' + n(ox * (1 - zoom) + amp * Math.sin(st * 62)) + 'px,' + n(oy * (1 - zoom) + amp * 0.8 * Math.cos(st * 47)) + 'px,0) scale(' + zoom.toFixed(4) + ')';
        if (!dust && x > fin + 0.3 * u) { dust = true; l.classList.add('dust'); setTimeout(done, 480); }
        if (x < W + 1.2 * u) requestAnimationFrame(step); else if (!dust) { dust = true; l.classList.add('dust'); setTimeout(done, 480); }
      });
    }
    ride();
  }
  function cursor() {
    var cur = $('#cur'); if (!cur || !window.matchMedia('(hover:hover)').matches) { if (cur) cur.remove(); return; }
    var cx = 0, cy = 0, tx = 0, ty = 0, run = false;
    // only animates while the pointer moves (an always-on loop costs a style pass every frame)
    function loop() {
      cx += (tx - cx) * 0.25; cy += (ty - cy) * 0.25;
      cur.style.transform = 'translate3d(' + cx.toFixed(1) + 'px,' + cy.toFixed(1) + 'px,0)';
      if (Math.abs(tx - cx) + Math.abs(ty - cy) > 0.4) requestAnimationFrame(loop); else run = false;
    }
    window.addEventListener('pointermove', function (e) { tx = e.clientX; ty = e.clientY; if (!run) { run = true; requestAnimationFrame(loop); } }, { passive: true });
    document.addEventListener('pointerover', function (e) { cur.classList.toggle('big', !!e.target.closest('a,button,.stk,[data-h]')); });
  }

  // floating shop button: in after the first screen, out over product grids, the reel (own button), the Cadillac road,
  // the sticker manifesto, the market countdown (own form) and the footer,
  // and it steps aside whenever it would sit on top of a button, a link or a form field
  function shopPill() {
    var pill = $('[data-shop-pill]'); if (!pill) return;
    var past = false, on = false, cover = [], blocking = false, queued = false;
    var TAP = 'a,button,input,select,textarea,label,summary,[role="button"],[data-h]';
    function set() {
      var v = past && !blocking && !cover.some(function (el) { return el._pillOver; });
      if (v === on) return; on = v;
      pill.classList.toggle('on', v); pill.setAttribute('aria-hidden', v ? 'false' : 'true'); pill.tabIndex = v ? 0 : -1;
    }
    // hit-test a few points of the pill's slot: the first thing under it decides (offset* ignore the slide transform)
    function check() {
      queued = false;
      var x = pill.offsetLeft, y = pill.offsetTop, w = pill.offsetWidth, h = pill.offsetHeight, hit = false;
      [[0.08, 0.5], [0.5, 0.5], [0.92, 0.5], [0.5, 0.1], [0.5, 0.9]].some(function (q) {
        var els = document.elementsFromPoint(x + w * q[0], y + h * q[1]);
        for (var i = 0; i < els.length; i++) { if (pill.contains(els[i])) continue; hit = !!els[i].closest(TAP); break; }
        return hit;
      });
      if (hit !== blocking) { blocking = hit; set(); }
    }
    var later = 0;
    window.addEventListener('scroll', function () {
      var p = window.scrollY > window.innerHeight * 0.8; if (p !== past) { past = p; set(); }
      if (!queued) { queued = true; requestAnimationFrame(check); }
      clearTimeout(later); later = setTimeout(check, 160);
    }, { passive: true });
    if ('IntersectionObserver' in window) {
      var pio = new IntersectionObserver(function (es) { es.forEach(function (e) { e.target._pillOver = e.isIntersecting; }); set(); }, { rootMargin: '0px 0px -12% 0px' });
      cover = $$('[data-tb="grid"], [data-tb="reel"], [data-tb="vscroll"], [data-tb="manifesto"], [data-tb="drop"], [data-tb="insta"], [data-tb="footer"], .main-collection, .pdp');
      cover.forEach(function (el) { pio.observe(el); });
    }
  }

  // snow over the whole page: a light canvas (fixed, no clicks), flakes in three depths that sway and react to the scroll speed
  // (scroll fast = a gust) and to the pointer (a few sparkles fall off the cursor on desktop). Paused when the tab is hidden.
  function snowfall() {
    if (!TB.snowfall || reduce || (window.Shopify && window.Shopify.designMode)) return;
    var cv = document.createElement('canvas'); cv.className = 'snowfall'; cv.setAttribute('aria-hidden', 'true');
    document.body.appendChild(cv);
    var cx = cv.getContext('2d'); if (!cx) return;
    var W = 0, H = 0, dpr = Math.min(2, window.devicePixelRatio || 1), flakes = [], sparks = [], wind = 0, sy = window.scrollY, run = true, last = 0, mx = -1, my = -1, hover = window.matchMedia('(hover:hover)').matches;
    function size() {
      W = window.innerWidth; H = window.innerHeight; cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + 'px'; cv.style.height = H + 'px'; cx.setTransform(dpr, 0, 0, dpr, 0, 0);
      var count = Math.max(36, Math.min(110, Math.round(W / 15)));
      while (flakes.length < count) { var z = Math.random(); flakes.push({ x: Math.random() * W, y: Math.random() * H, z: z, r: 1 + z * 3.2, v: 18 + z * 46, ph: Math.random() * 6.28, sw: 10 + Math.random() * 22 }); }
      flakes.length = count;
    }
    size(); window.addEventListener('resize', size);
    window.addEventListener('scroll', function () { var d = window.scrollY - sy; sy = window.scrollY; wind = Math.max(-260, Math.min(260, wind + d * 3)); }, { passive: true });
    if (hover) window.addEventListener('pointermove', function (e) {
      if (mx > 0 && Math.hypot(e.clientX - mx, e.clientY - my) > 18 && sparks.length < 40) sparks.push({ x: e.clientX, y: e.clientY, vx: (Math.random() - 0.5) * 30, vy: 10 + Math.random() * 26, life: 1, r: 1.5 + Math.random() * 2 });
      mx = e.clientX; my = e.clientY;
    }, { passive: true });
    document.addEventListener('visibilitychange', function () { run = !document.hidden; if (run) { last = 0; requestAnimationFrame(tick); } });
    function tick(now) {
      if (!run) return;
      var dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016; last = now;
      wind *= Math.exp(-dt * 2.2);
      cx.clearRect(0, 0, W, H);
      cx.fillStyle = '#fff'; cx.shadowColor = 'rgba(120,170,215,.9)'; cx.shadowBlur = 3;
      for (var i = 0; i < flakes.length; i++) {
        var f = flakes[i];
        f.ph += dt * (0.6 + f.z); f.y += (f.v + Math.abs(wind) * 0.12 * f.z) * dt; f.x += (Math.sin(f.ph) * f.sw + wind * 0.5 * f.z) * dt;
        if (f.y > H + 6) { f.y = -6; f.x = Math.random() * W; } if (f.x > W + 6) f.x = -6; else if (f.x < -6) f.x = W + 6;
        cx.globalAlpha = 0.45 + f.z * 0.5; cx.beginPath(); cx.arc(f.x, f.y, f.r, 0, 6.2832); cx.fill();
      }
      for (var j = sparks.length - 1; j >= 0; j--) {
        var p = sparks[j]; p.life -= dt * 1.1; if (p.life <= 0) { sparks.splice(j, 1); continue; }
        p.x += p.vx * dt; p.y += p.vy * dt; cx.globalAlpha = p.life; cx.beginPath(); cx.arc(p.x, p.y, p.r, 0, 6.2832); cx.fill();
      }
      cx.globalAlpha = 1;
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  // footer "Preferenze cookie": reopens Shopify's cookie banner. Shown only when the store has the banner on.
  function cookiePrefs() {
    var btns = $$('[data-cookie-prefs]'); if (!btns.length) return;
    var api = function () { return window.privacyBanner && typeof window.privacyBanner.showPreferences === 'function' ? window.privacyBanner : null; };
    var reveal = function () { if (api()) btns.forEach(function (b) { b.hidden = false; }); };
    reveal(); window.addEventListener('load', reveal); setTimeout(reveal, 3000);
    btns.forEach(function (b) { b.addEventListener('click', function () { var p = api(); if (p) p.showPreferences(); }); });
  }

  // the sections measure the page when they start, so they wait until base.css is applied
  // (Safari can run this file before the stylesheet has arrived; base.css sets --tb-css on :root)
  function whenStyled(fn) {
    var t0 = Date.now();
    (function check() {
      if (getComputedStyle(document.documentElement).getPropertyValue('--tb-css').trim() || Date.now() - t0 > 5000) fn();
      else setTimeout(check, 30);
    })();
  }

  function boot() {
    loader(); cursor(); magnetic(); pageWipe(); shopPill(); cookiePrefs(); snowfall();
    whenStyled(function () {
      init(document);
      if (TB.cartDrawer && $('#CartDrawer') && window.location.hash === '#cart') openCart();
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();

  /* ---------------- theme editor support ---------------- */
  document.addEventListener('shopify:section:load', function (e) { init(e.target); });
  document.addEventListener('shopify:block:select', function (e) {
    var reel = e.target.closest('[data-tb="reel"]');
    if (reel && reel._show && e.target.hasAttribute('data-clip')) reel._show($$('[data-clip]', reel).indexOf(e.target));
    var hero = e.target.closest('[data-tb="hero"]');
    if (hero && e.target.hasAttribute('data-vibe')) {
      if (hero._setVibe) hero._setVibe($$('[data-vibe]', hero).indexOf(e.target));
    }
  });

  window.TBTheme = { openCart: openCart, toast: toast, init: init };
})();
