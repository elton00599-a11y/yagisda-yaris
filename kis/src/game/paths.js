// divar xətləri: Three.js-siz (fizika və node yoxlaması üçün)
export function leftPts(map, g, offset, r) {
  const L = g.roads[0], n = L.pts.length, a = map.climb[0], N = map.wall.end, out = [];
  for (let i = a; i < N; i++) { const p = L.pts[i], q = L.pts[(i + n - 1) % n], s = L.pts[(i + 1) % n], l = Math.hypot(s[0] - q[0], s[1] - q[1]), x = p[0] - (s[1] - q[1]) / l * offset, y = p[1] + (s[0] - q[0]) / l * offset; let up = false, open = false; for (const [k, o] of g.nearRoads(x, y)) if (k && o.d < g.roads[k].width / 2 + r + .9) { up = true; if (g.roads[k].pts.length > 45) open = true; } out.push({ x, n: y, z: L.z[i], up, open }); }
  while (out[0].up) out.shift(); while (out.at(-1).up) out.pop(); return out;
}
export const leftSegs = (map, g) => { const L = leftPts(map, g, map.wall.offset, 0), S = []; for (let i = 1; i < L.length; i++) if (!L[i].open && !L[i - 1].open) S.push([[L[i - 1].x, L[i - 1].n, L[i - 1].z], [L[i].x, L[i].n, L[i].z]]); return S; };
