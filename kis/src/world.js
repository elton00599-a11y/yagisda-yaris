import * as THREE from 'three'; import { INNER, CELL } from './ground.js'; import { rng } from './rng.js';
// quru açıqlıqlar və tarlalar (skrinşota baxaraq): px mərkəz, yarımox, bucaq
const DRY = [[160, 505, 62, 60, 0], [343, 535, 24, 78, 0], [385, 500, 18, 45, 0], [455, 560, 75, 65, 0], [500, 605, 100, 22, -8], [245, 560, 45, 45, 0], [88, 685, 22, 40, 0], [208, 660, 45, 25, 0], [245, 715, 30, 22, 0], [632, 672, 15, 42, 0], [665, 625, 22, 16, 0], [868, 530, 20, 38, -20], [20, 490, 25, 22, 0], [600, 590, 18, 32, 0], [100, 575, 20, 28, 35], [700, 905, 16, 24, -30], [747, 915, 11, 22, -15], [232, 1080, 14, 45, 0], [70, 1100, 16, 35, -30], [660, 1090, 11, 28, 0], [890, 1130, 14, 28, 0], [740, 1060, 22, 18, 0], [275, 950, 16, 30, -20], [530, 775, 30, 22, 0]];
export const dryness = (x, n) => { const px = x / .431 + 460.5, py = 858 - n / .431; let m = 0; for (const [a, b, u, v, g] of DRY) { const t = g * Math.PI / 180, c = Math.cos(t), s = Math.sin(t), dx = px - a, dy = py - b, q = Math.hypot((dx * c + dy * s) / u, (-dx * s + dy * c) / v); m = Math.max(m, Math.min(1, Math.max(0, (1.05 + noise(x / 9, n / 9) * .35 - q) * 3))); } return m; };
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
export const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, a = f * f * (3 - 2 * f), b = g * g * (3 - 2 * g); return (hash(i, j) * (1 - a) + hash(i + 1, j) * a) * (1 - b) + (hash(i, j + 1) * (1 - a) + hash(i + 1, j + 1) * a) * b; };
const K = h => new THREE.Color(h), FC = K(0), GR = K(0x808c5a), GR2 = K(0x68794a), FOR = K(0x4d6643), FOR2 = K(0x3c563a), DR = K(0xc4b083), DR2 = K(0xb09a72), ROCK = K(0x9a9284), DIRT = K(0xb8a27c);

export function buildTerrain(g, mat) {
  const G = new THREE.Group(); G.name = 'relyef'; const c = new THREE.Color();
  const color = (x, n, slope, h) => {
    const a = noise(x / 23, n / 23), b = noise(x / 7 + 9, n / 7), e = Math.hypot(x + 10, n + 5) + a * 90, f = Math.min(1, Math.max(0, (e - 230) / 90)), near = Math.max(Math.abs(x), Math.abs(n)) < 330;
    c.copy(GR).lerp(GR2, a * .8 + b * .2).lerp(FC.copy(FOR).lerp(FOR2, a * .8 + b * .2), f);
    const d = near ? dryness(x, n) : Math.max(0, noise(x / 160 + 5, n / 130) - .68) * 2.6; if (d) c.lerp(b > .5 ? DR : DR2, Math.min(1, d));
    const st = near ? 1.15 : .75; if (slope > st) c.lerp(ROCK, Math.min(near ? .6 : .85, (slope - st) * (near ? .8 : 1.6))); return c.multiplyScalar(.94 + hash(x, n) * .1);
  };
  const tri = (P, Cc, p) => { const [a, b, d] = p, ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const x = (a[0] + b[0] + d[0]) / 3, n = -(a[2] + b[2] + d[2]) / 3; color(x, n, Math.hypot(nx, nz) / ny, a[1]); if (p.dirt) c.lerp(DIRT, p.dirt); for (const q of p.slice(0, 3)) { P.push(...q); Cc.push(c.r, c.g, c.b); } };
  const add = (P, Cc, name) => { const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); o.setAttribute('color', new THREE.Float32BufferAttribute(Cc, 3)); o.computeVertexNormals(); const m = new THREE.Mesh(o, mat); m.receiveShadow = true; m.name = name; G.add(m); };
  const { M, grid, dist } = g, Q = 32, v = (r, k) => [-INNER + k * CELL, grid[r * M + k], -INNER + r * CELL];
  for (let R = 0; R < M - 1; R += Q) for (let S = 0; S < M - 1; S += Q) {
    const P = [], Cc = [];
    for (let r = R; r < Math.min(M - 1, R + Q); r++) for (let k = S; k < Math.min(M - 1, S + Q); k++) {
      const a = v(r, k), b = v(r, k + 1), d = v(r + 1, k), e = v(r + 1, k + 1), D = Math.min(1, Math.max(0, 1 - (dist[r * M + k] - 1.2) / 2.2)) * .85;
      for (const t of [[a, d, b], [b, d, e]]) { t.dirt = D; tri(P, Cc, t); }
    }
    add(P, Cc, `torpaq_${R / Q}_${S / Q}`);
  }
  // ətraf dağlar: 800 m-ə qədər 20 m, uzaqda 80 m şəbəkə
  const H = g.half, P = [], Cc = [];
  for (const [st, R, hole, dy] of [[20, 800, INNER, 0], [80, H, 720, -5]]) for (let z = -R; z < R; z += st) for (let x = -R; x < R; x += st) {
    if (x >= -hole && x < hole && z >= -hole && z < hole) continue;
    const q = (i, j) => [i, g.raw(Math.min(i, H - .01), Math.max(-j, -H + .01)) + dy, j], a = q(x, z), b = q(x + st, z), d = q(x, z + st), e = q(x + st, z + st); tri(P, Cc, [a, d, b]); tri(P, Cc, [b, d, e]);
  }
  add(P, Cc, 'daglar'); return G;
}
export function buildRoads(g, mat, surfaces = []) {
  const G = new THREE.Group(); G.name = 'yollar'; const A = K(0xb3a78f), T = K(0xc9bea6), E = K(0xa08f70), c = new THREE.Color(), base = [E, E, T, A, A, T, E, E];
  const LAT = [-1.45, -1, -.55, -.2, .2, .55, 1, 1.45], kindAt = (x, n) => { const k = [0, 0]; for (const q of surfaces) if (q.pts.some(p => Math.abs(p[0] - x) < 1.1 && Math.abs(p[1] - n) < 1.1)) k[q.kind === 'stone' ? 1 : 0] = 1; return k; };
  g.ribbons.forEach((r, ri) => {
    const Kd = r.rows.flatMap(row => { const k = kindAt((row[3][0] + row[4][0]) / 2, (row[3][2] + row[4][2]) / 2); return LAT.flatMap(l => [...k, l]); });
    const P = [], Cc = [], I = [], w = r.rows[0].length;
    r.rows.forEach(row => row.forEach(([x, y, n], k) => { P.push(x, y, -n); c.copy(base[k]).multiplyScalar(.9 + noise(x / 2.3, n / 2.3) * .16 + noise(x / 17, n / 17) * .08); Cc.push(c.r, c.g, c.b); }));
    const m = r.rows.length; for (let i = 0; i < (r.closed ? m : m - 1); i++) for (let k = 0; k < w - 1; k++) { const a = i * w + k, b = ((i + 1) % m) * w + k; I.push(a, a + 1, b, a + 1, b + 1, b); }
    const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); o.setAttribute('color', new THREE.Float32BufferAttribute(Cc, 3)); o.setAttribute('aKind', new THREE.Float32BufferAttribute(Kd, 3)); o.setIndex(I); o.computeVertexNormals();
    const s = new THREE.Mesh(o, mat); s.receiveShadow = true; s.name = r.loop ? 'dovre' : 'yol_' + ri; G.add(s);
  });
  return G;
}
