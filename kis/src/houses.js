// 8 detallı ev variantı. Ölçü = damın kənarı (W x D), ön tərəf +z, y=0 həyət səviyyəsi.
import * as THREE from 'three';
const V = (x, y, z) => new THREE.Vector3(x, y, z), C = new THREE.Color();
const WOOD = 0x8a5a34, DWOOD = 0x5f3d25, WHITE = 0xf0ece2, STONE = 0xb9b2a4, IRON = 0x3c4145, GLASS = 0x35506a, QUOIN = 0xb8674a;
export const TINT = 0xffffff;                               // 'tinted' hissələr instansın rəngini alır (divar / dam)
export class Builder {
  constructor() { this.g = {}; this.m = new THREE.Matrix4(); this.st = []; }
  at(x, y, z, ry, fn) { this.st.push(this.m.clone()); this.m.multiply(new THREE.Matrix4().makeRotationY(ry || 0).setPosition(x, y, z)); fn(); this.m = this.st.pop(); }
  poly(mat, pts, color = TINT, role = 'fix') {              // qabarıq çoxbucaqlı; uv: üfüqi x maillik üzrə, metrlə/2
    const p = pts.map(q => q.clone().applyMatrix4(this.m)), n = p[1].clone().sub(p[0]).cross(p[2].clone().sub(p[0])).normalize();
    const u = Math.abs(n.y) > .999 ? V(1, 0, 0).transformDirection(this.m) : V(0, 1, 0).cross(n).normalize(), v = n.clone().cross(u);
    const o = this.g[mat + '|' + role] ??= { p: [], n: [], uv: [], c: [] }; C.set(color);
    for (let i = 1; i < p.length - 1; i++) for (const q of [p[0], p[i], p[i + 1]]) { o.p.push(q.x, q.y, q.z); o.n.push(n.x, n.y, n.z); o.uv.push(q.dot(u) / 2, q.dot(v) / 2); o.c.push(C.r, C.g, C.b); }
  }
  box(mat, x, y, z, w, h, d, color = TINT, role = 'fix', skip = '') { // x,z mərkəz, y alt; skip: gizli üzlər
    const a = x - w / 2, b = x + w / 2, e = y + h, f = z + d / 2, k = z - d / 2, P = (...q) => this.poly(mat, q, color, role);
    skip.includes('f') || P(V(a, y, f), V(b, y, f), V(b, e, f), V(a, e, f)); skip.includes('k') || P(V(b, y, k), V(a, y, k), V(a, e, k), V(b, e, k));
    skip.includes('r') || P(V(b, y, f), V(b, y, k), V(b, e, k), V(b, e, f)); skip.includes('l') || P(V(a, y, k), V(a, y, f), V(a, e, f), V(a, e, k));
    skip.includes('t') || P(V(a, e, f), V(b, e, f), V(b, e, k), V(a, e, k)); skip.includes('b') || P(V(a, y, k), V(b, y, k), V(b, y, f), V(a, y, f));
  }
}
// --- hissələr (divar üzündə lokal koordinat: +z xaricə)
export function win(b, x, y, w = 1.1, h = 1.4, o = {}) {
  const fr = o.frame ?? WHITE;
  b.box('glass', x, y, .015, w, h, .03, GLASS, 'fix', 'kbtlr');
  for (const s of [-1, 1]) b.box('plain', x + s * (w / 2 - .04), y, .05, .09, h, .1, fr, 'fix', 'kb');
  for (const q of [y, y + h - .09]) b.box('plain', x, q, .05, w, .09, .1, fr, 'fix', 'klr');
  b.box('plain', x, y + .09, .035, .06, h - .18, .07, fr, 'fix', 'ktb'); b.box('plain', x, y + h * .66, .035, w - .16, .05, .07, fr, 'fix', 'klr');
  b.box('plain', x, y - .1, .09, w + .24, .1, .2, STONE, 'fix', 'k');                       // pəncərəaltı
  if (o.lintel !== 0) b.box('brick', x, y + h, .04, w + .3, .22, .1, o.lintel ?? QUOIN, 'fix', 'k');
  if (o.shut) for (const s of [-1, 1]) { b.box('wood', x + s * (w * .75 + .06), y, .04, w / 2, h, .06, o.shut, 'fix', 'k'); b.box('plain', x + s * (w * .75 + .06), y + h * .2, .08, w / 2 - .06, .07, .03, DWOOD, 'fix', 'k'); b.box('plain', x + s * (w * .75 + .06), y + h * .75, .08, w / 2 - .06, .07, .03, DWOOD, 'fix', 'k'); }
}
export function door(b, x, y, w = 1.05, h = 2.1, col = DWOOD) {
  b.box('wood', x, y, .03, w, h, .06, col, 'fix', 'kb'); for (const s of [-1, 1]) b.box('plain', x + s * (w / 2 + .05), y, .06, .1, h, .12, WHITE, 'fix', 'kb');
  b.box('plain', x, y + h, .06, w + .2, .1, .12, WHITE, 'fix', 'k'); b.box('glass', x, y + h + .1, .02, w, .32, .03, GLASS, 'fix', 'kbt'); b.box('plain', x, y + h + .42, .06, w + .2, .08, .12, WHITE, 'fix', 'k');
  for (const q of [.2, 1.15]) b.box('wood', x, y + q, .075, w * .68, .72, .03, 0x6e482c, 'fix', 'k'); b.box('plain', x + w * .4, y + 1.02, .1, .05, .16, .07, 0xc9a24a, 'fix', 'k');
}
function steps(b, x, z, w, n, h) { for (let i = 0; i < n; i++) b.box('stone', x, -4, z + (n - 1 - i) * .3 + .15, w, 4 + h * (i + 1) / n, .31, 0xd2ccbf, 'fix', 'kb'); }
export function rail(b, x0, x1, y, h = .95, col = WOOD, step = .28) {                              // məhəccər (x boyunca)
  const w = x1 - x0, c = (x0 + x1) / 2; b.box('plain', c, y + h, 0, w, .08, .11, col); b.box('plain', c, y + .1, 0, w, .06, .07, col, 'fix', 'lr');
  for (let x = x0 + step / 2; x < x1; x += step) b.box('plain', x, y + .16, 0, .05, h - .16, .05, col, 'fix', 'tb');
}
function post(b, x, y, z, h, col = WOOD) {                                                  // oyma dirək + dayaqlar
  b.box('plain', x, y, z, .16, h, .16, col, 'fix', 'tb'); b.box('plain', x, y, z, .24, .22, .24, col, 'fix', 'b'); b.box('plain', x, y + h - .3, z, .26, .1, .26, col); b.box('plain', x, y + h - .13, z, .72, .13, .14, col);
}
function gallery(b, x0, x1, y, h, col = WHITE) {                                            // şüşəbənd: çoxgözlü şüşəli eyvan üzü
  const w = x1 - x0, c = (x0 + x1) / 2, n = Math.max(2, Math.round(w / 1.05)), s = w / n;
  b.box('wood', c, y, 0, w, .8, .1, col, 'fix', 'b'); b.box('glass', c, y + .8, 0, w, h - .8, .04, GLASS, 'fix', 'tblr'); b.box('plain', c, y + .78, .02, w, .08, .2, col); b.box('plain', c, y + h - .1, .02, w, .12, .16, col); b.box('plain', c, y + h * .74, .01, w, .05, .09, col, 'fix', 'lr');
  for (let i = 0; i <= n; i++) { b.box('plain', x0 + i * s, y, .02, .1, h, .15, col, 'fix', 'tb'); if (i < n) b.box('plain', x0 + (i + .5) * s, y + .8, .01, .04, h - .9, .08, col, 'fix', 'tb'); }
}
function chimney(b, x, y, z, h) { b.box('brick', x, y, z, .62, h, .62, 0xb0604a, 'fix', 'b'); b.box('brick', x, y + h - .25, z, .76, .16, .76, 0xc07a5e); for (const [i, j] of [[-1, -1], [1, 1], [-1, 1], [1, -1]]) b.box('plain', x + i * .25, y + h, z + j * .25, .07, .26, .07, IRON, 'fix', 'tb'); b.box('metal', x, y + h + .26, z, .9, .06, .9, 0x8a9197); }
function dish(b, x, y) { b.box('plain', x, y, .18, .05, .5, .05, IRON); b.at(x, y + .55, .4, .5, () => { const n = 10, r = .42, c = V(0, 0, 0); for (let i = 0; i < n; i++) { const p = k => V(Math.cos(k / n * 6.2832) * r, Math.sin(k / n * 6.2832) * r, .14); b.poly('plain', [c, p(i), p(i + 1)], 0xe4e6e8); b.poly('plain', [c, p(i + 1), p(i)], 0xb8bcc0); } b.box('plain', 0, -.02, .3, .05, .05, .3, IRON); }); }
export function ac(b, x, y) { b.box('plain', x, y, .2, .8, .55, .32, 0xe9ebea, 'fix', 'k'); b.box('plain', x - .1, y + .08, .37, .42, .4, .03, 0x777d82, 'fix', 'k'); }
function woodpile(b, x, z, w) { for (let j = 0; j < 4; j++) for (let i = 0; i < w / .24; i++) b.box('plain', x - w / 2 + i * .24 + (j % 2) * .1, j * .21, z, .2, .19, .6, [0xa57a4c, 0x8f6a42, 0xb88c5c][(i * 7 + j * 3) % 3], 'fix', j ? 'b' : 'b'); }
export function gutter(b, W, D, y) { for (const s of [-1, 1]) b.box('plain', 0, y - .16, s * (D / 2 - .02), W, .13, .13, 0x9aa1a6); for (const i of [-1, 1]) b.box('plain', i * (W / 2 - .56), .1, -(D / 2 - .42), .1, y - .15, .1, 0x9aa1a6, 'fix', 'tb'); }
// divar qutusu: tinted material + künc kərpicləri + daş bünövrə (yamac üçün 3.5 m aşağı)
export function walls(b, mat, x, y, z, w, h, d, o = {}) {
  b.box(mat, x, y, z, w, h, d, TINT, o.role ?? 'wall', 'tb');
  if (o.quoin !== 0) for (const i of [-1, 1]) for (const j of [-1, 1]) for (let q = 0; q < h - .2; q += .62) { const l = Math.round(q / .62) % 2; b.box('brick', x + i * (w / 2 - (l ? .16 : .26) + .03), y + q, z + j * (d / 2 - (l ? .26 : .16) + .03), l ? .32 : .52, .5, l ? .52 : .32, o.quoin ?? QUOIN, 'fix', 'tb' + (i > 0 ? 'l' : 'r') + (j > 0 ? 'k' : 'f')); }
  if (o.base !== 0) {
    b.box('stone', x, y - 33, z, w + .16, 33.45, d + .16, 0xc4beb2, 'fix', 'b');
    if (w > 7) for (const lv of [-2.35, -5.35, -8.35]) {     // yamacda açıq qalan zirzəmi mərtəbələri; torpağın altındakılar görünmür
      b.box('stone', x, y + lv + 2.15, z, w + .3, .16, d + .3, 0xd8d0c0);
      sides(b, x, z, w + .16, d + .16, (s, l) => { const n = Math.round(l / 4.2); for (let i = 0; i < n; i++) { const q = (i + .5 - n / 2) * l / n; b.box('glass', q, y + lv, .015, .85, 1.05, .03, GLASS, 'fix', 'kbtlr'); for (const e of [-1, 1]) b.box('plain', q + e * .42, y + lv, .04, .09, 1.05, .08, WHITE, 'fix', 'ktb'); for (const e of [0, .98]) b.box('plain', q, y + lv + e, .04, .92, .09, .08, WHITE, 'fix', 'klr'); b.box('brick', q, y + lv + 1.07, .03, 1.15, .2, .08, QUOIN, 'fix', 'k'); } });
    }
  }
}
export function roofHip(b, mat, W, D, y, h, o = {}) {
  const x = o.x ?? 0, z = o.z ?? 0, a = W / 2, c = D / 2, r = Math.max(.4, a - c * .92), T = y + h, t = .14, E = (i, j) => V(x + i * a, y, z + j * c), L = V(x - r, T, z), R = V(x + r, T, z), P = (...q) => b.poly(mat, q, TINT, 'roof');
  P(E(-1, 1), E(1, 1), R, L); P(E(1, -1), E(-1, -1), L, R); P(E(1, 1), E(1, -1), R); P(E(-1, -1), E(-1, 1), L);
  b.box('plain', x, y - t, z, W, t, D, o.trim ?? DWOOD, 'fix', 't');
  bar(b, L, R, .24, TINT); for (const [i, j, q] of [[1, 1, R], [1, -1, R], [-1, 1, L], [-1, -1, L]]) bar(b, E(i, j), q, .18, TINT);
}
function bar(b, p, q, w, col, mat = 'plain', role = 'roof') {                                // dam qurşağı
  const d = q.clone().sub(p).normalize(), s = d.clone().cross(V(0, 1, 0)).normalize().multiplyScalar(w), u = V(0, w * .5, 0);
  const A = k => [k.clone().sub(s), k.clone().add(u), k.clone().add(s)], a = A(p), c = A(q); for (const f of [[a[1], a[0], c[0], c[1]], [a[2], a[1], c[1], c[2]], [a[0], a[1], a[2]], [c[0], c[1], c[2]]]) { b.poly(mat, f, col, role); b.poly(mat, f.slice().reverse(), col, role); }
}
function roofGable(b, mat, W, D, y, h, wall, wd, o = {}) {                                   // tirə x boyunca; wd: divarın dərinliyi
  const a = W / 2, c = D / 2, T = y + h, t = .13, P = (...q) => b.poly(mat, q, TINT, 'roof');
  P(V(-a, y, c), V(a, y, c), V(a, T, 0), V(-a, T, 0)); P(V(a, y, -c), V(-a, y, -c), V(-a, T, 0), V(a, T, 0));
  const U = (...q) => b.poly('wood', q, 0xa88862); U(V(-a, y - t, -c), V(a, y - t, -c), V(a, T - t, 0), V(-a, T - t, 0)); U(V(a, y - t, c), V(-a, y - t, c), V(-a, T - t, 0), V(a, T - t, 0));
  for (const s of [-1, 1]) {
    for (const j of [-1, 1]) { const q = [V(s * a, y - t - .08, j * c), V(s * a, T - t - .08, 0), V(s * a, T + .04, 0), V(s * a, y + .04, j * c)]; b.poly('plain', s * j > 0 ? q.reverse().reverse() : q.slice().reverse(), o.trim ?? DWOOD); b.poly('plain', s * j > 0 ? q.slice().reverse() : q, o.trim ?? DWOOD); }
    b.poly('plain', s > 0 ? [V(-a, y - t, c), V(a, y - t, c), V(a, y, c), V(-a, y, c)] : [V(a, y - t, -c), V(-a, y - t, -c), V(-a, y, -c), V(a, y, -c)], o.trim ?? DWOOD);
    const w = s * (a - .5), k = wd / 2, yb = y - t, sl = h / c, yt = yb + (c - k) * sl, q = [V(w, yb - .02, k), V(w, yb - .02, -k), V(w, yt, -k), V(w, T - t, 0), V(w, yt, k)]; b.poly(wall, s > 0 ? q : q.reverse(), wall === 'wood' ? 0xa57c50 : TINT, wall === 'wood' ? 'fix' : 'wall');
    b.at(w, 0, 0, s * Math.PI / 2, () => win(b, 0, y + h * .22, .7, Math.min(.9, h * .35), { lintel: 0 }));
  }
  bar(b, V(-a, T, 0), V(a, T, 0), .24, TINT);
}
export const sides = (b, x, z, w, d, fn) => { const P = Math.PI; [[0, d / 2, 0, w, 'f'], [w / 2, 0, P / 2, d, 'r'], [0, -d / 2, P, w, 'k'], [-w / 2, 0, -P / 2, d, 'l']].forEach(([i, j, r, len, n]) => b.at(x + i, 0, z + j, r, () => fn(n, len))); };
const rowWin = (b, len, y, n, o = {}, w = 1.1, h = 1.4) => { for (let i = 0; i < n; i++) win(b, (i + .5 - n / 2) * len / n, y, w, h, o); };

export const VARIANTS = [
  { name: 'Daş ev, taxta eyvan', W: 13, D: 10, st: 1, mats: ['g', 'b'], build(b) {
    walls(b, 'stone', 0, 0, -1, 12, 3.3, 7);
    sides(b, 0, -1, 12, 7, (s, l) => { if (s === 'f') { door(b, 0, .45); win(b, -3.9, 1.1, 1.3, 1.5); win(b, 3.9, 1.1, 1.3, 1.5); win(b, -2, 1.1); win(b, 2, 1.1); } else rowWin(b, l, 1.2, s === 'k' ? 3 : 2, {}, 1, 1.3); if (s === 'r') dish(b, 0, 2.3); });
    b.box('stone', 0, -33, 3.55, 12, 33.4, 2.1, 0xc4beb2, 'fix', 'bk'); b.box('wood', 0, .4, 3.55, 12, .06, 2.1, 0xb48a5c, 'fix', 'bk');
    for (const x of [-5.85, -3.6, -1.1, 1.1, 3.6, 5.85]) post(b, x, .45, 4.45, 2.85);
    b.at(0, 0, 4.45, 0, () => { rail(b, -5.8, -1.1, .45); rail(b, 1.1, 5.8, .45); }); steps(b, 0, 4.6, 1.9, 1, .3); b.box('plain', 0, 3.17, 4.45, 12.2, .14, .18, WOOD);
    b.box('wood', -3.6, .46, 3.1, 1.7, .42, .42, 0x7d5533); roofHip(b, 'metal', 13, 10, 3.45, 2.5); chimney(b, -2.6, 4.6, -1.4, 1.9); gutter(b, 13, 10, 3.45); } },
  { name: 'İkimərtəbəli, şüşəbəndli', W: 15, D: 12, st: 2, mats: ['g', 'd'], build(b) {
    walls(b, 'stone', 0, 0, -1, 14, 3, 9); b.box('stone', 0, 3, 0, 14.1, .22, 11.1, 0xcfc8ba); walls(b, 'stone', 0, 3.2, -1, 14, 3, 9, { base: 0 });
    sides(b, 0, -1, 14, 9, (s, l) => { if (s === 'f') { door(b, 0, .4, 1.5, 2.15); for (const x of [-5.4, -3, 3, 5.4]) win(b, x, 1, 1.1, 1.4); } else { rowWin(b, l, 1, s === 'k' ? 4 : 2); rowWin(b, l, 4.1, s === 'k' ? 5 : 3); } if (s === 'l') ac(b, 0, 3.4); });
    for (const x of [-6.8, -4.2, -1.4, 1.4, 4.2, 6.8]) { b.box('stone', x, -33, 5.2, .5, 35.75, .5, 0xd4cdbf, 'fix', 'tb'); b.box('brick', x, 2.5, 5.2, .64, .5, .64, QUOIN); }
    b.at(0, 0, 5.42, 0, () => gallery(b, -6.95, 6.95, 3.2, 2.95)); for (const s of [-1, 1]) b.at(s * 6.95, 0, 4.45, s * Math.PI / 2, () => gallery(b, -.95, .95, 3.2, 2.95));
    roofHip(b, 'metal', 15, 12, 6.3, 2.9); chimney(b, 3.2, 7.6, -1.6, 2); chimney(b, -4, 7.2, -1.8, 2); gutter(b, 15, 12, 6.3); steps(b, 0, 3.6, 2, 2, .4); } },
  { name: 'Kərpic ev', W: 11, D: 9, st: 1, mats: ['r', 'b'], build(b) {
    walls(b, 'brick', 0, 0, 0, 10, 3.2, 7.6, { quoin: 0xe6dccb });
    sides(b, 0, 0, 10, 7.6, (s, l) => { if (s === 'f') { door(b, -1.2, .5, 1.05, 2, 0x3f6250); win(b, -3.6, 1.1, 1.2, 1.4, { shut: 0x4f7a66, lintel: 0xe6dccb }); win(b, 2.6, 1.1, 1.9, 1.45, { lintel: 0xe6dccb }); } else rowWin(b, l, 1.1, 2, { shut: s === 'k' ? 0 : 0x4f7a66, lintel: 0xe6dccb }); });
    b.at(-1.2, 0, 3.8, 0, () => { steps(b, 0, 0, 1.7, 2, .5); }); b.at(-1.2, 2.95, 4.12, 0, () => b.box('metal', 0, .05, 0, 2, .06, .75, 0x9a5a45));
    woodpile(b, 3.2, 4.15, 2.4); roofGable(b, 'tile', 11, 9, 3.3, 2.7, 'brick', 7.6); chimney(b, 2.6, 4.6, -1, 1.9); gutter(b, 11, 9, 3.3); } },
  { name: 'Suvaqlı, bayır pilləkənli', W: 14, D: 11, st: 2, mats: ['g', 'r'], build(b) {
    walls(b, 'stone', 0, 0, -.9, 13, 2.9, 8.2, { role: 'fix' }); walls(b, 'plaster', 0, 2.9, -.9, 13, 3, 8.2, { base: 0, quoin: 0 }); b.box('plain', 0, 2.85, -.9, 13.15, .16, 8.35, 0xd8d0c0);
    sides(b, 0, -.9, 13, 8.2, (s, l) => { if (s === 'f') { b.box('wood', -4, 0, .06, 2.7, 2.3, .1, 0x4d6470, 'fix', 'kb'); b.box('plain', -4, 0, .13, .05, 2.3, .04, IRON); win(b, 0, 1, 1); win(b, 2.6, 1, 1); door(b, 1.2, 3); win(b, -4.2, 3.9, 1.7, 1.4, { lintel: 0 }); win(b, -1.4, 3.9, 1.2, 1.4, { lintel: 0 }); win(b, 4.2, 3.9, 1.6, 1.4, { lintel: 0 }); } else { rowWin(b, l, 1, 2, {}, .8, .9); rowWin(b, l, 3.9, s === 'k' ? 4 : 2, { lintel: 0 }); } if (s === 'r') { ac(b, 0, 3.1); dish(b, 2.6, 4.9); } });
    b.box('wood', 0, 2.82, 4.1, 13, .16, 1.9, 0x9c7449); for (const x of [-6.35, -3.1, 0, 3.1, 6.35]) { b.box('plain', x, -5, 4.95, .17, 7.85, .17, WOOD, 'fix', 'tb'); post(b, x, 2.98, 4.95, 3); }
    b.at(0, 0, 4.95, 0, () => rail(b, -6.3, 3.3, 2.98)); for (const s of [-1, 1]) b.at(s * 6.35, 0, 4.1, Math.PI / 2, () => rail(b, -.85, .85, 2.98));
    for (let i = 0; i < 12; i++) { const h = 2.9 * (i + 1) / 12; b.box('stone', .7 + i * .27, -4, 5.3, .3, 4 + h, .62, 0xc9c2b4, 'fix', 'b'); }
    bar(b, V(.6, 1.1, 5.55), V(3.9, 4, 5.55), .05, IRON, 'plain', 'fix'); roofGable(b, 'metal', 14, 11, 6, 2.8, 'plaster', 8.2); chimney(b, -3, 7.2, -1.2, 2.1); gutter(b, 14, 11, 6); } },
  { name: 'Uzun ev, taxta çardaq', W: 20, D: 8.5, st: 1, mats: ['b', 'g'], build(b) {
    walls(b, 'stone', 0, 0, 0, 19, 2.8, 7);
    sides(b, 0, 0, 19, 7, (s, l) => { if (s === 'f') { door(b, -6.6, .45); door(b, 1.2, .45, 1.05, 2.05, 0x41606e); for (const x of [-8.3, -4.6, -2.4, 3.4]) win(b, x, 1, 1, 1.25, { shut: x > -3 ? 0 : 0x6d8a94 }); b.box('wood', 7, 0, .07, 3.1, 2.4, .12, 0x7a5232, 'fix', 'kb'); for (const q of [5.55, 8.45]) b.box('plain', q, 0, .1, .16, 2.4, .2, DWOOD, 'fix', 'kb'); b.box('plain', 7, 2.4, .1, 3.4, .2, .22, DWOOD, 'fix', 'k'); } else rowWin(b, l, 1.1, s === 'k' ? 5 : 1, {}, .9, 1); });
    for (const x of [-6.6, 1.2]) b.at(x, 0, 3.5, 0, () => steps(b, 0, 0, 1.5, 2, .45)); woodpile(b, 4.9, 3.9, 1.1); b.box('wood', -3.5, .38, 3.8, 1.8, .07, .4, 0x99714a); for (const s of [-1, 1]) b.box('plain', -3.5 + s * .7, -.2, 3.8, .09, .6, .34, DWOOD);
    roofGable(b, 'metal', 20, 8.5, 2.9, 2.6, 'wood', 7); chimney(b, -5, 4.1, -.9, 2); chimney(b, 3.4, 4.1, -.9, 2); gutter(b, 20, 8.5, 2.9); } },
  { name: 'Böyük həyət evi', W: 18, D: 14, st: 2, mats: ['g', 'd'], build(b, greyFront = false) {
    walls(b, 'stone', 0, 0, -.6, 17, 3.1, 11.6); walls(b, 'plaster', 0, 3.1, -.6, 17, 3, 11.6, { base: 0, quoin: 0 }); b.box('plain', 0, 3.02, -.6, 17.2, .18, 11.8, 0xd8d0c0);
    sides(b, 0, -.6, 17, 11.6, (s, l) => { if (s === 'f') { if (greyFront) return; for (const x of [-5.7, 5.7]) { win(b, x - 1.1, 1, 1.2, 1.5); win(b, x + 1.1, 1, 1.2, 1.5); win(b, x - 1.1, 4, 1.2, 1.5, { shut: 0, lintel: 0 }); win(b, x + 1.1, 4, 1.2, 1.5, { lintel: 0 }); } door(b, 0, .4, 1.6, 2.2); door(b, 0, 3.2, 1.3, 2.05, WHITE); } else { rowWin(b, l, 1, s === 'k' ? 5 : 3); rowWin(b, l, 4, s === 'k' ? 5 : 3, { lintel: 0 }); } if (s === 'k') ac(b, 5, 3.3); });
    if (greyFront) greyFacade(b); else { b.box('stone', 0, -33, 5.9, 5.4, 33.4, 1.5, 0xc4beb2, 'fix', 'kb'); b.at(0, 0, 6.45, 0, () => steps(b, 0, .15, 2.2, 1, .25)); b.box('wood', 0, 2.95, 5.9, 5.6, .16, 1.6, 0x9c7449);
    for (const x of [-2.6, -1.25, 1.25, 2.6]) { post(b, x, .4, 6.5, 2.55, WHITE); post(b, x, 3.1, 6.5, 2.95, WHITE); } b.at(0, 0, 6.5, 0, () => rail(b, -2.6, 2.6, 3.1, .95, WHITE)); for (const s of [-1, 1]) b.at(s * 2.6, 0, 5.85, Math.PI / 2, () => rail(b, -.6, .6, 3.1, .95, WHITE)); }
    roofHip(b, 'metal', 18, 14, 6.2, 3.2); chimney(b, 4.4, 7.7, -1.5, 2.2); chimney(b, -4.4, 7.7, -1.5, 2.2); gutter(b, 18, 14, 6.2); } },
  { name: 'Daş və kərpic, yan eyvan', W: 14, D: 13, st: 2, mats: ['b', 'r'], build(b) {
    walls(b, 'stone', 0, 0, -.8, 13, 3, 10.4); walls(b, 'brick', -1.6, 3.1, -.8, 9.8, 3, 10.4, { base: 0, quoin: 0, role: 'wall2' }); b.box('wood', 0, 2.98, -.8, 13.1, .14, 10.5, 0x9c7449);
    sides(b, 0, -.8, 13, 10.4, (s, l) => { if (s === 'f') { door(b, -1.6, .45); win(b, -4.6, 1.1, 1.3, 1.4); win(b, 1.2, 1.1, 1.3, 1.4); win(b, 4.4, 1.1, 1.3, 1.4); } else rowWin(b, l, 1.1, 3); });
    sides(b, -1.6, -.8, 9.8, 10.4, (s, l) => { if (s === 'r') { door(b, 2, 3.12); win(b, -2, 4); win(b, -.2, 4); } else rowWin(b, l, 4, 3, { lintel: 0xe6dccb }); if (s === 'l') dish(b, 0, 5); });
    for (const z of [-5.9, -3.3, -.8, 1.7, 4.3]) post(b, 6.35, 3.12, z, 2.98); b.at(6.35, 0, -.8, Math.PI / 2, () => rail(b, -5.1, 5.1, 3.12)); b.at(4.8, 0, 4.3, 0, () => rail(b, -1.5, 1.5, 3.12)); b.at(4.8, 0, -5.9, 0, () => rail(b, -1.5, 1.5, 3.12));
    b.at(-1.6, 0, 4.4, 0, () => { steps(b, 0, 0, 1.8, 2, .45); b.box('metal', 0, 2.85, .55, 2.2, .07, 1.1, 0x8a9197); for (const s of [-1, 1]) b.box('plain', s * .95, -4, 1, .1, 6.85, .1, WOOD); });
    roofHip(b, 'tile', 14, 13, 6.2, 3); chimney(b, -2.6, 7.8, -1.6, 2); gutter(b, 14, 13, 6.2); } },
  { name: 'Köməkçi tikili', W: 7, D: 6, st: 1, mats: ['g', 'b'], shed: true, build(b) {
    walls(b, 'stone', 0, 0, 0, 6, 2.1, 5); b.box('wood', 0, 2.1, 0, 5.96, .55, 4.96, 0x9b7347, 'fix', 'tb');
    sides(b, 0, 0, 6, 5, (s) => { if (s === 'f') { b.box('wood', -1, 0, .06, 1.5, 2, .1, 0x7a5232, 'fix', 'kb'); for (const q of [.35, 1.5]) b.box('plain', -1, q, .13, 1.4, .1, .04, DWOOD, 'fix', 'k'); win(b, 1.4, 1, .8, .8); } else if (s !== 'k') win(b, 0, 1, .7, .7); });
    woodpile(b, 1.6, 2.65, 1.6); roofGable(b, 'metal', 7, 6, 2.7, 1.5, 'wood', 5); } },
];
// istifadəçinin işarələdiyi ev: yola baxan üz pəncərəsiz boz divar, terrasın yerində ondan 1.5 dəfə kiçik 4 hissəli boz darvaza (biri qapı)
function greyFacade(b) {
  const W = 5.4 / 1.5, H = 6 / 1.5, Z = 5.2, n = 4, s = W / n, L = 0xc6c9ca, F = 0x7c8184;
  b.box('plaster', 0, -33, Z + .1, 17.25, 39.18, .22, 0xdcdbd7, 'fix', 'kb'); b.box('plain', 0, 6.0, Z + .14, 17.35, .16, .34, 0xb5b5b1, 'fix', 'k');
  b.at(0, .64, Z + .21, 0, () => {
    b.box('plain', 0, -4, .02, W + .5, 4.06, .1, 0x7d8184, 'fix', 'k');                      // astana
    for (const q of [-1, 1]) b.box('plain', q * (W / 2 + .1), 0, .05, .2, H + .2, .16, F, 'fix', 'kb'); b.box('plain', 0, H, .05, W + .4, .2, .16, F, 'fix', 'k');
    for (let i = 0; i < n; i++) {
      const c = -W / 2 + s * (i + .5), dr = i === 2; b.box('metal', c, .06, .03, s - .03, H - .06, .06, L, 'fix', 'k');
      for (const e of [-1, 1]) b.box('plain', c + e * (s / 2 - .04), .06, .07, .07, H - .06, .06, F, 'fix', 'k'); for (const y of [.08, 2.12, H - .1]) b.box('plain', c, y, .07, s - .03, .08, .06, F, 'fix', 'k');
      if (dr) { b.box('metal', c, .16, .09, s - .2, 1.94, .04, 0xa3abb0, 'fix', 'k'); for (const e of [-1, 1]) b.box('plain', c + e * (s / 2 - .11), .16, .115, .05, 1.94, .03, 0x3f4549, 'fix', 'k'); b.box('plain', c, 2.06, .115, s - .18, .05, .03, 0x3f4549, 'fix', 'k'); b.box('plain', c + s / 2 - .2, 1.02, .14, .05, .2, .05, 0xc9a24a, 'fix', 'k'); }
      else b.box('plain', c, 1.1, .07, s - .1, .06, .05, F, 'fix', 'k');
    }
  });
}
VARIANTS.push({ ...VARIANTS[5], name: 'Boz üzlü, darvazalı ev', only: 'boz-darvaza', build(b) { VARIANTS[5].build(b, true); } });
export const WALLS = { stone: [0xf2e6d0, 0xe6dccb, 0xdcd3c4, 0xf0dcc0], brick: [0xc9785a, 0xb96a50, 0xd48e6a], plaster: [0xf3ead6, 0xe7d9bd, 0xdfe6e0, 0xf0d9c0, 0xd9e2ea] };
export const ROOFS = { g: [0xa9b2b9, 0x98a2ab, 0xb9c0c4, 0x8d979f, 0xa7b4bd], r: [0xd9653f, 0xc9573a, 0xdb7a52], d: [0x8c3b3e, 0x7d3638], b: [0x7d5a47, 0x6d4d40, 0x8a6650] };

export function buildVariants() {
  return VARIANTS.map(v => {
    const b = new Builder(); v.build(b);
    const parts = Object.entries(b.g).map(([k, o]) => {
      const [mat, role] = k.split('|'), g = new THREE.BufferGeometry();
      for (const [n, a, s] of [['position', o.p, 3], ['normal', o.n, 3], ['uv', o.uv, 2], ['color', o.c, 3]]) g.setAttribute(n, new THREE.Float32BufferAttribute(a, s));
      return { mat, role, geo: g };
    });
    return { ...v, parts, tris: parts.reduce((s, p) => s + p.geo.attributes.position.count / 3, 0) };
  });
}
// hər bina üçün: variant, matris, rənglər
export function planHouses(pads, ground, rand) {
  return pads.map(p => {
    let w = p.w, d = p.d, yaw = p.rot; if (d > w) { [w, d] = [d, w]; yaw += Math.PI / 2; }
    let best = 1e9, vi = 0;
    VARIANTS.forEach((v, i) => { if (v.only) return; const a = w / v.W, c = d / v.D, s = Math.max(a, 1 / a) * Math.max(c, 1 / c) * Math.max(a / c, c / a) ** .6 * (v.mats.includes(p.roof) ? 1 : 1.35) * (1 + rand() * .25) * (v.shed && w * d > 75 ? 1.6 : 1); if (s < best) { best = s; vi = i; } });
    if (p.style) vi = VARIANTS.findIndex(v => v.only === p.style);
    const v = VARIANTS[vi], front = q => { const X = p.x + Math.sin(q) * (d / 2 + 4), Y = p.y - Math.cos(q) * (d / 2 + 4); let m = 99; for (const o of ground.nearRoads(X, Y).values()) m = Math.min(m, o.d); return m; };
    if (front(yaw + Math.PI) < front(yaw)) yaw += Math.PI;                                   // ön tərəf yola baxsın
    const sx = w / v.W, sz = d / v.D, sy = Math.min(1.12, Math.max(.72, Math.sqrt(sx * sz))) * (.96 + rand() * .08);
    const pick = a => a[rand() * a.length | 0], wm = [3, 5, 8].includes(vi) ? 'plaster' : vi === 2 ? 'brick' : 'stone';
    return { vi, m: new THREE.Matrix4().compose(V(p.x, p.h, -p.y), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), yaw), V(sx, sy, sz)),
      wall: new THREE.Color(pick(WALLS[wm])), wall2: new THREE.Color(pick(WALLS.brick)), roof: new THREE.Color(pick(ROOFS[p.roof])) };
  });
}
export function instanceHouses(variants, plan, mats) {
  const G = new THREE.Group(); G.name = 'evler'; const W = new THREE.Color(1, 1, 1);
  variants.forEach((v, vi) => {
    const L = plan.filter(p => p.vi === vi); if (!L.length) return;
    for (const q of v.parts) { const m = new THREE.InstancedMesh(q.geo, mats[q.mat], L.length); m.name = `ev${vi + 1}_${q.mat}_${q.role}`; L.forEach((p, i) => { m.setMatrixAt(i, p.m); m.setColorAt(i, q.role === 'fix' ? W : p[q.role]); }); m.castShadow = m.receiveShadow = true; m.computeBoundingSphere(); G.add(m); }
  });
  return G;
}
