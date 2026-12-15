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
      var N = (innerWidth < 700 ? 22000 : 42000), pts = [], gold = Math.PI * (3 - Math.sqrt(5));
      var LB = atob('AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAOAfAP8HAAAAAAAAAAAAAAAAAAAAAADo//z//wcAAAAAAAACAAAAAAAAAAAAhvvw//8PAPABAAAAwAMAAAAAAAAAwADkw////wEABAAAAABgAAAAAAAAAADAUT8A/v8PAAAAAAwA/j8AuAEAAAAAcBHtDcD/fwAAAAAwAPz/fwMAABCAAQD5w/wD8P8FAAAcAIL7//9//xOAAP/ff0668QD/HwAA+A8At///////v3/w/////x8++B8AAOD/1//7////////jP////+/+AE/gAcAn9f//////////w/w/////wEs4AEAAHz+////////////gL////8HeAAcAADg5///////////9ADgAf7/f4AnAAAAAH78////////H0QAAAiA//8f8AcAAIBB4////////38ADwAQAOD//5//AQAAHAT/////////A3AAAAAA/v//+T8AAGDz//////////8DAQAAAMD/////AwAAsP//////////LwAAAAAA6P///2IAAAD+//////////8CAAAAAAD///8/CAAA4P//////////JwAAAAAA8P///wYAAAD+/unz/////z8AAAAAAAD///8HAAAA/pgPPP//////MQAAAAAA8P//PwAAAMBD9v7n/////wcBAAAAAAD///8AAAAAPkD7f/7///8hEAAAAAAA4P//DwAAAIDhAv/n////f8YAAAAAAAD8//8AAAAA+AdE//////8jDwAAAAAAgP//AwAAAMD/APD/////PxgAAAAAAADw/x8AAAAA/n/v//////8HAAAAAAAAAPwDAgAAAOD////7////fwAAAAAAAACgHyAAAACA//9/f/7///8DAAAAAAAAAPQBAAAAAPj//+cv+P//PwAAAAAAAAAAHjAAAADA/////g/+//8EAAAAAAAAAOBhCAAAAP7//99/4D//AAAAAAAAAAAAPAMEAADA////+Qf84BcAAAAAAAAAAAA/AAAAAPz//58fgAf+QAAAAAAAAAAAAA8AAADg////ewA4gA8EAAAAAAAAAADAAAAAAPz//38BgAP4QQAAAAAAAAAAAAgPAADA////zwAwgAwQAAAAAAAAAAAA9Q8AAPj///8HAAVIAAAAAAAAAAAAAID/AQAA////fwBAAAAQAAAAAAAAAAAA+P8AAGDh//8DAAA0GAAAAAAAAAAAAID/HwAAAPj/HwAAgMIBAAAAAAAAAAAA/P8BAACA//8AAAAYXgAAAAAAAAAAAMD/fwAAAPz/BwAAAOOBAQAAAAAAAAAA/P8/AACA/z8AAABgbtQBAAAAAAAAAOD//w8AAPD/AwAAAAQIeAAAAAAAAAAA/P//AQAA/z8AAACAA4APAQAAAAAAAID//w8AAPD/AwAAAAARsEAAAAAAAAAA+P9/AAAA/j8AAAAAAAAAAAAAAAAAAAD//wcAAPD/QwAAAACAIwAAAAAAAAAA8P9/AAAA/z8EAAAAAD8GIAAAAAAAAAD8/wMAAPD/cQAAAAD4ZwAAAAAAAAAAgP8/AAAA/w8HAAAAgP8HAAAAAAAAAAD4/wMAAOD/MAAAAAD//wEBAAAAAAAAgP8PAAAA/g8DAAAA+P8fAAAAAAAAAAD4PwAAAOB/EAAAAID//wMAAAAAAAAAgP8DAAAA/AMAAAAA+P9/AAAAAAAAAAD8HwAAAMA/AAAAAID//wcAAAAAAAAAwP8BAAAA+AEAAAAA8P9/AAAAAAAAAAD8DwAAAIAPAAAAAAAP/gMAAAAAAAAAwB8AAAAAAAAAAAAAEIAfAAEAAAAAAAD+AwAAAAAAAAAAAAAA8AEgAAAAAAAA4AcAAAAAAAAAAAAAAAAAAAYAAAAAAABeAAAAAAAAAAAAAAAAwAAwAAAAAAAAwAMAAAAAAAAAAAAAAAAIgAEAAAAAAAAeAAAAAAAAAAAAAAAAAAAMAAAAAAAA4AEAAAAAAAAAAAAAAAAAAAAAAAAAAAAPAAAAAAAAAAABAAAAAAAAAAAAAAAAcAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAOAAAAAAAAAAAAAAAAAAAAAAAAAAAAwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAMAAAAAAAB4AEDwn/8HAAAAAAAAAAAwAAAAAACA/P/h/////w8AAAAAAAAAwAcAAAD4////z///////PwAAAAAAHALwAACA//////////////8HAADw/y///wMAAP7/////////////HwAA+P///38AAID///////////////8AAPL/////BwAO////////////////DwAA8P////8HEPD//////////////z8AAOD/////////////////////////H/AfwP//////////////////////////////////////////////////////////////////////////////////////'), isLand = function (lat, lon) { var X = Math.min(179, Math.max(0, Math.floor((lon + 180) / 2))), Y = Math.min(89, Math.max(0, Math.floor((90 - lat) / 2))), k = Y * 180 + X; return (LB.charCodeAt(k >> 3) >> (k & 7)) & 1; };
      var land = [], sea = [];
      for (var i = 0; i < N; i++) { var y = 1 - (i / (N - 1)) * 2, rr = Math.sqrt(1 - y * y), t = gold * i, p = [Math.cos(t) * rr, y, Math.sin(t) * rr];
        if (isLand(Math.asin(y) * 180 / Math.PI, Math.atan2(p[2], p[0]) * 180 / Math.PI)) land.push(p); else if (((i * 2654435761) >>> 0) % 9 < 1) sea.push(p); }
      pts = land;
      function ll(lat, lon) { lat *= Math.PI / 180; lon *= Math.PI / 180; return [Math.cos(lat) * Math.cos(lon), Math.sin(lat), Math.cos(lat) * Math.sin(lon)]; }
      // Chicago, Erie, Kochi (India), Shenzhen, Rotterdam, Dubai, Los Angeles
      var city = [ll(41.9, -87.6), ll(42.1, -80.1), ll(9.9, 76.3), ll(22.5, 114.1), ll(51.9, 4.5), ll(25.2, 55.3), ll(34, -118.2)];
      var arcs = [[0, 1], [2, 5], [5, 4], [4, 1], [3, 6], [6, 0], [2, 3]];
      function size() { var b = host.getBoundingClientRect(); W = b.width; H = b.height; c.width = W * dpr; c.height = H * dpr; R = Math.min(W * (W < 700 ? .7 : .5), 760); cx = W / 2; var st = host.querySelector('.stage'), top = st ? st.offsetTop - (W < 700 ? 150 : 260) : H * (W < 700 ? .84 : .6); cy = top + R; }
      function rot(p, a, tilt) { var ca = Math.cos(a), sa = Math.sin(a), X = p[0] * ca - p[2] * sa, Z = p[0] * sa + p[2] * ca, ct = Math.cos(tilt), st = Math.sin(tilt), Y = p[1] * ct - Z * st; Z = p[1] * st + Z * ct; return [X, Y, Z]; }
      function slerp(a, b, t) { var dot = a[0] * b[0] + a[1] * b[1] + a[2] * b[2], om = Math.acos(Math.max(-1, Math.min(1, dot))), so = Math.sin(om) || 1, k1 = Math.sin((1 - t) * om) / so, k2 = Math.sin(t * om) / so, h = 1 + .07 * Math.sin(Math.PI * t); return [(a[0] * k1 + b[0] * k2) * h, (a[1] * k1 + b[1] * k2) * h, (a[2] * k1 + b[2] * k2) * h]; }
      // precompute arc samples (lifted great circles)
      var SEG = 64, arcPts = arcs.map(function (ar) { var o = []; for (var s = 0; s <= SEG; s++) o.push(slerp(city[ar[0]], city[ar[1]], s / SEG)); return o; });
      function P(q) { return [cx - q[0] * R, cy - q[1] * R]; }
      function draw(ms) {
        var a = ms * .00003 + 1.2, tilt = .55;
        x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, W, H);
        // atmosphere: soft inner glow + thin bright rim that fades down the sides
        var g = x.createRadialGradient(cx, cy - R * .55, R * .1, cx, cy, R * 1.08);
        g.addColorStop(0, 'rgba(61,139,255,.22)'); g.addColorStop(.7, 'rgba(15,107,255,.06)'); g.addColorStop(1, 'rgba(15,107,255,0)');
        x.fillStyle = g; x.beginPath(); x.arc(cx, cy, R * 1.08, 0, 7); x.fill();
        var rim = x.createLinearGradient(0, cy - R, 0, cy - R * .2);
        rim.addColorStop(0, 'rgba(190,220,255,.75)'); rim.addColorStop(1, 'rgba(125,180,255,0)');
        x.strokeStyle = rim; x.lineWidth = 1.2; x.beginPath(); x.arc(cx, cy, R, Math.PI * 1.02, Math.PI * 1.98); x.stroke();
        x.save(); x.shadowColor = 'rgba(61,139,255,.9)'; x.shadowBlur = 24; x.strokeStyle = 'rgba(125,180,255,.25)'; x.lineWidth = 2; x.beginPath(); x.arc(cx, cy, R, Math.PI * 1.15, Math.PI * 1.85); x.stroke(); x.restore();
        // dots, shaded by facing
        var ca = Math.cos(a), sa = Math.sin(a), ct = Math.cos(tilt), stt = Math.sin(tilt);
        function dots(list, base, gain, sz) {
          var B = [[], [], [], [], [], []];
          for (var i = 0; i < list.length; i++) { var p = list[i], X = p[0] * ca - p[2] * sa, Z0 = p[0] * sa + p[2] * ca, Z = p[1] * stt + Z0 * ct; if (Z < .03) continue; var Y = p[1] * ct - Z0 * stt, sy = cy - Y * R; if (sy > H) continue; B[Math.min(5, (Z * 6) | 0)].push(cx - X * R - sz / 2, sy - sz / 2); }
          for (var b = 0; b < 6; b++) { var arr = B[b]; if (!arr.length) continue; var z = (b + .5) / 6; x.fillStyle = 'rgba(170,205,255,' + (base + gain * Math.pow(z, 1.2)).toFixed(3) + ')'; x.beginPath(); for (var m = 0; m < arr.length; m += 2) x.rect(arr[m], arr[m + 1], sz, sz); x.fill(); }
        }
        dots(sea, .04, .14, 1.2); dots(land, .26, .72, 1.6);
        // routes: only the side facing us, with a comet trail
        arcPts.forEach(function (ap, k) {
          var rp = ap.map(function (p) { return rot(p, a, tilt); });
          x.lineWidth = 1; x.strokeStyle = 'rgba(125,180,255,.32)'; x.beginPath(); var on = false;
          for (var s = 0; s <= SEG; s++) { var q = rp[s]; if (q[2] > .08) { var pp = P(q); on ? x.lineTo(pp[0], pp[1]) : x.moveTo(pp[0], pp[1]); on = true; } else on = false; }
          x.stroke();
          var head = ((ms * .00016) + k * .37) % 1, hi = Math.floor(head * SEG), L = 12;
          for (var j = 1; j <= L; j++) { var i1 = hi - j, i2 = hi - j + 1; if (i1 < 0) break; var q1 = rp[i1], q2 = rp[i2]; if (q1[2] <= .08 || q2[2] <= .08) continue; var p1 = P(q1), p2 = P(q2);
            x.strokeStyle = 'rgba(200,225,255,' + (1 - j / L).toFixed(2) + ')'; x.lineWidth = 2.2 * (1 - j / L) + .4; x.beginPath(); x.moveTo(p1[0], p1[1]); x.lineTo(p2[0], p2[1]); x.stroke(); }
          var qh = rp[hi]; if (qh && qh[2] > .08) { var ph = P(qh); x.save(); x.shadowColor = '#3D8BFF'; x.shadowBlur = 14; x.fillStyle = '#EAF3FF'; x.beginPath(); x.arc(ph[0], ph[1], 2.2, 0, 7); x.fill(); x.restore(); }
        });
        // city hubs with a slow pulse ring
        city.forEach(function (p, k) { var q = rot(p, a, tilt); if (q[2] < .05) return; var pp = P(q), ph = ((ms * .0006) + k * .3) % 1;
          x.fillStyle = 'rgba(125,180,255,' + (.9 * q[2] + .1).toFixed(2) + ')'; x.beginPath(); x.arc(pp[0], pp[1], 2.6, 0, 7); x.fill();
          x.strokeStyle = 'rgba(125,180,255,' + ((1 - ph) * .5 * q[2]).toFixed(2) + ')'; x.lineWidth = 1; x.beginPath(); x.arc(pp[0], pp[1], 3 + ph * 12, 0, 7); x.stroke(); });
      }
      var last = 0; function loop(ms) { if (vis && ms - last > 33) { draw(ms); last = ms; } requestAnimationFrame(loop); }
      var start = function () { size(); draw(4000); c.classList.add('on'); addEventListener('resize', function () { size(); draw(performance.now()); }); if (!reduce) requestAnimationFrame(loop); };
      if (d.readyState === 'complete') setTimeout(start, 400); else addEventListener('load', function () { setTimeout(start, 400); });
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
        } else if (n.nodeType === 1 && n.classList.contains('sl-grad')) { var wr = d.createElement('span'); wr.className = 'sw'; wr.style.setProperty('--i', i++); n.parentNode.replaceChild(wr, n); wr.appendChild(n); } else if (n.nodeType === 1 && n.tagName !== 'BR') walk(n);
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
