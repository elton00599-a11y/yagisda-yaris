// 3D baxış səhifəsi: fırlat, yaxınlaşdır, üstündə işarə çək, koordinatları kopyala
import * as THREE from 'three'; import { OrbitControls } from 'three/addons/controls/OrbitControls.js'; import { setupRenderer, addLights, buildVillage, SKY } from './scene.js'; import { createWalk } from './walk.js';
const $ = i => document.getElementById(i), view = $('view'), V = (x, y, z) => new THREE.Vector3(x, y, z), HEX = { red: 0xd8322c, blue: 0x1f6fd6 }, AD = { red: 'qırmızı', blue: 'göy' }, KEY = 'kis-isareler';
function start(saved) {
  let R; try { R = new THREE.WebGLRenderer({ antialias: true }); } catch { $('msg').textContent = 'Bu brauzer 3D göstərə bilmir. Başqa brauzerdə açın.'; return; }
  const touch = matchMedia('(pointer:coarse)').matches, HI = Math.min(devicePixelRatio, touch ? 1.75 : 2), LO = Math.min(HI, 1);
  setupRenderer(R); view.prepend(R.domElement); const S = new THREE.Scene(), light = addLights(S, Math.min(touch ? 2048 : 4096, R.capabilities.maxTextureSize)); S.fog = new THREE.Fog(SKY, 500, 3300);
  const cam = new THREE.PerspectiveCamera(55, 1, .5, 5000), ctl = new OrbitControls(cam, R.domElement), W = buildVillage(), P = W.loopPoint, [ca, cb] = W.map.climb, end = W.map.wall.end; S.add(W.group);
  ctl.maxPolarAngle = 2.7; ctl.minDistance = 2; ctl.maxDistance = 1300; ctl.zoomToCursor = true; ctl.screenSpacePanning = false; light(V(0, 100, 0), 330); R.shadowMap.autoUpdate = false; R.shadowMap.needsUpdate = true;
  const ink = new THREE.Group(); S.add(ink);
  // yalnız dəyişiklik olanda çəkilir; hərəkətdə aşağı, dayananda tam keyfiyyət
  let walk = null, mode = null, queued = false, idle = 0, ratio = 0; const setR = r => { if (r !== ratio) { ratio = r; R.setPixelRatio(r); } };
  const draw = () => { queued = false; cam.near = walk?.state.on ? .25 : Math.max(.4, Math.min(8, cam.position.distanceTo(ctl.target) * .02)); cam.updateProjectionMatrix(); R.render(S, cam); }, ask = () => { if (!queued) { queued = true; requestAnimationFrame(draw); } };
  const moved = () => { setR(LO); ask(); clearTimeout(idle); idle = setTimeout(() => { setR(HI); ask(); }, 220); }; ctl.addEventListener('change', moved);
  // çəkəndə xəritə sürüşür (Google Maps kimi); "Fırlat" basılıdırsa çəkmək modeli fırladır
  let turning = false, drag = false, tx = 0, tz = 0; const hgt = (x, z) => Math.max(Math.abs(x), Math.abs(z)) < 318 ? W.ground.surface(x, -z) : W.ground.raw(x, -z);
  const setTurn = on => { turning = on; ctl.mouseButtons = { LEFT: on ? null : THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: null }; ctl.touches = { ONE: on ? null : THREE.TOUCH.PAN, TWO: on ? THREE.TOUCH.DOLLY_PAN : THREE.TOUCH.DOLLY_ROTATE }; $('turn').setAttribute('aria-pressed', on); }; setTurn(false); $('turn').onclick = () => setTurn(!turning);
  ctl.addEventListener('start', () => { drag = true; tx = ctl.target.x; tz = ctl.target.z; }); ctl.addEventListener('end', () => { drag = false; });
  ctl.addEventListener('change', () => {                     // yamacda sürüşəndə kamera torpağın hündürlüyünü izləsin, altına girməsin
    const t = ctl.target, c = cam.position; if (!ctl.enabled) return;
    if (drag && (t.x !== tx || t.z !== tz)) { const ex = Math.min(900, Math.max(-900, t.x)) - t.x, ez = Math.min(900, Math.max(-900, t.z)) - t.z; t.x += ex; c.x += ex; t.z += ez; c.z += ez; const d = hgt(t.x, t.z) - hgt(tx, tz); t.y += d; c.y += d; tx = t.x; tz = t.z; }
    const low = hgt(c.x, c.z) + 1.6 - c.y; if (low > 0) c.y += low;
  });
  const size = () => { const w = view.clientWidth, h = view.clientHeight; if (!w || !h) return; R.setSize(w, h, false); cam.aspect = w / h; cam.fov = w < h ? 68 : 55; cam.updateProjectionMatrix(); ask(); }; setR(HI); const ro = new ResizeObserver(size); ro.observe(view);
  // gəzintidə uzaq evlərin xırda detalları (pəncərə, məhəccər) çəkilmir ki, telefonda axıcı olsun
  const fine = []; W.group.traverse(o => { if (o.isInstancedMesh && /_(plain|glass|brick|wood)_fix$/.test(o.name)) fine.push({ o, m: o.instanceMatrix.array.slice(), n: o.count }); }); let lodAt = null;
  function lod(far) {
    const c = cam.position; if (far && lodAt && lodAt.distanceTo(c) < 12) return; lodAt = far ? c.clone() : null;
    for (const f of fine) { const a = f.o.instanceMatrix.array; let k = 0; for (let i = 0; i < f.n; i++) { const j = i * 16; if (!far || Math.hypot(f.m[j + 12] - c.x, f.m[j + 13] - c.y, f.m[j + 14] - c.z) < far) a.set(f.m.subarray(j, j + 16), 16 * k++); } f.o.count = k; f.o.visible = k > 0; f.o.instanceMatrix.needsUpdate = true; }
  }
  walk = createWalk({ cam, el: R.domElement, village: W, view, stick: $('stick'), knob: $('knob'), up: $('up'), down: $('down'), drawing: () => mode, onFrame: () => { setR(touch ? LO : HI); lod(150 + walk.state.h * 2); draw(); } });
  function setWalk(on) {
    if (on === walk.state.on) return; $('walk').setAttribute('aria-pressed', on); $('walk').textContent = on ? 'Gəzintidən çıx' : 'Sərbəst gəz'; $('pad').hidden = !on; view.classList.toggle('w', on);
    if (on) { ctl.enabled = false; const near = cam.position.distanceTo(ctl.target) < 14; walk.start(near ? cam.position : ctl.target); tip('Dairə ilə yeriyin, ekranı sürüşdürüb ətrafa baxın.'); }
    else { walk.stop(); lod(0); tip(''); ctl.target.copy(cam.position).addScaledVector(cam.getWorldDirection(V(0, 0, 0)), 10); ctl.enabled = !mode; ctl.update(); moved(); }
  }
  let tipT = 0; const tip = t => { $('hint').textContent = t; clearTimeout(tipT); if (t) tipT = setTimeout(() => { if (!mode) $('hint').textContent = ''; }, 5000); }; $('walk').onclick = () => setWalk(!walk.state.on);
  const go = (p, t) => { setWalk(false);  cam.position.copy(p); ctl.target.copy(t); ctl.update(); moved(); }, ride = k => { const p = P(k), t = P(k + 8); p.y += 3; t.y += 1.6; go(p, t); }, shop = (...a) => W.shop.localToWorld(V(...a));
  const PLACES = [['Ümumi', () => go(V(-190, 230, 470), V(40, 85, -20))], ['Yolayrıcı', () => go(V(75, 40, 228), V(4, 22, 128))], ['Mağaza', () => go(shop(7, 4.2, 14), shop(0, 2.9, 1.5))], ['Aşağı küçə', () => go(V(-25, 16, 178), V(-62, 9, 192))], ['Boz darvaza', () => go(V(-71, 12.4, 197.2), V(-79.8, 11, 208))], ['Keçid', () => go(V(-59.5, 11.6, 196.8), V(-66, 10.6, 192.6))], ['Boru və divar', () => { $('ride').value = 0; ride(ca - 1); }], ['Sola dönmə', () => { $('ride').value = end - 16 - ca; ride(end - 16); }], ['Yandan', () => go(V(-170, 120, 120), V(20, 110, -20))]];
  PLACES.forEach(([n, f]) => { const b = document.createElement('button'); b.textContent = n; b.onclick = f; $('places').append(b); });
  $('ride').max = P.n ?? W.map.loop.pts.length - 1; $('ride').oninput = e => ride(ca - 1 + +e.target.value);
  // ---- işarələr
  let marks = Array.isArray(saved) ? saved : [], path = null;
  const label = (n, hex) => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.fillStyle = '#' + hex.toString(16).padStart(6, '0'); x.beginPath(); x.arc(32, 32, 29, 0, 7); x.fill(); x.lineWidth = 5; x.strokeStyle = '#fff'; x.stroke(); x.fillStyle = '#fff'; x.font = 'bold 34px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(n, 32, 34); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, sizeAttenuation: false, depthTest: false, toneMapped: false, fog: false })); s.scale.setScalar(.06); s.renderOrder = 10; return s; };
  // işarələr səhifənin bazasında da saxlanılır ki, kopyalamadan oxunsun; hər cihazın öz sənədi var
  let db = null, last = null, busy = false, sent = marks.length > 0; const say = t => { $('sync').textContent = t; };
  let dev = null; try { dev = localStorage.getItem(KEY + '-cihaz'); } catch { } if (!dev) { dev = 'c' + Math.random().toString(36).slice(2, 12); try { localStorage.setItem(KEY + '-cihaz', dev); } catch { } }
  async function save() {
    if (!db || busy || (!marks.length && !sent)) return; const j = JSON.stringify(marks); if (j === last) return; busy = true; let ok = true;
    try { await db.doc('marks/' + dev).set({ json: j, text: marks.length ? text() : '', count: marks.length, at: Date.now() }); last = j; sent = true; say(marks.length ? `${marks.length} işarə yadda saxlanıldı.` : 'İşarələr silindi.'); } catch { ok = false; say('Yadda saxlanılmadı. "İşarələri kopyala" düyməsindən istifadə edin.'); }
    busy = false; if (ok && JSON.stringify(marks) !== last) save();
  }
  async function connect() {
    try { db = await window.claude?.use?.('db') ?? null; } catch { } if (!db) { if (marks.length) say('İşarələr yalnız bu cihazdadır. Göndərmək üçün kopyalayın.'); return; }
    if (marks.length) return save();
    try { const s = await db.collection('marks').get(), d = s.docs.map(x => x.data()).filter(x => x.count > 0).sort((a, b) => b.at - a.at)[0]; if (d && !marks.length && !sent) { const m = JSON.parse(d.json); if (Array.isArray(m)) { marks = m; redraw(); } } } catch { }
  }
  function redraw() {
    ink.traverse(o => { o.geometry?.dispose?.(); o.material?.map?.dispose(); o.material?.dispose?.(); }); ink.clear();
    marks.forEach((m, i) => { const p = m.p.map(a => V(...a)); if (p.length > 1) { const c = new THREE.CatmullRomCurve3(p), t = new THREE.Mesh(new THREE.TubeGeometry(c, p.length * 4, m.r, 6), new THREE.MeshBasicMaterial({ color: HEX[m.c], depthTest: false, transparent: true, opacity: .85, toneMapped: false, fog: false })); t.renderOrder = 9; ink.add(t); } const s = label(i + 1, HEX[m.c]); s.position.copy(p[0]); ink.add(s); });
    for (const i of ['undo', 'clear', 'copy']) $(i).disabled = !marks.length; $('out').hidden = true; try { localStorage.setItem(KEY, JSON.stringify(marks)); } catch { } window.claude?.hot?.snapshot(() => ({ marks })); save(); ask();
  }
  // ekrandakı nöqtələr -> modeldəki yerlər: dərinlik bir dəfə çəkilib oxunur
  const dm = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
  function pick(pts) {
    const w = 512, h = Math.max(1, Math.round(w / cam.aspect)), T = new THREE.WebGLRenderTarget(w, h), bg = S.background, B = new Uint8Array(w * h * 4); ink.visible = false; S.background = null; S.overrideMaterial = dm; R.setClearColor(0xffffff, 1); R.setRenderTarget(T); R.clear(); R.render(S, cam); R.readRenderTargetPixels(T, 0, 0, w, h, B); R.setRenderTarget(null); S.overrideMaterial = null; S.background = bg; ink.visible = true; T.dispose();
    return pts.map(([u, v]) => { const i = (Math.min(h - 1, Math.floor((1 - v) * h)) * w + Math.min(w - 1, Math.floor(u * w))) * 4, d = (B[i] + B[i + 1] / 256 + B[i + 2] / 65536) / 256; return d > .9999 && B[i] > 254 && B[i + 1] > 250 ? null : V(u * 2 - 1, 1 - v * 2, d * 2 - 1).unproject(cam); }).filter(Boolean);
  }
  const setMode = c => { mode = mode === c ? null : c; ctl.enabled = !mode && !walk.state.on; clearTimeout(tipT); for (const k in HEX) $(k).setAttribute('aria-pressed', mode === k); $('hint').textContent = mode ? 'Toxunun: nöqtə. Sürüşdürün: xətt. Bitirmək üçün düyməni yenidən basın.' : ''; };
  $('red').onclick = () => setMode('red'); $('blue').onclick = () => setMode('blue'); $('undo').onclick = () => { marks.pop(); redraw(); }; $('clear').onclick = () => { marks = []; redraw(); };
  // sağ düymə (və ya "Fırlat"): kamera yerində qalır, yalnız baxış dönür; mənzərə siçanın altında qalır, ona görə yavaşdır
  let turn = null; const hit = e => pick([uv(e)])[0], reach = e => { const h = hit(e); if (!h) return; const f = cam.getWorldDirection(V(0, 0, 0)), d = Math.min(900, Math.max(3, h.sub(cam.position).dot(f))); ctl.target.copy(cam.position).addScaledVector(f, d); };
  view.addEventListener('pointerdown', e => {                // sürüşmə və yaxınlaşma siçanın altındakı yerin məsafəsinə görə
    if (e.target !== R.domElement || walk.state.on || mode) return; if (!e.isPrimary) { turn = null; return; }
    if (e.button === 2 || (turning && e.button === 0)) { turn = { id: e.pointerId, x: e.clientX, y: e.clientY }; R.domElement.setPointerCapture(e.pointerId); } else if (e.button === 0) reach(e);
  }, true);
  let wt = 0; view.addEventListener('wheel', e => { if (e.target !== R.domElement || walk.state.on || mode || e.timeStamp - wt < 250) return; wt = e.timeStamp; reach(e); }, { capture: true, passive: true });
  view.addEventListener('pointermove', e => {
    if (turn?.id !== e.pointerId) return; const k = cam.fov / view.clientHeight * Math.PI / 180, a = new THREE.Euler().setFromQuaternion(cam.quaternion, 'YXZ'), d = cam.position.distanceTo(ctl.target);
    a.y += (e.clientX - turn.x) * k; a.x = Math.min(1.1, Math.max(-1.5, a.x + (e.clientY - turn.y) * k)); a.z = 0; turn.x = e.clientX; turn.y = e.clientY; cam.quaternion.setFromEuler(a); ctl.target.copy(cam.position).addScaledVector(cam.getWorldDirection(V(0, 0, 0)), d); ctl.update(); moved();
  });
  for (const k of ['pointerup', 'pointercancel']) view.addEventListener(k, e => { if (turn?.id === e.pointerId) turn = null; });
  const el = R.domElement, uv = e => { const r = el.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; };
  const trace = () => { const w = view.clientWidth, h = view.clientHeight; $('ink').innerHTML = path ? `<polyline points="${path.map(p => p[0] * w + ',' + p[1] * h).join(' ')}" fill="none" stroke="${mode === 'red' ? '#d8322c' : '#1f6fd6'}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>` : ''; };
  el.addEventListener('pointerdown', e => { if (!mode || !e.isPrimary) return; el.setPointerCapture(e.pointerId); path = [uv(e)]; });
  el.addEventListener('pointermove', e => { if (!path || !e.isPrimary) return; path.push(uv(e)); trace(); });
  const done = e => {
    if (!path || !e.isPrimary) return; const w = view.clientWidth, h = view.clientHeight, L = [0]; for (let i = 1; i < path.length; i++) L.push(L[i - 1] + Math.hypot((path[i][0] - path[i - 1][0]) * w, (path[i][1] - path[i - 1][1]) * h));
    const len = L.at(-1), n = len < 12 ? 0 : Math.min(24, Math.max(2, Math.round(len / 18))), q = n ? Array.from({ length: n + 1 }, (_, i) => path[L.findIndex(v => v >= len * i / n - 1e-6)]) : [path[0]], p = e.type === 'pointercancel' ? [] : pick(q); path = null; trace();
    if (!p.length) return ask(); marks.push({ c: mode, r: +Math.max(.12, cam.position.distanceTo(p[0]) * .006).toFixed(2), p: p.map(v => v.toArray().map(a => +a.toFixed(1))) }); redraw();
  };
  el.addEventListener('pointerup', done); el.addEventListener('pointercancel', done);
  const text = () => 'Kiş 3D işarələri (şərq, şimal, hündürlük; metr)\n' + marks.map((m, i) => { const s = Math.ceil(m.p.length / 10), p = m.p.filter((_, k) => k % s === 0 || k === m.p.length - 1); return `${i + 1}. ${AD[m.c]} ${p.length > 1 ? 'xətt' : 'nöqtə'}: ` + p.map(a => `(${a[0]}, ${-a[2]}, ${a[1]})`).join(' '); }).join('\n');
  $('copy').onclick = async () => { const b = $('copy'); try { await navigator.clipboard.writeText(text()); b.textContent = 'Kopyalandı'; setTimeout(() => b.textContent = 'İşarələri kopyala', 1800); } catch { const o = $('out'); o.hidden = false; o.value = text(); o.focus(); o.select(); } };
  size(); PLACES[0][1](); redraw(); connect(); tip(touch ? 'Bir barmaq: xəritəni sürüşdürür. İki barmaq: yaxınlaşdırır və fırladır.' : 'Sol düymə ilə çəkin: sürüşür. Sağ düymə ilə çəkin: olduğunuz yerdə dönürsünüz. Təkər: yaxınlaşdırır.'); requestAnimationFrame(() => requestAnimationFrame(() => { $('msg').textContent = ''; window.READY = { triangles: R.info.render.triangles }; })); window.KIS = { cam, pick, ground: W.ground, text, walk, info: R.info, ctl, hgt };
}
const boot = d => setTimeout(() => { let m = d?.marks; if (!m) try { m = JSON.parse(localStorage.getItem(KEY)); } catch { } start(m); }, 60);
window.claude?.hot?.ready ? window.claude.hot.ready(boot) : boot(window.claude?.hot?.data);
