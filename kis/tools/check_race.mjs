// Bot hər maşınla tam dövrələr sürür: ilişmə, yoldan çıxma, aşma olmamalıdır
import fs from 'node:fs'; import RAPIER from '@dimforge/rapier3d-compat'; import { createGround } from '../src/ground.js'; import { createSim, bot } from '../src/game/sim.js'; import { buildRoutes } from '../src/game/routes.js';
const J = f => JSON.parse(fs.readFileSync(new URL('../data/' + f, import.meta.url))), map = J('map.json'), log = console.warn; console.warn = () => {}; await RAPIER.init(); console.warn = log; const g = createGround(map, J('terrain_raw.json')); let bad = 0;
for (const kind of (process.argv[2] || 'vaz,niva').split(',')) {
  const s = createSim(RAPIER, g, map), route = buildRoutes(s, g, map)[+(process.argv[4] || 0)]; s.setRoute(route); let off = 0; for (const p of route.L.pts) { const o = Math.min(...[...g.nearRoads(...p)].map(([k, q]) => q.d - g.roads[k].width / 2)); off = Math.max(off, o); } console.log(route.name, route.L.pts.length * 2, 'm, xətt yolun kənarına ən yaxın', (-off).toFixed(1), 'm'); const LAPS = +(process.argv[3] || 2); s.setCar(kind); s.place(s.N - 4); let i = s.N - 4, prev = i, prog = -4, t = 0, slow = 0, stuck = 0, worst = 0, vmax = 0, vclimb = 99, tilt = 1, laps = [], t0 = 0; const [ca, cb] = +(process.argv[4] || 0) ? [route.L.pts.length, -1] : map.climb, tr = [];
  while (laps.length < LAPS && t < 400) {
    const o = s.locate(s.car.body.translation(), i); i = o.i; let d = i - prev; if (d > s.N / 2) d -= s.N; if (d < -s.N / 2) d += s.N; prog += d; prev = i; worst = Math.max(worst, o.d); s.step(t < 1 ? { t: 0, b: 1, s: 0 } : bot(s, i)); t += s.DT; const v = s.car.speed; vmax = Math.max(vmax, v); tilt = Math.min(tilt, s.car.upv[1]); if (i > ca + 40 && i < cb - 20) vclimb = Math.min(vclimb, v);
    slow = t > 3 && v < .8 ? slow + s.DT : 0; if (slow > 2.5) { stuck++; if (tr.length < 6) tr.push([i, s.L.pts[i].map(Math.round).join(), 'yan ' + o.d.toFixed(1), 'v ' + v.toFixed(1)].join(' ')); s.place(i); slow = 0; } if (prog >= (laps.length + 1) * s.N) { laps.push(t - t0); t0 = t; }
  }
  // R: hər checkpoint-də dayanmış vəziyyətdən tərpənə bilməlidir
  const dead = []; for (const c of [0, ...route.cps]) { s.place(c); let j = c; for (let q = 0; q < 5; q += s.DT) { j = s.locate(s.car.body.translation(), j).i; s.step(bot(s, j)); } if (((j - c + s.N) % s.N) * 2 < 14) dead.push(c); } if (dead.length) { bad++; console.log('XƏTA yerindən qalxmır:', dead.join()); }
  const ok = laps.length === LAPS && !stuck && worst < 3.6 && tilt > .6; if (!ok) bad++;
  console.log(ok ? 'OK ' : 'XƏTA', kind, 'dövrə', laps.map(x => x.toFixed(1) + 's').join(' '), '| ilişmə', stuck, '| oxdan maks', worst.toFixed(1), 'm | maks', (vmax * 3.6).toFixed(0), 'km/s | yoxuşda min', (vclimb * 3.6).toFixed(0), 'km/s | əyilmə', (Math.acos(tilt) * 57.3).toFixed(0) + '°', tr.join(' ; '));
}
process.exit(bad ? 1 : 0);
