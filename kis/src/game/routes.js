// Yarış marşrutları: 0 dağ yolu (əsas dövrə), 1 kənd dövrəsi (mağaza – aşağı torpaq küçə – sol yuxarı qol – şimal yolu – şərq enişi)
export function buildRoutes(sim, g, map) {
  const A = { name: 'Dağ yolu', L: { pts: g.roads[0].pts, z: g.roads[0].z }, cps: null }, near = (r, q) => { let b = 1e9, k = 0; r.pts.forEach((p, i) => { const d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (d < b) { b = d; k = i; } }); return [k, b]; };
  A.cps = map.checkpoints.map(c => near(A.L, c)[0]);
  const road = (...q) => g.roads.slice(1).map(r => [r, q.reduce((s, p) => s + near(r, p)[1], 0)]).sort((a, b) => a[1] - b[1])[0][0], part = (r, a, b) => { const i = near(r, a)[0], j = near(r, b)[0]; return i <= j ? r.pts.slice(i, j + 1) : r.pts.slice(j, i + 1).reverse(); };
  const L0 = g.roads[0].pts, J1 = near(g.roads[0], [24, -159.5])[0], J2 = near(g.roads[0], [-17, -23])[0];
  const raw = [...L0.slice(0, J1 + 1), ...part(road([-40, -184], [-131.9, -117]), [12, -160], [-139, -101]), ...part(road([-82, -61], [-143, -94]), [-137, -92], [-58, -17]), ...part(road([-79, 20.7], [-82, 100]), [-46, -14], [-27, -29.5]), ...L0.slice(J2)];
  // 2 m addım, hamarlama, dar döngələri yalnız yerində yumşaltma
  const resample = p => { const q = [...p, p[0]], s = [0]; for (let i = 1; i < q.length; i++) s.push(s[i - 1] + Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1])); const n = Math.round(s.at(-1) / 2), o = []; let k = 1; for (let i = 0; i < n; i++) { const u = s.at(-1) * i / n; while (s[k] < u) k++; const t = (u - s[k - 1]) / (s[k] - s[k - 1] || 1); o.push([q[k - 1][0] + (q[k][0] - q[k - 1][0]) * t, q[k - 1][1] + (q[k][1] - q[k - 1][1]) * t]); } return o; };
  let P = resample(raw); const n = () => P.length, at = i => P[(i % n() + n()) % n()], turn = i => { const a = at(i - 2), b = at(i), c = at(i + 2), d = Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0]); return Math.abs(Math.atan2(Math.sin(d), Math.cos(d))); };
  for (let k = 0; k < 500; k++) { const hot = P.map((_, i) => turn(i) > 4 / 5.6); if (!hot.some(Boolean)) break; P = P.map((p, i) => { let h = 0; for (let j = -3; j <= 3; j++) if (hot[((i + j) % n() + n()) % n()]) h = Math.max(h, 1 - Math.abs(j) / 4); const a = at(i - 1), b = at(i + 1); return [p[0] + ((a[0] + b[0]) / 2 - p[0]) * h * .5, p[1] + ((a[1] + b[1]) / 2 - p[1]) * h * .5]; }); }
  P = resample(P); sim.world.step(); const z = P.map(p => { const e = [...g.nearRoads(...p).values()].sort((a, b) => a.d - b.d)[0].z; return sim.down(p[0], e + 3, -p[1], 9) ?? e; });
  const m = 11, B = { name: 'Kənd dövrəsi', L: { pts: P, z }, cps: Array.from({ length: m - 1 }, (_, i) => Math.round(P.length * (i + 1) / m)) }; return [A, B];
}
