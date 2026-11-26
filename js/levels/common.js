// Shared level-building toolkit: procedural textures, materials, geometry helpers,
// signs, lanterns (safe zones), hiding places, gates, levers, trees and effects.
import * as THREE from '../lib/three.module.js';
import { L, onLangChange } from '../localization.js';

// ---------------------------------------------------------------- Textures
const texCache = {};
function rnd(seed) { let s = seed; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }

function makeTex(name, size, draw) {
  const cv = document.createElement('canvas'); cv.width = cv.height = size;
  const x = cv.getContext('2d'); const r = rnd(name.length * 7919 + 13);
  draw(x, size, r);
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  return tex;
}
function speckle(x, s, r, n, colors, size = 2) { for (let i = 0; i < n; i++) { x.fillStyle = colors[(r() * colors.length) | 0]; x.fillRect(r() * s, r() * s, size + r() * size, size + r() * size); } }

const TEX = {
  grass: (x, s, r) => { x.fillStyle = '#2d5a32'; x.fillRect(0, 0, s, s); speckle(x, s, r, 2500, ['#23472a', '#3d7340', '#356a3a', '#4b8a4a'], 2); for (let i = 0; i < 400; i++) { x.strokeStyle = r() < 0.5 ? '#4f9450' : '#1f4024'; x.beginPath(); const px = r() * s, py = r() * s; x.moveTo(px, py); x.lineTo(px + (r() - 0.5) * 4, py - 6); x.stroke(); } },
  mud: (x, s, r) => { x.fillStyle = '#4b3324'; x.fillRect(0, 0, s, s); for (let i = 0; i < 70; i++) { x.fillStyle = r() < 0.5 ? '#3b281c' : '#5c3f2b'; x.beginPath(); x.ellipse(r() * s, r() * s, 6 + r() * 22, 4 + r() * 12, r() * 3, 0, 7); x.fill(); } for (let i = 0; i < 12; i++) { x.fillStyle = 'rgba(160,140,120,0.25)'; x.beginPath(); x.ellipse(r() * s, r() * s, 8 + r() * 10, 3 + r() * 5, 0, 0, 7); x.fill(); } },
  sand: (x, s, r) => { x.fillStyle = '#c9a46a'; x.fillRect(0, 0, s, s); speckle(x, s, r, 4000, ['#b8925a', '#d9b77d', '#a8834e', '#e6c890'], 1.5); },
  rock: (x, s, r) => { x.fillStyle = '#6a6058'; x.fillRect(0, 0, s, s); for (let i = 0; i < 120; i++) { const c = 70 + r() * 60 | 0; x.fillStyle = `rgb(${c + 10},${c},${c - 8})`; x.beginPath(); x.ellipse(r() * s, r() * s, 4 + r() * 12, 3 + r() * 9, r() * 3, 0, 7); x.fill(); x.strokeStyle = 'rgba(0,0,0,0.35)'; x.stroke(); } },
  ice: (x, s, r) => { const g = x.createLinearGradient(0, 0, s, s); g.addColorStop(0, '#cdefff'); g.addColorStop(1, '#9fd6f5'); x.fillStyle = g; x.fillRect(0, 0, s, s); x.strokeStyle = 'rgba(255,255,255,0.8)'; for (let i = 0; i < 30; i++) { x.lineWidth = 0.5 + r(); x.beginPath(); let px = r() * s, py = r() * s; x.moveTo(px, py); for (let k = 0; k < 4; k++) { px += (r() - 0.5) * 50; py += (r() - 0.5) * 50; x.lineTo(px, py); } x.stroke(); } },
  wood: (x, s, r) => { const n = 8; for (let i = 0; i < n; i++) { const c = 110 + r() * 40 | 0; x.fillStyle = `rgb(${c},${c * 0.62 | 0},${c * 0.35 | 0})`; x.fillRect(0, i * s / n, s, s / n); x.strokeStyle = 'rgba(40,20,5,0.6)'; x.lineWidth = 2; x.strokeRect(-2, i * s / n, s + 4, s / n); for (let k = 0; k < 6; k++) { x.strokeStyle = 'rgba(60,30,10,0.25)'; x.beginPath(); const yy = i * s / n + r() * s / n; x.moveTo(0, yy); x.bezierCurveTo(s / 3, yy + 3, s * 2 / 3, yy - 3, s, yy); x.stroke(); } x.fillStyle = '#3a2410'; x.fillRect(r() * s, i * s / n + 4, 3, 3); } },
  polished: (x, s, r) => { const n = 6; for (let i = 0; i < n; i++) { const c = 190 + r() * 30 | 0; x.fillStyle = `rgb(${c},${c * 0.75 | 0},${c * 0.5 | 0})`; x.fillRect(i * s / n, 0, s / n, s); x.strokeStyle = 'rgba(80,50,20,0.4)'; x.strokeRect(i * s / n, -2, s / n, s + 4); } },
  stone: (x, s, r) => { x.fillStyle = '#4a4a52'; x.fillRect(0, 0, s, s); const n = 6; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const c = 100 + r() * 50 | 0; x.fillStyle = `rgb(${c},${c},${c + 8})`; x.beginPath(); x.roundRect((i + (j % 2) * 0.5) * s / n + 2, j * s / n + 2, s / n - 4, s / n - 4, 8); x.fill(); } },
  metal: (x, s, r) => { x.fillStyle = '#626b76'; x.fillRect(0, 0, s, s); speckle(x, s, r, 600, ['#58606a', '#6e7884'], 2); x.strokeStyle = '#3a4048'; x.lineWidth = 3; x.strokeRect(2, 2, s - 4, s - 4); x.fillStyle = '#8a949e'; [[10, 10], [s - 10, 10], [10, s - 10], [s - 10, s - 10]].forEach(([a, b]) => { x.beginPath(); x.arc(a, b, 4, 0, 7); x.fill(); }); },
  plate: (x, s, r) => { x.fillStyle = '#555d66'; x.fillRect(0, 0, s, s); x.strokeStyle = '#6f7983'; x.lineWidth = 3; for (let i = -s; i < s * 2; i += 16) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + 8, 8); x.stroke(); x.beginPath(); x.moveTo(i + 8, 16); x.lineTo(i + 16, 8); x.stroke(); } },
  rubber: (x, s, r) => { x.fillStyle = '#34323c'; x.fillRect(0, 0, s, s); x.fillStyle = '#4a4756'; for (let i = 8; i < s; i += 16) for (let j = 8; j < s; j += 16) { x.beginPath(); x.arc(i, j, 4, 0, 7); x.fill(); } },
  hazard: (x, s) => { x.fillStyle = '#f2c11d'; x.fillRect(0, 0, s, s); x.fillStyle = '#1a1a1a'; for (let i = -s; i < s * 2; i += 32) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + 16, 0); x.lineTo(i + 16 - s, s); x.lineTo(i - s, s); x.fill(); } },
  belt: (x, s) => { x.fillStyle = '#26262b'; x.fillRect(0, 0, s, s); x.strokeStyle = '#f2c11d'; x.lineWidth = 6; for (let i = 0; i < s; i += 32) { x.beginPath(); x.moveTo(s * 0.2, i + 20); x.lineTo(s * 0.5, i + 6); x.lineTo(s * 0.8, i + 20); x.stroke(); } },
  brick: (x, s, r) => { x.fillStyle = '#3c2a2a'; x.fillRect(0, 0, s, s); const h = s / 8; for (let j = 0; j < 8; j++) for (let i = -1; i < 4; i++) { const c = 90 + r() * 40 | 0; x.fillStyle = `rgb(${c + 30},${c * 0.55 | 0},${c * 0.45 | 0})`; x.fillRect(i * s / 4 + (j % 2) * s / 8 + 2, j * h + 2, s / 4 - 4, h - 4); } },
  concrete: (x, s, r) => { x.fillStyle = '#4d4f55'; x.fillRect(0, 0, s, s); speckle(x, s, r, 3000, ['#45474c', '#56585e', '#3e4045'], 2); for (let i = 0; i < 8; i++) { x.fillStyle = 'rgba(30,25,20,0.25)'; x.beginPath(); x.ellipse(r() * s, r() * s, 10 + r() * 30, 6 + r() * 20, r() * 3, 0, 7); x.fill(); } x.strokeStyle = 'rgba(0,0,0,0.4)'; x.lineWidth = 2; x.strokeRect(0, 0, s, s); },
  arena: (x, s, r) => { x.fillStyle = '#2b1d40'; x.fillRect(0, 0, s, s); const n = 4; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { x.fillStyle = (i + j) % 2 ? '#35244f' : '#3d2a5a'; x.fillRect(i * s / n + 2, j * s / n + 2, s / n - 4, s / n - 4); } x.strokeStyle = 'rgba(120,255,240,0.25)'; x.lineWidth = 2; x.strokeRect(1, 1, s - 2, s - 2); },
  leaves: (x, s, r) => { x.fillStyle = '#1f3d22'; x.fillRect(0, 0, s, s); for (let i = 0; i < 300; i++) { x.fillStyle = ['#2b5a2e', '#17331a', '#3a6e33', '#24482a'][(r() * 4) | 0]; x.beginPath(); x.ellipse(r() * s, r() * s, 3 + r() * 5, 2 + r() * 3, r() * 3, 0, 7); x.fill(); } },
  bark: (x, s, r) => { x.fillStyle = '#3b2a1e'; x.fillRect(0, 0, s, s); for (let i = 0; i < 40; i++) { x.strokeStyle = r() < 0.5 ? '#2a1d14' : '#4c3828'; x.lineWidth = 2 + r() * 3; x.beginPath(); const px = r() * s; x.moveTo(px, 0); x.lineTo(px + (r() - 0.5) * 10, s); x.stroke(); } },
  water: (x, s, r) => { x.fillStyle = '#0f2f45'; x.fillRect(0, 0, s, s); x.strokeStyle = 'rgba(120,200,255,0.25)'; for (let i = 0; i < 40; i++) { x.beginPath(); const px = r() * s, py = r() * s; x.arc(px, py, 4 + r() * 14, 0, Math.PI); x.stroke(); } },
  crate: (x, s, r) => { x.fillStyle = '#9a6a35'; x.fillRect(0, 0, s, s); x.strokeStyle = '#5b3a17'; x.lineWidth = 10; x.strokeRect(5, 5, s - 10, s - 10); x.beginPath(); x.moveTo(8, 8); x.lineTo(s - 8, s - 8); x.stroke(); for (let i = 0; i < 6; i++) { x.strokeStyle = 'rgba(70,40,15,0.4)'; x.lineWidth = 2; x.beginPath(); x.moveTo(0, i * s / 6); x.lineTo(s, i * s / 6); x.stroke(); } },
};

export function getTex(name, repeat = 1) {
  const key = name;
  if (!texCache[key]) texCache[key] = makeTex(name, name === 'grass' || name === 'concrete' ? 256 : 128, TEX[name]);
  const t = texCache[key].clone(); t.needsUpdate = true;
  t.repeat.set(repeat, repeat);
  return t;
}

const MAT_PROPS = {
  grass: { roughness: 0.95 }, mud: { roughness: 0.45, color: '#c8b8a8' }, sand: { roughness: 1 }, rock: { roughness: 0.95 },
  ice: { roughness: 0.08, metalness: 0.1, color: '#eaf8ff' }, wood: { roughness: 0.8 }, polished: { roughness: 0.2 },
  stone: { roughness: 0.85 }, metal: { roughness: 0.45, metalness: 0.5 }, plate: { roughness: 0.4, metalness: 0.6 },
  rubber: { roughness: 1 }, hazard: { roughness: 0.6 }, belt: { roughness: 0.7 }, brick: { roughness: 0.9 },
  concrete: { roughness: 0.9 }, arena: { roughness: 0.5, metalness: 0.2 }, leaves: { roughness: 1 }, bark: { roughness: 1 },
  water: { roughness: 0.05, metalness: 0.3 }, crate: { roughness: 0.85 },
};

export function texMat(name, repeat = 1, extra = {}) {
  return new THREE.MeshStandardMaterial(Object.assign({ map: getTex(name, repeat) }, MAT_PROPS[name] || {}, extra));
}
export function col(color, extra = {}) { return new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.7 }, extra)); }
export function glow(color, intensity = 2) { return new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: intensity, roughness: 0.4 }); }

let glowTex = null;
export function glowSprite(color, size = 1, opacity = 0.8) {
  if (!glowTex) {
    const cv = document.createElement('canvas'); cv.width = cv.height = 64; const x = cv.getContext('2d');
    const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.3, 'rgba(255,255,255,0.5)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64); glowTex = new THREE.CanvasTexture(cv);
  }
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false }));
  s.scale.set(size, size, 1); return s;
}

// ---------------------------------------------------------------- Builder
export class LevelBuilder {
  constructor(game) {
    this.game = game; this.scene = game.scene; this.world = game.world;
    this.langHooks = []; this.updaters = [];
    this.inst = new Map();
    this.unsub = onLangChange(() => this.langHooks.forEach(f => f()));
    this.lightBudget = game.settings.quality === 'low' ? 4 : game.settings.quality === 'medium' ? 7 : 10;
  }
  dispose() { if (this.unsub) this.unsub(); }
  onUpdate(fn) { this.updaters.push(fn); }
  update(dt, time) { this.updaters.forEach(f => f(dt, time)); }

  pointLight(color, intensity, dist, x, y, z, force = false) {
    if (!force && this.lightBudget <= 0) return null;
    this.lightBudget--;
    const l = new THREE.PointLight(color, intensity, dist, 1.6); l.position.set(x, y, z); this.scene.add(l); return l;
  }

  // -- environment
  sky({ top = '#05030f', bottom = '#2a1850', fog = '#1b1233', fogNear = 18, fogFar = 85, moon = true, stars = true } = {}) {
    const cv = document.createElement('canvas'); cv.width = 2; cv.height = 256; const x = cv.getContext('2d');
    const gr = x.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, top); gr.addColorStop(0.75, bottom); gr.addColorStop(1, fog);
    x.fillStyle = gr; x.fillRect(0, 0, 2, 256);
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    const sky = new THREE.Mesh(new THREE.SphereGeometry(180, 24, 16), new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false, depthWrite: false }));
    this.scene.add(sky);
    this.scene.fog = new THREE.Fog(fog, fogNear, fogFar);
    this.scene.background = new THREE.Color(fog);
    if (stars) {
      const pts = [];
      for (let i = 0; i < 700; i++) { const a = Math.random() * Math.PI * 2, b = Math.random() * 1.2 + 0.15; pts.push(Math.cos(a) * Math.cos(b) * 170, Math.sin(b) * 170, Math.sin(a) * Math.cos(b) * 170); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
      this.scene.add(new THREE.Points(g, new THREE.PointsMaterial({ color: '#ffffff', size: 0.9, sizeAttenuation: true, fog: false, transparent: true, opacity: 0.85 })));
    }
    if (moon) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(7, 24, 16), new THREE.MeshBasicMaterial({ color: '#f4f0d6', fog: false }));
      m.position.set(60, 75, 120); this.scene.add(m);
      const gs = glowSprite('#cfd8ff', 60, 0.35); gs.material.fog = false; gs.position.copy(m.position); this.scene.add(gs);
    }
  }

  lights({ hemi = ['#6f6aa8', '#1d1530', 0.75], moon = ['#a9b8ff', 1.1], size = 45 } = {}) {
    this.scene.add(new THREE.HemisphereLight(hemi[0], hemi[1], hemi[2]));
    const d = new THREE.DirectionalLight(moon[0], moon[1]);
    d.position.set(25, 45, 30); d.castShadow = true;
    const q = this.game.settings.quality;
    d.shadow.mapSize.set(q === 'high' ? 2048 : 1024, q === 'high' ? 2048 : 1024);
    const c = d.shadow.camera; c.left = -size; c.right = size; c.top = size; c.bottom = -size; c.near = 1; c.far = 140;
    d.shadow.bias = -0.0005; d.shadow.normalBias = 0.03;
    this.scene.add(d); this.scene.add(d.target);
    this.moonLight = d;
  }

  ground(w, d, texName, repeat, y = 0) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), texMat(texName, repeat));
    m.rotation.x = -Math.PI / 2; m.position.y = y; m.receiveShadow = true; this.scene.add(m); return m;
  }

  // -- solid boxes (y = bottom)
  box(x, y, z, w, h, d, material, o = {}) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    m.position.set(x, y + h / 2, z);
    m.castShadow = o.cast !== false; m.receiveShadow = true;
    if (o.rotY) m.rotation.y = o.rotY;
    this.scene.add(m);
    if (o.collide !== false) {
      m.userData.collider = this.world.addCollider({ minX: x - w / 2, maxX: x + w / 2, minY: y, maxY: y + h, minZ: z - d / 2, maxZ: z + d / 2,
        walkable: o.walkable !== false, surface: o.surface || 'wood', sight: o.sight !== false, cam: o.cam !== false, navIgnore: o.navIgnore });
    }
    return m;
  }

  /** Invisible wall (boundaries / water) */
  wall(minX, maxX, minZ, maxZ, h = 3, o = {}) {
    return this.world.addCollider(Object.assign({ minX, maxX, minZ, maxZ, minY: 0, maxY: h, walkable: false, cam: false, sight: false }, o));
  }

  /** Flat surface patch with friction (decal) */
  zone(minX, maxX, minZ, maxZ, surface, texName, y = 0.015, repeatScale = 0.5) {
    const w = maxX - minX, d = maxZ - minZ;
    const tex = getTex(texName || surface, 1); tex.repeat.set(w * repeatScale, d * repeatScale);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial(Object.assign({ map: tex, polygonOffset: true, polygonOffsetFactor: -2 }, MAT_PROPS[texName || surface] || {})));
    m.rotation.x = -Math.PI / 2; m.position.set((minX + maxX) / 2, y, (minZ + maxZ) / 2); m.receiveShadow = true;
    this.scene.add(m);
    this.world.addZone({ minX, maxX, minZ, maxZ, surface });
    return m;
  }

  /** Sloped wedge; axis 'x' or 'z'; h0 at min, h1 at max */
  ramp(minX, maxX, minZ, maxZ, axis, h0, h1, surface, material, o = {}) {
    const w = maxX - minX, d = maxZ - minZ;
    const g = new THREE.BoxGeometry(w, 1, d);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const vx = p.getX(i), vy = p.getY(i), vz = p.getZ(i);
      const f = axis === 'x' ? (vx + w / 2) / w : (vz + d / 2) / d;
      p.setY(i, vy > 0 ? h0 + (h1 - h0) * f : (o.bottom ?? Math.min(h0, h1) - 0.02));
    }
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, material);
    m.position.set((minX + maxX) / 2, 0, (minZ + maxZ) / 2);
    m.castShadow = true; m.receiveShadow = true; this.scene.add(m);
    const r = this.world.addRamp({ minX, maxX, minZ, maxZ, axis, h0, h1, surface, navBlock: o.navBlock !== false });
    m.userData.ramp = r;
    return m;
  }

  // -- instanced decoration
  addInstance(key, geo, mat, matrix, cast = true) {
    if (!this.inst.has(key)) this.inst.set(key, { geo, mat, list: [], cast });
    this.inst.get(key).list.push(matrix);
  }
  flushInstances() {
    for (const [, v] of this.inst) {
      const im = new THREE.InstancedMesh(v.geo, v.mat, v.list.length);
      v.list.forEach((mx, i) => im.setMatrixAt(i, mx));
      im.castShadow = v.cast; im.receiveShadow = true; this.scene.add(im);
    }
    this.inst.clear();
  }

  tree(x, z, s = 1, kind = 'pine', collide = true) {
    const mx = (px, py, pz, sx, sy, sz, ry = 0) => new THREE.Matrix4().compose(new THREE.Vector3(px, py, pz), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(sx, sy, sz));
    if (!this._treeAssets) {
      this._treeAssets = {
        trunk: new THREE.CylinderGeometry(0.18, 0.3, 1, 7), cone: new THREE.ConeGeometry(1, 1.6, 8), blob: new THREE.IcosahedronGeometry(1, 1), branch: new THREE.CylinderGeometry(0.05, 0.1, 1, 5),
        bark: texMat('bark', 1), pine: col('#1d3b2a', { roughness: 1 }), blobM: col('#2c4a2a', { roughness: 1, flatShading: true }), dead: col('#2b211c', { roughness: 1 }),
      };
    }
    const A = this._treeAssets, ry = Math.random() * 6;
    if (kind === 'pine') {
      this.addInstance('trunk', A.trunk, A.bark, mx(x, 1 * s, z, s, 2 * s, s));
      for (let i = 0; i < 3; i++) this.addInstance('cone', A.cone, A.pine, mx(x, (2 + i * 1.1) * s, z, (1.6 - i * 0.4) * s, 1.2 * s, (1.6 - i * 0.4) * s, ry));
    } else if (kind === 'round') {
      this.addInstance('trunk', A.trunk, A.bark, mx(x, 1.2 * s, z, s, 2.4 * s, s));
      this.addInstance('blob', A.blob, A.blobM, mx(x, 3 * s, z, 1.6 * s, 1.3 * s, 1.6 * s, ry));
      this.addInstance('blob', A.blob, A.blobM, mx(x + 0.6 * s, 3.6 * s, z + 0.3 * s, 1 * s, 0.9 * s, 1 * s, ry));
    } else {
      this.addInstance('trunkD', A.trunk, A.dead, mx(x, 1.5 * s, z, s * 0.9, 3 * s, s * 0.9));
      for (let i = 0; i < 4; i++) {
        const a = ry + i * 1.6, br = new THREE.Matrix4().compose(new THREE.Vector3(x + Math.cos(a) * 0.5 * s, (2 + i * 0.4) * s, z + Math.sin(a) * 0.5 * s), new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.sin(a) * 0.9, 0, Math.cos(a) * 0.9)), new THREE.Vector3(s, 1.4 * s, s));
        this.addInstance('branch', A.branch, A.dead, br);
      }
    }
    if (collide) this.world.addCollider({ minX: x - 0.3 * s, maxX: x + 0.3 * s, minZ: z - 0.3 * s, maxZ: z + 0.3 * s, minY: 0, maxY: 3 * s, walkable: false, sight: true, cam: false });
  }

  rock(x, z, s = 1, collide = true) {
    if (!this._rockGeo) { this._rockGeo = new THREE.DodecahedronGeometry(1, 0); this._rockMat = col('#5a5560', { flatShading: true, roughness: 1 }); }
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, 0.3 * s, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.random(), Math.random() * 6, 0)), new THREE.Vector3(s, 0.7 * s, s * 0.9));
    this.addInstance('rock', this._rockGeo, this._rockMat, m);
    if (collide) this.world.addCollider({ minX: x - 0.8 * s, maxX: x + 0.8 * s, minZ: z - 0.8 * s, maxZ: z + 0.8 * s, minY: 0, maxY: 0.9 * s, walkable: true, surface: 'stone', sight: false, cam: false });
  }

  fenceLine(x1, z1, x2, z2, h = 1.6, material) {
    const m = material || (this._fenceMat ||= col('#3b3346', { roughness: 0.6, metalness: 0.4 }));
    if (!this._postGeo) { this._postGeo = new THREE.BoxGeometry(0.12, 1, 0.12); this._barGeo = new THREE.BoxGeometry(1, 0.08, 0.06); this._spikeGeo = new THREE.ConeGeometry(0.06, 0.2, 4); }
    const len = Math.hypot(x2 - x1, z2 - z1), n = Math.max(1, Math.round(len / 1.5));
    const ang = Math.atan2(z2 - z1, x2 - x1);
    for (let i = 0; i <= n; i++) {
      const t = i / n, px = x1 + (x2 - x1) * t, pz = z1 + (z2 - z1) * t;
      const broken = Math.random() < 0.08 ? 0.5 : 1;
      this.addInstance('post', this._postGeo, m, new THREE.Matrix4().compose(new THREE.Vector3(px, h * broken / 2, pz), new THREE.Quaternion(), new THREE.Vector3(1, h * broken, 1)));
      if (broken === 1) this.addInstance('spike', this._spikeGeo, m, new THREE.Matrix4().makeTranslation(px, h + 0.1, pz));
    }
    for (const hy of [0.35, h - 0.2]) {
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -ang, 0));
      this.addInstance('bar', this._barGeo, m, new THREE.Matrix4().compose(new THREE.Vector3((x1 + x2) / 2, hy, (z1 + z2) / 2), q, new THREE.Vector3(len, 1, 1)));
    }
    this.world.addCollider({ minX: Math.min(x1, x2) - 0.15, maxX: Math.max(x1, x2) + 0.15, minZ: Math.min(z1, z2) - 0.15, maxZ: Math.max(z1, z2) + 0.15, minY: 0, maxY: h + 0.3, walkable: false, sight: false, cam: false });
  }

  // -- text on canvas (bilingual, auto-updates when language changes)
  textTexture(draw, w = 512, h = 128) {
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const redraw = () => { const x = cv.getContext('2d'); x.clearRect(0, 0, w, h); draw(x, w, h); tex.needsUpdate = true; };
    redraw(); this.langHooks.push(redraw);
    return tex;
  }

  neon(text, x, y, z, rotY, color = '#ff4fd8', width = 4, height = 1, o = {}) {
    const tex = this.textTexture((c, w, h) => {
      const s = typeof text === 'string' ? text : L(text);
      c.font = `bold ${o.font || 84}px "Trebuchet MS", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.shadowColor = color; c.shadowBlur = 25; c.fillStyle = color; c.fillText(s, w / 2, h / 2 + 4);
      c.shadowBlur = 8; c.fillStyle = '#ffffff'; c.globalAlpha = 0.9; c.fillText(s, w / 2, h / 2 + 4); c.globalAlpha = 1;
    }, 1024, 256);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide, depthWrite: false, toneMapped: false }));
    m.position.set(x, y, z); m.rotation.y = rotY; this.scene.add(m);
    if (o.flicker) this.onUpdate((dt, t) => { m.material.opacity = (Math.sin(t * 23) > 0.92 || Math.sin(t * 3.1) > 0.97) ? 0.25 : 1; });
    return m;
  }

  sign(text, x, z, rotY, o = {}) {
    const g = new THREE.Group(); g.position.set(x, o.y || 0, z); g.rotation.y = rotY; this.scene.add(g);
    const wood = this._signWood ||= texMat('wood', 1);
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.6, 0.12), wood); post.position.y = 0.8; post.castShadow = true; g.add(post);
    const w = o.w || 1.8, h = o.h || 0.7;
    const tex = this.textTexture((c, cw, ch) => {
      c.fillStyle = o.bg || '#6b4423'; c.fillRect(0, 0, cw, ch); c.strokeStyle = '#3a2410'; c.lineWidth = 14; c.strokeRect(0, 0, cw, ch);
      const s = typeof text === 'string' ? text : L(text);
      c.fillStyle = o.color || '#ffe9b0'; c.textAlign = 'center'; c.textBaseline = 'middle';
      let fs = 84; c.font = `bold ${fs}px "Trebuchet MS", sans-serif`;
      while (c.measureText(s).width > cw - 40 && fs > 30) { fs -= 4; c.font = `bold ${fs}px "Trebuchet MS", sans-serif`; }
      c.fillText(s, cw / 2, ch / 2 + 4);
    }, 512, 200);
    const board = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.08), [wood, wood, wood, wood, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 }), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 })]);
    board.position.y = 1.6 + h / 2 - 0.2; board.castShadow = true; g.add(board);
    return g;
  }

  floorLabel(text, x, z, rotY = 0, w = 3, h = 0.8, color = '#ffffff', y = 0.03) {
    const tex = this.textTexture((c, cw, ch) => {
      const s = typeof text === 'string' ? text : L(text);
      c.fillStyle = color; c.textAlign = 'center'; c.textBaseline = 'middle';
      let fs = 90; c.font = `bold ${fs}px "Trebuchet MS", sans-serif`;
      while (c.measureText(s).width > cw - 20 && fs > 30) { fs -= 4; c.font = `bold ${fs}px "Trebuchet MS", sans-serif`; }
      c.fillText(s, cw / 2, ch / 2);
    }, 512, 140);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false }));
    m.rotation.x = -Math.PI / 2; m.rotation.z = rotY; m.position.set(x, y, z); this.scene.add(m); return m;
  }

  // -- Science Lantern: safe zone where monsters cannot enter
  lantern(x, z, r = 4.5) {
    const g = new THREE.Group(); g.position.set(x, 0, z); this.scene.add(g);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 3, 8), col('#2b2b35', { metalness: 0.6 })); pole.position.y = 1.5; g.add(pole);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.06, 0.06), pole.material); arm.position.set(0.25, 2.95, 0); g.add(arm);
    const lamp = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), glow('#5ff7ff', 3)); lamp.position.set(0.5, 2.6, 0); g.add(lamp);
    const cage = new THREE.Mesh(new THREE.OctahedronGeometry(0.33, 0), new THREE.MeshStandardMaterial({ color: '#222', wireframe: true })); cage.position.copy(lamp.position); g.add(cage);
    const sp = glowSprite('#5ff7ff', 3, 0.7); sp.position.copy(lamp.position); g.add(sp);
    const ring = new THREE.Mesh(new THREE.RingGeometry(r - 0.15, r, 64), new THREE.MeshBasicMaterial({ color: '#5ff7ff', transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.04; g.add(ring);
    const disc = new THREE.Mesh(new THREE.CircleGeometry(r, 48), new THREE.MeshBasicMaterial({ color: '#5ff7ff', transparent: true, opacity: 0.06, depthWrite: false }));
    disc.rotation.x = -Math.PI / 2; disc.position.y = 0.035; g.add(disc);
    this.pointLight('#5ff7ff', 8, r * 2.6, x + 0.5, 2.6, z, true);
    this.world.addCollider({ minX: x - 0.12, maxX: x + 0.12, minZ: z - 0.12, maxZ: z + 0.12, minY: 0, maxY: 3, walkable: false, sight: false, cam: false });
    this.onUpdate((dt, t) => { lamp.rotation.y += dt; ring.material.opacity = 0.4 + Math.sin(t * 2) * 0.15; });
    this.game.safeZones.push({ x, z, r });
    return g;
  }

  // -- Hiding places
  hideSpot(kind, x, z, yaw = 0) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = yaw; this.scene.add(g);
    const cast = m => { m.castShadow = true; m.receiveShadow = true; return m; };
    let half = 0.5;
    if (kind === 'locker') {
      const body = cast(new THREE.Mesh(new THREE.BoxGeometry(0.9, 2.1, 0.75), col('#3d5a73', { metalness: 0.5, roughness: 0.4 }))); body.position.y = 1.05; g.add(body);
      const door = cast(new THREE.Mesh(new THREE.BoxGeometry(0.8, 2.0, 0.04), col('#4a7090', { metalness: 0.5, roughness: 0.35 }))); door.position.set(0, 1.05, 0.39); g.add(door);
      for (let i = 0; i < 5; i++) { const slat = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.03, 0.02), col('#0d1520')); slat.position.set(0, 1.6 + i * 0.07, 0.415); g.add(slat); }
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.2, 0.04), col('#c0c0c0', { metalness: 0.9 })); handle.position.set(0.3, 1.05, 0.43); g.add(handle);
      half = 0.45;
    } else if (kind === 'bush') {
      const m = this._bushMat ||= new THREE.MeshStandardMaterial({ map: getTex('leaves', 2), roughness: 1, flatShading: true });
      for (let i = 0; i < 6; i++) { const b = cast(new THREE.Mesh(new THREE.IcosahedronGeometry(0.7 + Math.random() * 0.3, 1), m)); b.position.set((Math.random() - 0.5) * 1.1, 0.6 + Math.random() * 0.5, (Math.random() - 0.5) * 1.1); g.add(b); }
      const berry = glow('#ff4f6d', 1); for (let i = 0; i < 6; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 6), berry); b.position.set((Math.random() - 0.5) * 1.6, 0.5 + Math.random() * 1, 0.85 * (Math.random() < 0.5 ? 1 : -1)); g.add(b); }
    } else if (kind === 'box') {
      const b = cast(new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.4, 1.5), texMat('crate', 1))); b.position.y = 0.7; g.add(b);
      const hole = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.12, 0.02), col('#000')); hole.position.set(0, 1.0, 0.76); g.add(hole);
      half = 0.75;
    } else if (kind === 'table') {
      const top = cast(new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.1, 1.2), col('#5b3b2a'))); top.position.y = 0.95; g.add(top);
      const cloth = cast(new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.92, 1.3), col('#7a2e3a', { roughness: 1 }))); cloth.position.y = 0.47; g.add(cloth);
      half = 0.65;
    }
    if (kind !== 'bush') {
      const hw = kind === 'table' ? 1.05 : half;
      const cs = Math.abs(Math.cos(yaw)), sn = Math.abs(Math.sin(yaw));
      const ex = hw * cs + half * sn, ez = hw * sn + half * cs;
      const h = kind === 'locker' ? 2.1 : kind === 'box' ? 1.4 : 1.0;
      this.world.addCollider({ minX: x - ex, maxX: x + ex, minZ: z - ez, maxZ: z + ez, minY: 0, maxY: h, walkable: kind !== 'locker', surface: 'wood', sight: kind !== 'table', cam: false });
    }
    this.game.hiding.add({ x, z, yaw, kind, height: kind === 'table' ? 0.6 : kind === 'bush' ? 0.9 : 1.4, exitDist: kind === 'bush' ? 1.3 : half + 0.75 });
    return g;
  }

  // -- Gate with two doors that swing open
  gate(x, z, rotY, width = 4, o = {}) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rotY; this.scene.add(g);
    const metal = col(o.color || '#2d2440', { metalness: 0.6, roughness: 0.4 });
    for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.6, 4.2, 0.6), metal); p.position.set(s * (width / 2 + 0.3), 2.1, 0); p.castShadow = true; g.add(p);
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), glow(o.bulb || '#ff4fd8', 2)); b.position.set(s * (width / 2 + 0.3), 4.4, 0); g.add(b); }
    const arch = new THREE.Mesh(new THREE.TorusGeometry(width / 2 + 0.3, 0.18, 8, 24, Math.PI), metal); arch.position.y = 4.2; g.add(arch);
    const doors = [];
    for (const s of [-1, 1]) {
      const pivot = new THREE.Group(); pivot.position.set(s * width / 2, 0, 0); g.add(pivot);
      const leafMat = col('#4a3a66', { metalness: 0.5, roughness: 0.5 });
      for (let i = 0; i < 6; i++) { const bar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 3.4, 0.08), leafMat); bar.position.set(-s * (0.2 + i * (width / 2 - 0.3) / 5), 1.8, 0); bar.castShadow = true; pivot.add(bar); }
      for (const hy of [0.4, 1.8, 3.4]) { const bar = new THREE.Mesh(new THREE.BoxGeometry(width / 2, 0.1, 0.1), leafMat); bar.position.set(-s * width / 4, hy, 0); pivot.add(bar); }
      const lock = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.3, 0.15), glow('#ff3355', 1.5)); lock.position.set(-s * (width / 2 - 0.1), 1.8, 0.1); pivot.add(lock);
      doors.push({ pivot, s, lock });
    }
    if (o.label) { const n = this.neon(o.label, 0, 5.2, 0, 0, o.labelColor || '#7cff6b', 3.6, 0.9); g.remove(n); n.position.set(0, 5.4, 0.05); g.add(n); }
    const cs = Math.abs(Math.cos(rotY)), sn = Math.abs(Math.sin(rotY));
    const hx = (width / 2) * cs + 0.3 * sn, hz = (width / 2) * sn + 0.3 * cs;
    const col1 = this.world.addCollider({ minX: x - hx, maxX: x + hx, minZ: z - hz, maxZ: z + hz, minY: 0, maxY: 4, walkable: false, sight: false, cam: false });
    // pillar colliders
    for (const s of [-1, 1]) {
      const px = x + Math.cos(rotY) * s * (width / 2 + 0.3), pz = z - Math.sin(rotY) * s * (width / 2 + 0.3);
      this.world.addCollider({ minX: px - 0.35, maxX: px + 0.35, minZ: pz - 0.35, maxZ: pz + 0.35, minY: 0, maxY: 4.3, walkable: false });
    }
    const gate = { isOpen: false, t: 0, group: g,
      open: () => { if (gate.isOpen) return; gate.isOpen = true; this.world.removeCollider(col1); this.game.audio.door(); this.game.emitNoise(x, z, 16); if (this.game.fx) this.game.fx.burst(x, 2.5, z, '#7cff6b', 40); doors.forEach(d => d.lock.material.emissive.set('#33ff77')); },
    };
    this.onUpdate(dt => { if (gate.isOpen && gate.t < 1) { gate.t = Math.min(1, gate.t + dt * 0.6); doors.forEach(d => { d.pivot.rotation.y = d.s * gate.t * 1.7; }); } });
    return gate;
  }

  // -- Pull lever
  lever(x, y, z, rotY, onPull, o = {}) {
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = rotY; this.scene.add(g);
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.4, 0.5), col('#3a3a44', { metalness: 0.6 })); base.position.y = 0.2; base.castShadow = true; g.add(base);
    const pivot = new THREE.Group(); pivot.position.y = 0.4; g.add(pivot);
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.0, 8), col('#aaaaaa', { metalness: 0.8 })); stick.position.y = 0.5; pivot.add(stick);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), glow('#ff4444', 1.5)); knob.position.y = 1.0; pivot.add(knob);
    pivot.rotation.x = -0.7; // leaning away; pulling brings it toward the player (+z local)
    const lv = { pulled: false, t: 0 };
    const fwd = new THREE.Vector3(Math.sin(rotY), 0, Math.cos(rotY));
    this.game.addInteractable({
      pos: new THREE.Vector3(x, y + 0.8, z).add(fwd.clone().multiplyScalar(0.5)), r: 1.8,
      label: () => this.game.t('int.lever'), enabled: () => !lv.pulled && (!o.enabled || o.enabled()),
      action: () => { lv.pulled = true; this.game.audio.lever(); this.game.emitNoise(x, z, 14); knob.material.emissive.set('#33ff77'); if (onPull) onPull(); }, icon: '🕹️',
    });
    this.onUpdate(dt => { if (lv.pulled && lv.t < 1) { lv.t = Math.min(1, lv.t + dt * 3); pivot.rotation.x = -0.7 + lv.t * 1.4; } });
    if (o.label) { const s = this.floorLabel(o.label, x + fwd.x * 1.2, z + fwd.z * 1.2, -rotY + Math.PI, 1.6, 0.45, '#ffd23f', y + 0.03); }
    lv.group = g;
    return lv;
  }

  // -- floating particles
  particles({ count = 120, area = 40, y0 = 0.5, y1 = 4, color = '#c8ff6b', size = 0.12, speed = 0.4, cx = 0, cz = 0 } = {}) {
    const pos = new Float32Array(count * 3), ph = [];
    for (let i = 0; i < count; i++) { pos[i * 3] = cx + (Math.random() - 0.5) * area; pos[i * 3 + 1] = y0 + Math.random() * (y1 - y0); pos[i * 3 + 2] = cz + (Math.random() - 0.5) * area; ph.push(Math.random() * 6); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    if (!glowTex) glowSprite('#fff');
    const m = new THREE.PointsMaterial({ color, size, map: glowTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    const p = new THREE.Points(g, m); this.scene.add(p);
    const base = pos.slice();
    this.onUpdate((dt, t) => {
      for (let i = 0; i < count; i++) {
        pos[i * 3] = base[i * 3] + Math.sin(t * speed + ph[i]) * 1.2;
        pos[i * 3 + 1] = base[i * 3 + 1] + Math.sin(t * speed * 1.7 + ph[i] * 2) * 0.4;
        pos[i * 3 + 2] = base[i * 3 + 2] + Math.cos(t * speed * 0.8 + ph[i]) * 1.2;
      }
      g.attributes.position.needsUpdate = true;
      m.opacity = 0.6 + Math.sin(t * 2) * 0.3;
    });
    return p;
  }

  lampPost(x, z, color = '#ffb347', light = false, flicker = false) {
    const g = new THREE.Group(); g.position.set(x, 0, z); this.scene.add(g);
    const m = this._lampMat ||= col('#1e1b26', { metalness: 0.6 });
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 4, 8), m); pole.position.y = 2; pole.castShadow = true; g.add(pole);
    const head = new THREE.Mesh(new THREE.ConeGeometry(0.35, 0.4, 8), m); head.position.y = 4.1; g.add(head);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), glow(color, 2.5)); bulb.position.y = 3.85; g.add(bulb);
    const sp = glowSprite(color, 2.2, 0.6); sp.position.y = 3.85; g.add(sp);
    const l = light ? this.pointLight(color, 6, 12, x, 3.7, z) : null;
    this.world.addCollider({ minX: x - 0.15, maxX: x + 0.15, minZ: z - 0.15, maxZ: z + 0.15, minY: 0, maxY: 4, walkable: false, sight: false, cam: false });
    if (flicker) this.onUpdate((dt, t) => { const on = Math.sin(t * 17 + x) > -0.85 || Math.sin(t * 2.3 + z) > 0; bulb.material.emissiveIntensity = on ? 2.5 : 0.2; sp.visible = on; if (l) l.intensity = on ? 6 : 0.5; });
    return g;
  }
}
