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

  // Premium hero background: slow drifting light fields (CSS transforms only) + glowing horizon
  d.querySelectorAll('[data-aurora]').forEach(function (host) {
    var bg = d.createElement('div'); bg.className = 'sl-bg'; bg.setAttribute('aria-hidden', 'true');
    bg.innerHTML = '<i class="b1"></i><i class="b2"></i><i class="b3"></i>';
    host.insertBefore(bg, host.firstChild);
    var hz = d.createElement('div'); hz.className = 'sl-hz'; hz.setAttribute('aria-hidden', 'true');
    var st = host.querySelector('.stage');
    if (st) st.insertBefore(hz, st.firstChild); else host.insertBefore(hz, bg.nextSibling);
    // pause the drift when the hero is off screen
    if ('IntersectionObserver' in window) new IntersectionObserver(function (e) { host.classList.toggle('sl-off', !e[0].isIntersecting); }).observe(host);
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
