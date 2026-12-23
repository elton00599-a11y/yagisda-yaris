// İstifadəçinin təsvir etdiyi yerlər: yolun solu boyu ev divarı, önündə nazik boru və ikimərtəbəli mağaza
import * as THREE from 'three'; import { Builder, win, walls, roofHip, gutter, ac, sides, instanceHouses } from './houses.js'; import { rng } from './rng.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), WHITE = 0xf4f5f3, STEEL = 0xa9b1b5;

// ---------------- boru
export function leftPath(map, g, offset, r) {
  const L = g.roads[0], n = L.pts.length, a = map.climb[0], N = map.wall.end, out = [];
  for (let i = a; i < N; i++) {
    const p = L.pts[i], q = L.pts[(i + n - 1) % n], s = L.pts[(i + 1) % n], l = Math.hypot(s[0] - q[0], s[1] - q[1]);
    const x = p[0] - (s[1] - q[1]) / l * offset, y = p[1] + (s[0] - q[0]) / l * offset; let up = false, road = -1;
    for (const [k, o] of g.nearRoads(x, y)) if (k && o.d < g.roads[k].width / 2 + r + .9) { up = true; if (g.roads[k].pts.length > 45) road = k; } // uzun yol: açıq keçid; dalan: darvaza
    out.push({ x, n: y, z: L.z[i], up, open: road >= 0 });
  }
  while (out[0].up) out.shift(); while (out.at(-1).up) out.pop();
  return out;
}
export function buildPipe(map, g, mat) {
  const r = map.pipe.r, P = leftPath(map, g, map.pipe.offset, r), LOW = 1.25, HIGH = 5.2, G = new THREE.Group(); G.name = 'boru';
  const K = [V(P[0].x, P[0].z - 1.5, -P[0].n)]; const at = (p, h) => V(p.x, p.z + h, -p.n);
  P.forEach((p, i) => { const u = i && P[i - 1].up; if (p.up && !u) { K.push(at(P[i - 1], HIGH)); } K.push(at(p, p.up ? HIGH : LOW)); if (p.up && !P[i + 1].up) K.push(at(P[i + 1], HIGH)); });
  K.push(at(P.at(-1), -1.5));
  const pts = [];                                            // iti küncləri dirsək kimi yuvarlaqlaşdır
  K.forEach((c, i) => {
    if (!i || i === K.length - 1) return pts.push(c); const a = K[i - 1].clone().sub(c), b = K[i + 1].clone().sub(c), la = a.length(), lb = b.length();
    if (a.angleTo(b) > 2.6) return pts.push(c); const q = Math.min(.45, la * .45, lb * .45); a.setLength(q); b.setLength(q);
    for (let t = 0; t <= 6; t++) { const s = t / 6; pts.push(c.clone().addScaledVector(a, (1 - s) ** 2).addScaledVector(b, s * s)); }
  });
  const pos = [], nor = [], col = [], idx = [], C = new THREE.Color(), R = 10;
  const T = pts.map((p, i) => pts[Math.min(pts.length - 1, i + 1)].clone().sub(pts[Math.max(0, i - 1)]).normalize());
  let u = V(1, 0, 0).cross(T[0]).normalize(); const F = T.map((t, i) => { if (i) u.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(T[i - 1], t)); return u.clone().addScaledVector(t, -u.dot(t)).normalize(); });
  const ring = (c, t, f, rad, hex) => { const w = t.clone().cross(f), s = pos.length / 3; C.set(hex); for (let k = 0; k <= R; k++) { const q = k / R * 2 * Math.PI, d = f.clone().multiplyScalar(Math.cos(q)).addScaledVector(w, Math.sin(q)); pos.push(c.x + d.x * rad, c.y + d.y * rad, c.z + d.z * rad); nor.push(d.x, d.y, d.z); col.push(C.r, C.g, C.b); } return s; };
  const join = (a, b) => { for (let k = 0; k < R; k++) idx.push(a + k, a + k + 1, b + k, a + k + 1, b + k + 1, b + k); };
  let pr = null, run = 0; pts.forEach((p, i) => { const s = ring(p, T[i], F[i], r, STEEL); if (pr !== null) join(pr, s); pr = s; });
  const b = new Builder();
  for (let i = 1; i < pts.length; i++) {
    run += pts[i].distanceTo(pts[i - 1]); if (run < 6) continue; run = 0;                   // flans birləşmələri
    for (const o of [0]) { const c = pts[i].clone().addScaledVector(T[i], o), e = c.clone().addScaledVector(T[i], .07), q = [ring(c, T[i], F[i], r, 0x6f787c), ring(c, T[i], F[i], r + .045, 0x6f787c), ring(e, T[i], F[i], r + .045, 0x6f787c), ring(e, T[i], F[i], r, 0x6f787c)]; join(q[0], q[1]); join(q[1], q[2]); join(q[2], q[3]); }
  }
  P.forEach((p, i) => {                                      // nazik dəmir dayaqlar
    if (p.up || i % 3 !== 1) return; b.box('plain', p.x, p.z - 1, -p.n, .07, 1 + LOW - r, .07, 0x6f787c, 'fix', 'tb'); b.box('plain', p.x, p.z + LOW - r - .05, -p.n, .2, .06, .2, 0x6f787c);
  });
  const geo = new THREE.BufferGeometry(); for (const [k, a] of [['position', pos], ['normal', nor], ['color', col]]) geo.setAttribute(k, new THREE.Float32BufferAttribute(a, 3)); geo.setIndex(idx);
  const m = new THREE.Mesh(geo, new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 40, specular: 0x55595c, side: THREE.DoubleSide })); m.name = 'boru_xetti'; m.castShadow = m.receiveShadow = true; G.add(m); G.add(...meshes(b, { plain: mat })); return G;
}
function meshes(b, mats) {
  return Object.entries(b.g).map(([k, o]) => { const g = new THREE.BufferGeometry(); for (const [n, a, s] of [['position', o.p, 3], ['normal', o.n, 3], ['uv', o.uv, 2], ['color', o.c, 3]]) g.setAttribute(n, new THREE.Float32BufferAttribute(a, s)); const m = new THREE.Mesh(g, mats[k.split('|')[0]]); m.castShadow = m.receiveShadow = true; return m; });
}
// ---------------- divar: yol boyu düzülmüş evlərin küçəyə baxan üzü; yoxuşla pillə-pillə qalxır
// istifadəçi divarı: nöqtələr map.json-dadır, hündürlük yanındakı yoldan götürülür
function userPath(w, g) {
  const m = w.pts[w.pts.length >> 1], own = [...g.nearRoads(...m)].sort((a, b) => a[1].d - b[1].d)[0][0];
  return w.pts.map(([x, n]) => ({ x, n, z: g.nearRoads(x, n).get(own).z, up: false }));
}
// hər divarın arxasındakı ev üçün darvaza yeri (nöqtə indeksi)
function gateSpots(P, pads, gap) {
  const L = [0]; for (let i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(P[i].x - P[i - 1].x, P[i].n - P[i - 1].n)); const out = [];
  pads.filter(b => !b.shop).map(b => { let d = 99, k = 0; P.forEach((p, i) => { const q = Math.hypot(p.x - b.x, p.n - b.y); if (q < d) { d = q; k = i; } }); const a = P[Math.max(0, k - 1)], c = P[Math.min(P.length - 1, k + 1)], left = (c.x - a.x) * (b.y - P[k].n) - (c.n - a.n) * (b.x - P[k].x) > 0; return { d, k, left }; })
    .filter(o => o.left && o.d < 18).sort((a, b) => a.d - b.d).forEach(o => { const k = Math.min(P.length - 3, Math.max(1, o.k)); if (out.every(i => Math.abs(L[i] - L[k]) >= gap)) out.push(k); });
  return out;
}
const LEAF = [0x3f6250, 0x4d6470, 0x7a3b32, 0x5a4a3a];
// dəmir darvaza: iki tay, kərpic dirəklər, metal günlük. Lokal +z yola tərəf
function gate(b, w, h, col, canopy) {
  for (const s of [-1, 1]) {
    b.box('metal', s * w / 4, .08, .02, w / 2 - .04, h - .08, .09, col); for (const y of [.2, h * .5, h - .22]) b.box('plain', s * w / 4, y, .09, w / 2 - .1, .08, .06, 0x2f3437);
    b.box('brick', s * (w / 2 + .24), -3, 0, .48, h + 3.3, .62, 0xb8674a, 'fix', 'b'); b.box('plain', s * (w / 2 + .24), h + .3, 0, .6, .1, .74, 0xcfc8ba); b.box('plain', s * .14, h * .46, .1, .05, .3, .06, 0xc9a24a);
  }
  b.box('stone', 0, -3, .06, w, 3.06, .66, 0xc9c2b4); if (canopy) { b.box('wood', 0, h + .02, .3, w + .1, .1, .9, 0x8a5a34); b.box('metal', 0, h + .12, .36, w + .3, .07, 1.15, 0x8a9197); }
}
const placeGate = (b, P, nr, k, w, h, col, canopy) => { const y = Math.max(P[k].z, (P[k].z + P[Math.min(P.length - 1, k + 1)].z) / 2); b.at(P[k].x + nr[k][0] * .3, y - .05, -(P[k].n + nr[k][1] * .3), Math.atan2(nr[k][0], -nr[k][1]), () => gate(b, w, h, col, canopy)); };
// alçaq hasar: daş hörgü, örtük, dirəklər; yolun mailliyi ilə gedir
export function buildLowWall(P, pads, mats) {
  const b = new Builder(), G = new THREE.Group(), nr = normals(P), at = (i, d, y) => V(P[i].x + nr[i][0] * d, P[i].z + y, -(P[i].n + nr[i][1] * d)), H = 1.7, gates = gateSpots(P, pads, 14);
  for (let i = 0; i < P.length - 1; i++) {
    b.poly('stone', [at(i, .2, -3), at(i + 1, .2, -3), at(i + 1, .2, H), at(i, .2, H)], 0xe2d8c6); b.poly('stone', [at(i + 1, -.2, -9), at(i, -.2, -9), at(i, -.2, H), at(i + 1, -.2, H)], 0xe2d8c6);
    b.poly('plain', [at(i, .3, H), at(i + 1, .3, H), at(i + 1, .3, H + .12), at(i, .3, H + .12)], 0xb9b2a4); b.poly('plain', [at(i + 1, -.3, H), at(i, -.3, H), at(i, -.3, H + .12), at(i + 1, -.3, H + .12)], 0xb9b2a4); b.poly('plain', [at(i, .3, H + .12), at(i + 1, .3, H + .12), at(i + 1, -.3, H + .12), at(i, -.3, H + .12)], 0xcfc8ba);
  }
  P.forEach((p, i) => { if ((i % 3 && i !== P.length - 1) || gates.some(k => Math.abs(k - i) < 2)) return; b.at(p.x, p.z, -p.n, Math.atan2(nr[i][0], -nr[i][1]), () => { b.box('brick', 0, -3, 0, .5, 3 + H + .2, .54, 0xb8674a, 'fix', 'b'); b.box('plain', 0, H + .2, 0, .64, .1, .68, 0xcfc8ba); }); });
  gates.forEach((k, j) => placeGate(b, P, nr, k, 2.8, 2.15, LEAF[j % 4], false)); G.add(...meshes(b, mats)); G.userData = { gates: gates.length }; return G;
}
export function buildUserWalls(map, g, mats) {
  const G = new THREE.Group(); G.name = 'isarelenmis_divarlar'; G.userData = {};
  for (const w of map.walls) {
    const P = userPath(w, g); let m;
    if (w.iron) {                                            // divarın bir hissəsi köhnə dəmir darvazadır
      const near = q => P.reduce((b, p, i) => Math.hypot(p.x - q[0], p.n - q[1]) < Math.hypot(P[b].x - q[0], P[b].n - q[1]) ? i : b, 0), a = near(w.iron.from), c = near(w.iron.to), spots = gateSpots(P, g.pads, 11);
      m = new THREE.Group(); m.add(buildWall(map, g, mats, P.slice(0, a + 1), w.id * 7, spots.filter(k => k < a - 1)), buildWall(map, g, mats, P.slice(c), w.id * 7 + 2, spots.filter(k => k > c + 1).map(k => k - c)), buildIron(P.slice(a, c + 1), w.iron, mats)); m.userData = { iron: m.children[2].userData, gates: m.children[0].userData.gates + m.children[1].userData.gates };
    } else m = w.kind === 'tall' ? buildWall(map, g, mats, P, w.id * 7) : buildLowWall(P, g.pads, mats); m.name = 'divar_' + w.id; G.userData[w.id] = m.userData; G.add(m); }
  return G;
}
// köhnə dəmir darvaza: profil vərəqlər müxtəlif hündürlükdə, üstü nizamsız yola əyilib, sağ tərəf daha əyridir
function buildIron(P, spec, mats) {
  const b = new Builder(), G = new THREE.Group(), rand = rng(77), L = [0]; for (let i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(P[i].x - P[i - 1].x, P[i].n - P[i - 1].n)); const T = L.at(-1), R = (a, c) => a + rand() * (c - a);
  const at = s => { s = Math.min(T, Math.max(0, s)); let i = 1; while (i < L.length - 1 && L[i] < s) i++; const t = (s - L[i - 1]) / (L[i] - L[i - 1]), p = P[i - 1], q = P[i], m = (a, c) => a + (c - a) * t, a = at0(s - .8), c = at0(s + .8), l = Math.hypot(c[0] - a[0], c[1] - a[1]); return { x: m(p.x, q.x), n: m(p.n, q.n), z: m(p.z, q.z), r: [(c[1] - a[1]) / l, -(c[0] - a[0]) / l] }; };
  function at0(s) { s = Math.min(T, Math.max(0, s)); let i = 1; while (i < L.length - 1 && L[i] < s) i++; const t = (s - L[i - 1]) / (L[i] - L[i - 1]); return [P[i - 1].x + (P[i].x - P[i - 1].x) * t, P[i - 1].n + (P[i].n - P[i - 1].n) * t]; }
  const find = q => { let d = 1e9, k = 0; for (let s = 0; s <= T; s += .1) { const [x, n] = at0(s), e = Math.hypot(x - q[0], n - q[1]); if (e < d) { d = e; k = s; } } return k; };
  const pt = (s, y, d) => { const p = at(s); return V(p.x + p.r[0] * d, p.z + y, -(p.n + p.r[1] * d)); }, both = (m, q, c) => { b.poly(m, q, c); b.poly(m, q.slice().reverse(), c); };
  const tilt = s => .26 * Math.max(0, (s / T - .5) * 2) ** 1.4, RUST = [0x8b5a3c, 0x9a6a48, 0x7c4a34], SHEET = [0x6f8790, 0x5f7a80, 0x7d8f86, 0x93805f, 0x8b5a3c, 0x86949b, 0x5d6f78], frame = 0x43403c;
  // bir vərəq: alt düz, yuxarısı bükülür; l/r tərəflər ayrı-ayrı əyilir
  function sheet(s0, s1, y0, h) {
    const col = SHEET[rand() * SHEET.length | 0], k = tilt((s0 + s1) / 2), kn = h * R(.62, .8), wild = rand() < .3, bend = [R(.02, .16), R(.02, .16)].map(v => v + (wild ? R(.05, .14) : 0) + k * .5), top = [h + R(-.1, .1), h + R(-.1, .1)], off = R(-.03, .03), at3 = (s, y, d) => pt(s + (y / h) * k * .5, y, d + off + k * y / h * .6);
    both('metal', [at3(s0, y0, 0), at3(s1, y0, 0), at3(s1, kn, .02), at3(s0, kn, .02)], col); both('metal', [at3(s0, kn, .02), at3(s1, kn, .02), at3(s1, top[1], bend[1]), at3(s0, top[0], bend[0])], col);
    if (rand() < .55) { const u = R(s0, s1 - .25), v = R(.2, 1.2), w = R(.15, .3); b.poly('plain', [at3(u, y0 + .02, .012), at3(u + w, y0 + .02, .012), at3(u + w * .8, y0 + v, .014), at3(u + w * .2, y0 + v * .85, .014)], RUST[rand() * 3 | 0]); } // pas ləkəsi
    if (rand() < .12) { const u = R(s0, s1), e = h + R(.15, .4); both('plain', [at3(u, h * .6, -.02), at3(u + .05, h * .6, -.02), at3(u + .05 + R(-.2, .2), e, R(.1, .4)), at3(u + R(-.2, .2), e, R(.1, .4))], RUST[rand() * 3 | 0]); } // çıxmış dəmir zolaq
  }
  const gs = find(spec.gate), ds = find(spec.door), GW = 2.35, DW = .5, holes = [[gs - GW - .2, gs + GW + .2], [ds - DW - .1, ds + DW + .1]].sort((a, c) => a[0] - c[0]);
  let s = 0; while (s < T - .05) { const h = holes.find(q => s >= q[0] - .02 && s < q[1] - .02); if (h) { s = h[1]; continue; } const nx = holes.find(q => q[0] > s), e = Math.min(T, nx ? nx[0] : T); let w = R(.75, 1.05); if (e - s - w < .45) w = e - s; sheet(s, s + w, -.5, R(2.6, 3)); s += w; }
  for (const y of [.55, 1.7]) for (let u = 0; u < T - .1; u += .9) { if (holes.some(q => u + .9 > q[0] && u < q[1])) continue; const v = Math.min(T, u + .9), d = -.1; both('plain', [pt(u, y, d + tilt(u) * y / 3 * .6), pt(v, y, d + tilt(v) * y / 3 * .6), pt(v, y + .09, d + tilt(v) * y / 3 * .6), pt(u, y + .09, d + tilt(u) * y / 3 * .6)], frame); }
  const posts = [0, T, ...holes.flat()]; for (let u = 2.4; u < T - 1; u += 2.4) if (posts.every(q => Math.abs(q - u) > 1)) posts.push(u);
  posts.forEach(u => { const k = tilt(u), a = pt(u, 0, -.08), c = pt(u + k * .4, 2.75, -.08 + k * .55); const w = .06, X = V(w, 0, 0), Z = V(0, 0, w); for (const [i, j] of [[X, Z], [Z, X.clone().negate()], [X.clone().negate(), Z.clone().negate()], [Z.clone().negate(), X]]) both('plain', [a.clone().add(i).setY(a.y - 1.2), a.clone().add(j).setY(a.y - 1.2), c.clone().add(j), c.clone().add(i)], frame); });
  const place = (s, fn) => { const p = at(s); b.at(p.x, p.z, -p.n, Math.atan2(p.r[0], -p.r[1]), fn); }, tf = (M, fn) => { b.st.push(b.m.clone()); b.m.multiply(M); fn(); b.m = b.st.pop(); };
  // böyük darvaza: sol tay düz, sağ tay sallanıb və yola tərəf bir az əyilib
  place(gs, () => { for (const q of [-1, 1]) {
    const M = new THREE.Matrix4().makeTranslation(q * GW, 0, 0); if (q > 0) M.multiply(new THREE.Matrix4().makeRotationZ(.055)).multiply(new THREE.Matrix4().makeRotationX(.05));
    tf(M, () => { const w = GW - .05, c = -q * w / 2; const col = 0x4a6a74; for (const x of [c - w / 2 + .05, c + w / 2 - .05]) b.box('plain', x, .06, 0, .09, 2.72, .08, frame); for (const y of [.08, 1.35, 2.66]) b.box('plain', c, y, 0, w, .09, .08, frame);
      for (let i = 0; i < 3; i++) { const x0 = c - w / 2 + w / 3 * i, x1 = x0 + w / 3, h0 = 2.78 + R(-.08, .16), h1 = 2.78 + R(-.08, .16), d0 = R(.05, .2), d1 = R(.05, .2); both('metal', [V(x0, -.3, .05), V(x1, -.3, .05), V(x1, 2.25, .05), V(x0, 2.25, .05)], q > 0 && i === 1 ? 0x5d7880 : col); both('metal', [V(x0, 2.25, .05), V(x1, 2.25, .05), V(x1, h1, d1), V(x0, h0, d0)], q > 0 && i === 1 ? 0x5d7880 : col); }
      for (const [x, y] of [[c - q * w / 2 + q * .14, 1.15]]) { b.box('plain', x, y, .09, .05, .34, .06, 0xb9a06a); } for (const y of [.35, 2.3]) b.box('plain', q * -.08, y, .08, .3, .07, .05, RUST[0]);
      for (const y of [.75, 2]) b.box('plain', c, y, .07, w - .1, .07, .04, 0x33464c);
    }); }
    for (const q of [-1, 1]) { b.box('plain', q * (GW + .1), -1, -.03, .2, 4.05, .2, 0x33464c); b.box('plain', q * (GW + .1), 3.05, -.03, .28, .06, .28, 0x33464c); } });
  // keçid: dar dəmir qapı, hasarla bir səviyyədə; heç nə yola çıxmır
  place(ds, () => { for (const q of [-1, 1]) b.box('plain', q * (DW + .05), -.8, -.02, .1, 3, .12, frame); b.box('plain', 0, 2.1, -.02, DW * 2 + .2, .1, .12, frame); b.box('stone', 0, -.8, -.04, DW * 2, .84, .3, 0xb9b2a4); b.box('metal', 0, .05, -.05, DW * 2 - .03, 2.03, .05, 0x3f6250); for (const y of [.2, 1.05, 1.9]) b.box('plain', 0, y, -.015, DW * 2 - .1, .07, .03, 0x2f4a3c); b.box('plain', DW - .14, 1, 0, .05, .2, .05, 0xc9a24a); both('metal', [V(-DW - .1, 2.2, -.02), V(DW + .1, 2.2, -.02), V(DW + .1, 2.95, .16), V(-DW - .1, 2.75, .07)], 0x7d8f86); });
  G.add(...meshes(b, mats)); G.userData = { length: +T.toFixed(1), gate: +gs.toFixed(1), door: +ds.toFixed(1) }; return G;
}
const normals = P => P.map((p, i) => { const a = P[Math.max(0, i - 1)], c = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(c.x - a.x, c.n - a.n); return [(c.n - a.n) / l, -(c.x - a.x) / l]; }); // yola tərəf (sağ)
export function buildWall(map, g, mats, path = null, seed = 21, spots = null) {
  const t = map.wall.t, own = !!path, P = path ?? leftPath(map, g, map.wall.offset, 0), b = new Builder(), rand = rng(seed), G = new THREE.Group(); G.name = 'ev_divari'; const gates = spots ?? (own ? gateSpots(P, g.pads, 11) : []);
  const nr = normals(P);
  const at = (i, d, y) => V(P[i].x + nr[i][0] * d, y, -(P[i].n + nr[i][1] * d));
  const KIND = [['stone', 0xe6dccb], ['plaster', 0xf1e6cf], ['stone', 0xdcd3c4], ['brick', 0xc9785a], ['plaster', 0xdfe6e0], ['stone', 0xf0dcc0]];
  let k = 0, sec = own ? seed % 5 : 0, total = 0;
  while (k < P.length - 1) {
    if (P[k].up) {                                           // yan yol: uzundursa açıq qalır, dalandırsa dəmir darvaza
      let e = k; while (e < P.length - 1 && P[e].up) e++; const s = Math.max(0, k - 1);
      if (!P.slice(k, e).some(p => p.open)) { const Y = [P[s].z, P[e].z], A = at(s, 0, 0), B = at(e, 0, 0), H = 2.9, L = (u, y) => A.clone().lerp(B, u).setY(Y[0] + (Y[1] - Y[0]) * u + y), side = V(nr[s][0], 0, -nr[s][1]), f = (q, m, c) => { b.poly(m, q, c); b.poly(m, q.slice().reverse(), c); };
        f([L(0, -.6), L(1, -.6), L(1, H), L(0, H)], 'wood', 0x4d6470);
        for (const y of [.35, 1.5, H]) for (const d of [.08, -.08]) f([L(0, y), L(1, y), L(1, y + .16), L(0, y + .16)].map(p => p.addScaledVector(side, d)), 'plain', 0x3c4145);
        for (const u of [0, .5, 1]) { const p = L(u, 0); b.box('plain', p.x, p.y - 1, p.z, .2, H + 1.4, .2, 0x3c4145); } }
      k = e; continue;
    }
    let e = k; const len = 3 + (rand() * 2 | 0); while (e < P.length - 1 && e - k < len && !P[e + 1].up) e++; if (e === k) { k++; continue; }
    const [mat, col] = KIND[sec++ % KIND.length], hi = Math.max(P[k].z, P[e].z), top = hi + 3.7 + rand() * .9, bot = i => P[i].z - 3, F = t / 2, K = -t / 2;
    for (let i = k; i < e; i++) {
      const q = (d, y0, y1, m, c) => [at(i, d, y0(i)), at(i + 1, d, y0(i + 1)), at(i + 1, d, y1), at(i, d, y1)], base = j => P[j].z + .7; total += P[i].x === P[i + 1].x ? 0 : Math.hypot(P[i + 1].x - P[i].x, P[i + 1].n - P[i].n);
      b.poly(mat, q(F, base, top), col); b.poly('stone', [at(i, F + .07, bot(i)), at(i + 1, F + .07, bot(i + 1)), at(i + 1, F + .07, base(i + 1)), at(i, F + .07, base(i))], 0xc4beb2); b.poly('stone', [at(i, F + .07, base(i)), at(i + 1, F + .07, base(i + 1)), at(i + 1, F, base(i + 1) + .05), at(i, F, base(i) + .05)], 0xd8d0c0);
      b.poly('stone', q(K, bot, top).reverse(), 0xc4beb2);
      const y = top, O = F + .32, I = K - .1;                // karniz və metal örtük
      b.poly('brick', [at(i, F + .12, y - .3), at(i + 1, F + .12, y - .3), at(i + 1, F + .12, y), at(i, F + .12, y)], 0xb8674a); b.poly('brick', [at(i, F, y - .3), at(i + 1, F, y - .3), at(i + 1, F + .12, y - .3), at(i, F + .12, y - .3)], 0xa05a40);
      b.poly('plain', [at(i, F, y), at(i + 1, F, y), at(i + 1, O, y), at(i, O, y)], 0x5f3d25); b.poly('plain', [at(i, O, y), at(i + 1, O, y), at(i + 1, O, y + .1), at(i, O, y + .1)], 0x8a9197); b.poly('metal', [at(i, O, y + .1), at(i + 1, O, y + .1), at(i + 1, I, y + .42), at(i, I, y + .42)], 0xa9b2b9); b.poly('plain', [at(i + 1, I, y), at(i, I, y), at(i, I, y + .42), at(i + 1, I, y + .42)], 0x8a9197);
      // pəncərələr: sokoldan yuxarıda qalan hündürlüyə görə bir və ya iki sıra
      const A = at(i, F, 0), B = at(i + 1, F, 0), m = A.clone().add(B).multiplyScalar(.5), ry = Math.atan2(-(B.z - A.z), B.x - A.x), g0 = Math.max(P[i].z, P[i + 1].z), room = top - g0;
      if ((i - k) % 2 === (e - k > 3 ? 1 : 0) && !gates.some(q => q === i || q === i + 1)) b.at(m.x, 0, m.z, ry, () => { win(b, 0, top - 1.95, .95, 1.25, { lintel: mat === 'plaster' ? 0 : 0xb8674a, shut: sec % 3 === 1 ? 0x4f7a66 : 0 }); if (room > 5.6) win(b, 0, top - 4.5, .95, 1.2, { lintel: mat === 'plaster' ? 0 : 0xb8674a }); });
    }
    for (const [j, s] of [[k, 0], [e, 1]]) { const lo = P[j].z - 3, q = [at(j, K, lo), at(j, F, lo), at(j, F, top), at(j, K, top)]; b.poly(mat, s ? q.slice().reverse() : q, col); b.poly(mat, s ? q : q.slice().reverse(), col); const c = [at(j, F + .32, top), at(j, F + .32, top + .1), at(j, K - .1, top + .42), at(j, K - .1, top)]; b.poly('plain', c, 0x8a9197); b.poly('plain', c.slice().reverse(), 0x8a9197); }
    for (let y = P[k].z + .5; y < top - .6; y += .62) { const c = at(k, F, 0), n = Math.round(y / .62) & 1; b.at(c.x, y, c.z, Math.atan2(nr[k][0], -nr[k][1]), () => b.box('brick', .14, 0, -.02, n ? .5 : .34, .5, .16, 0xb8674a, 'fix', 'kb')); }
    k = e;
  }
  gates.forEach((q, j) => placeGate(b, P, nr, q, 2.6, 2.3, LEAF[(j + seed) % 4], true));
  G.add(...meshes(b, mats)); G.userData = { length: Math.round(total), sections: sec, gates: gates.length }; return G;
}
// ---------------- mağaza: lokal +z = yola tərəf; bina z -6…1.4, həyət 1.4…6
const irons = (b, x0, x1, y, h, step = .16) => { const w = x1 - x0, c = (x0 + x1) / 2; b.box('plain', c, y + h - .05, 0, w, .06, .06, WHITE); b.box('plain', c, y + .1, 0, w, .05, .05, WHITE); b.box('plain', c, y + h * .72, 0, w, .035, .04, WHITE); for (let x = x0 + step / 2; x < x1; x += step) b.box('plain', x, y + .1, 0, .028, h - .12, .028, WHITE, 'fix', 'tb'); };
const FY = 3.35;                                              // ikinci mərtəbənin döşəməsi
export const SHOP = { name: 'Mağaza', build(b) {
  const D = 7.2, Z = 1.4 - D / 2, X = -.2;
  b.box('plain', 0, -3, 0, 11, 3.12, 12, 0xbcb7ab, 'fix', 'b'); walls(b, 'plaster', X, .1, Z, 10, 6.5, D, { quoin: 0 }); b.box('plain', X, .1, Z, 10.1, .45, D + .1, 0x8d8578, 'fix', 'b'); b.box('plain', X, FY - .3, Z, 10.12, .22, D + .12, 0xe2ded2);
  b.at(X, 0, 1.4, 0, () => {                                  // vitrin və qapı
    for (const [x, w] of [[-3.55, 2.3], [2.6, 3.6]]) { b.box('glass', x, .6, .02, w, 1.95, .04, 0x4a6f88, 'fix', 'kbtlr'); for (const s of [-1, 1]) b.box('plain', x + s * w / 2, .55, .05, .09, 2.05, .12, WHITE, 'fix', 'k'); for (const y of [.55, 2.5]) b.box('plain', x, y, .05, w + .1, .1, .12, WHITE, 'fix', 'k'); for (let i = 1; i < Math.round(w / 1.15); i++) b.box('plain', x - w / 2 + i * w / Math.round(w / 1.15), .6, .04, .06, 1.95, .08, WHITE, 'fix', 'ktb'); }
    b.box('glass', -1, .15, .03, 1.5, 2.35, .05, 0x3b5d74, 'fix', 'kb'); for (const x of [-1.78, -1, -.22]) b.box('plain', x, .12, .06, .1, 2.45, .13, WHITE, 'fix', 'kb'); for (const y of [.14, 1.1, 2.48]) b.box('plain', -1, y, .06, 1.6, .1, .12, WHITE, 'fix', 'k'); for (const s of [-1, 1]) b.box('plain', -1 + s * .14, 1.2, .15, .04, .45, .05, 0x3c4145);
    win(b, -3.7, FY + 1, 1.4, 1.45, { lintel: 0 }); win(b, .9, FY + 1, 1.4, 1.45, { lintel: 0 }); win(b, -1.6, FY + 1, 1.4, 1.45, { lintel: 0 });
    b.box('plain', 3.6, FY + .05, .03, .95, 2.15, .07, WHITE, 'fix', 'kb'); b.box('glass', 3.6, FY + 1.1, .075, .65, .9, .03, 0x35506a, 'fix', 'k');
  });
  sides(b, X, Z, 10, D, (s, l) => { if (s === 'f') return; for (const x of s === 'k' ? [-3, 0, 3] : [-1.8, 1.8]) { win(b, x, FY + 1, 1.2, 1.4, { lintel: 0 }); if (s === 'k') win(b, x, 1.4, 1, .8, { lintel: 0 }); } if (s === 'l') ac(b, 0, FY + .4); });
  // ağ dəmir balkon
  const B0 = 1.4, B1 = 2.75; b.box('plain', X, FY - .08, (B0 + B1) / 2, 9.9, .12, B1 - B0, 0xe9ebe9); b.box('plain', X, FY - .2, B1 - .05, 9.9, .14, .1, WHITE);
  for (const x of [-4.9, -2.3, 1.2]) b.box('plain', X + x, .1, B1 - .08, .1, FY - .2, .1, WHITE, 'fix', 'tb');
  for (const x of [-4.95, -2.5, 0, 2.55]) b.box('plain', X + x, FY, B1 - .05, .07, 1.08, .07, WHITE);
  const SX = 3.75, SR = 1.08, SZ = B1 + SR - .02;            // pilləkənin mərkəzi
  b.at(0, 0, B1 - .05, 0, () => { irons(b, X - 4.95, SX - .5, FY, 1.05); irons(b, SX + .5, X + 4.95, FY, 1.05); }); for (const s of [-1, 1]) b.at(X + s * 4.92, 0, (B0 + B1) / 2, Math.PI / 2, () => irons(b, -(B1 - B0) / 2, (B1 - B0) / 2, FY, 1.05));
  // spiral pilləkən: yuxarı pillə balkona (-z) çıxır, 1.25 dövr
  const n = 17, tot = 1.25 * 2 * Math.PI, A = i => -Math.PI / 2 + (n - i) / n * tot, pt = (a, r, y) => V(SX + Math.cos(a) * r, y, SZ + Math.sin(a) * r), H = i => .12 + (FY - .1) * i / n;
  for (let k = 0; k < 8; k++) { const a = k / 8 * 2 * Math.PI, e = (k + 1) / 8 * 2 * Math.PI; b.poly('plain', [pt(e, .07, .1), pt(a, .07, .1), pt(a, .07, FY + 1.1), pt(e, .07, FY + 1.1)], WHITE); }
  const face = (q, c = WHITE) => { b.poly('plain', q, c); b.poly('plain', q.slice().reverse(), c); };
  for (let i = 1; i <= n; i++) {
    const a0 = A(i) + tot / n * .55, a1 = A(i) - tot / n * .55, y = H(i), q = [pt(a0, .07, y), pt(a0, SR, y), pt((a0 + a1) / 2, SR + .03, y), pt(a1, SR, y), pt(a1, .07, y)]; face(q, 0xdfe2e1); for (let k = 1; k < 3; k++) face([q[k], q[k + 1], q[k + 1].clone().setY(y - .09), q[k].clone().setY(y - .09)]); face([q[0], q[1], q[1].clone().setY(y - .09), q[0].clone().setY(y - .06)]);
    for (const f of [0, .5]) { const c = pt(A(i - f), SR, y - f * (FY - .1) / n); b.box('plain', c.x, c.y - .05, c.z, .032, 1.02, .032, WHITE, 'fix', 'tb'); }
    for (const [h, t] of [[.95, .06], [.5, .035]]) { const p = pt(A(i - 1), SR, H(i - 1) + h), e = pt(A(i), SR, H(i) + h); face([p, e, e.clone().setY(e.y + t), p.clone().setY(p.y + t)]); const p2 = pt(A(i - 1), SR - .05, H(i - 1) + h + t), e2 = pt(A(i), SR - .05, H(i) + h + t); face([p.clone().setY(p.y + t), e.clone().setY(e.y + t), e2, p2]); }
  }
  // öndəki ağ dəmir hasar; qapının önü (x -2.5…0.1) açıqdır
  for (const [x0, x1] of [[-5.3, -2.6], [.3, 5.3]]) { b.at(0, 0, 5.5, 0, () => irons(b, x0, x1, .12, 1.15)); for (let k = 0, m = Math.max(1, Math.round((x1 - x0) / 1.7)); k <= m; k++) { const x = x0 + (x1 - x0) * k / m; b.box('plain', x, .1, 5.5, .08, 1.28, .08, WHITE); b.box('plain', x, 1.38, 5.5, .13, .06, .13, WHITE); } }
  for (const s of [-1, 1]) b.at(s * 5.3, 0, 4, Math.PI / 2, () => irons(b, -1.5, 1.5, .12, 1.15));
  b.box('plain', -1.15, -3, 6.2, 2.7, 2.95, .45, 0xc9c4b8, 'fix', 'kb');
  // meyvə yeşikləri
  for (const [i, c] of [0xc8442f, 0xe39a2d, 0x7fa53a].entries()) { const x = -4.5 + i * .8, y = .12; b.box('wood', x, y, 1.95, .7, .5, .55, 0xb48a5c, 'fix', 'b'); for (let k = 0; k < 6; k++) b.box('plain', x - .22 + (k % 3) * .22, y + .47, 1.83 + (k / 3 | 0) * .24, .16, .13, .16, c, 'fix', 'b'); }
  roofHip(b, 'metal', 11, 8.2, 6.65, 1.9, { x: X, z: Z }); } };
export function buildShop(mats) {
  const b = new Builder(); SHOP.build(b);
  const v = { parts: Object.entries(b.g).map(([k, o]) => { const [mat, role] = k.split('|'), g = new THREE.BufferGeometry(); for (const [n, a, s] of [['position', o.p, 3], ['normal', o.n, 3], ['uv', o.uv, 2], ['color', o.c, 3]]) g.setAttribute(n, new THREE.Float32BufferAttribute(a, s)); return { mat, role, geo: g }; }) };
  const G = instanceHouses([v], [{ vi: 0, m: new THREE.Matrix4(), wall: new THREE.Color(0xf1e6cf), roof: new THREE.Color(0xa9b2b9) }], mats); G.name = 'magaza';
  const c = document.createElement('canvas'); c.width = 512; c.height = 80; const x = c.getContext('2d'); x.fillStyle = '#1f6b4c'; x.fillRect(0, 0, 512, 80); x.strokeStyle = '#fff'; x.lineWidth = 4; x.strokeRect(6, 6, 500, 68); x.fillStyle = '#fff'; x.font = 'bold 52px system-ui,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('MAĞAZA', 256, 43);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Mesh(new THREE.PlaneGeometry(3.6, .56), new THREE.MeshLambertMaterial({ map: t })); s.position.set(-1.2, 2.86, 2.83); s.name = 'lovhe'; G.add(s); return G;
}
