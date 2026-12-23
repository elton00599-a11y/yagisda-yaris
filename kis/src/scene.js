// Bütün kənd səhnəsi: oyun və 3D baxış səhifəsi eyni modeldən istifadə edir
import * as THREE from 'three'; import map from '../data/map.json'; import terr from '../data/terrain_raw.json';
import { createGround } from './ground.js'; import { buildTerrain, buildRoads } from './world.js'; import { makeMaterials } from './materials.js';
import { buildVariants, planHouses, instanceHouses } from './houses.js'; import { rng } from './rng.js'; import { roadMaterial } from './roadmat.js'; import { buildPipe, buildShop, buildWall, buildUserWalls } from './landmarks.js';
export const SKY = 0xbcd3e6;
export function setupRenderer(R) { R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; R.toneMapping = THREE.AgXToneMapping; R.toneMappingExposure = 1.25; }
export function addLights(S, size = 4096) {
  S.background = new THREE.Color(SKY); S.add(new THREE.HemisphereLight(0xdcebff, 0x8a7f63, 1.7)); const sun = new THREE.DirectionalLight(0xfff0d6, 3.1), dir = new THREE.Vector3(-.55, .8, .5).normalize();
  sun.castShadow = true; sun.shadow.mapSize.set(size, size); sun.shadow.bias = -.0004; sun.shadow.normalBias = .06; S.add(sun, sun.target);
  return (t, r) => { sun.target.position.copy(t); sun.position.copy(t).addScaledVector(dir, 700); const c = sun.shadow.camera; c.left = c.bottom = -r; c.right = c.top = r; c.near = 50; c.far = 1400; c.updateProjectionMatrix(); };
}
// uzaq evlərin xırda detalları (pəncərə, məhəccər) çəkilmir
export function makeLod(group) {
  const fine = []; group.traverse(o => { if (o.isInstancedMesh && /^ev\d+_(plain|glass|brick|wood)_fix$/.test(o.name)) fine.push({ o, m: o.instanceMatrix.array.slice(), n: o.count }); }); let at = null;
  return (c, far) => {
    if (far && at && at.distanceTo(c) < 12) return; at = far ? c.clone() : null;
    for (const f of fine) { const a = f.o.instanceMatrix.array; let k = 0; for (let i = 0; i < f.n; i++) { const j = i * 16; if (!far || Math.hypot(f.m[j + 12] - c.x, f.m[j + 13] - c.y, f.m[j + 14] - c.z) < far) a.set(f.m.subarray(j, j + 16), 16 * k++); } f.o.count = k; f.o.visible = k > 0; f.o.instanceMatrix.needsUpdate = true; }
  };
}
export function buildVillage() {
  const mats = makeMaterials(), flat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), road = roadMaterial(), G = new THREE.Group(); G.name = 'kis';
  const g = createGround(map, terr), variants = buildVariants(), plan = planHouses(g.pads.filter(p => !p.shop), g, rng(7)), shop = buildShop(mats), sp = g.shop; shop.position.set(sp.x, sp.h, -sp.y); shop.rotation.y = sp.rot;
  const wall = buildWall(map, g, mats), walls = buildUserWalls(map, g, mats); G.add(buildTerrain(g, flat), buildRoads(g, road, map.surfaces), instanceHouses(variants, plan, mats), shop, wall, walls, buildPipe(map, g, mats.plain)); G.updateMatrixWorld(true);
  const L = g.roads[0], n = L.pts.length, P = k => { const i = ((Math.round(k) % n) + n) % n; return new THREE.Vector3(L.pts[i][0], L.z[i], -L.pts[i][1]); };
  return { group: G, ground: g, map, shop, wall, walls, loopPoint: P, counts: variants.map((v, i) => [v.name, plan.filter(p => p.vi === i).length]) };
}
