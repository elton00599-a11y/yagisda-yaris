// Prosedur teksturalar (canvas ilə çəkilir, heç bir foto istifadə olunmur). 1 tekstura = 2 x 2 m.
import * as THREE from 'three'; import { rng } from './rng.js';
const S = 256;
function tex(draw, seed) {
  const c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'); draw(g, rng(seed));
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const gr = (v, w = 0) => `rgb(${v + w | 0},${v | 0},${v - w | 0})`;
const stone = (g, r) => {                                    // çay daşı hörgüsü + iki kərpic kəməri (Şəki üslubu)
  g.fillStyle = gr(150, 6); g.fillRect(0, 0, S, S);
  const rows = 9, h = S / rows;
  for (let j = 0; j < rows; j++) {
    if (j === 4) { for (let k = 0; k < 2; k++) for (let i = -1; i < 9; i++) { g.fillStyle = `rgb(${185 + r() * 25 | 0},${112 + r() * 20 | 0},${84 + r() * 16 | 0})`; g.fillRect(i * 32 + k * 16 + 1.5, j * h + k * h / 2 + 1.5, 29, h / 2 - 3); } continue; }
    const cuts = []; for (let x = 0; x < S - 14;) { cuts.push(x); x += 22 + r() * 24; }
    cuts.forEach((x, i) => {
      const w = (cuts[i + 1] ?? S) - x, y = j * h, v = 175 + r() * 65;
      g.fillStyle = gr(v, 4 + r() * 12); g.beginPath(); g.roundRect(x + 1.5, y + 1.5 + r() * 2, w - 3, h - 4, 8 + r() * 3); g.fill();
      g.fillStyle = 'rgba(255,255,255,.22)'; g.beginPath(); g.roundRect(x + 4, y + 4, w - 10, h / 3, 5); g.fill();
      g.fillStyle = 'rgba(0,0,0,.16)'; g.fillRect(x + 5, y + h - 6, w - 10, 2);
    });
  }
};
const brick = (g, r) => {
  g.fillStyle = gr(196, 6); g.fillRect(0, 0, S, S); const h = 16;
  for (let j = 0; j < 16; j++) for (let i = -1; i < 8; i++) { const v = 205 + r() * 50; g.fillStyle = gr(v, 6 * r()); const x = i * 32 + (j % 2) * 16; for (const q of [x, x + S]) g.fillRect(q + 1, j * h + 1, 30, h - 2.5); g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(x + 1, j * h + h - 3.5, 30, 2); }
};
const plaster = (g, r) => { g.fillStyle = gr(238, 2); g.fillRect(0, 0, S, S); for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${r() > .5 ? 255 : 90},${r() > .5 ? 250 : 80},70,.018)`; g.beginPath(); g.arc(r() * S, r() * S, 2 + r() * 9, 0, 7); g.fill(); } };
const metal = (g, r) => {                                    // falslı/profil metal dam
  g.fillStyle = gr(222); g.fillRect(0, 0, S, S);
  for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(110,80,60,${r() * .1})`; g.fillRect(r() * S, r() * S, 3 + r() * 8, 20 + r() * 90); }
  for (let x = 0; x < S; x += 32) { g.fillStyle = 'rgba(0,0,0,.34)'; g.fillRect(x, 0, 3, S); g.fillStyle = 'rgba(255,255,255,.75)'; g.fillRect(x + 3, 0, 4, S); g.fillStyle = 'rgba(0,0,0,.1)'; g.fillRect(x + 16, 0, 2, S); }
  g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(0, 0, S, 3);
};
const tile = (g, r) => { g.fillStyle = gr(120); g.fillRect(0, 0, S, S); for (let j = 0; j < 8; j++) for (let i = 0; i < 12; i++) { const w = S / 12, v = 190 + r() * 60; g.fillStyle = gr(v); g.fillRect(i * w + 1, j * 32, w - 2, 28); g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(i * w + 5, j * 32, 5, 28); g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(i * w + 1, j * 32 + 25, w - 2, 5); } };
const wood = (g, r) => { for (let i = 0; i < 12; i++) { const w = S / 12, v = 195 + r() * 50; g.fillStyle = gr(v, 6); g.fillRect(i * w, 0, w, S); g.fillStyle = 'rgba(40,20,0,.45)'; g.fillRect(i * w, 0, 2, S); for (let k = 0; k < 5; k++) { g.fillStyle = 'rgba(60,30,0,.12)'; g.fillRect(i * w + 3 + r() * 15, r() * S, 1.5, 30 + r() * 90); } } };
export function makeMaterials() {
  const L = (o) => new THREE.MeshLambertMaterial({ vertexColors: true, ...o });
  const m = { stone: L({ map: tex(stone, 1) }), brick: L({ map: tex(brick, 2) }), plaster: L({ map: tex(plaster, 3) }), metal: L({ map: tex(metal, 4) }), tile: L({ map: tex(tile, 5) }), wood: L({ map: tex(wood, 6) }), plain: L({}),
    glass: new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 90, specular: 0x9fb8cc }) };
  for (const k in m) m[k].name = k; return m;
}
