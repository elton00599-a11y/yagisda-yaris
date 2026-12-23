// Relyef + yol profilləri. Three.js-dən asılı deyil (node ilə yoxlanılır). x şərq, n şimal, hündürlük metr.
export const INNER = 320, CELL = 2.5, SHOULDER = 1.6;
export const CLIMB_DEG = 30;                                  // qırmızı yolun dikliyi (dərəcə)
const DITCH = 0.4, BLEND = 18;
const ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const mix = (a, b, t) => a + (b - a) * t;

export function createGround(map, terr) {
  const { heights: A, step, half } = terr, N = A.length, base = 900;
  const at = (r, c) => A[Math.min(N - 1, Math.max(0, r))][Math.min(N - 1, Math.max(0, c))] - base;
  const cr = (a, b, c, d, t) => b + .5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
  function raw0(x, n) {
    const u = (x + half) / step, v = (half - n) / step, c = Math.floor(u), r = Math.floor(v), q = [];
    for (let k = -1; k < 3; k++) q.push(cr(at(r + k, c - 1), at(r + k, c), at(r + k, c + 1), at(r + k, c + 2), u - c));
    return cr(...q, v - r);
  }
  function gauss(z, sig, closed) {
    const R = Math.ceil(sig * 3), n = z.length;
    return z.map((_, i) => {
      let s = 0, w = 0;
      for (let k = -R; k <= R; k++) {
        let j = i + k; let v; if (closed) v = z[(j % n + n) % n]; else if (j < 0) v = 2 * z[0] - z[Math.min(n - 1, -j)]; else if (j >= n) v = 2 * z[n - 1] - z[Math.max(0, 2 * n - 2 - j)]; else v = z[j]; // uclarda meyl saxlanılır
        const g = Math.exp(-k * k / (2 * sig * sig)); s += v * g; w += g;
      }
      return s / w;
    });
  }
  function clampSlope(z, ds, max, closed, lock = new Set()) {
    const n = z.length, m = max * ds;
    for (let it = 0; it < 6000; it++) {
      let worst = 0;
      for (let i = 0; i < (closed ? n : n - 1); i++) {
        const j = (i + 1) % n, d = z[j] - z[i], e = Math.abs(d) - m;
        if (e > 1e-3) { const L = lock.has(i), K = lock.has(j); if (L && K) continue; const c = Math.sign(d) * e / (L || K ? 1 : 2); if (!L) z[i] += c; if (!K) z[j] -= c; worst = Math.max(worst, e); }
      }
      if (worst < 2e-3) break;
    }
    return z;
  }
  // ---- dağ: qırmızı yol CLIMB_DEG ilə qalxsın deyə relyefə əlavə olunan hündürlük
  const LP = map.loop.pts, [ca, cb] = map.climb, lift = [];
  {
    let z = raw0(...LP[ca]), s = 0; const tot = (cb - ca) * 2, g = Math.tan(CLIMB_DEG * Math.PI / 180);
    for (let i = ca; i <= cb; i++) { if (i % 4 === 0 || i === cb) lift.push([...LP[i], z - raw0(...LP[i])]); s += 2; z += 2 * g * ss(-6, 44, s) * (1 - .9 * ss(tot - 34, tot, s)); }
  }
  const TOP = lift[lift.length - 1][2];
  function raw(x, n) {
    let a = 0, w = 0; for (const [u, v, l] of lift) { const q = 1 / ((u - x) ** 2 * .35 + (v - n) ** 2 + 500) ** 2; a += l * q; w += q; }
    const side = 1 - ss(260, 1250, Math.abs(x - 20)), north = 1 - ss(420, 2000, n), south = ss(-420, -170, n);
    return raw0(x, n) + a / w * side * north * south;
  }
  // ---- yollar; 0 = dövrə, sonra uzunluğa görə
  const roads = [{ pts: map.loop.pts, width: map.loop.width, closed: true, loop: true },
    ...map.roads.filter(r => !(r.pts.length < 18 && r.pts.every(p => map.loop.pts.some(q => Math.hypot(p[0] - q[0], p[1] - q[1]) < 14)))).map(r => ({ pts: r.pts, width: r.width, closed: false })).sort((a, b) => b.pts.length - a.pts.length)];
  const segs = new Map(), KS = 12, key = (i, j) => i * 1000 + j;
  function addSegs(ri) {
    const r = roads[ri], n = r.pts.length;
    for (let i = 0; i < (r.closed ? n : n - 1); i++) {
      const a = r.pts[i], b = r.pts[(i + 1) % n], s = [ri, i, (i + 1) % n];
      const x0 = Math.floor(Math.min(a[0], b[0]) / KS), x1 = Math.floor(Math.max(a[0], b[0]) / KS), y0 = Math.floor(Math.min(a[1], b[1]) / KS), y1 = Math.floor(Math.max(a[1], b[1]) / KS);
      for (let u = x0; u <= x1; u++) for (let v = y0; v <= y1; v++) { const k = key(u, v); segs.has(k) || segs.set(k, []); segs.get(k).push(s); }
    }
  }
  // hər yol üçün ən yaxın nöqtə: Map(ri -> {d,z})
  function nearRoads(x, n, below = 1e9, R = 2) {
    const o = new Map(), u = Math.floor(x / KS), v = Math.floor(n / KS);
    for (let i = u - R; i <= u + R; i++) for (let j = v - R; j <= v + R; j++) for (const [ri, a, b] of segs.get(key(i, j)) || []) {
      if (ri >= below) continue;
      const r = roads[ri], p = r.pts[a], q = r.pts[b], dx = q[0] - p[0], dy = q[1] - p[1];
      const t = Math.min(1, Math.max(0, ((x - p[0]) * dx + (n - p[1]) * dy) / (dx * dx + dy * dy || 1)));
      const d = Math.hypot(p[0] + dx * t - x, p[1] + dy * t - n), c = o.get(ri);
      if (!c || d < c.d) o.set(ri, { d, z: mix(r.z[a], r.z[b], t) });
    }
    return o;
  }
  roads.forEach((r, ri) => {
    const len = r.pts.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - r.pts[i][0], p[1] - r.pts[i][1]), 0), ds = len / (r.pts.length - 1);
    let z = r.pts.map(p => raw(...p));
    z = gauss(z, r.loop ? 7 : 5, r.closed); z = clampSlope(z, ds, r.loop ? .62 : .66, r.closed); z = gauss(z, r.loop ? 4 : 2, r.closed);
    if (!r.loop) for (let it = 0; it < 6; it++) {            // qoşulduğu yolun hündürlüyünə bağla
      const pins = [];
      r.pts.forEach((p, i) => { for (const [k, o] of nearRoads(...p, ri, 1)) if (o.d < roads[k].width / 2 + 1) pins.push([i, o.z - z[i]]); });
      if (!pins.length) break;
      z = z.map((v, i) => { let s = 0, w = 0, m = 0; for (const [j, d] of pins) { const g = Math.exp(-(((i - j) * ds / 18) ** 2)); s += d * g; w += g; m = Math.max(m, g); } return w > 1e-9 ? v + s / w * m : v; });
      if (it === 5) z = clampSlope(z, ds, .7, false, new Set(pins.map(q => q[0])));
    }
    r.z = z; r.ds = ds; addSegs(ri);
  });
  // yol səthinin hündürlüyü: aşağı prioritetli yol yuxarı prioritetliyə hamar keçir
  function roadHeight(ri, x, n, z) {
    if (!ri) return z;
    let bt = 1, bz = 0;
    for (const [k, o] of nearRoads(x, n, ri, 1)) { const t = ss(roads[k].width / 2, roads[k].width / 2 + 11, o.d); if (t < bt) { bt = t; bz = o.z; } }
    return bt < 1 ? mix(bz - .03, z, bt) : z;
  }
  const pads = [...map.buildings, { ...map.shop, shop: true }].map(b => ({ ...b, c: Math.cos(b.rot), s: Math.sin(b.rot) }));
  function natural(x, n) {                                   // relyef + yol yarğanları, xəndəksiz
    let h = raw(x, n), dm = 1e9, s = 0, w = 0, cap = 1e9;
    for (const [k, o] of nearRoads(x, n)) { const e = Math.max(0, o.d - roads[k].width / 2 - 1); if (e < BLEND) { const g = (1 - e / BLEND) ** 2 / (e * e + .05); const z = roadHeight(k, x, n, o.z); s += z * g; w += g; if (e < 3.2) cap = Math.min(cap, z); } dm = Math.min(dm, o.d - roads[k].width / 2); }
    if (w) h = mix(s / w, h, ss(0, BLEND, dm - 1));
    return { h: Math.min(h, cap), dm };
  }
  for (const b of pads) {
    let s = 0; for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) { const u = i * b.w / 2, v = j * b.d / 2; s += natural(b.x + u * b.c - v * b.s, b.y + u * b.s + v * b.c).h; }
    b.h0 = s / 9; b.h = b.h0 - 1.6;                         // döşəmə yamacın içinə bir az kəsilir
  }
  function height(x, n) {                                    // torpaq şəbəkəsinin hündürlüyü
    let { h, dm } = natural(x, n), s = 0, w = 0, dp = 1e9, own = null;
    for (const b of pads) {
      const dx = x - b.x, dy = n - b.y; if (Math.abs(dx) > 24 || Math.abs(dy) > 24) continue;
      const u = Math.abs(dx * b.c + dy * b.s) - b.w / 2, v = Math.abs(-dx * b.s + dy * b.c) - b.d / 2, d = Math.hypot(Math.max(u, 0), Math.max(v, 0));
      if (u < -1.2 && v < -1.2) own = b.h;
      if (d < 5) { const g = (1.0001 - ss(1.3, 5, d)) * Math.exp((h - b.h) * .9); s += b.h * g; w += g; dp = Math.min(dp, d); } // qonşu terraslarda aşağıdakı üstündür
    }
    if (own !== null) { s = own; w = 1; dp = 0; }
    // yalnız kəsmə: evin aşağı tərəfinə torpaq doldurulmur, orada daş bünövrə görünür
    if (w) h = Math.min(h, mix(h, s / w, (1 - ss(1.3, 5, dp)) * ss(3.7, 6.5, dm)));
    return h - (DITCH + .2) * (1 - ss(3.7, 6, dm));
  }
  const shop = pads.find(b => b.shop); shop.h = nearRoads(shop.x + Math.sin(shop.rot) * shop.d / 2, shop.y - Math.cos(shop.rot) * shop.d / 2).get(0).z + .1;
  for (let it = 0; it < 6; it++) {                           // yolun yanındakı evlər yol səviyyəsinə uyğunlaşsın
    for (const b of pads) if (!b.shop) {     // döşəmə ətraf torpaqdan aşağıda qalmasın
    let m = -1e9; for (const i of [-1, -.5, 0, .5, 1]) for (const j of [-1, 0, 1]) { const u = i * (b.w / 2 - .4), v = j * (b.d / 2 - .4); m = Math.max(m, height(b.x + u * b.c - v * b.s, b.y + u * b.s + v * b.c)); }
    b.h = Math.max(b.h, m - 1.6);
    }
  }
  const edge = (x, n) => {                                   // daxili/xarici şəbəkə tikişi
    const f = (a, b, t) => mix(a, b, t);
    if (Math.abs(x) >= INNER) { const k = Math.floor(n / step) * step; return f(raw(x, k), raw(x, k + step), (n - k) / step); }
    const k = Math.floor(x / step) * step; return f(raw(k, n), raw(k + step, n), (x - k) / step);
  };
  const M = 2 * INNER / CELL + 1, grid = new Float32Array(M * M), dist = new Float32Array(M * M);
  for (let r = 0; r < M; r++) for (let c = 0; c < M; c++) {
    const x = -INNER + c * CELL, n = INNER - r * CELL, i = r * M + c, bd = INNER - Math.max(Math.abs(x), Math.abs(n));
    grid[i] = bd < 1e-6 ? edge(x, n) : mix(raw(x, n), height(x, n), ss(0, 18, bd));
    let d = 99; for (const [k, o] of nearRoads(x, n)) d = Math.min(d, o.d - roads[k].width / 2); dist[i] = d;
  }
  function surface(x, n) {                                   // şəbəkə üçbucaqlarına uyğun
    const u = (x + INNER) / CELL, v = (INNER - n) / CELL, c = Math.min(M - 2, Math.max(0, Math.floor(u))), r = Math.min(M - 2, Math.max(0, Math.floor(v))), a = u - c, b = v - r;
    const p = grid[r * M + c], q = grid[r * M + c + 1], s = grid[(r + 1) * M + c], t = grid[(r + 1) * M + c + 1];
    return a + b <= 1 ? p + (q - p) * a + (s - p) * b : t + (s - t) * (1 - a) + (q - t) * (1 - b);
  }
  // yol lentləri: hər kəsikdə 8 nöqtə [sol çiyin ... sağ çiyin]; çiyin həmişə torpağa girir
  const COL = [-1, -.98, -.55, -.2, .2, .55, .98, 1];
  const ribbons = roads.map((r, ri) => {
    const n = r.pts.length, rows = [];
    for (let i = 0; i < n; i++) {
      const a = r.pts[r.closed ? (i + n - 1) % n : Math.max(0, i - 1)], b = r.pts[r.closed ? (i + 1) % n : Math.min(n - 1, i + 1)];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l, p = r.pts[i];
      rows.push(COL.map((c, k) => {
        const sh = k === 0 || k === COL.length - 1, o = -c * (r.width / 2) - (sh ? Math.sign(c) * SHOULDER : 0), x = p[0] + nx * o, y = p[1] + ny * o;
        const h = roadHeight(ri, x, y, r.z[i]); return [x, sh ? Math.min(h - DITCH - .35, surface(x, y) - .15) : h, y];
      }));
    }
    return { rows, closed: r.closed, loop: !!r.loop };
  });
  return { raw, top: TOP, shop, surface, natural, nearRoads, roads, ribbons, pads, grid, dist, M, base, step, half };
}
