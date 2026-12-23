import fs from 'node:fs'; import { createGround } from '../src/ground.js';
const J = f => JSON.parse(fs.readFileSync(new URL('../data/' + f, import.meta.url)));
const t0 = Date.now(), g = createGround(J('map.json'), J('terrain_raw.json')), L = g.roads[0]; let bad = 0;
const ok = (c, m) => { console.log(c ? 'OK ' : 'XƏTA', m); if (!c) bad++; };
console.log('qurulma', Date.now() - t0, 'ms');
let poke = -9, gap = 9, gl = 0, gs = 0, jump = 0, cut = 0, where, wj;
g.ribbons.forEach((r, ri) => r.rows.forEach((row, i) => {
  const nx = r.rows[(i + 1) % r.rows.length]; if (!r.closed && i === r.rows.length - 1) return;
  if (row.some(p => Math.max(Math.abs(p[0]), Math.abs(p[2])) > 298)) return;
  for (let k = 1; k < row.length - 2; k++) for (const [u, v] of [[0, 0], [.5, .5], [.25, .7], [.7, .25]]) {
    const q = a => (row[k][a] * (1 - u) + row[k + 1][a] * u) * (1 - v) + (nx[k][a] * (1 - u) + nx[k + 1][a] * u) * v, d = g.surface(q(0), q(2)) - q(1); if (d > 0) (globalThis.P ??= new Map()).set(ri + ':' + i, [d.toFixed(2), q(0) | 0, q(2) | 0]); if (d > poke) { poke = d; where = [ri, i, q(0) | 0, q(2) | 0]; }
  }
  for (const k of [0, row.length - 1]) { const d = g.surface(row[k][0], row[k][2]) - row[k][1]; let inside = false; for (const [q, o] of g.nearRoads(row[k][0], row[k][2])) if (q !== ri && o.d < g.roads[q].width / 2 + 2) inside = true; if (!inside) gap = Math.min(gap, d); }
  const s = Math.abs(nx[3][1] - row[3][1]) / Math.hypot(nx[3][0] - row[3][0], nx[3][2] - row[3][2]); if (r.loop) gl = Math.max(gl, s); else if (s > gs) { gs = s; wj = [ri, i, row[3][0] | 0, row[3][2] | 0]; }
  if (r.loop) cut = Math.max(cut, Math.abs(g.raw(...L.pts[i]) - L.z[i]));
}));
ok(poke < 0, `torpaq yolun üstünə çıxmır (maks ${poke.toFixed(2)} m @ ${where})`);
if (globalThis.P) console.log(P.size, [...P].slice(0, 40).map(x => x.join(' ')).join(' | '));
ok(gap > 0, `yol havada qalmır: çiyin torpağa ən az ${gap.toFixed(2)} m girir`);
const [ca, cb] = J('map.json').climb, dg = i => Math.atan((L.z[i + 1] - L.z[i]) / 2) * 57.3, D = []; for (let i = ca; i < cb; i++) D.push(dg(i));
const mid = D.slice(18, -14).sort((a, b) => a - b); console.log(`    qırmızı yol: ${(L.z[cb] - L.z[ca]).toFixed(0)} m qalxır, orta hissə ${mid[0].toFixed(0)}–${mid.at(-1).toFixed(0)}°, median ${mid[mid.length >> 1].toFixed(0)}°`);
ok(gl < .7, `dövrədə maks maillik ${(Math.atan(gl) * 57.3).toFixed(0)}°`); console.log('    digər yollarda maks', (gs * 100).toFixed(0) + '%', wj, '; dövrədə maks qazma/dolğu', cut.toFixed(1), 'm');
const n = L.pts.length; ok(L.pts.every((p, i) => Math.hypot(p[0] - L.pts[(i + 1) % n][0], p[1] - L.pts[(i + 1) % n][1]) < 2.5), 'dövrədə boşluq yoxdur');
let on = 0; for (const b of g.pads) for (let u = -1; u <= 1; u += .1) for (let v = -1; v <= 1; v += .1) { const x = b.x + u * b.w / 2 * b.c - v * b.d / 2 * b.s, y = b.y + u * b.w / 2 * b.s + v * b.d / 2 * b.c; for (const [k, o] of g.nearRoads(x, y)) if (o.d < g.roads[k].width / 2) on++; }
ok(on === 0, 'heç bir ev yolun üstündə deyil'); let lo = 9, hi = -9, nh = 0; const lows = []; for (const b of g.pads) { let l1 = 9; let m = -9; for (const u of [-1, 0, 1]) for (const v of [-1, 0, 1]) { const x = b.x + u * (b.w / 2 - .5) * b.c - v * (b.d / 2 - .5) * b.s, y = b.y + u * (b.w / 2 - .5) * b.s + v * (b.d / 2 - .5) * b.c, d = g.surface(x, y) - b.h; lo = Math.min(lo, d); l1 = Math.min(l1, d); m = Math.max(m, d); } hi = Math.max(hi, m); if (m > 1.8) nh++; lows.push(l1); if (l1 < -8) console.log('      dərin:', l1.toFixed(1), b.x | 0, b.y | 0, b.w.toFixed(0) + 'x' + b.d.toFixed(0), 'pad', b.h.toFixed(0), 'yollar', [...g.nearRoads(b.x, b.y)].filter(q => q[1].d < 15).map(q => q[0] + ':' + q[1].d.toFixed(0) + 'm z' + q[1].z.toFixed(0)).join(' ')); }
lows.sort((a, b) => a - b); const up = g.pads.filter(b => !b.shop).map(b => b.h - b.h0).sort((a, b) => b - a); console.log('    təbii yamacdan yuxarı qaldırılan evlər, m:', up.slice(0, 8).map(v => v.toFixed(1)).join(' '));
console.log('    bünövrə hündürlüyü: ən çox', lows.slice(0, 6).map(v => v.toFixed(1)).join(' '), '| median', lows[lows.length >> 1].toFixed(1));
ok(lo > -22.5, `evlərin bünövrəsi torpağa çatır (ən alçaq künc ${lo.toFixed(1)} m)`); ok(nh === 0, `torpaq evin divarına qalxmır (maks ${hi.toFixed(2)} m, ${nh} ev)`); process.exit(bad ? 1 : 0);
