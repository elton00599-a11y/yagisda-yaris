import * as THREE from 'three'; import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { setupRenderer, addLights, buildVillage, SKY } from './scene.js'; import { makeMaterials } from './materials.js'; import { buildVariants, instanceHouses, WALLS, ROOFS } from './houses.js';
const q = new URLSearchParams(location.search), R = new THREE.WebGLRenderer({ antialias: true }); setupRenderer(R); R.setPixelRatio(Math.min(devicePixelRatio, 2)); document.body.prepend(R.domElement);
const S = new THREE.Scene(), light = addLights(S), cam = new THREE.PerspectiveCamera(55, 1, .3, 5000), ctl = new OrbitControls(cam, R.domElement); let info = {};
if (q.get('view') === 'houses') {
  const f = new THREE.Mesh(new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x7d9a55 })); f.receiveShadow = true; S.add(f);
  const variants = buildVariants().filter(v => !v.only), roofs = ['g', 'g', 'r', 'g', 'b', 'd', 'b', 'g'], C = a => new THREE.Color(a);
  f.position.y = -.01; const plan = variants.map((v, i) => ({ vi: i, m: new THREE.Matrix4().makeRotationY(-.42).setPosition((i % 4 - 1.5) * 21, 0, i < 4 ? -13 : 12), wall: C(WALLS[[3, 5].includes(i) ? 'plaster' : i === 2 ? 'brick' : 'stone'][i % 3]), wall2: C(WALLS.brick[0]), roof: C(ROOFS[roofs[i]][0]) }));
  S.add(instanceHouses(variants, plan, makeMaterials())); cam.fov = 38; cam.position.set(-3, 34, 73); ctl.target.set(-3, -2, 0); light(new THREE.Vector3(), 60);
} else {
  S.fog = new THREE.Fog(SKY, 500, 3300); const v = buildVillage(), P = v.loopPoint; S.add(v.group); info = { count: v.counts, wall: v.wall.userData, walls: v.walls.userData };
  const at = q.get('at'), c = q.get('cam')?.split(',').map(Number);         // ?at=120 -> dövrənin 120-ci nöqtəsindən sürücü baxışı
  if (at !== null) { cam.position.copy(P(+at)).y += 3.2; ctl.target.copy(P(+at + 9)).y += 1.2; light(P(+at + 20), 130); }
  else if (q.get('view') === 'shop') { const k = c || [7, 4.2, 14, 0, 2.9, 1.5]; cam.position.copy(v.shop.localToWorld(new THREE.Vector3(...k.slice(0, 3)))); ctl.target.copy(v.shop.localToWorld(new THREE.Vector3(...k.slice(3)))); light(ctl.target.clone(), 60); }
  else { const k = c || [-190, 230, 470, 40, 85, -20]; cam.position.fromArray(k); ctl.target.fromArray(k, 3); light(new THREE.Vector3(0, 100, 0), 400); }
}
const size = () => { R.setSize(innerWidth, innerHeight); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); }; addEventListener('resize', size); size(); ctl.update();
let n = 0; R.setAnimationLoop(() => { ctl.update(); R.render(S, cam); if (++n === 3) window.READY = { ...info, draw: R.info.render.calls, triangles: R.info.render.triangles }; });
