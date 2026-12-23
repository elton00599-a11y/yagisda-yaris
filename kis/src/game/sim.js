// Kiş yarışının fizikası (Rapier). DOM/Three asılılığı yoxdur, node ilə də yoxlanılır.
import { leftSegs } from './paths.js';
export const CARS = {
  vaz: { name: 'LADA 2107', m: 1030, hw: .78, hl: 2.05, ax: 1.212, tx: .675, R: .287, P: 82000, acc: 9.6, lock: .56, grip: 1.75, top: 41 },
  niva: { name: 'LADA NİVA', m: 1210, hw: .80, hl: 1.84, ax: 1.10, tx: .705, R: .342, P: 88000, acc: 10.2, lock: .58, grip: 1.95, top: 36 },
  r34: { name: 'SKYLINE R34', m: 1500, hw: .87, hl: 2.2, ax: 1.3325, tx: .72, R: .3245, P: 150000, acc: 11.4, lock: .56, grip: 1.9, top: 52 },
};
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export function createSim(R, g, map) {
  const G = 11, world = new R.World({ x: 0, y: -G, z: 0 }), DT = 1 / 120; let L = g.roads[0], N = L.pts.length; world.timestep = DT;
  const fixed = world.createRigidBody(R.RigidBodyDesc.fixed()), stat = (d, f = .5) => world.createCollider(d.setFriction(f).setRestitution(.05), fixed);
  { // torpaq
    const M = g.M, st = 640 / (M - 1), V = new Float32Array(M * M * 3), I = new Uint32Array((M - 1) ** 2 * 6); let q = 0;
    for (let r = 0; r < M; r++) for (let c = 0; c < M; c++) { const i = r * M + c; V[i * 3] = -320 + c * st; V[i * 3 + 1] = g.grid[i]; V[i * 3 + 2] = -320 + r * st; if (r < M - 1 && c < M - 1) { I.set([i, i + M, i + 1, i + 1, i + M, i + M + 1], q); q += 6; } }
    stat(R.ColliderDesc.trimesh(V, I, R.TriMeshFlags.FIX_INTERNAL_EDGES), .9);
  }
  for (const r of g.ribbons) { // yollar
    const w = r.rows[0].length, m = r.rows.length, V = new Float32Array(r.rows.flat().flatMap(([x, y, n]) => [x, y, -n])), I = []; for (let i = 0; i < (r.closed ? m : m - 1); i++) for (let k = 0; k < w - 1; k++) { const a = i * w + k, b = ((i + 1) % m) * w + k; I.push(a, a + 1, b, a + 1, b + 1, b); }
    stat(R.ColliderDesc.trimesh(V, new Uint32Array(I), R.TriMeshFlags.FIX_INTERNAL_EDGES), .9);
  }
  const yaw = a => ({ x: 0, y: Math.sin(a / 2), z: 0, w: Math.cos(a / 2) }), box = (x, y, z, hx, hy, hz, a, f = .12) => stat(R.ColliderDesc.cuboid(hx, hy, hz).setTranslation(x, y, z).setRotation(yaw(a)), f);
  for (const b of g.pads) if (b.shop) { const s = Math.sin(b.rot), c = Math.cos(b.rot); box(b.x - .2 * c - 2.2 * s, b.h, -b.y + .2 * s - 2.2 * c, 5, 7, 3.6, b.rot); box(b.x - .4 * s, b.h - 1.4, -b.y - .4 * c, 5.5, 1.52, 5.6, b.rot, .8); } else box(b.x, b.h - 8, -b.y, b.w / 2 - .6, 15, b.d / 2 - .6, b.rot);
  const seg = (a, b, h, t = .28) => { const X = b[0] - a[0], Y = b[1] - a[1], l = Math.hypot(X, Y); if (l < .05) return; const z = (a[2] + b[2]) / 2; box((a[0] + b[0]) / 2, z + h / 2 - 4, -(a[1] + b[1]) / 2, l / 2 + .05, h / 2 + 4, t, Math.atan2(Y, X)); };
  for (const [a, b] of leftSegs(map, g)) seg(a, b, 5);
  for (const w of map.walls) for (let i = 1; i < w.pts.length; i++) { const f = p => { const o = [...g.nearRoads(...p).values()].sort((x, y) => x.d - y.d)[0]; return [...p, Math.max(g.surface(...p), o ? o.z - 1 : -1e3)]; }; seg(f(w.pts[i - 1]), f(w.pts[i]), w.kind === 'low' ? 1.8 : 5); }
  for (const [x, z, hx, hz] of [[312, 0, 1, 312], [-312, 0, 1, 312], [0, 312, 312, 1], [0, -312, 312, 1]]) box(x, 100, z, hx, 300, hz, 0);
  // maşın
  let car = null;
  function pose(i, back = 0) { const k = ((Math.round(i) % N) + N) % N, p = L.pts[k], a = L.pts[(k + 2) % N], b = L.pts[(k + N - 2) % N], h = Math.atan2(a[0] - b[0], -(a[1] - b[1])), run = Math.hypot(a[0] - b[0], a[1] - b[1]), pitch = -Math.atan2(L.z[(k + 2) % N] - L.z[(k + N - 2) % N], run); const cy = Math.cos(h / 2), sy = Math.sin(h / 2), cx = Math.cos(pitch / 2), sx = Math.sin(pitch / 2); return { x: p[0], y: L.z[k] + .35, z: -p[1], q: { x: cy * sx, y: sy * cx, z: -sy * sx, w: cy * cx } }; }
  function setCar(kind) {
    if (car) { world.removeVehicleController(car.v); world.removeRigidBody(car.body); }
    const K = CARS[kind], body = world.createRigidBody(R.RigidBodyDesc.dynamic().setCanSleep(false).setLinearDamping(.02).setAngularDamping(.9).setCcdEnabled(true));
    const ix = K.m / 3 * (.6 ** 2 + K.hl ** 2) * .9, iy = K.m / 3 * (K.hw ** 2 + K.hl ** 2) * .85, iz = K.m / 3 * (K.hw ** 2 + .6 ** 2) * 1.6;
    body.setAdditionalMassProperties(K.m, { x: 0, y: .34, z: 0 }, { x: ix, y: iy, z: iz }, { x: 0, y: 0, z: 0, w: 1 }, true);
    world.createCollider(R.ColliderDesc.roundCuboid(K.hw - .12, .25, K.hl - .32, .12).setTranslation(0, .93, 0).setDensity(0).setFriction(.1).setRestitution(.12), body);
    const v = world.createVehicleController(body); v.indexUpAxis = 1; v.setIndexForwardAxis = 2;
    const S0 = .26; for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { v.addWheel({ x: sx * K.tx, y: K.R + S0 - .06, z: sz * K.ax }, { x: 0, y: -1, z: 0 }, { x: -1, y: 0, z: 0 }, S0, K.R); const i = v.numWheels() - 1; v.setWheelSuspensionStiffness(i, 42); v.setWheelSuspensionCompression(i, 3.4); v.setWheelSuspensionRelaxation(i, 4.6); v.setWheelMaxSuspensionTravel(i, .22); v.setWheelMaxSuspensionForce(i, K.m * 45); v.setWheelFrictionSlip(i, K.grip); v.setWheelSideFrictionStiffness(i, 1); }
    car = { kind, K, body, v, steer: 0, S0, speed: 0, up: 1, air: 0, input: { t: 0, b: 0, s: 0 } }; return car;
  }
  function place(i) { const p = pose(i); car.body.setTranslation(p, true); car.body.setRotation(p.q, true); car.body.setLinvel({ x: 0, y: 0, z: 0 }, true); car.body.setAngvel({ x: 0, y: 0, z: 0 }, true); car.steer = 0; car.air = 0; }
  // istənilən yolun ən yaxın nöqtəsinə, maşının baxdığı istiqamətə uyğun qoy
  function placeRoad() {
    const p = car.body.translation(), f = rot(car.body.rotation(), 0, 0, 1); let b = 1e9, r = 0, k = 0; g.roads.forEach((q, i) => q.pts.forEach((t, j) => { if (Math.max(Math.abs(t[0]), Math.abs(t[1])) > 292) return; const d = (t[0] - p.x) ** 2 + (t[1] + p.z) ** 2; if (d < b) { b = d; r = i; k = j; } }));
    const q = g.roads[r], n = q.pts.length, at = i => q.closed ? (i + n) % n : clamp(i, 0, n - 1), a = at(k + 2), c = at(k - 2), dx = q.pts[a][0] - q.pts[c][0], dz = -(q.pts[a][1] - q.pts[c][1]), s = dx * f[0] + dz * f[2] >= 0 ? 1 : -1, h = Math.atan2(dx * s, dz * s), pt = -Math.atan2((q.z[a] - q.z[c]) * s, Math.hypot(dx, dz) || 1), cy = Math.cos(h / 2), sy = Math.sin(h / 2), cx = Math.cos(pt / 2), sx = Math.sin(pt / 2);
    car.body.setTranslation({ x: q.pts[k][0], y: q.z[k] + .4, z: -q.pts[k][1] }, true); car.body.setRotation({ x: cy * sx, y: sy * cx, z: -sy * sx, w: cy * cx }, true); car.body.setLinvel({ x: 0, y: 0, z: 0 }, true); car.body.setAngvel({ x: 0, y: 0, z: 0 }, true); car.steer = 0; car.air = 0;
  }
  const rot = (q, x, y, z) => { const a = q.w * x + q.y * z - q.z * y, b = q.w * y + q.z * x - q.x * z, c = q.w * z + q.x * y - q.y * x, d = -q.x * x - q.y * y - q.z * z; return [a * q.w - d * q.x - b * q.z + c * q.y, b * q.w - d * q.y - c * q.x + a * q.z, c * q.w - d * q.z - a * q.y + b * q.x]; };
  // input: t qaz 0..1, b əyləc 0..1, s sükan -1..1 (+ sola)
  function step(inp) {
    const { K, body, v } = car, q = body.rotation(), f = rot(q, 0, 0, 1), u = rot(q, 0, 1, 0), lv = body.linvel(), sp = lv.x * f[0] + lv.y * f[1] + lv.z * f[2], a = Math.abs(sp); car.speed = sp; car.f = f; car.upv = u;
    const lock = K.lock / (1 + (a / 13) ** 1.6), tgt = clamp(inp.s, -1, 1) * lock; car.steer += clamp(tgt - car.steer, -DT * 3.2, DT * 3.2);
    let F = 0, B = 0; const pw = Math.min(K.m * K.acc, K.P / Math.max(a, 2)); if (inp.t > 0) { if (sp < -1) B = inp.t; else F = inp.t * pw * (sp > K.top ? 0 : 1); } if (inp.b > 0) { if (sp > .8) B = inp.b; else F = -inp.b * K.m * 6.5 * (sp < -8 ? 0 : 1); } if (!inp.t && !inp.b) B = a < .6 ? .5 : .02;
    let gr = 0; for (let i = 0; i < 4; i++) { v.setWheelSteering(i, i < 2 ? car.steer : 0); v.setWheelEngineForce(i, F / 4); v.setWheelBrake(i, B * K.m * .042); v.setWheelFrictionSlip(i, K.grip * (i < 2 ? 1 : 1.03)); if (v.wheelIsInContact(i)) gr++; }
    v.updateVehicle(DT, undefined, undefined, c => c.parent()?.handle !== body.handle && !c.isSensor()); car.ground = gr; car.air = gr ? 0 : car.air + DT; car.drive = F;
    const dn = gr ? K.m * (1.4 + .012 * a * a) : 0, dr = .42 * a; body.resetForces(true); body.addForce({ x: -u[0] * dn - lv.x * dr, y: -u[1] * dn - lv.y * dr, z: -u[2] * dn - lv.z * dr }, true);
    if (!gr) { const w = body.angvel(); body.setAngvel({ x: w.x * .985, y: w.y * .99, z: w.z * .985 }, true); }
    world.step();
  }
  // dövrədəki yer
  function locate(p, last = -1) { let b = 1e9, k = 0; const near = last >= 0; for (let j = near ? -14 : 0; j < (near ? 15 : N); j++) { const i = (((near ? last : 0) + j) % N + N) % N, d = (L.pts[i][0] - p.x) ** 2 + (L.pts[i][1] + p.z) ** 2 + (L.z[i] - p.y) ** 2 * .2; if (d < b) { b = d; k = i; } } return { i: k, d: Math.sqrt(b) }; }
  const down = (x, y, z, len) => { const h = world.castRay(new R.Ray({ x, y, z }, { x: 0, y: -1, z: 0 }), len, true, R.QueryFilterFlags?.ONLY_FIXED ?? 1); return h ? y - h.timeOfImpact : null; };
  return { world, R, DT, down, setRoute(r) { L = r.L; N = L.pts.length; }, get N() { return N; }, get L() { return L; }, setCar, place, placeRoad, pose, step, locate, rot, box, get car() { return car; }, stat };
}
// bot: xətti izləyir, döngədən əvvəl yavaşlayır
export function bot(sim, i, k = 1) {
  const { L, N, car } = sim, p = car.body.translation(), v = Math.max(0, car.speed), at = j => { const q = L.pts[((j % N) + N) % N]; return [q[0], -q[1]]; }, la = Math.round(clamp(2 + v * .19, 2.5, 7)), t = at(i + la), dx = t[0] - p.x, dz = t[1] - p.z, f = car.f || sim.rot(car.body.rotation(), 0, 0, 1), h = Math.atan2(f[0], f[2]); let e = Math.atan2(dx, dz) - h; e = Math.atan2(Math.sin(e), Math.cos(e));
  let lim = 60; for (let d = 1; d < 26; d++) { const a = at(i + d - 2), b = at(i + d), c = at(i + d + 2), g = Math.atan2(c[0] - b[0], c[1] - b[1]) - Math.atan2(b[0] - a[0], b[1] - a[1]), cu = Math.abs(Math.atan2(Math.sin(g), Math.cos(g))) / 4, vm = Math.sqrt(6.2 * k / Math.max(cu, 1e-3)), dn = Math.max(0, L.z[((i + d) % N + N) % N] - L.z[((i + d + 1) % N + N) % N]); lim = Math.min(lim, Math.sqrt(vm * vm + 2 * (3.6 - dn * 2) * Math.max(0, d * 2 - 3))); }
  return { s: clamp(e * 2.4 / car.K.lock * (1 + (v / 13) ** 1.6) * .55, -1, 1), t: v < lim - .5 ? 1 : 0, b: v > lim + 1 ? clamp((v - lim) / 4, .2, 1) : 0 };
}
