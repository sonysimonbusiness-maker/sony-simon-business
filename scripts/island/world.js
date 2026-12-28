import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// ---------- the hour and light of each place ----------
const THEMES = {
  all:       { top:'#6FA3EA', hor:'#E8F0FB', sun:'#FFDDB4', si:2.95, sp:[-20,17,13], hs:'#DDE9FF', hg:'#9FB4DA', hi:2.0, water:'#6FA5E6', snow:'#F8FAFF', night:.42 },
  dispatch:  { top:'#132C6B', hor:'#7F9BDD', sun:'#9DB8FF', si:1.0, sp:[-18,10,-10], hs:'#6C8BDC', hg:'#263C78', hi:1.15, water:'#2F539F', snow:'#D3DFFA', night:1 },
  driver:    { top:'#3F8BEE', hor:'#DCEBFD', sun:'#FFF2DC', si:2.9, sp:[12,20,14], hs:'#E2EDFF', hg:'#A3B6D6', hi:1.5, water:'#4F8EDC', snow:'#FBFCFF', night:0 },
  station:   { top:'#060B22', hor:'#1D2A5C', sun:'#6E86D8', si:.55, sp:[14,16,-8], hs:'#3B4F96', hg:'#10183A', hi:.85, water:'#152352', snow:'#AFBEE8', night:1.25 },
  websites:  { top:'#F28F6B', hor:'#FDE9D8', sun:'#FFB778', si:3.0, sp:[-14,13,16], hs:'#FFEDE2', hg:'#D2A9A6', hi:1.95, water:'#F3BFA6', snow:'#FFF6EF', night:.25 },
  replies:   { top:'#2B1D5E', hor:'#D9849A', sun:'#FF9C8A', si:1.5, sp:[20,6,-10], hs:'#9A78C8', hg:'#33265E', hi:1.1, water:'#5C4590', snow:'#E9D9F2', night:1.1 },
  sourcing:  { top:'#2E9FA0', hor:'#DDF4EE', sun:'#FFF0C9', si:3.0, sp:[-16,14,18], hs:'#E3F7F4', hg:'#8DB9B9', hi:1.8, water:'#45AEAE', snow:'#F6FFFC', night:0 },
};
const COL = { dispatch:'#0F6BFF', driver:'#F26A1B', station:'#E8A200', websites:'#E5484D', replies:'#7A4FE0', sourcing:'#0B8F88' };
// camera: position, target; `tag` = where the sign stands
const VIEWS = {
  all:      { p:[3.4,22.6,43], t:[0,-.6,0], fov:33 },
  dispatch: { p:[-3.4,5.6,7.4], t:[-8.2,.9,-4.4], fov:36, tag:[-8.4,3.5,-5.2] },
  driver:   { p:[0,0,0], t:[0,0,0], fov:40, tag:[0,1.75,0] },
  station:  { p:[9.6,4.2,15.0], t:[3.7,1.0,7.2], fov:36, tag:[3.4,3.0,7.0] },
  websites: { p:[8.6,4.2,1.8], t:[4.6,2.1,-7.6], fov:36, tag:[4.4,5.1,-7.9] },
  replies:  { p:[21.4,3.4,8.6], t:[14.1,2.9,-1.4], fov:38, tag:[14.2,6.0,-1.6] },
  sourcing: { p:[-6.6,5.6,18.2], t:[-10.6,1.0,8.0], fov:37, tag:[-9.6,3.5,8.2] },
};

const rnd = (s => () => ((s = Math.imul(s ^ (s >>> 15), 2246822519) + 0x6D2B79F5 | 0) >>> 0) / 4294967296)(7341);
const ease = t => t < .5 ? 4*t*t*t : 1 - Math.pow(-2*t + 2, 3) / 2;

export function mount(opts) {
  const { canvas, labels = {}, onReady, onLost } = opts;
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); cancelAnimationFrame(raf); onLost && onLost(); });
  const mq = matchMedia('(prefers-reduced-motion: reduce)');
  let still = mq.matches;
  const R = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  R.outputColorSpace = T.SRGBColorSpace;
  R.toneMapping = T.NoToneMapping;
  R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap;
  const S = new T.Scene();
  const cam = new T.PerspectiveCamera(33, 1, .3, 260);
  S.fog = new T.Fog('#E8F0FB', 44, 120);

  const sky = new T.Mesh(new T.SphereGeometry(200, 24, 16), new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, fog: false,
    uniforms: { a: { value: new T.Color() }, b: { value: new T.Color() } },
    vertexShader: 'varying float h; void main(){ h = normalize(position).y; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'varying float h; uniform vec3 a; uniform vec3 b; void main(){ gl_FragColor = vec4(mix(b,a,smoothstep(0.,.42,h)),1.); \n#include <colorspace_fragment>\n }',
  }));
  S.add(sky);
  const hemi = new T.HemisphereLight('#fff', '#888', 1); S.add(hemi);
  const sun = new T.DirectionalLight('#fff', 3); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 5; sun.shadow.bias = -.0006; sun.shadow.normalBias = .06;
  Object.assign(sun.shadow.camera, { left:-23, right:23, top:19, bottom:-19, near:1, far:80 });
  S.add(sun, sun.target);

  // ---------- helpers ----------
  const mats = {};
  const M = (c, o = {}) => mats[c + JSON.stringify(o)] ||= new T.MeshStandardMaterial({ color: c, roughness: .86, metalness: 0, ...o });
  const glow = []; // materials whose light follows the hour
  const G = (c, k = 1) => { const m = new T.MeshStandardMaterial({ color: '#5A6B8E', emissive: c, emissiveIntensity: 0, roughness: .5 }); glow.push([m, k]); return m; };
  const snowM = new T.MeshStandardMaterial({ color: '#fff', roughness: .95 });
  const add = (g, m, x, y, z, p = S, cast = true) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = true; p.add(o); return o; };
  const box = (w, h, d, m, x, y, z, p, r = .05) => add(new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w/2.1, h/2.1, d/2.1)), typeof m === 'string' ? M(m) : m, x, y + h/2, z, p);
  const cyl = (a, b, h, m, x, y, z, p, s = 20) => add(new T.CylinderGeometry(a, b, h, s), typeof m === 'string' ? M(m) : m, x, y + h/2, z, p);
  const lifts = {}; const lift = (id, g) => { (lifts[id] ||= { v: 0, on: 0, g: [] }).g.push(g); return g; };
  const grp = (x, z, ry = 0, y = 0) => { const g = new T.Group(); g.position.set(x, y, z); g.rotation.y = ry; S.add(g); g.updateMatrixWorld(); return g; };
  const tex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };

  // ---------- land ----------
  const shore = k => { const s = new T.Shape(); const n = 96;
    for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2;
      const w = 1 + .045*Math.sin(a*3+1) + .035*Math.sin(a*5+2.2) + .02*Math.sin(a*9);
      const x = Math.cos(a) * 17.6 * w * k, y = Math.sin(a) * 12.2 * w * k;
      i ? s.lineTo(x, y) : s.moveTo(x, y); } return s; };
  const slab = (k, depth, y, m, bevel) => { const g = new T.ExtrudeGeometry(shore(k), { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 5, curveSegments: 4 });
    g.rotateX(-Math.PI/2); return add(toCreasedNormals(g, .7), m, 0, y, 0); };
  slab(.985, .5, -.85, snowM, .35);
  slab(.99, .6, -1.75, M('#7C8CAF'), .12);
  const iceM = new T.MeshStandardMaterial({ color: '#fff', roughness: .6, transparent: true, opacity: .42 });
  const shelf = slab(1.07, .02, -1.33, iceM, .02); shelf.castShadow = false;
  const waterM = new T.MeshStandardMaterial({ color: '#6C9BD6', roughness: .55 });
  const uT = { value: 0 };
  waterM.onBeforeCompile = sh => { sh.uniforms.uT = uT;
    sh.vertexShader = 'varying vec3 wP;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n wP = (modelMatrix*vec4(position,1.)).xyz;');
    sh.fragmentShader = 'varying vec3 wP; uniform float uT;\nfloat h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);} float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y);}\n' +
      sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        vec2 q = wP.xz*vec2(.42,1.15) + vec2(uT*.10, uT*.05);
        float a = n2(q) + .5*n2(q*2.1 - uT*.08); float l = smoothstep(.055,.0,abs(a-.78));
        float far = smoothstep(62.,20.,length(wP.xz)); diffuseColor.rgb = mix(diffuseColor.rgb, mix(diffuseColor.rgb, vec3(1.), .55), l*far*.32);
        diffuseColor.rgb *= 1. - .07*n2(wP.xz*.16 + uT*.02)*far;`); };
  const water = add(new T.CircleGeometry(190, 48).rotateX(-Math.PI/2), waterM, 0, -1.4, 0, S, false);
  const floes = [];
  for (let i = 0; i < 46; i++) { const a = rnd()*6.283, r = 1.18 + rnd()*.75, s = .35 + rnd()*1.15;
    const x = Math.cos(a)*18.4*r, z = -Math.sin(a)*13*r;
    if (x < -5 && z > 7) continue;
    const f = add(new T.CylinderGeometry(s, s*1.05, .12, 5 + (rnd()*3|0)), snowM, x, -1.36, z, S, false); f.scale.z = .6 + rnd()*.5; f.rotation.y = rnd()*6; floes.push([f, rnd()*6]); }

  // gentle drifts
  const drift = (x, z, r, h) => { const o = add(new T.SphereGeometry(r, 24, 12, 0, 6.3, 0, 1.6), snowM, x, -.06, z); o.scale.y = h / r; };
  [[-14,-4,2.2,.7],[-1.6,-9.4,3.2,1.3],[-4.6,-8.6,2.2,.8],[9.8,-7.2,2.7,1.0],[0,.4,2.6,.5],[4.8,-.6,2.4,.42],[-3.6,7.6,2,.45],[9.4,6.8,2.1,.5],[-14.2,3.2,1.8,.4]].forEach(d => drift(...d));

  // ---------- road ----------
  const V = (x, z) => new T.Vector3(x, 0, z);
  const road = new T.CatmullRomCurve3([V(-12.6,1.2),V(-8.4,3.2),V(-3,3.7),V(3,3.5),V(8.6,3.1),V(11.3,.2),V(9.2,-3.4),V(4,-4.2),V(-1,-3.0),V(-5.6,-.9),V(-10.6,-1.2)], true, 'catmullrom', .5);
  const ribbon = (hw, y, m, off = 0, a = 0, b = 1, n = 260) => { const pos = [], idx = [];
    for (let i = 0; i <= n; i++) { const u = (a + (b-a)*i/n) % 1, p = road.getPointAt(u), t = road.getTangentAt(u), nx = -t.z, nz = t.x;
      pos.push(p.x + nx*(off+hw), y, p.z + nz*(off+hw), p.x + nx*(off-hw), y, p.z + nz*(off-hw));
      if (i < n) idx.push(i*2, i*2+1, i*2+2, i*2+1, i*2+3, i*2+2); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    m.side = T.DoubleSide; const o = add(g, m, 0, 0, 0, S, false); return o; };
  ribbon(.98, .012, M('#C9D5EA'));
  ribbon(.78, .024, M('#46526E'));
  const dash = M('#F3C44E'); const ND = 44;
  for (let i = 0; i < ND; i++) ribbon(.035, .036, dash, 0, i/ND, (i+.45)/ND, 4);
  const pad = (w, d, x, z, ry = 0, c = '#5A6785') => { const o = add(new T.BoxGeometry(w, .03, d), M(c), x, .02, z, S, false); o.rotation.y = ry; };

  // ---------- trucks ----------
  const wheel = new T.CylinderGeometry(.15, .15, .12, 18).rotateX(Math.PI/2);
  function truck(color, stripe, p = S) { const g = new T.Group(); p.add(g);
    const w = (x, z) => add(wheel, M('#1C2436'), x, .15, z, g);
    // trailer
    box(2.15, .92, .72, '#FBFCFF', -.55, .34, 0, g, .04); box(2.16, .16, .73, stripe, -.55, .52, 0, g, .02);
    box(2.0, .08, .5, '#2A3450', -.55, .25, 0, g, .02);
    // cab
    box(.62, .6, .68, color, .98, .22, 0, g, .09); box(.42, .42, .64, color, .9, .74, 0, g, .1); box(.5, .3, .6, color, 1.32, .22, 0, g, .09);
    box(.05, .22, .54, '#18223B', 1.12, .84, 0, g, .02); box(.2, .2, .66, '#18223B', .95, .84, 0, g, .02);
    box(.05, .08, .1, G('#FFE9B0', 2.2), 1.58, .3, .2, g, .02); box(.05, .08, .1, G('#FFE9B0', 2.2), 1.58, .3, -.2, g, .02);
    box(.03, .07, .1, G('#FF3B30', 1.6), -1.63, .3, .26, g, .01); box(.03, .07, .1, G('#FF3B30', 1.6), -1.63, .3, -.26, g, .01);
    for (const z of [.3, -.3]) { w(1.28, z); w(.72, z); w(-1.05, z); w(-1.38, z); }
    return g; }
  const movers = [ { g: truck(COL.driver, COL.driver), u: .19, v: .0105, off: .36 }, { g: truck('#0F6BFF', '#0F6BFF'), u: .72, v: .0105, off: .36 } ];
  const car = c => { const g = new T.Group(); S.add(g); box(.86, .22, .44, c, 0, .12, 0, g, .09); box(.46, .2, .38, '#1E2943', -.04, .32, 0, g, .08); box(.4,.04,.36,c,-.04,.5,0,g,.02);
    for (const x of [.27,-.27]) for (const z of [.2,-.2]) { const o = add(wheel, M('#1C2436'), x, .1, z, g); o.scale.set(.66,.66,.8); }
    box(.03,.06,.09,G('#FFE9B0',2),.43,.2,.13,g,.01); box(.03,.06,.09,G('#FFE9B0',2),.43,.2,-.13,g,.01); return g; };
  movers.push({ g: car('#E5484D'), u: .45, v: -.014, off: -.36 }, { g: car('#F7C948'), u: .93, v: -.014, off: -.36 }, { g: car('#EAF1FC'), u: .52, v: .0105, off: .36 });

  // ---------- 1 the yard ----------
  { const g = lift('dispatch', grp(-8.2, -5.4, .06)); pad(9.2, 3.5, -8.1, -3.9, .06);
    box(6.6, 1.75, 2.5, '#DCE6F8', 0, 0, -.3, g, .06); box(6.8, .16, 2.7, snowM, 0, 1.74, -.3, g, .07); box(6.62, .3, 2.52, COL.dispatch, 0, 1.36, -.3, g, .03);
    for (let i = 0; i < 5; i++) { const x = -2.55 + i*1.12; box(.82, .9, .06, i === 3 ? G('#FFD48A', 1.5) : M('#8FA3C8'), x, .16, .96, g, .02); box(.96, .1, .14, '#263352', x, 1.08, 1.0, g, .02);
      add(new T.SphereGeometry(.05, 10, 8), G('#FFE1A6', 2.4), x, 1.27, 1.06, g, false); }
    // office with the board on the wall
    box(1.7, 2.5, 1.9, '#F5F8FF', 4.1, 0, 0, g, .06); box(1.86, .14, 2.06, snowM, 4.1, 2.48, 0, g, .06);
    for (let r = 0; r < 2; r++) for (let c = 0; c < 2; c++) box(.56, .56, .05, G('#FFD99A', 1.7), 3.76 + c*.68, .55 + r*1.0, .95, g, .02);
    const bt = tex(512, 288, (x, w, h) => { x.fillStyle = '#0B1F44'; x.fillRect(0,0,w,h); x.fillStyle = '#fff'; x.font = '700 34px Overpass, Arial'; x.fillText('Loads today', 26, 52);
      [['#2048','Erie','#4D94FF'],['#2047','Toledo','#35C78A'],['#2046','Buffalo','#F5B93E'],['#2045','Akron','#35C78A']].forEach((r,i) => { const y = 104+i*46; x.fillStyle='#C9D8F5'; x.font='500 28px Overpass, Arial'; x.fillText(r[0],26,y); x.fillText(r[1],160,y); x.fillStyle=r[2]; x.beginPath(); x.roundRect(340,y-24,140,30,8); x.fill(); }); });
    const bm = new T.MeshBasicMaterial({ map: bt }); 
    box(2.3, 1.36, .08, '#1A2747', .4, 2.05, .9, g, .03); const sc = new T.Mesh(new T.PlaneGeometry(2.16, 1.22), bm); sc.position.set(.4, 2.73, .95); g.add(sc);
    for (const x of [-.4, 1.2]) cyl(.04, .04, .4, '#26324F', x, 1.8, .86, g, 8);
    [[-2.55,'#0F6BFF'],[-1.43,'#35507F'],[-.31,'#0F6BFF']].forEach(([x, c]) => { const t = truck(c, c, g); t.rotation.y = -Math.PI/2; t.position.set(x, 0, 2.75); t.scale.setScalar(.8); });
    const L = new T.PointLight('#FFD08A', 0, 9, 1.6); L.position.set(.5, 1.4, 2.2); g.add(L); glow.push([L, 9]); }

  // ---------- 2 the station ----------
  { const g = lift('station', grp(3.4, 7.3, .05)); pad(7.4, 3.9, 3.4, 6.7, .05);
    const under = G('#FFF3D0', 2.4);
    for (const x of [-1.5, 1.5]) { cyl(.09, .09, 1.75, '#E9EFFB', x, 0, 0, g, 12); box(.9, .1, .5, '#C4CFE6', x, .02, 0, g, .04);
      for (const s of [-.24, .24]) { box(.26, .78, .24, '#F6F8FF', x + s, .1, 0, g, .04); box(.2, .2, .26, G('#9BE7C4', 1.2), x + s, .56, 0, g, .02); box(.27, .1, .25, COL.station, x + s, .84, 0, g, .02); } }
    box(4.6, .34, 2.1, '#FFFFFF', 0, 1.75, 0, g, .06); box(4.66, .14, 2.16, G(COL.station, 1.5), 0, 1.85, 0, g, .04).material.color.set(COL.station);
    box(4.5, .1, 2.0, snowM, 0, 2.07, 0, g, .05);
    for (const x of [-1.6, -.5, .5, 1.6]) for (const z of [-.5, .5]) box(.42, .03, .3, under, x, 1.735, z, g, .01);
    const st = lift('station', grp(8.35, 7.0, -.42)); box(2.9, 1.35, 1.7, '#FFFFFF', 0, 0, 0, st, .06); box(3.02, .13, 1.82, snowM, 0, 1.34, 0, st, .05); box(2.92, .26, 1.72, COL.station, 0, 1.04, 0, st, .03);
    box(2.0, .74, .05, G('#FFE2A3', 1.9), -.3, .2, .85, st, .02); box(.5, .84, .06, G('#CDE4FF', 1.3), 1.02, .04, .85, st, .02); st.position.set(8.2, 0, 7.1); st.rotation.y = -.62;
    cyl(.07, .07, 2.6, '#8E9BB8', -3.3, 0, 1.2, g, 10);
    const pt = tex(256, 320, (x) => { x.fillStyle = '#FFF'; x.fillRect(0,0,256,320); x.fillStyle = '#E8A200'; x.fillRect(0,0,256,92); x.fillStyle = '#1A2747'; x.font='800 46px Overpass, Arial'; x.textAlign='center'; x.fillText('Store 3',128,62); x.font='700 40px Overpass, Arial'; x.fillText('Open',128,160); x.fillText('24 hours',128,212); x.fillStyle='#35C78A'; x.beginPath(); x.arc(128,266,18,0,7); x.fill(); });
    box(1.14, 1.4, .16, '#26324F', -3.3, 2.3, 1.2, g, .05); const pm = new T.Mesh(new T.PlaneGeometry(1.04, 1.3), new T.MeshBasicMaterial({ map: pt })); pm.position.set(-3.3, 3.0, 1.29); g.add(pm);
    const c1 = car('#0F6BFF'); g.add(c1); c1.position.set(-1.5, 0, .72); const c2 = car('#E5484D'); g.add(c2); c2.position.set(1.4, 0, -.72); c2.rotation.y = Math.PI;
    const L = new T.PointLight('#FFE3A8', 0, 11, 1.5); L.position.set(0, 1.5, 0); g.add(L); glow.push([L, 16]); }

  // ---------- 3 the studio ----------
  { const g = lift('websites', grp(4.4, -8.0, -.04)); 
    box(4.2, 2.0, 2.2, '#FFF1E8', 0, 0, 0, g, .06); box(4.36, .14, 2.36, snowM, 0, 1.98, 0, g, .06);
    for (let i = 0; i < 4; i++) { box(.82, 1.36, .05, G('#FFC79A', 1.3), -1.42 + i*.95, .3, 1.1, g, .02); }
    box(.62, 1.2, .08, COL.websites, 1.62, .02, 2.2 - 1.09, g, .03);
    const wt = tex(960, 540, (x, w, h) => { x.fillStyle='#FFF8F2'; x.fillRect(0,0,w,h); x.fillStyle='#E5484D'; x.fillRect(0,0,w,74); x.fillStyle='#fff'; x.font='800 38px Overpass, Arial'; x.fillText('Maple & Oak',36,51); x.font='600 26px Overpass, Arial'; x.fillText('Menu',640,49); x.fillText('Order',750,49); x.fillText('Find us',850,49);
      x.fillStyle='#3A1717'; x.font='800 74px Overpass, Arial'; x.fillText('Soup is on.',44,200); x.font='500 32px Overpass, Arial'; x.fillText('Order by 11, pick up at noon.',46,256);
      x.fillStyle='#E5484D'; x.beginPath(); x.roundRect(44,300,230,74,14); x.fill(); x.fillStyle='#fff'; x.font='700 32px Overpass, Arial'; x.fillText('Start order',80,348);
      x.fillStyle='#F3C9A8'; x.beginPath(); x.arc(740,330,168,0,7); x.fill(); x.fillStyle='#fff'; x.beginPath(); x.arc(740,330,138,0,7); x.fill(); x.fillStyle='#E07B39'; x.beginPath(); x.arc(740,330,112,0,7); x.fill(); x.fillStyle='#5C8A3A'; for (let i=0;i<9;i++){ x.beginPath(); x.ellipse(740+Math.cos(i*2.4)*60*(i/9+.3),330+Math.sin(i*2.4)*60*(i/9+.3),13,6,i,0,7); x.fill(); } });
    for (const x of [-1.5, 1.5]) cyl(.06, .06, .5, '#7A4A46', x, 2.05, -.1, g, 8);
    box(4.5, 2.6, .16, '#8C2F33', 0, 2.42, -.05, g, .05); const b = new T.Mesh(new T.PlaneGeometry(4.3, 2.42), new T.MeshBasicMaterial({ map: wt })); b.position.set(0, 3.72, .04); g.add(b);
    pad(1.4, 3.0, 5.9, -5.8, -.04, '#C7B8BC'); }

  // ---------- 4 the lighthouse ----------
  let beam;
  { const g = lift('replies', grp(14.2, -1.6));
    for (let i = 0; i < 9; i++) { const a = i*.7, r = 1.35 + rnd()*.4; const k = add(new T.DodecahedronGeometry(.4 + rnd()*.35, 0), M('#6F7C9C'), Math.cos(a)*r, .06, Math.sin(a)*r, g); k.rotation.set(rnd()*3, rnd()*3, 0); }
    cyl(1.3, 1.6, .4, snowM, 0, 0, 0, g, 28);
    const n = 5; for (let i = 0; i < n; i++) { const r0 = .84 - i*.085, r1 = .84 - (i+1)*.085; add(new T.CylinderGeometry(r1, r0, .82, 32), M(i % 2 ? COL.replies : '#FFFFFF'), 0, .4 + .41 + i*.82, 0, g); }
    cyl(.66, .56, .12, '#2A2350', 0, 4.5, 0, g, 28); cyl(.34, .34, .56, G('#FFE7A0', 3), 0, 4.62, 0, g, 20);
    for (let i = 0; i < 8; i++) cyl(.018, .018, .56, '#2A2350', Math.cos(i*.785)*.4, 4.62, Math.sin(i*.785)*.4, g, 6);
    add(new T.ConeGeometry(.56, .5, 28), M('#5A34C0'), 0, 5.42, 0, g); add(new T.SphereGeometry(.07, 10, 8), M('#FFD166'), 0, 5.72, 0, g);
    box(.34, .62, .1, '#2A2350', 0, .42, .84, g, .03); for (const y of [1.7, 2.7, 3.6]) box(.16, .26, .1, G('#FFE0A0', 1.8), 0, y, .74 - y*.075, g, .02);
    const h = box(1.5, .8, 1.1, '#FBF6FF', -1.75, .1, 1.1, g, .05); h.rotation.y = .3; const roof = add(new T.ConeGeometry(1.12, .6, 4), snowM, -1.75, 1.18, 1.1, g); roof.rotation.y = .3 + Math.PI/4; roof.scale.set(1.05,1,.82);
    const wi = box(.4, .34, .05, G('#FFD27F', 1.9), -1.6, .34, 1.66, g, .02); wi.rotation.y = .3;
    beam = new T.Group(); beam.position.set(0, 4.9, 0); g.add(beam);
    const bm = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { k: { value: 0 } },
      vertexShader: 'varying float u; void main(){ u = uv.y; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying float u; uniform float k; void main(){ gl_FragColor = vec4(1.,.88,.6, pow(u,1.7)*.42*k); }' });
    for (const s of [0, Math.PI]) { const c = new T.ConeGeometry(1.5, 15, 28, 1, true); c.translate(0, -7.5, 0); c.rotateZ(Math.PI/2); c.rotateY(s); beam.add(new T.Mesh(c, bm)); }
    glow.push([{ set emissiveIntensity(v) { bm.uniforms.k.value = Math.max(0, v - .1); } }, 1]);
    const L = new T.PointLight('#FFD79A', 0, 9, 1.5); L.position.set(-1.4, 1.2, 2.4); g.add(L); glow.push([L, 7]); }

  // ---------- 5 the harbour ----------
  let hook, ship;
  { const g = lift('sourcing', grp(-9.9, 7.4, -.42));
    box(6.4, .5, 3.0, '#8E9AB4', 0, -.42, 0, g, .05); box(6.2, .06, 2.8, '#B9C5DC', 0, .06, 0, g, .02);
    const cc = ['#0B8F88','#E5484D','#F2B134','#0F6BFF','#F26A1B','#DCE6F8'];
    [[-2.3,0,-.7,0],[-2.3,1,-.7,2],[-.95,0,-.7,1],[-.95,1,-.7,0],[-.95,2,-.7,4],[.4,0,-.7,3],[-2.3,0,.02,4],[-.95,0,.02,5]].forEach(([x,l,z,c]) => { box(1.26, .52, .56, cc[c], x, .12 + l*.53, z, g, .03);
      for (let i = 0; i < 5; i++) box(.03, .42, .58, new T.Color(cc[c]).multiplyScalar(.86).getStyle ? '#' + new T.Color(cc[c]).multiplyScalar(.8).getHexString() : cc[c], x - .46 + i*.23, .17 + l*.53, z, g, .01); });
    // crane
    const k = '#0B8F88'; for (const x of [1.35, 2.65]) for (const z of [-.75, .95]) box(.14, 2.9, .14, k, x, .1, z, g, .03);
    for (const x of [1.35, 2.65]) { box(.12, .12, 1.8, k, x, 1.5, .1, g, .03); box(.14, .16, 6.0, k, x, 2.95, 1.6, g, .03); }
    for (const z of [-1.3, .1, 1.5, 2.9, 4.4]) box(1.4, .1, .1, k, 2.0, 2.99, z, g, .02);
    box(.6, .44, .6, '#F7FBFF', 2.0, 2.5, .5, g, .06);
    hook = new T.Group(); hook.position.set(2.0, 0, 2.9); g.add(hook); box(1.2, .5, .54, '#F2B134', 0, 1.0, 0, hook, .03); for (const x of [-.4, .4]) box(.025, 1.4, .025, '#26324F', x, 1.5, 0, hook, .005);
    // ship
    ship = new T.Group(); ship.position.set(.3, -1.42, 3.5); g.add(ship);
    const hull = new T.Shape(); hull.moveTo(-3.6,-.85); hull.lineTo(2.5,-.85); hull.quadraticCurveTo(3.7,-.6,4.3,0); hull.quadraticCurveTo(3.7,.6,2.5,.85); hull.lineTo(-3.6,.85); hull.closePath();
    const he = (d, y, c, s = 1) => { const q = new T.ExtrudeGeometry(hull, { depth: d, bevelEnabled: false, curveSegments: 10 }); q.rotateX(-Math.PI/2); const o = add(q, M(c), 0, y, 0, ship); o.scale.set(s, 1, s); };
    he(.34, -.1, '#C6453F', .97); he(.72, .24, '#17324A'); he(.05, .97, '#F4F8FF', .985);
    box(1.0, 1.3, 1.3, '#FFFFFF', -2.75, 1.0, 0, ship, .06); box(1.04, .22, 1.34, G('#FFE0A0', 1.4), -2.75, 1.9, 0, ship, .02); box(1.2, .1, 1.5, snowM, -2.75, 2.3, 0, ship, .04); cyl(.16, .18, .55, COL.sourcing, -2.95, 2.35, 0, ship, 16);
    for (let x = 0; x < 3; x++) for (let z = 0; z < 2; z++) for (let l = 0; l < (x === 2 ? 1 : 2); l++) box(1.2, .5, .56, cc[(x*2+z+l*3) % 6], -1.35 + x*1.3, 1.02 + l*.52, -.33 + z*.64, ship, .03); }

  const stacks = [];
  // ---------- pines, poles, a few houses ----------
  { const spots = []; const bad = [[-8.2,-4.6,5.6],[3.4,7.0,4.4],[8.2,7.1,2.2],[4.4,-8,2.9],[14.2,-1.2,3],[-9.9,7.4,4.2],[5.8,-5.6,1.6],[17,3.4,3.6],[11,6.2,0],[14.6,1.6,2.6],[6.4,-3.4,1.4]];
    let guard = 0; const sh = (x, z) => { const a = Math.atan2(-z/12.2, x/17.6), w = 1 + .045*Math.sin(a*3+1) + .035*Math.sin(a*5+2.2); return Math.hypot(x/17.6, z/12.2) / w; };
    const rp = Array.from({ length: 120 }, (_, i) => road.getPointAt(i/120));
    while (spots.length < 120 && guard++ < 5000) { const x = -17 + rnd()*34, z = -12 + rnd()*24; if (sh(x, z) > .93) continue; if (bad.some(b => Math.hypot(x-b[0], z-b[1]) < b[2])) continue; if (rp.some(p => Math.hypot(x-p.x, z-p.z) < 1.7)) continue;
      const cluster = Math.sin(x*.55+1)*Math.cos(z*.6) ; if (cluster < -.15 && rnd() > .16) continue; if (spots.some(s => Math.hypot(x-s[0], z-s[1]) < .62)) continue; spots.push([x, z, .62 + rnd()*.75]); }
    const d = new T.Object3D(); const parts = [[new T.CylinderGeometry(.07,.09,.3,7), M('#6B4B3E'), .15, 1],[new T.ConeGeometry(.5,.8,9), M('#2F6B5E'), .62, 1],[new T.ConeGeometry(.4,.7,9), M('#37786A'), 1.02, 1],[new T.ConeGeometry(.28,.6,9), snowM, 1.4, 1]];
    parts.forEach(([geo, m, y]) => { const im = new T.InstancedMesh(geo, m, spots.length); im.castShadow = im.receiveShadow = true; spots.forEach(([x, z, s], i) => { d.position.set(x, y*s, z); d.scale.setScalar(s); d.rotation.y = i; d.updateMatrix(); im.setMatrixAt(i, d.matrix); }); im.computeBoundingSphere(); S.add(im); });
    const house = (x, z, ry, c) => { const g = grp(x, z, ry); stacks.push(g.localToWorld(new T.Vector3(.3, 1.45, -.2))); box(1.1, .72, .9, c, 0, 0, 0, g, .04); const rs = new T.Shape(); rs.moveTo(-.68,0); rs.lineTo(.68,0); rs.lineTo(0,.6); rs.closePath(); const r = add(new T.ExtrudeGeometry(rs, { depth: 1.06, bevelEnabled: false }), snowM, 0, .7, -.53, g); box(.22, .28, .04, G('#FFD48A', 1.9), -.24, .26, .45, g, .01); box(.24, .46, .04, '#26324F', .22, 0, .45, g, .01); box(.16, .5, .16, '#8E5A50', .3, .95, -.2, g, .02); };
    [[-1.4,.9,.3,'#E98B7B'],[1.0,.2,-.25,'#8FB4E8'],[3.4,1.0,.2,'#F1C56B'],[6.4,-.6,-.4,'#9CCBB6']].forEach(h => house(...h));
    // wires along the road
    const poles = []; for (let i = 0; i < 9; i++) { const u = .1 + i*.055, p = road.getPointAt(u), t = road.getTangentAt(u); const x = p.x - (-t.z)*-1.25*-1, z = p.z - 1.25; cyl(.035, .045, 1.7, '#6B5A55', p.x, 0, z, S, 7); box(.06, .05, .5, '#6B5A55', p.x, 1.5, z, S, .01); poles.push([p.x, 1.56, z]); }
    const wm = new T.LineBasicMaterial({ color: '#44506C' }); for (let i = 1; i < poles.length; i++) for (const o of [-.2, .2]) { const a = poles[i-1], b = poles[i], pts = []; for (let k = 0; k <= 10; k++) { const t = k/10; pts.push(new T.Vector3(a[0]+(b[0]-a[0])*t, 1.56 - Math.sin(t*Math.PI)*.14, a[2]+(b[2]-a[2])*t+o)); } S.add(new T.Line(new T.BufferGeometry().setFromPoints(pts), wm)); }
  }

  // chimney smoke
  const PUFF = 6, smokeM = new T.MeshStandardMaterial({ color: '#fff', transparent: true, opacity: .42, roughness: 1, depthWrite: false });
  const smoke = new T.InstancedMesh(new T.IcosahedronGeometry(.17, 1), smokeM, stacks.length*PUFF); smoke.frustumCulled = false; S.add(smoke);
  const sd = new T.Object3D();
  const puff = time => { stacks.forEach((p, i) => { for (let j = 0; j < PUFF; j++) { const a = ((time*.13 + j/PUFF + i*.31) % 1); sd.position.set(p.x + a*a*.9 + Math.sin(a*7 + i)*.06, p.y + a*1.9, p.z - a*.2); sd.scale.setScalar(Math.sin(Math.min(1, a*1.15)*Math.PI)*(.55 + a*.9) + .001); sd.updateMatrix(); smoke.setMatrixAt(i*PUFF + j, sd.matrix); } }); smoke.instanceMatrix.needsUpdate = true; };
  // gulls over the harbour and the lighthouse
  const wing = s => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([0,0,-.09, 0,0,.1, .34*s,.03,.02, .34*s,.03,.02, 0,0,.1, .62*s,-.02,.13], 3)); g.computeVertexNormals(); return g; };
  const gm = new T.MeshStandardMaterial({ color: '#fff', roughness: .9, side: T.DoubleSide }), wl = wing(-1), wr = wing(1);
  const gulls = [[-11,6.5,7.5,4.2,0],[-11,7.1,7.5,3.4,2.2],[-9.6,6.0,8.4,5,4.1],[13.6,7.2,-1.6,3.3,1],[13.6,7.8,-1.6,2.6,3.8]].map(([x,y,z,r0,o]) => { const g = new T.Group(), a = new T.Mesh(wl, gm), b = new T.Mesh(wr, gm); a.castShadow = b.castShadow = true; g.add(a, b); S.add(g); return { g, a, b, x, y, z, r0, o }; });

  // snow in the air
  const SN = 420, sp = new Float32Array(SN*3); for (let i = 0; i < SN; i++) { sp[i*3] = (rnd()-.5)*46; sp[i*3+1] = rnd()*17; sp[i*3+2] = (rnd()-.5)*36; }
  const sg = new T.BufferGeometry(); sg.setAttribute('position', new T.BufferAttribute(sp, 3));
  const dot = tex(32, 32, x => { const g = x.createRadialGradient(16,16,0,16,16,16); g.addColorStop(0,'#fff'); g.addColorStop(.5,'rgba(255,255,255,.8)'); g.addColorStop(1,'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0,0,32,32); });
  const flakes = new T.Points(sg, new T.PointsMaterial({ map: dot, size: .13, transparent: true, opacity: .9, depthWrite: false })); S.add(flakes);

  // ---------- state ----------
  const C = {}; for (const k in THEMES) { const t = THEMES[k]; C[k] = { ...t, top: new T.Color(t.top), hor: new T.Color(t.hor), sun: new T.Color(t.sun), hs: new T.Color(t.hs), hg: new T.Color(t.hg), water: new T.Color(t.water), snow: new T.Color(t.snow), sp: new T.Vector3(...t.sp) }; }
  const clone = t => ({ ...t, top: t.top.clone(), hor: t.hor.clone(), sun: t.sun.clone(), hs: t.hs.clone(), hg: t.hg.clone(), water: t.water.clone(), snow: t.snow.clone(), sp: t.sp.clone() });
  let cur = clone(C.all), from = cur, place = 'all', hot = '', frame = 0, slow = 0, dpr = 2, k = 1, spin = 0, spinV = 0, drag = null, W = 1, H = 1;
  const pose = { p: new T.Vector3(), t: new T.Vector3(), fov: 33, ox: 0, oy: 0 }, p0 = { p: new T.Vector3(), t: new T.Vector3(), fov: 33, ox: 0, oy: 0 };
  const narrow = () => W < 820;
  function goal(id, out) { const v = VIEWS[id]; const n = narrow(), wide = n ? 1 : Math.min(1.5, Math.max(1, 1.52/(W/H)));
    if (id === 'driver') { const g = movers[0].g; const f = new T.Vector3(1,0,0).applyQuaternion(g.quaternion), s = new T.Vector3(0,0,1).applyQuaternion(g.quaternion);
      out.p.copy(g.position).addScaledVector(f, 4.0).addScaledVector(s, 3.1).add(new T.Vector3(0, 2.5, 0)); out.t.copy(g.position).add(new T.Vector3(0, .7, 0)); }
    else { out.p.set(...v.p); out.t.set(...v.t); }
    if (id === 'all') { const a = (n ? -.86 : Math.atan2(v.p[0], v.p[2])) + spin, r = Math.hypot(v.p[0], v.p[2]) * (n ? 1.62 : wide); out.p.set(Math.sin(a)*r, v.p[1]*(n ? 2.5 : wide), Math.cos(a)*r); }
    else if (spin && id !== 'driver') { const d = out.p.clone().sub(out.t).applyAxisAngle(new T.Vector3(0,1,0), spin); out.p.copy(out.t).add(d); }
    if (n && id !== 'all') { const d = out.p.clone().sub(out.t).multiplyScalar(id === 'driver' ? 1.75 : id === 'websites' ? 2 : 1.5); out.p.copy(out.t).add(d); }
    out.fov = v.fov * (n && id !== 'all' ? 1.12 : 1);
    // where the subject sits on screen, leaving room for the words
    out.ox = n ? 0 : id === 'all' ? 0 : .17; out.oy = n ? (id === 'all' ? .135 : id === 'websites' ? -.2 : -.255) : id === 'all' ? .205 : .02;
    return out; }
  const g1 = { p: new T.Vector3(), t: new T.Vector3(), fov: 33, ox: 0, oy: 0 };
  goal('all', pose);

  function paint() { sky.material.uniforms.a.value.copy(cur.top); sky.material.uniforms.b.value.copy(cur.hor); S.fog.color.copy(cur.hor);
    sun.color.copy(cur.sun); sun.intensity = cur.si; sun.position.copy(cur.sp); hemi.color.copy(cur.hs); hemi.groundColor.copy(cur.hg); hemi.intensity = cur.hi; waterM.color.copy(cur.water); snowM.color.copy(cur.snow);
    for (const [m, q] of glow) m.isLight ? (m.intensity = cur.night*q) : (m.emissiveIntensity = Math.max(cur.night, .1)*q*.62); }
  const mix = (a, b, t) => { for (const c of ['top','hor','sun','hs','hg','water','snow']) cur[c].copy(a[c]).lerp(b[c], t); cur.sp.copy(a.sp).lerp(b.sp, t); for (const c of ['si','hi','night']) cur[c] = a[c] + (b[c]-a[c])*t; };

  function size() { const r = canvas.parentElement.getBoundingClientRect(); W = Math.max(1, canvas.parentElement.clientWidth || r.width); H = Math.max(1, canvas.parentElement.clientHeight || r.height);
    R.setPixelRatio(Math.min(devicePixelRatio || 1, narrow() ? 1.75 : 2, dpr)); R.setSize(W, H, false); cam.aspect = W/H; for (const id in L) L[id].w = 0; if (still) draw(0); }
  const v3 = new T.Vector3(), L = {};
  function place_(m) { const u = ((m.u % 1) + 1) % 1, p = road.getPointAt(u), t = road.getTangentAt(u), dir = m.v < 0 ? -1 : 1; m.g.position.set(p.x - t.z*m.off, .035, p.z + t.x*m.off); m.g.rotation.y = Math.atan2(-t.z*dir, t.x*dir); }
  function draw(dt, time = 0) {
    for (const m of movers) { m.u += m.v*dt; place_(m); }
    beam.rotation.y = time*.55 + .6; ship.position.y = -1.42 + Math.sin(time*.9)*.035; ship.rotation.z = Math.sin(time*.7)*.006; hook.position.y = Math.sin(time*.5)*.28; hook.position.z = 2.5 + Math.sin(time*.23)*.95; uT.value = time; if ((smoke.visible = place === 'all')) puff(time);
    for (const b of gulls) { const a = time*.42 + b.o; b.g.position.set(b.x + Math.cos(a)*b.r0, b.y + Math.sin(a*1.7)*.3, b.z + Math.sin(a)*b.r0*.7); b.g.rotation.set(0, -a, -.28); const f = Math.sin(time*7 + b.o)*(.18 + .3*Math.max(0, Math.sin(time*.6 + b.o))); b.a.rotation.z = -f - .12; b.b.rotation.z = f + .12; }
    for (const id in lifts) { const l = lifts[id]; l.v += ((hot === id && place === 'all' ? 1 : 0) - l.v)*(dt ? 1 - Math.exp(-dt*11) : 1); for (const g of l.g) g.scale.setScalar(1 + l.v*.09); }
    { const s = 1 + (hot === 'driver' && place === 'all' ? .22 : 0); movers[0].g.scale.setScalar(movers[0].g.scale.x + (s - movers[0].g.scale.x)*(dt ? 1 - Math.exp(-dt*11) : 1)); }
    R.shadowMap.autoUpdate = false; if (!dt || k < 1 || frame++ % 2 === 0) R.shadowMap.needsUpdate = true;
    for (const [f, o] of floes) f.position.y = -1.36 + Math.sin(time*.8 + o)*.025;
    if (dt) { for (let i = 0; i < SN; i++) { sp[i*3+1] -= dt*(.5 + (i%7)*.07); sp[i*3] += Math.sin(time*.6 + i)*dt*.18; if (sp[i*3+1] < -1.3) sp[i*3+1] = 17; } sg.attributes.position.needsUpdate = true; }
    if (!drag) { spin += spinV*dt; spinV *= Math.exp(-dt*3); }
    goal(place, g1);
    if (k < 1) { k = Math.min(1, k + dt/1.7); const e = ease(k); mix(from, C[place], e); pose.p.copy(p0.p).lerp(g1.p, e); pose.p.y += Math.sin(e*Math.PI)*1.6; pose.t.copy(p0.t).lerp(g1.t, e); for (const c of ['fov','ox','oy']) pose[c] = p0[c] + (g1[c]-p0[c])*e; paint(); }
    else { pose.p.copy(g1.p); pose.t.copy(g1.t); pose.fov = g1.fov; pose.ox = g1.ox; pose.oy = g1.oy; }
    cam.position.copy(pose.p); { const d = Math.max(46, pose.p.length()*.95); S.fog.near = d; S.fog.far = d + 78; } cam.fov = pose.fov; cam.lookAt(pose.t); cam.setViewOffset(W, H, -W*pose.ox, -H*pose.oy, W, H); cam.updateMatrixWorld();
    R.render(S, cam);
    if (place === 'all' || k < 1) tags(dt);
  }
  // signs: follow their place, stay on screen, never cover each other (the moving truck gives way)
  function tags(dt) {
    for (const id in labels) { const el = labels[id], q = L[id] ||= { dy: 0 }; if (!q.w) { q.w = el.offsetWidth; q.h = el.offsetHeight; }
      if (id === 'driver') { v3.copy(movers[0].g.position); v3.y += 1.5; } else v3.set(...VIEWS[id].tag); v3.project(cam);
      q.x = Math.min(W - q.w/2 - 10, Math.max(q.w/2 + 10, (v3.x+1)/2*W)); q.y = (1-v3.y)/2*H; }
    const d = L.driver; if (d) { let up = 0, down = 0; for (let n = 0; n < 4; n++) for (const id in L) { if (id === 'driver') continue; const o = L[id], gx = (o.w + d.w)/2 + 8, near = Math.abs(o.x - d.x) < gx; if (!near) continue;
        if (d.y - up > o.y - o.h - 8 && d.y - up - d.h < o.y + 8) up = d.y - (o.y - o.h - 8); if (d.y + down > o.y - o.h - 8 && d.y + down - d.h < o.y + 8) down = o.y + 8 + d.h - d.y; }
      const want = up <= down*1.8 ? -up : down; d.dy += (want - d.dy)*(dt ? 1 - Math.exp(-dt*5) : 1); }
    for (const id in labels) { const q = L[id], el = labels[id]; if (el.style.left !== '0px') { el.style.left = '0px'; el.style.top = '0px'; } el.style.transform = `translate(${q.x.toFixed(1)}px,${(q.y + q.dy).toFixed(1)}px) translate(-50%,-100%)`; }
  }
  let raf = 0, last = 0, seen = true, t0 = 0;
  const loop = n => { raf = requestAnimationFrame(loop); const dt = Math.min(.05, (n - last)/1000 || 0);
    // far too slow (under ~10 frames a second for a while): hold the scene still, signs keep working
    if (last && n - last > 100 && n - last < 2000) { if (++bad > 14) { still = true; run(); return; } } else if (bad) bad -= .5; if (last && n - last < 400) { slow += ((n - last) - slow)*.04; if (slow > 27 && dpr > 1 && ++late > 50) { dpr = dpr > 1.5 ? 1.25 : 1; late = 0; slow = 16; size(); } } last = n; t0 += dt; draw(dt, t0); };
  let late = 0, bad = 0;
  const run = () => { cancelAnimationFrame(raf); raf = 0; if (seen && !still) { last = performance.now(); raf = requestAnimationFrame(loop); } else draw(0, t0); };
  const ro = new ResizeObserver(size); ro.observe(canvas.parentElement);
  const io = new IntersectionObserver(e => { seen = e[0].isIntersecting; run(); }); io.observe(canvas);
  const onMq = () => { still = mq.matches; run(); }; mq.addEventListener('change', onMq);
  const down = e => { drag = { x: e.clientX, s: spin, l: e.clientX, t: performance.now() }; canvas.style.cursor = 'grabbing'; };
  const move = e => { if (!drag) return; const n = performance.now(); spinV = -(e.clientX - drag.l)/Math.max(8, n - drag.t)*3.2; drag.l = e.clientX; drag.t = n; spin = drag.s - (e.clientX - drag.x)*.0042; if (still) draw(0, t0); };
  const up = () => { if (drag && still) spinV = 0; drag = null; canvas.style.cursor = 'grab'; };
  canvas.style.cursor = 'grab'; canvas.style.touchAction = 'pan-y';
  canvas.addEventListener('pointerdown', down); addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  for (const id in labels) { const e = labels[id]; e.addEventListener('pointerenter', () => { hot = id; if (still) draw(0, t0); }); e.addEventListener('pointerleave', () => { hot = ''; if (still) draw(0, t0); }); e.addEventListener('focus', () => { hot = id; }); e.addEventListener('blur', () => { hot = ''; }); }
  paint(); size(); movers.forEach(place_); draw(0); run(); onReady && onReady();
  return {
    go(id) { if (!VIEWS[id] || id === place) return; p0.p.copy(pose.p); p0.t.copy(pose.t); p0.fov = pose.fov; p0.ox = pose.ox; p0.oy = pose.oy; from = clone(cur); place = id; spin = 0; spinV = 0; k = 0; if (still) { k = 1; mix(from, C[id], 1); paint(); draw(0, t0); } },
    destroy() { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); mq.removeEventListener('change', onMq); removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); R.dispose(); },
  };
}
