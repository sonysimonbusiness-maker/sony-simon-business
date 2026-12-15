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
