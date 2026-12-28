/* Home page island: the signs are plain links until the 3D scene is ready, then they fly you in. */
(function () {
  var host = document.getElementById('island'); if (!host) return;
  var d = document, body = d.body, canvas = host.querySelector('canvas'), scrim = host.querySelector('.isl-scrim');
  var signs = [].slice.call(host.querySelectorAll('.isl-sign')), panels = [].slice.call(host.querySelectorAll('.isl-panel'));
  var ids = signs.map(function (s) { return s.getAttribute('data-place'); }), world = null, at = '';
  function panel(id) { return d.getElementById('isl-' + id); }

  function go(id, from) {
    var was = at; at = id || '';
    var p = at && panel(at);
    panels.forEach(function (x) { x.hidden = x !== p; });
    host.classList.toggle('isl-in', !!p); body.classList.toggle('isl-open', !!p);
    body.classList.toggle('on-dark', !!(p && p.hasAttribute('data-dark')));
    if (p) scrim.style.background = 'linear-gradient(' + p.getAttribute('data-sky') + ',transparent)';
    if (world) world.go(at || 'all');
    if (p) p.focus({ preventScroll: true });
    else if (was && from !== 'silent') signs[ids.indexOf(was)].focus({ preventScroll: true });
  }

  signs.forEach(function (s, i) {
    s.addEventListener('click', function (e) { if (!world || e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); go(ids[i]); });
  });
  host.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    if (b.classList.contains('isl-x')) go('');
    if (b.classList.contains('isl-next')) go(b.getAttribute('data-go'));
  });
  d.addEventListener('keydown', function (e) { if (e.key === 'Escape' && at) go(''); });
  // the logo takes you back out when you are inside a place
  d.querySelector('.sl-logo').addEventListener('click', function (e) { if (at && !e.metaKey && !e.ctrlKey) { e.preventDefault(); go(''); } });

  // no 3D on data saver, or where the browser would have to draw it without a graphics chip (add ?3d to force it)
  function able() {
    if (/[?&]3d\b/.test(location.search)) return true;
    if (navigator.connection && navigator.connection.saveData) return false;
    try { var g = d.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true }); if (!g) return false;
      var i = g.getExtension('WEBGL_debug_renderer_info'), name = String(g.getParameter(i ? i.UNMASKED_RENDERER_WEBGL : g.RENDERER)), x = g.getExtension('WEBGL_lose_context'); x && x.loseContext();
      return !/swiftshader|llvmpipe|softpipe|software|basic render/i.test(name); } catch (e) { return false; }
  }

  function load() {
    if (!able()) return;
    var s = d.createElement('script'); s.src = '/ui/island-world.js'; s.async = true;
    s.onload = function () {
      var labels = {}; signs.forEach(function (x, i) { labels[ids[i]] = x; });
      var fonts = d.fonts && d.fonts.load ? Promise.all([d.fonts.load('800 40px Overpass')]) : Promise.resolve();
      Promise.race([fonts, new Promise(function (r) { setTimeout(r, 1200); })]).catch(function () {}).then(function () {
        try { world = window.SonaiWorld.mount({ canvas: canvas, labels: labels, onLost: function () { go('', 'silent'); host.classList.remove('on'); world = null; } }); host.classList.add('on'); }
        catch (e) { world = null; } // no WebGL: the picture stays and the signs keep working as links
      });
    };
    d.head.appendChild(s);
  }
  function soon() { window.requestIdleCallback ? requestIdleCallback(load, { timeout: 1500 }) : setTimeout(load, 300); }
  if (d.readyState === 'complete') soon(); else addEventListener('load', soon);
})();
