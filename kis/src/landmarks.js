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
    const P = userPath(w, g), m = w.kind === 'tall' ? buildWall(map, g, mats, P, w.id * 7, w) : buildLowWall(P, g.pads, mats);
    m.name = 'divar_' + w.id; G.userData[w.id] = m.userData; G.add(m); }
  return G;
}
const normals = P => P.map((p, i) => { const a = P[Math.max(0, i - 1)], c = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(c.x - a.x, c.n - a.n); return [(c.n - a.n) / l, -(c.x - a.x) / l]; }); // yola tərəf (sağ)
export function buildWall(map, g, mats, path = null, seed = 21, spec = {}) {
  const t = map.wall.t, own = !!path, P = path ?? leftPath(map, g, map.wall.offset, 0), b = new Builder(), rand = rng(seed), G = new THREE.Group(); G.name = 'ev_divari'; let gates = own ? gateSpots(P, g.pads, 11) : [], door = -1;
  if (spec.door) { door = P.reduce((m, p, i) => Math.hypot(p.x - spec.door[0], p.n - spec.door[1]) < Math.hypot(P[m].x - spec.door[0], P[m].n - spec.door[1]) ? i : m, 0); gates = gates.filter(k => Math.abs(k - door) > 7); }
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
    const [mat, col] = spec.plaster ? ['plaster', parseInt(spec.plaster, 16)] : KIND[sec % KIND.length], _ = sec++, hi = Math.max(P[k].z, P[e].z), top = hi + 3.7 + rand() * .9, bot = i => P[i].z - 3, F = t / 2, K = -t / 2;
    for (let i = k; i < e; i++) {
      const q = (d, y0, y1, m, c) => [at(i, d, y0(i)), at(i + 1, d, y0(i + 1)), at(i + 1, d, y1), at(i, d, y1)], base = j => P[j].z + .7; total += P[i].x === P[i + 1].x ? 0 : Math.hypot(P[i + 1].x - P[i].x, P[i + 1].n - P[i].n);
      b.poly(mat, q(F, base, top), col); b.poly('stone', [at(i, F + .07, bot(i)), at(i + 1, F + .07, bot(i + 1)), at(i + 1, F + .07, base(i + 1)), at(i, F + .07, base(i))], 0xc4beb2); b.poly('stone', [at(i, F + .07, base(i)), at(i + 1, F + .07, base(i + 1)), at(i + 1, F, base(i + 1) + .05), at(i, F, base(i) + .05)], 0xd8d0c0);
      b.poly('stone', q(K, bot, top).reverse(), 0xc4beb2);
      const y = top, O = F + .32, I = K - .1;                // karniz və metal örtük
      b.poly('brick', [at(i, F + .12, y - .3), at(i + 1, F + .12, y - .3), at(i + 1, F + .12, y), at(i, F + .12, y)], 0xb8674a); b.poly('brick', [at(i, F, y - .3), at(i + 1, F, y - .3), at(i + 1, F + .12, y - .3), at(i, F + .12, y - .3)], 0xa05a40);
      b.poly('plain', [at(i, F, y), at(i + 1, F, y), at(i + 1, O, y), at(i, O, y)], 0x5f3d25); b.poly('plain', [at(i, O, y), at(i + 1, O, y), at(i + 1, O, y + .1), at(i, O, y + .1)], 0x8a9197); b.poly('metal', [at(i, O, y + .1), at(i + 1, O, y + .1), at(i + 1, I, y + .42), at(i, I, y + .42)], 0xa9b2b9); b.poly('plain', [at(i + 1, I, y), at(i, I, y), at(i, I, y + .42), at(i + 1, I, y + .42)], 0x8a9197);
      // pəncərələr: sokoldan yuxarıda qalan hündürlüyə görə bir və ya iki sıra
      const A = at(i, F, 0), B = at(i + 1, F, 0), m = A.clone().add(B).multiplyScalar(.5), ry = Math.atan2(-(B.z - A.z), B.x - A.x), g0 = Math.max(P[i].z, P[i + 1].z), room = top - g0;
      if ((i - k) % 2 === (e - k > 3 ? 1 : 0) && ![...gates, door].some(q => q === i || q === i + 1)) b.at(m.x, 0, m.z, ry, () => { win(b, 0, top - 1.95, .95, 1.25, { lintel: mat === 'plaster' ? 0 : 0xb8674a, shut: sec % 3 === 1 ? 0x4f7a66 : 0 }); if (room > 5.6) win(b, 0, top - 4.5, .95, 1.2, { lintel: mat === 'plaster' ? 0 : 0xb8674a }); });
    }
    for (const [j, s] of [[k, 0], [e, 1]]) { const lo = P[j].z - 3, q = [at(j, K, lo), at(j, F, lo), at(j, F, top), at(j, K, top)]; b.poly(mat, s ? q.slice().reverse() : q, col); b.poly(mat, s ? q : q.slice().reverse(), col); const c = [at(j, F + .32, top), at(j, F + .32, top + .1), at(j, K - .1, top + .42), at(j, K - .1, top)]; b.poly('plain', c, 0x8a9197); b.poly('plain', c.slice().reverse(), 0x8a9197); }
    for (let y = P[k].z + .5; y < top - .6; y += .62) { const c = at(k, F, 0), n = Math.round(y / .62) & 1; b.at(c.x, y, c.z, Math.atan2(nr[k][0], -nr[k][1]), () => b.box('brick', .14, 0, -.02, n ? .5 : .34, .5, .16, 0xb8674a, 'fix', 'kb')); }
    k = e;
  }
  gates.forEach((q, j) => placeGate(b, P, nr, q, 2.6, 2.3, LEAF[(j + seed) % 4], true));
  // keçid: 1 m enində dəmir qapı, divarla bir səviyyədə, yola çıxmır
  if (door >= 0) { const [x, n] = spec.door, p = P[door], l = nr[door], d = (x - p.x) * l[0] + (n - p.n) * l[1]; b.at(x - l[0] * d + l[0] * (t / 2 + .075), p.z - .02, -(n - l[1] * d + l[1] * (t / 2 + .075)), Math.atan2(l[0], -l[1]), () => { b.box('metal', 0, 0, .01, 1, 2.05, .03, 0x3f6250, 'fix', 'k'); for (const s of [-1, 1]) b.box('plain', s * .55, -.3, .015, .1, 2.45, .05, 0x43403c, 'fix', 'k'); b.box('plain', 0, 2.05, .015, 1.2, .1, .05, 0x43403c, 'fix', 'k'); for (const y of [.15, 1, 1.85]) b.box('plain', 0, y, .03, .9, .07, .02, 0x2f4a3c, 'fix', 'k'); b.box('plain', .36, .95, .04, .05, .2, .03, 0xc9a24a, 'fix', 'k'); b.box('stone', 0, -.6, .01, 1, .62, .03, 0xb9b2a4, 'fix', 'k'); }); }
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
