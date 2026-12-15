/* Sonai Logix shared behaviour: header, mobile menu, scroll reveals, counters. */
(function () {
  var d = document, root = d.documentElement;
  root.classList.add('js');
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Header: shadow on scroll + mobile menu
  var hdr = d.getElementById('sl-hdr');
  if (hdr) {
    var onScroll = function () { hdr.classList.toggle('scrolled', window.scrollY > 8); };
    onScroll(); window.addEventListener('scroll', onScroll, { passive: true });
    var btn = hdr.querySelector('.sl-menu');
    if (btn) btn.addEventListener('click', function () {
      var open = hdr.classList.toggle('open'); btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    // mark current page
    var here = location.pathname.replace(/\/$/, '/index.html');
    hdr.querySelectorAll('.sl-nav a[href]').forEach(function (a) {
      var h = a.getAttribute('href'), p = h.split('#')[0];
      if (h.indexOf('#') < 0 && p && p !== '/' && here === p) a.setAttribute('aria-current', 'page');
    });
  }

  // Scroll reveals: explicit [data-rv] plus common blocks on older pages
  var sel = '[data-rv],.tp-hero>*,.tp-card,.tl a.card,.cs-sec,.cs-flow li,.tp-cta,.tp-dl,.pc,.wk,.sv-grid>*,details';
  var els = [].slice.call(d.querySelectorAll(sel)).filter(function (el) { return !el.closest('.sl-hdr,.sl-ftr,[data-norv]'); });
  if ('IntersectionObserver' in window && !reduce) {
    var groups = new Map();
    els.forEach(function (el) {
      el.classList.add('sl-rv');
      var k = el.parentNode, i = groups.get(k) || 0; groups.set(k, i + 1);
      el.style.setProperty('--d', Math.min(i, 6) * 0.07 + 's');
    });
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    els.forEach(function (el) { io.observe(el); });
  }

  // Count-up numbers: <b data-count="120" data-prefix="$" data-suffix="+">
  var cs = d.querySelectorAll('[data-count]');
  if (cs.length && 'IntersectionObserver' in window) {
    var co = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return; co.unobserve(e.target);
        var el = e.target, end = +el.getAttribute('data-count'), pre = el.getAttribute('data-prefix') || '', suf = el.getAttribute('data-suffix') || '';
        if (reduce) { el.textContent = pre + end.toLocaleString('en-US') + suf; return; }
        var t0 = performance.now(), dur = 1200;
        (function step(t) {
          var p = Math.min(1, (t - t0) / dur), v = Math.round(end * (1 - Math.pow(1 - p, 3)));
          el.textContent = pre + v.toLocaleString('en-US') + suf; if (p < 1) requestAnimationFrame(step);
        })(t0);
      });
    }, { threshold: 0.5 });
    cs.forEach(function (c) { co.observe(c); });
  }
})();

/* ===== v2: aurora background, split words, spotlight, scroll tilt, mobile CTA ===== */
(function () {
  var d = document, reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Hero background. Variant via data-bg on the host (globe | ribbon | calm); ?bg= overrides for previews.
  var qbg = (location.search.match(/[?&]bg=(\w+)/) || [])[1];
  d.querySelectorAll('[data-aurora]').forEach(function (host) {
    var v = qbg || host.getAttribute('data-bg') || 'calm';
    host.classList.add('bg-' + v);
    var bg = d.createElement('div'); bg.className = 'sl-bg'; bg.setAttribute('aria-hidden', 'true');
    bg.innerHTML = '<i class="b1"></i><i class="b2"></i>' + (v === 'calm' ? '' : '<i class="b3"></i>');
    host.insertBefore(bg, host.firstChild);
    var vis = true;
    if ('IntersectionObserver' in window) new IntersectionObserver(function (e) { vis = e[0].isIntersecting; host.classList.toggle('sl-off', !vis); }).observe(host);

    if (v === 'ribbon') {
      var r = d.createElement('div'); r.className = 'sl-ribbon'; r.setAttribute('aria-hidden', 'true');
      r.innerHTML = '<svg viewBox="0 200 1440 700" preserveAspectRatio="none"><defs>' +
        '<linearGradient id="rg1" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#0F6BFF" stop-opacity="0"/><stop offset=".35" stop-color="#3D8BFF" stop-opacity=".9"/><stop offset=".7" stop-color="#7DB4FF" stop-opacity=".7"/><stop offset="1" stop-color="#0F6BFF" stop-opacity="0"/></linearGradient>' +
        '<linearGradient id="rg2" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#5B4BFF" stop-opacity="0"/><stop offset=".5" stop-color="#5B6BFF" stop-opacity=".55"/><stop offset="1" stop-color="#0F6BFF" stop-opacity="0"/></linearGradient></defs>' +
        '<g class="rb1"><path d="M-100 620 C 300 420 520 760 860 560 S 1300 300 1560 420 L1560 520 C 1300 400 1160 640 860 660 S 300 560 -100 740Z" fill="url(#rg1)"/></g>' +
        '<g class="rb2"><path d="M-100 700 C 360 520 600 820 920 640 S 1320 420 1560 520 L1560 560 C 1320 470 1200 700 920 690 S 360 600 -100 760Z" fill="url(#rg2)"/></g>' +
        '<g class="rb3"><path d="M-100 560 C 260 470 560 700 880 520 S 1280 320 1560 360" fill="none" stroke="#BFDBFF" stroke-opacity=".55" stroke-width="1.2"/></g></svg>';
      host.insertBefore(r, bg.nextSibling);
    }

    if (v === 'globe') {
      var c = d.createElement('canvas'); c.className = 'sl-globe'; c.setAttribute('aria-hidden', 'true');
      host.insertBefore(c, bg.nextSibling);
      var x = c.getContext('2d'), dpr = Math.min(1.5, window.devicePixelRatio || 1), W, H, R, cx, cy;
      var N = 3600, pts = [], gold = Math.PI * (3 - Math.sqrt(5));
      for (var i = 0; i < N; i++) { var y = 1 - (i / (N - 1)) * 2, rr = Math.sqrt(1 - y * y), t = gold * i; pts.push([Math.cos(t) * rr, y, Math.sin(t) * rr]); }
      function ll(lat, lon) { lat *= Math.PI / 180; lon *= Math.PI / 180; return [Math.cos(lat) * Math.cos(lon), Math.sin(lat), Math.cos(lat) * Math.sin(lon)]; }
      // Chicago, Erie, Kochi (India), Shenzhen, Rotterdam, Dubai, Los Angeles
      var city = [ll(41.9, -87.6), ll(42.1, -80.1), ll(9.9, 76.3), ll(22.5, 114.1), ll(51.9, 4.5), ll(25.2, 55.3), ll(34, -118.2)];
      var arcs = [[0, 1], [2, 5], [5, 4], [4, 1], [3, 6], [6, 0], [2, 3]];
      function size() { var b = host.getBoundingClientRect(); W = b.width; H = b.height; c.width = W * dpr; c.height = H * dpr; R = Math.min(W * (W < 700 ? .7 : .5), 760); cx = W / 2; var st = host.querySelector('.stage'), top = st ? st.offsetTop - (W < 700 ? 150 : 330) : H * .4; cy = top + R; }
      function rot(p, a, tilt) { var ca = Math.cos(a), sa = Math.sin(a), X = p[0] * ca - p[2] * sa, Z = p[0] * sa + p[2] * ca, ct = Math.cos(tilt), st = Math.sin(tilt), Y = p[1] * ct - Z * st; Z = p[1] * st + Z * ct; return [X, Y, Z]; }
      function slerp(a, b, t) { var dot = a[0] * b[0] + a[1] * b[1] + a[2] * b[2], om = Math.acos(Math.max(-1, Math.min(1, dot))), so = Math.sin(om) || 1, k1 = Math.sin((1 - t) * om) / so, k2 = Math.sin(t * om) / so, h = 1 + .18 * Math.sin(Math.PI * t); return [(a[0] * k1 + b[0] * k2) * h, (a[1] * k1 + b[1] * k2) * h, (a[2] * k1 + b[2] * k2) * h]; }
      function draw(ms) {
        var a = ms * .00004 + 1.2, tilt = .55;
        x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, W, H);
        var g = x.createRadialGradient(cx, cy - R * .2, R * .2, cx, cy, R * 1.05); g.addColorStop(0, 'rgba(15,107,255,.16)'); g.addColorStop(1, 'rgba(15,107,255,0)');
        x.fillStyle = g; x.beginPath(); x.arc(cx, cy, R * 1.05, 0, 7); x.fill();
        for (var i = 0; i < N; i++) { var q = rot(pts[i], a, tilt); if (q[2] < 0) continue; var al = .22 + .6 * Math.sqrt(q[2]); x.fillStyle = 'rgba(160,200,255,' + al.toFixed(2) + ')'; x.fillRect(cx + q[0] * R - .8, cy - q[1] * R - .8, 1.6, 1.6); }
        arcs.forEach(function (ar, k) {
          var A = city[ar[0]], B = city[ar[1]], vis2 = rot(A, a, tilt)[2] > -.1 || rot(B, a, tilt)[2] > -.1; if (!vis2) return;
          x.beginPath(); for (var s = 0; s <= 40; s++) { var q = rot(slerp(A, B, s / 40), a, tilt); var px = cx + q[0] * R, py = cy - q[1] * R; s ? x.lineTo(px, py) : x.moveTo(px, py); }
          x.strokeStyle = 'rgba(125,180,255,.35)'; x.lineWidth = 1; x.stroke();
          var tt = ((ms * .00018) + k * .37) % 1, q2 = rot(slerp(A, B, tt), a, tilt);
          if (q2[2] > 0) { x.fillStyle = '#DCEBFF'; x.shadowColor = '#3D8BFF'; x.shadowBlur = 12; x.beginPath(); x.arc(cx + q2[0] * R, cy - q2[1] * R, 2.4, 0, 7); x.fill(); x.shadowBlur = 0; }
        });
        city.forEach(function (p) { var q = rot(p, a, tilt); if (q[2] < 0) return; x.fillStyle = '#7DB4FF'; x.beginPath(); x.arc(cx + q[0] * R, cy - q[1] * R, 3, 0, 7); x.fill(); x.strokeStyle = 'rgba(125,180,255,.35)'; x.beginPath(); x.arc(cx + q[0] * R, cy - q[1] * R, 7, 0, 7); x.stroke(); });
      }
      var last = 0; function loop(ms) { if (vis && ms - last > 33) { draw(ms); last = ms; } requestAnimationFrame(loop); }
      size(); draw(4000); addEventListener('resize', function () { size(); draw(performance.now()); });
      if (!reduce) requestAnimationFrame(loop);
    }
  });

  // Split words for a blur-in headline
  d.querySelectorAll('[data-split]').forEach(function (el) {
    var i = 0;
    (function walk(node) {
      [].slice.call(node.childNodes).forEach(function (n) {
        if (n.nodeType === 3) {
          var frag = d.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach(function (w) {
            if (!w) return; if (/^\s+$/.test(w)) { frag.appendChild(d.createTextNode(w)); return; }
            var s = d.createElement('span'); s.className = 'sw'; s.style.setProperty('--i', i++); s.textContent = w; frag.appendChild(s);
          });
          n.parentNode.replaceChild(frag, n);
        } else if (n.nodeType === 1 && n.classList.contains('sl-grad')) { n.classList.add('sw'); n.style.setProperty('--i', i++); } else if (n.nodeType === 1 && n.tagName !== 'BR') walk(n);
      });
    })(el);
  });

  // Spotlight: glow follows pointer; on touch, light up the card in view
  var spots = d.querySelectorAll('[data-spot]');
  spots.forEach(function (el) {
    el.addEventListener('pointermove', function (e) { var r = el.getBoundingClientRect(); el.style.setProperty('--mx', e.clientX - r.left + 'px'); el.style.setProperty('--my', e.clientY - r.top + 'px'); });
  });
  if (matchMedia('(hover: none)').matches && 'IntersectionObserver' in window) {
    var so = new IntersectionObserver(function (es) { es.forEach(function (e) { e.target.classList.toggle('lit', e.isIntersecting); e.target.style.setProperty('--mx', '50%'); e.target.style.setProperty('--my', '0%'); }); }, { rootMargin: '-35% 0px -35% 0px' });
    spots.forEach(function (el) { so.observe(el); });
  }

  // Scroll-linked 3D tilt + mouse tilt on desktop
  var tilts = [].slice.call(d.querySelectorAll('[data-tilt]'));
  if (tilts.length && !reduce) {
    var mx = 0, my = 0;
    addEventListener('pointermove', function (e) { mx = e.clientX / innerWidth - .5; my = e.clientY / innerHeight - .5; }, { passive: true });
    (function tick() {
      tilts.forEach(function (el) {
        var r = el.getBoundingClientRect(), vh = innerHeight, p = Math.min(1, Math.max(0, (vh - r.top) / (vh * .9)));
        var base = parseFloat(el.getAttribute('data-tilt')) || 16;
        el.style.transform = 'perspective(1400px) rotateX(' + (base * (1 - p) + my * -4).toFixed(2) + 'deg) rotateY(' + (mx * 6).toFixed(2) + 'deg) scale(' + (.94 + .06 * p).toFixed(3) + ')';
      });
      requestAnimationFrame(tick);
    })();
  }

  // Mobile sticky call bar
  if (!d.querySelector('.nf')) {
    var bar = d.createElement('div'); bar.className = 'sl-mcta';
    bar.innerHTML = '<span>Talk to Sony<small>Free 15-minute call</small></span><a class="sl-btn" href="/book.html">Book a call</a>';
    d.body.appendChild(bar);
    var ft = d.querySelector('.sl-ftr'), ct = d.getElementById('contact');
    var upd = function () { var y = scrollY, nearEnd = (ft && ft.getBoundingClientRect().top < innerHeight) || (ct && ct.getBoundingClientRect().top < innerHeight * .8 && ct.getBoundingClientRect().bottom > 0); bar.classList.toggle('show', y > 500 && !nearEnd); };
    addEventListener('scroll', upd, { passive: true }); upd();
  }
})();
