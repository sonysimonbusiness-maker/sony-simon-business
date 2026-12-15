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

  // Aurora: soft moving blue light, drawn small and blurred by CSS
  d.querySelectorAll('[data-aurora]').forEach(function (host) {
    var c = d.createElement('canvas'); c.className = 'sl-aurora'; c.setAttribute('aria-hidden', 'true');
    host.insertBefore(c, host.firstChild);
    var x = c.getContext('2d'), W = 0, H = 0, run = true, t0 = performance.now(), last = 0;
    var blobs = [
      { c: [15, 107, 255], r: .50, x: .80, y: .08, ax: .10, ay: .05, s: .00013 },
      { c: [70, 120, 255], r: .38, x: .18, y: .04, ax: .12, ay: .04, s: .00017 },
      { c: [40, 60, 220], r: .42, x: .50, y: .48, ax: .16, ay: .08, s: .00011 },
      { c: [0, 170, 255], r: .22, x: .88, y: .55, ax: .08, ay: .10, s: .00019 }
    ];
    function size() { var r = host.getBoundingClientRect(); W = c.width = Math.max(64, Math.round(r.width / 6)); H = c.height = Math.max(64, Math.round(r.height / 6)); }
    function draw(t) {
      x.clearRect(0, 0, W, H);
      x.globalCompositeOperation = 'lighter';
      blobs.forEach(function (b, i) {
        var px = (b.x + Math.sin(t * b.s + i) * b.ax) * W, py = (b.y + Math.cos(t * b.s * 1.3 + i * 2) * b.ay) * H, rr = b.r * Math.max(W, Math.min(H, W * 1.4));
        var g = x.createRadialGradient(px, py, 0, px, py, rr);
        g.addColorStop(0, 'rgba(' + b.c + ',.42)'); g.addColorStop(1, 'rgba(' + b.c + ',0)');
        x.fillStyle = g; x.fillRect(0, 0, W, H);
      });
    }
    function loop(now) { if (!run) return; if (now - last > 33) { draw(now - t0); last = now; } requestAnimationFrame(loop); }
    size(); draw(2000); addEventListener('resize', size);
    if (reduce) return;
    if ('IntersectionObserver' in window) new IntersectionObserver(function (e) { var v = e[0].isIntersecting; if (v && !run) { run = true; requestAnimationFrame(loop); } run = v; }).observe(host);
    requestAnimationFrame(loop);
  });

  // Flowing light routes (logistics lines with moving pulses) + soft dust
  d.querySelectorAll('[data-aurora]').forEach(function (host) {
    var paths = [
      'M-60 760 C 260 700 380 520 640 540 S 1060 420 1500 180',
      'M-60 620 C 200 600 360 380 620 420 S 1000 300 1500 60',
      'M-60 860 C 320 820 520 700 820 690 S 1200 560 1500 420',
      'M-60 420 C 240 360 420 240 700 260 S 1120 140 1500 -40',
      'M-60 980 C 380 940 700 860 1000 820 S 1320 700 1500 640'
    ];
    var nodes = [[640, 540], [620, 420], [820, 690], [700, 260], [1000, 820], [1180, 330]];
    var h = '<svg class="sl-routes" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs>' +
      '<linearGradient id="slrg" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#7DB4FF" stop-opacity="0"/><stop offset=".45" stop-color="#7DB4FF" stop-opacity=".55"/><stop offset="1" stop-color="#7DB4FF" stop-opacity=".05"/></linearGradient>' +
      '<filter id="slglow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>';
    paths.forEach(function (p, i) {
      h += '<path class="rb" d="' + p + '"/>';
      h += '<path class="rp" pathLength="1000" style="--t:' + (7 + i * 1.7) + 's;--d:-' + (i * 2.3) + 's" d="' + p + '"/>';
    });
    nodes.forEach(function (n, i) { h += '<circle class="nd" cx="' + n[0] + '" cy="' + n[1] + '" r="3" style="--d:-' + i * .7 + 's"/>'; });
    var seed = 7; function rnd() { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; }
    for (var i = 0; i < 46; i++) h += '<circle class="ds" cx="' + (rnd() * 1440).toFixed(0) + '" cy="' + (rnd() * 900).toFixed(0) + '" r="' + (rnd() * 1.2 + .4).toFixed(2) + '" style="--d:-' + (rnd() * 5).toFixed(2) + 's"/>';
    h += '</svg>';
    var wrap = d.createElement('div'); wrap.innerHTML = h;
    var c = host.querySelector('canvas.sl-aurora');
    host.insertBefore(wrap.firstChild, c ? c.nextSibling : host.firstChild);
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
    bar.innerHTML = '<span>Free 15-minute call<small>Fixed price in writing</small></span><a class="sl-btn" href="/book.html">Book a call</a>';
    d.body.appendChild(bar);
    var ft = d.querySelector('.sl-ftr'), ct = d.getElementById('contact');
    var upd = function () { var y = scrollY, nearEnd = (ft && ft.getBoundingClientRect().top < innerHeight) || (ct && ct.getBoundingClientRect().top < innerHeight * .8 && ct.getBoundingClientRect().bottom > 0); bar.classList.toggle('show', y > 500 && !nearEnd); };
    addEventListener('scroll', upd, { passive: true }); upd();
  }
})();
