// Sərbəst gəzinti: joystik/WASD ilə hərəkət, sürüşdürərək baxış, evlərdən və divarlardan keçməmək
import * as THREE from 'three'; import { leftPath } from './landmarks.js';
const EYE = 1.7, LIM = 306;
export function createWalk({ cam, el, village, view, stick, knob, up, down, onFrame, drawing }) {
  const g = village.ground, map = village.map, sp = g.shop, seg = [];
  const L = leftPath(map, g, map.wall.offset, 0); for (let i = 1; i < L.length; i++) if (!L[i].open && !L[i - 1].open) seg.push([L[i - 1].x, L[i - 1].n, L[i].x, L[i].n]);
  for (const w of map.walls) for (let i = 1; i < w.pts.length; i++) seg.push([...w.pts[i - 1], ...w.pts[i]]);
  const local = (b, x, n) => { const dx = x - b.x, dy = n - b.y; return [dx * b.c + dy * b.s, -dx * b.s + dy * b.c]; };
  function blocked(x, n) {
    if (Math.abs(x) > LIM || Math.abs(n) > LIM) return true;
    for (const b of g.pads) { const [u, v] = local(b, x, n); if (b.shop ? Math.abs(u) < 5.3 && v > -1.7 && v < 6.2 : Math.abs(u) < b.w / 2 && Math.abs(v) < b.d / 2) return true; }
    for (const [a, b, c, d] of seg) { const X = c - a, Y = d - b, t = Math.min(1, Math.max(0, ((x - a) * X + (n - b) * Y) / (X * X + Y * Y || 1))); if (Math.hypot(a + X * t - x, b + Y * t - n) < .65) return true; }
    return false;
  }
  function floor(x, n) {
    const [u, v] = local(sp, x, n); if (Math.abs(u) < 5.5 && v > -5.2 && v < 6) return sp.h + .12;
    let y = g.surface(x, n), m = 9, z = 0; for (const [k, o] of g.nearRoads(x, n)) { const d = o.d - g.roads[k].width / 2; if (d < m) { m = d; z = o.z; } }
    return m <= 0 ? z : m < 1.6 ? Math.max(y, z + (y - z) * m / 1.6) : y;
  }
  const S = { on: false, x: 0, n: 0, y: 0, h: 0, yaw: 0, pitch: 0 }, key = {}, J = { x: 0, y: 0 }; let last = 0, look = null, joy = null, lift = 0;
  const aim = () => cam.quaternion.setFromEuler(new THREE.Euler(S.pitch, S.yaw, 0, 'YXZ'));
  function tick(t) {
    if (!S.on) return; const dt = Math.min(.08, (t - last) / 1000 || 0); last = t;
    const fx = J.x + (key.KeyD || key.ArrowRight ? 1 : 0) - (key.KeyA || key.ArrowLeft ? 1 : 0), fy = J.y + (key.KeyW || key.ArrowUp ? 1 : 0) - (key.KeyS || key.ArrowDown ? 1 : 0), m = Math.hypot(fx, fy);
    S.h = Math.min(180, Math.max(0, S.h + (lift + (key.KeyE || key.Space ? 1 : 0) - (key.KeyQ ? 1 : 0)) * dt * (6 + S.h * .5)));
    if (m > .05) {
      const v = Math.min(1, m) * (key.ShiftLeft ? 14 : 8) * (1 + S.h / 22) * dt / m, s = Math.sin(S.yaw), c = Math.cos(S.yaw), dx = (fx * c - fy * s) * v, dn = (fx * s + fy * c) * v, free = S.h > 14, k = Math.ceil(Math.hypot(dx, dn) / .4);
      const lim = a => Math.min(LIM - 1, Math.max(1 - LIM, a));
      for (let i = 0; i < k; i++) { const x = lim(S.x + dx / k), n = lim(S.n + dn / k); if (free || !blocked(x, S.n)) S.x = x; if (free || !blocked(S.x, n)) S.n = n; }
    }
    if (S.h < 14 && blocked(S.x, S.n)) S.h = Math.max(S.h, 14.01);                             // evin üstünə enmək olmaz
    const y = floor(S.x, S.n) + EYE + S.h; S.y += (y - S.y) * Math.min(1, dt * 12); cam.position.set(S.x, S.y, -S.n); aim(); onFrame(); requestAnimationFrame(tick);
  }
  const place = r => { const a = stick.getBoundingClientRect(); let x = (r.clientX - a.left - a.width / 2) / (a.width / 2), y = (r.clientY - a.top - a.height / 2) / (a.height / 2); const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; } J.x = x; J.y = -y; knob.style.transform = `translate(${x * 34}px,${y * 34}px)`; }, drop = () => { joy = null; J.x = J.y = 0; knob.style.transform = ''; };
  stick.addEventListener('pointerdown', e => { joy = e.pointerId; stick.setPointerCapture(joy); place(e); e.preventDefault(); }); stick.addEventListener('pointermove', e => { if (e.pointerId === joy) place(e); }); for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) stick.addEventListener(k, e => { if (e.pointerId === joy) drop(); });
  for (const [b, v] of [[up, 1], [down, -1]]) { b.addEventListener('pointerdown', e => { lift = v; b.setPointerCapture(e.pointerId); }); for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(k, () => { lift = 0; }); b.addEventListener('keydown', e => { if (e.code === 'Enter' || e.code === 'Space') { S.h = Math.max(0, S.h + v * 4); e.preventDefault(); e.stopPropagation(); } }); }
  el.addEventListener('pointerdown', e => { if (S.on && !drawing() && look === null) { look = { id: e.pointerId, x: e.clientX, y: e.clientY }; el.setPointerCapture(e.pointerId); } });
  el.addEventListener('pointermove', e => { if (look?.id !== e.pointerId) return; const k = cam.fov / view.clientHeight * Math.PI / 180 * 1.35; S.yaw += (e.clientX - look.x) * k; S.pitch = Math.min(1.45, Math.max(-1.45, S.pitch + (e.clientY - look.y) * k)); look.x = e.clientX; look.y = e.clientY; });
  for (const k of ['pointerup', 'pointercancel']) el.addEventListener(k, e => { if (look?.id === e.pointerId) look = null; });
  addEventListener('keydown', e => { if (!S.on || /INPUT|TEXTAREA|BUTTON/.test(e.target.tagName) && e.code === 'Space' || /INPUT|TEXTAREA/.test(e.target.tagName) || e.ctrlKey || e.metaKey) return; key[e.code] = true; if (/Arrow|Space/.test(e.code)) e.preventDefault(); }); addEventListener('keyup', e => { key[e.code] = false; }); addEventListener('blur', () => { for (const k in key) key[k] = false; drop(); lift = 0; });
  return {
    state: S, blocked, floor,
    start(from) {                                            // baxılan yerə ən yaxın yol nöqtəsindən, yol boyu baxaraq başla
      const L = g.roads[0], N = L.pts.length, f = cam.getWorldDirection(new THREE.Vector3()); let d = 1e9, k = 0; L.pts.forEach((p, i) => { const q = Math.hypot(p[0] - from.x, p[1] + from.z); if (q < d) { d = q; k = i; } });
      const [x, n] = L.pts[k], a = L.pts[(k + 5) % N], c = L.pts[(k + N - 5) % N], fwd = (a[0] - x) * f.x - (a[1] - n) * f.z >= (c[0] - x) * f.x - (c[1] - n) * f.z, t = fwd ? a : c;
      S.yaw = Math.atan2(-(t[0] - x), t[1] - n); S.pitch = Math.atan2(floor(...t) - floor(x, n), Math.hypot(t[0] - x, t[1] - n)) * .8; S.x = x; S.n = n; S.h = 0; S.y = floor(x, n) + EYE; S.on = true; last = performance.now(); requestAnimationFrame(tick);
    },
    stop() { S.on = false; look = null; drop(); lift = 0; for (const k in key) key[k] = false; },
  };
}
