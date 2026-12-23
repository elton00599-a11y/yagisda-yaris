import * as THREE from 'three'; import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import map from '../data/map.json'; import terr from '../data/terrain_raw.json';
import { createGround } from './ground.js'; import { buildTerrain, buildRoads } from './world.js'; import { makeMaterials } from './materials.js';
import { buildVariants, planHouses, instanceHouses, WALLS, ROOFS } from './houses.js'; import { rng } from './rng.js';
const q = new URLSearchParams(location.search), R = new THREE.WebGLRenderer({ antialias: true });
R.setPixelRatio(Math.min(devicePixelRatio, 2)); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; R.toneMapping = THREE.AgXToneMapping; R.toneMappingExposure = 1.25; document.body.prepend(R.domElement);
const S = new THREE.Scene(), sky = 0xbcd3e6; S.background = new THREE.Color(sky);
const cam = new THREE.PerspectiveCamera(55, 1, .3, 5000), ctl = new OrbitControls(cam, R.domElement);
S.add(new THREE.HemisphereLight(0xdcebff, 0x8a7f63, 1.7)); const sun = new THREE.DirectionalLight(0xfff0d6, 3.1), dir = new THREE.Vector3(-.55, .8, .5).normalize(); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -.0004; sun.shadow.normalBias = .06; S.add(sun, sun.target);
function light(t, r) { sun.target.position.copy(t); sun.position.copy(t).addScaledVector(dir, 500); const c = sun.shadow.camera; c.left = c.bottom = -r; c.right = c.top = r; c.near = 50; c.far = 1000; c.updateProjectionMatrix(); }
const mats = makeMaterials(), flat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), road = new THREE.MeshLambertMaterial({ vertexColors: true });
const variants = buildVariants(); let info = {};
if (q.get('view') === 'houses') {
  const f = new THREE.Mesh(new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x7d9a55 })); f.receiveShadow = true; S.add(f);
  const one = q.get('v'), roofs = ['g', 'g', 'r', 'g', 'b', 'd', 'b', 'g'], C = a => new THREE.Color(a);
  const plan = variants.map((v, i) => ({ vi: i, m: new THREE.Matrix4().makeRotationY(-.42).setPosition(one ? (i - one) * 200 : (i % 4 - 1.5) * 21, 0, one ? 0 : (i < 4 ? -13 : 12)), wall: C(WALLS[[3, 5].includes(i) ? 'plaster' : i === 2 ? 'brick' : 'stone'][i % 3]), wall2: C(WALLS.brick[0]), roof: C(ROOFS[roofs[i]][0]) }));
  S.add(instanceHouses(variants, plan, mats)); if (one) { cam.position.set(2, 6.5, 21); ctl.target.set(0, 3, 0); } else { cam.fov = 38; cam.position.set(-3, 34, 73); ctl.target.set(-3, -2, 0); } light(new THREE.Vector3(), 60);
} else {
  S.fog = new THREE.Fog(sky, 500, 3300); const g = createGround(map, terr), plan = planHouses(g.pads, g, rng(7));
  S.add(buildTerrain(g, flat), buildRoads(g, road), instanceHouses(variants, plan, mats));
  const L = g.roads[0], P = k => { const n = L.pts.length, i = ((k % n) + n) % n; return new THREE.Vector3(L.pts[i][0], L.z[i], -L.pts[i][1]); };
  const at = q.get('at');                                                   // ?at=120 -> dövrənin 120-ci nöqtəsindən sürücü baxışı
  if (at !== null) { cam.position.copy(P(+at)).y += 3.2; ctl.target.copy(P(+at + 9)).y += 1.2; light(P(+at + 20), 130); }
  else { const c = (q.get('cam') || '-60,250,420,20,20,10').split(',').map(Number); cam.position.fromArray(c); ctl.target.fromArray(c, 3); light(new THREE.Vector3(0, 20, 0), 330); }
  info.count = variants.map((v, i) => [v.name, plan.filter(p => p.vi === i).length]);
}
const size = () => { R.setSize(innerWidth, innerHeight); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); }; addEventListener('resize', size); size(); ctl.update();
let n = 0; R.setAnimationLoop(() => { ctl.update(); R.render(S, cam); if (++n === 3) window.READY = { ...info, tris: variants.map(v => v.tris), draw: R.info.render.calls, triangles: R.info.render.triangles }; });
