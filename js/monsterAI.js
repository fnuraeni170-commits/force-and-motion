// Monster models, grid navigation (A*) and the finite-state-machine AI:
// PATROL → SUSPICIOUS → CHASE → SEARCH → RETURN.
import * as THREE from './lib/three.module.js';
import { circleVsBox } from './physicsSystem.js';

// ---------------------------------------------------------------- Navigation
export class NavGrid {
  constructor(world, opts = {}) {
    const B = world.bounds;
    this.cell = opts.cell || 1;
    this.minX = B.minX; this.minZ = B.minZ;
    this.cols = Math.ceil((B.maxX - B.minX) / this.cell);
    this.rows = Math.ceil((B.maxZ - B.minZ) / this.cell);
    this.blocked = new Uint8Array(this.cols * this.rows);
    const inflate = opts.inflate ?? 0.55;
    const safe = opts.safeZones || [];
    for (let r = 0; r < this.rows; r++) for (let c = 0; c < this.cols; c++) {
      const x = this.minX + (c + 0.5) * this.cell, z = this.minZ + (r + 0.5) * this.cell;
      let b = 0;
      for (const v of world.voids) if (x > v.minX - 0.3 && x < v.maxX + 0.3 && z > v.minZ - 0.3 && z < v.maxZ + 0.3) { b = 1; break; }
      if (!b) for (const col of world.colliders) {
        if (col.navIgnore || col.maxY < 0.45 || col.minY > 1.8) continue;
        if (x > col.minX - inflate && x < col.maxX + inflate && z > col.minZ - inflate && z < col.maxZ + inflate) { b = 1; break; }
      }
      if (!b) for (const rp of world.ramps) {
        if (rp.navBlock && x > rp.minX - 0.3 && x < rp.maxX + 0.3 && z > rp.minZ - 0.3 && z < rp.maxZ + 0.3) { b = 1; break; }
      }
      if (!b) for (const s of safe) if (Math.hypot(x - s.x, z - s.z) < s.r + 0.6) { b = 1; break; }
      if (!b && opts.region && !opts.region(x, z)) b = 1;
      this.blocked[r * this.cols + c] = b;
    }
  }
  idx(x, z) {
    const c = Math.floor((x - this.minX) / this.cell), r = Math.floor((z - this.minZ) / this.cell);
    if (c < 0 || r < 0 || c >= this.cols || r >= this.rows) return -1;
    return r * this.cols + c;
  }
  center(i) { const c = i % this.cols, r = (i / this.cols) | 0; return { x: this.minX + (c + 0.5) * this.cell, z: this.minZ + (r + 0.5) * this.cell }; }
  free(i) { return i >= 0 && !this.blocked[i]; }
  nearestFree(x, z, maxR = 6) {
    let i = this.idx(x, z);
    if (this.free(i)) return i;
    const c0 = Math.floor((x - this.minX) / this.cell), r0 = Math.floor((z - this.minZ) / this.cell);
    for (let rad = 1; rad <= maxR; rad++) {
      let best = -1, bd = 1e9;
      for (let dr = -rad; dr <= rad; dr++) for (let dc = -rad; dc <= rad; dc++) {
        if (Math.abs(dr) !== rad && Math.abs(dc) !== rad) continue;
        const c = c0 + dc, r = r0 + dr;
        if (c < 0 || r < 0 || c >= this.cols || r >= this.rows) continue;
        const j = r * this.cols + c;
        if (this.blocked[j]) continue;
        const p = this.center(j), d = (p.x - x) ** 2 + (p.z - z) ** 2;
        if (d < bd) { bd = d; best = j; }
      }
      if (best >= 0) return best;
    }
    return -1;
  }
  lineFree(ax, az, bx, bz) {
    const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / (this.cell * 0.4));
    for (let i = 1; i < n; i++) {
      const t = i / n; if (!this.free(this.idx(ax + (bx - ax) * t, az + (bz - az) * t))) return false;
    }
    return true;
  }
  findPath(sx, sz, tx, tz) {
    const s = this.nearestFree(sx, sz, 3), g = this.nearestFree(tx, tz, 8);
    if (s < 0 || g < 0) return null;
    if (s === g) return [this.center(g)];
    const N = this.cols * this.rows;
    const gs = new Float32Array(N).fill(Infinity), from = new Int32Array(N).fill(-1), closed = new Uint8Array(N);
    const open = [s]; gs[s] = 0;
    const gp = this.center(g);
    const h = i => { const p = this.center(i); const dx = Math.abs(p.x - gp.x), dz = Math.abs(p.z - gp.z); return Math.max(dx, dz) + 0.414 * Math.min(dx, dz); };
    const fs = new Float32Array(N).fill(Infinity); fs[s] = h(s);
    let iter = 0;
    while (open.length && iter++ < 6000) {
      let bi = 0; for (let k = 1; k < open.length; k++) if (fs[open[k]] < fs[open[bi]]) bi = k;
      const cur = open[bi]; open.splice(bi, 1);
      if (cur === g) break;
      closed[cur] = 1;
      const cc = cur % this.cols, cr = (cur / this.cols) | 0;
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
        if (!dr && !dc) continue;
        const c = cc + dc, r = cr + dr;
        if (c < 0 || r < 0 || c >= this.cols || r >= this.rows) continue;
        const j = r * this.cols + c;
        if (this.blocked[j] || closed[j]) continue;
        if (dr && dc && (this.blocked[cr * this.cols + c] || this.blocked[r * this.cols + cc])) continue;
        const ng = gs[cur] + (dr && dc ? 1.414 : 1);
        if (ng < gs[j]) { gs[j] = ng; from[j] = cur; fs[j] = ng + h(j); if (!open.includes(j)) open.push(j); }
      }
    }
    if (from[g] < 0) return null;
    const path = []; let c = g;
    while (c !== s && c >= 0) { path.push(this.center(c)); c = from[c]; }
    path.reverse();
    return path;
  }
}

// ---------------------------------------------------------------- Models
const M = (color, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.6 }, o));
function eyeMat() { return new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#ffd23f', emissiveIntensity: 2.2, roughness: 0.3 }); }
function shadowAll(g) { g.traverse(o => { if (o.isMesh) o.castShadow = true; }); }

function buildCreeper() {
  const root = new THREE.Group(); const parts = {};
  const purple = M('#6b3fa0'), teal = M('#2ec4b6'), dark = M('#1b1030');
  const body = new THREE.Group(); root.add(body); parts.body = body;
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 0.9, 6, 14), purple); torso.position.y = 1.6; body.add(torso);
  for (let i = 0; i < 4; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.05, 6, 20), teal); r.rotation.x = Math.PI / 2; r.position.y = 1.2 + i * 0.25; body.add(r); }
  const head = new THREE.Group(); head.position.y = 2.45; body.add(head); parts.head = head;
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.5, 20, 16), purple); skull.scale.set(1.1, 0.9, 1); head.add(skull);
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 12), M('#ffffff')); eye.position.set(0, 0.08, 0.4); head.add(eye);
  const iris = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), eyeMat()); iris.position.set(0, 0.08, 0.58); head.add(iris);
  parts.eyes = [iris.material];
  const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), dark); pupil.position.set(0, 0.08, 0.68); head.add(pupil);
  const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.04, 6, 16, Math.PI), dark); mouth.position.set(0, -0.2, 0.42); mouth.rotation.z = Math.PI; head.add(mouth);
  for (let i = 0; i < 5; i++) { const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.09, 4), M('#fff')); tooth.position.set(-0.16 + i * 0.08, -0.23 - Math.sin(i / 4 * Math.PI) * 0.12 + 0.1, 0.45); tooth.rotation.x = Math.PI; head.add(tooth); }
  for (const s of [-1, 1]) { const horn = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.35, 8), teal); horn.position.set(0.32 * s, 0.4, 0); horn.rotation.z = -0.5 * s; head.add(horn); }
  parts.arms = []; parts.legs = [];
  for (const s of [-1, 1]) {
    const arm = new THREE.Group(); arm.position.set(0.5 * s, 2.0, 0); body.add(arm);
    const a = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 1.2, 4, 8), purple); a.position.y = -0.65; arm.add(a);
    for (let f = -1; f <= 1; f++) { const fin = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.25, 5), teal); fin.position.set(f * 0.06, -1.4, 0.05); fin.rotation.x = Math.PI; arm.add(fin); }
    arm.rotation.z = 0.15 * s; parts.arms.push(arm);
    const leg = new THREE.Group(); leg.position.set(0.22 * s, 1.0, 0); root.add(leg);
    for (let k = 0; k < 6; k++) { const coil = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.035, 6, 12), teal); coil.rotation.x = Math.PI / 2; coil.position.y = -0.12 - k * 0.14; leg.add(coil); }
    const foot = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), purple); foot.scale.set(1, 0.5, 1.4); foot.position.set(0, -0.95, 0.05); leg.add(foot);
    parts.legs.push(leg);
  }
  shadowAll(root);
  return { root, parts, height: 3, anim: (p, t, sp, st) => {
    const sw = Math.sin(t * (2 + sp * 1.6));
    p.legs[0].scale.y = 1 + sw * 0.12 * Math.min(1, sp); p.legs[1].scale.y = 1 - sw * 0.12 * Math.min(1, sp);
    p.body.position.y = Math.abs(sw) * 0.15 * Math.min(1, sp);
    p.arms[0].rotation.x = st === 'chase' ? -1.2 + sw * 0.3 : sw * 0.5; p.arms[1].rotation.x = st === 'chase' ? -1.2 - sw * 0.3 : -sw * 0.5;
    p.head.rotation.z = Math.sin(t * 1.3) * 0.12; p.body.rotation.x = st === 'chase' ? 0.25 : 0;
  } };
}

function buildStalker() {
  const root = new THREE.Group(); const parts = {};
  const smoke = new THREE.MeshStandardMaterial({ color: '#141a24', roughness: 1, transparent: true, opacity: 0.92 });
  const body = new THREE.Group(); root.add(body); parts.body = body;
  parts.puffs = [];
  for (let i = 0; i < 10; i++) {
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.35 + Math.random() * 0.3, 12, 10), smoke);
    p.userData.base = new THREE.Vector3((Math.random() - 0.5) * 0.8, 0.8 + i * 0.17, (Math.random() - 0.5) * 0.5);
    p.userData.ph = Math.random() * 6; body.add(p); parts.puffs.push(p);
  }
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.55, 16, 12), smoke); head.position.y = 2.5; body.add(head);
  parts.eyes = [];
  for (const s of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), eyeMat()); e.scale.set(1.6, 0.5, 0.6); e.position.set(0.2 * s, 2.55, 0.48); e.rotation.z = 0.3 * s; body.add(e); parts.eyes.push(e.material);
  }
  const grin = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.03, 6, 14, Math.PI), M('#9cff6b', { emissive: '#5fd13a', emissiveIntensity: 1.2 })); grin.position.set(0, 2.32, 0.5); grin.rotation.z = Math.PI; body.add(grin);
  parts.arms = [];
  for (const s of [-1, 1]) {
    const arm = new THREE.Group(); arm.position.set(0.55 * s, 1.9, 0); body.add(arm);
    const a = new THREE.Mesh(new THREE.ConeGeometry(0.13, 1.3, 8), smoke); a.position.y = -0.6; a.rotation.x = Math.PI; arm.add(a);
    arm.rotation.z = 0.5 * s; parts.arms.push(arm);
  }
  parts.mat = smoke;
  shadowAll(root);
  return { root, parts, height: 3, hover: 0.35, anim: (p, t, sp, st) => {
    p.puffs.forEach(pf => { const b = pf.userData.base; pf.position.set(b.x + Math.sin(t * 1.5 + pf.userData.ph) * 0.1, b.y + Math.sin(t * 2 + pf.userData.ph) * 0.06, b.z); });
    p.body.position.y = 0.35 + Math.sin(t * 2) * 0.12;
    p.arms[0].rotation.x = st === 'chase' ? -1.3 : Math.sin(t) * 0.3; p.arms[1].rotation.x = st === 'chase' ? -1.3 : -Math.sin(t) * 0.3;
    const target = st === 'patrol' ? 0.45 : st === 'return' ? 0.6 : 0.95;
    p.mat.opacity += (target - p.mat.opacity) * 0.05;
  } };
}

function buildGiant() {
  const root = new THREE.Group(); const parts = {};
  const orange = M('#e8772e', { metalness: 0.3, roughness: 0.5 }), steel = M('#5d6d7e', { metalness: 0.6, roughness: 0.4 }), yellow = M('#ffd23f');
  const body = new THREE.Group(); root.add(body); parts.body = body;
  const torso = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.6, 1.2), orange); torso.position.y = 2.0; body.add(torso);
  const belly = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.5, 1.25), steel); belly.position.y = 1.35; body.add(belly);
  for (let i = 0; i < 5; i++) { const s = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.5, 0.02), M('#222')); s.position.set(-0.6 + i * 0.3, 1.35, 0.63); s.rotation.z = 0.5; body.add(s); }
  const gear = new THREE.Group(); gear.position.set(0, 2.1, 0.62); body.add(gear); parts.gear = gear;
  gear.add(new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.1, 16), yellow).rotateX(Math.PI / 2));
  for (let i = 0; i < 8; i++) { const tth = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.16, 0.1), yellow); const a = i / 8 * Math.PI * 2; tth.position.set(Math.cos(a) * 0.42, Math.sin(a) * 0.42, 0); tth.rotation.z = a; gear.add(tth); }
  const head = new THREE.Group(); head.position.y = 3.05; body.add(head); parts.head = head;
  head.add(new THREE.Mesh(new THREE.SphereGeometry(0.4, 16, 12), orange));
  parts.eyes = [];
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.08, 12), eyeMat()); e.rotation.x = Math.PI / 2; e.position.set(0.15 * s, 0.05, 0.37); head.add(e); parts.eyes.push(e.material); }
  const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.4), steel); ant.position.y = 0.55; head.add(ant);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), M('#ff3b3b', { emissive: '#ff3b3b', emissiveIntensity: 2 })); bulb.position.y = 0.78; head.add(bulb); parts.bulb = bulb;
  const stache = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.04, 6, 12, Math.PI), M('#3a2a1a')); stache.position.set(0, -0.12, 0.38); head.add(stache);
  parts.arms = []; parts.legs = [];
  for (const s of [-1, 1]) {
    const sh = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10), steel); sh.position.set(1.1 * s, 2.6, 0); body.add(sh);
    const arm = new THREE.Group(); arm.position.set(1.15 * s, 2.55, 0); body.add(arm);
    const a = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.18, 1.2, 10), orange); a.position.y = -0.6; arm.add(a);
    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.5, 0.5), steel); hand.position.y = -1.35; arm.add(hand);
    parts.arms.push(arm);
    const leg = new THREE.Group(); leg.position.set(0.5 * s, 1.15, 0); root.add(leg);
    const l = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.3, 0.9, 10), steel); l.position.y = -0.45; leg.add(l);
    const f = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.25, 0.8), orange); f.position.set(0, -0.95, 0.1); leg.add(f);
    parts.legs.push(leg);
  }
  shadowAll(root);
  return { root, parts, height: 3.6, heavy: true, anim: (p, t, sp, st) => {
    const sw = Math.sin(t * (1.6 + sp * 1.2));
    const a = Math.min(1, sp / 2);
    p.legs[0].rotation.x = sw * 0.5 * a; p.legs[1].rotation.x = -sw * 0.5 * a;
    p.arms[0].rotation.x = st === 'chase' ? -1.4 + sw * 0.2 : -sw * 0.4 * a; p.arms[1].rotation.x = st === 'chase' ? -1.4 - sw * 0.2 : sw * 0.4 * a;
    p.body.position.y = Math.abs(sw) * 0.12 * a; p.body.rotation.z = sw * 0.05 * a;
    p.gear.rotation.z += 0.02 + sp * 0.02;
    p.bulb.material.emissiveIntensity = 1 + Math.sin(t * 6) * 1;
  } };
}

function buildMaster() {
  const root = new THREE.Group(); const parts = {};
  const purple = M('#5b2a86'), teal = M('#21d4c4', { emissive: '#0a5550' }), gold = M('#f2c14e', { metalness: 0.6, roughness: 0.3 }), black = M('#141018');
  const body = new THREE.Group(); root.add(body); parts.body = body;
  const ball = new THREE.Mesh(new THREE.SphereGeometry(1.0, 24, 18), purple); ball.position.y = 1.9; body.add(ball);
  const belt = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.08, 8, 30), gold); belt.rotation.x = Math.PI / 2; belt.position.y = 1.75; body.add(belt);
  const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.18, 10, 24), black); wheel.position.y = 0.6; body.add(wheel); parts.wheel = wheel;
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.3, 12), gold); hub.rotation.z = Math.PI / 2; hub.position.y = 0.6; body.add(hub);
  parts.eyes = [];
  [[-0.35, 2.25], [0.35, 2.25], [-0.15, 2.55], [0.2, 2.6]].forEach(([x, y], i) => {
    const w = new THREE.Mesh(new THREE.SphereGeometry(i < 2 ? 0.17 : 0.11, 12, 10), M('#fff')); w.position.set(x, y, 0.86 - (i >= 2 ? 0.1 : 0)); body.add(w);
    const e = new THREE.Mesh(new THREE.SphereGeometry(i < 2 ? 0.08 : 0.05, 10, 8), eyeMat()); e.position.set(x, y, w.position.z + (i < 2 ? 0.14 : 0.09)); body.add(e); parts.eyes.push(e.material);
  });
  for (const s of [-1, 1]) {
    const st = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.05, 6, 12, Math.PI * 1.3), black); st.position.set(0.2 * s, 1.85, 0.95); st.rotation.set(0, 0, s > 0 ? -0.3 : Math.PI + 0.3); body.add(st);
  }
  const hat = new THREE.Group(); hat.position.set(0, 2.85, 0); body.add(hat); parts.hat = hat;
  hat.add(new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.06, 24), black));
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.45, 0.8, 20), black); top.position.y = 0.42; hat.add(top);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.455, 0.455, 0.15, 20), M('#d7263d')); band.position.y = 0.12; hat.add(band);
  const cape = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 1.3, 2.0, 20, 1, true, Math.PI * 0.3, Math.PI * 1.4), M('#d7263d', { side: THREE.DoubleSide }));
  cape.position.set(0, 1.6, -0.15); cape.rotation.y = Math.PI; body.add(cape); parts.cape = cape;
  parts.orbit = new THREE.Group(); parts.orbit.position.y = 1.9; body.add(parts.orbit);
  ['#ff5577', '#33d1ff', '#ffd23f'].forEach((c, i) => {
    const o = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), M(c, { emissive: c, emissiveIntensity: 0.8 }));
    o.userData.a = i / 3 * Math.PI * 2; parts.orbit.add(o);
  });
  parts.arms = [];
  for (const s of [-1, 1]) {
    const arm = new THREE.Group(); arm.position.set(0.95 * s, 2.0, 0); body.add(arm);
    const a = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.8, 4, 8), purple); a.position.y = -0.45; arm.add(a);
    const glove = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), M('#ffffff')); glove.position.y = -0.95; arm.add(glove);
    arm.rotation.z = 0.6 * s; parts.arms.push(arm);
  }
  shadowAll(root);
  return { root, parts, height: 3.7, anim: (p, t, sp, st) => {
    p.wheel.rotation.x += sp * 0.03;
    p.body.position.y = Math.abs(Math.sin(t * 3)) * 0.15;
    p.orbit.children.forEach((o, i) => { const a = o.userData.a + t * (st === 'chase' ? 4 : 1.5); o.position.set(Math.cos(a) * 1.5, Math.sin(a * 2) * 0.4, Math.sin(a) * 1.5); });
    p.hat.rotation.z = Math.sin(t * 2) * 0.1;
    p.arms[0].rotation.x = Math.sin(t * 2.5) * (st === 'chase' ? 1.2 : 0.4); p.arms[1].rotation.x = -Math.sin(t * 2.5) * (st === 'chase' ? 1.2 : 0.4);
  } };
}

export const MONSTER_BUILDERS = { creeper: buildCreeper, stalker: buildStalker, giant: buildGiant, master: buildMaster };

function stateSprite() {
  const cv = document.createElement('canvas'); cv.width = 64; cv.height = 64;
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
  sp.scale.set(0.8, 0.8, 1);
  sp.userData.draw = (ch, color) => {
    const x = cv.getContext('2d'); x.clearRect(0, 0, 64, 64);
    if (!ch) { tex.needsUpdate = true; return; }
    x.fillStyle = color; x.beginPath(); x.arc(32, 32, 28, 0, Math.PI * 2); x.fill();
    x.lineWidth = 4; x.strokeStyle = '#fff'; x.stroke();
    x.fillStyle = '#fff'; x.font = 'bold 40px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(ch, 32, 34);
    tex.needsUpdate = true;
  };
  return sp;
}

const EYE = { patrol: '#ffd23f', suspicious: '#ff9f1c', chase: '#ff2d55', search: '#ff9f1c', return: '#ffd23f' };

// ---------------------------------------------------------------- Monster AI
export class Monster {
  constructor(game, o) {
    this.game = game;
    this.type = o.type; this.nameKey = o.nameKey;
    const built = MONSTER_BUILDERS[o.type]();
    this.model = built; this.root = built.root;
    this.patrol = o.patrol.map(p => ({ x: p[0], z: p[1] }));
    this.speeds = Object.assign({ patrol: 2.0, suspicious: 1.5, chase: 5.2, search: 2.6, return: 2.4 }, o.speeds || {});
    this.vision = Object.assign({ range: 14, fov: 110 }, o.vision || {});
    this.hearing = o.hearing ?? 1;
    this.catchRadius = o.catchRadius ?? 1.1;
    this.radius = o.radius ?? 0.6;
    this.pos = new THREE.Vector3(this.patrol[0].x, 0, this.patrol[0].z);
    this.start = this.pos.clone();
    this.yaw = 0;
    this.state = 'patrol'; this.stateT = 0;
    this.wp = 1 % this.patrol.length;
    this.path = []; this.pathT = 0; this.pathGoal = null;
    this.lastKnown = new THREE.Vector3(); this.investigate = new THREE.Vector3();
    this.lostT = 0; this.stuckT = 0; this.lastPos = this.pos.clone();
    this.searchPts = [];
    this.forceChase = false;
    this.time = Math.random() * 10;
    this.stepT = 0;
    this.icon = stateSprite(); this.icon.position.y = built.height + 0.6; this.root.add(this.icon);
    this.light = new THREE.PointLight('#ffd23f', 3, 7, 1.6); this.light.position.set(0, built.height - 0.6, 0.8); this.root.add(this.light);
    this.setEye('patrol');
    game.scene.add(this.root);
    this.root.position.copy(this.pos);
  }

  get name() { return this.game.t(this.nameKey); }

  setEye(st) {
    const c = new THREE.Color(EYE[st]);
    this.model.parts.eyes.forEach(m => m.emissive.copy(c));
    this.light.color.copy(c);
    this.light.intensity = st === 'chase' ? 6 : 3;
  }

  reset() {
    this.pos.copy(this.start); this.setState('patrol'); this.wp = 1 % this.patrol.length; this.path = []; this.forceChase = false; this.sawHide = null; this.chaseT = 0; this.heardNoise = this.game.noiseId || 0;
    this.root.position.copy(this.pos);
  }

  setState(s) {
    if (this.state === s) return;
    const prev = this.state;
    this.state = s; this.stateT = 0; this.path = []; this.pathGoal = null; this.searchInit = false; this.pauseT = 0;
    this.setEye(s);
    const g = this.game;
    if (s === 'chase') { this.icon.userData.draw('!', '#ff2d55'); if (prev !== 'chase') g.chase.onSpotted(this); }
    else if (s === 'suspicious') { this.icon.userData.draw('?', '#ff9f1c'); g.chase.onSuspicious(this); }
    else if (s === 'search') { this.icon.userData.draw('?', '#ff9f1c'); g.chase.onSearch(this); }
    else { this.icon.userData.draw(null); if (prev === 'search' || prev === 'chase') g.chase.onLost(this); }
  }

  playerUndetectable(player) {
    const g = this.game;
    return player.hidden || g.inSafeZone(player.pos) || (g.graceT || 0) > 0;
  }

  canSee(player) {
    if (this.playerUndetectable(player)) return false;
    const dx = player.pos.x - this.pos.x, dz = player.pos.z - this.pos.z;
    const d = Math.hypot(dx, dz);
    const range = this.forceChase ? 60 : this.vision.range * (player.flashOn ? 1.15 : 0.9);
    if (d > range) return false;
    if (Math.abs(player.pos.y - this.pos.y) > 3.5) return false;
    if (d > 2.2 && !this.forceChase) {
      const fwdX = Math.sin(this.yaw), fwdZ = Math.cos(this.yaw);
      const cos = (dx * fwdX + dz * fwdZ) / d;
      if (cos < Math.cos((this.vision.fov / 2) * Math.PI / 180)) return false;
    }
    return !this.game.world.segmentBlocked(this.pos.x, this.pos.z, player.pos.x, player.pos.z, 1.3);
  }

  canHear(player) {
    if (this.playerUndetectable(player)) return false;
    const d = this.pos.distanceTo(player.pos);
    return player.noise * this.hearing > d;
  }

  /** Called by the hiding system just BEFORE the player hides: did this monster watch them do it? */
  noticeHiding(player, spot) {
    if (this.forceChase) return false;
    const d = Math.hypot(player.pos.x - this.pos.x, player.pos.z - this.pos.z);
    const watching = (this.state === 'chase' || this.state === 'suspicious') && this.canSee(player) && d < 7;
    const tooClose = d < 2.6 && this.state === 'chase';
    if (watching || tooClose) { this.sawHide = spot; return true; }
    this.sawHide = null; return false;
  }

  goTo(tx, tz, dt, speed) {
    this.pathT -= dt;
    const goalMoved = !this.pathGoal || Math.hypot(this.pathGoal.x - tx, this.pathGoal.z - tz) > 1.2;
    if ((goalMoved && this.pathT <= 0) || !this.path) {
      this.path = this.game.nav.findPath(this.pos.x, this.pos.z, tx, tz) || [];
      this.pathGoal = { x: tx, z: tz }; this.pathT = 0.35;
    }
    // skip nodes we can see past (smoothing)
    while (this.path.length > 1 && this.game.nav.lineFree(this.pos.x, this.pos.z, this.path[1].x, this.path[1].z)) this.path.shift();
    let next = this.path[0];
    if (next && Math.hypot(next.x - this.pos.x, next.z - this.pos.z) < 0.35) { this.path.shift(); next = this.path[0]; }
    let goalX, goalZ;
    if (next) { goalX = next.x; goalZ = next.z; }
    else if (this.game.nav.lineFree(this.pos.x, this.pos.z, tx, tz)) { goalX = tx; goalZ = tz; }
    else return true;
    const dx = goalX - this.pos.x, dz = goalZ - this.pos.z, d = Math.hypot(dx, dz);
    if (d < 0.05) return !next;
    const step = Math.min(d, speed * dt);
    this.pos.x += dx / d * step; this.pos.z += dz / d * step;
    this.turnTo(Math.atan2(dx, dz), dt, 8);
    this.moved = step / dt;
    return Math.hypot(tx - this.pos.x, tz - this.pos.z) < 0.6;
  }

  turnTo(target, dt, rate) {
    let d = target - this.yaw;
    while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
    this.yaw += d * Math.min(1, dt * rate);
  }

  update(dt) {
    const g = this.game, p = g.player;
    this.time += dt; this.stateT += dt; this.moved = 0;
    const sees = this.canSee(p), hears = this.canHear(p);
    const dist = Math.hypot(p.pos.x - this.pos.x, p.pos.z - this.pos.z);
    if (sees || (hears && this.state === 'chase')) { this.lastKnown.copy(p.pos); this.lostT = 0; }

    // loud sounds from the world (objects crashing, levers, doors) make the monster investigate
    if (this.state !== 'chase' && g.noiseEvents) {
      for (const n of g.noiseEvents) {
        if (n.id <= (this.heardNoise || 0)) continue;
        this.heardNoise = n.id;
        if (Math.hypot(n.x - this.pos.x, n.z - this.pos.z) < n.r * this.hearing) {
          this.investigate.set(n.x, 0, n.z);
          if (this.state === 'suspicious') { this.stateT = 1.0; this.path = []; this.pathGoal = null; }
          else this.setState('suspicious');
        }
      }
    }

    switch (this.state) {
      case 'patrol': {
        const w = this.patrol[this.wp];
        if (this.goTo(w.x, w.z, dt, this.speeds.patrol)) { this.wp = (this.wp + 1) % this.patrol.length; this.pauseT = 0.8 + Math.random(); }
        if (this.pauseT > 0) { this.pauseT -= dt; this.turnTo(this.yaw + 1, dt, 1.5); }
        if (sees) this.setState(dist < this.vision.range * 0.65 || this.forceChase ? 'chase' : 'suspicious');
        else if (hears) { this.investigate.copy(p.pos); this.setState('suspicious'); }
        break;
      }
      case 'suspicious': {
        const tx = this.investigate.x, tz = this.investigate.z;
        if (sees) { this.investigate.copy(p.pos); if (this.stateT > 0.7 || dist < 6) { this.setState('chase'); break; } }
        if (hears) this.investigate.copy(p.pos);
        if (this.stateT < 1.0) this.turnTo(Math.atan2(tx - this.pos.x, tz - this.pos.z), dt, 4);
        else if (this.goTo(tx, tz, dt, this.speeds.suspicious)) { this.lastKnown.copy(this.investigate); this.setState('search'); break; }
        if (this.stateT > 10) this.setState('return');
        break;
      }
      case 'chase': {
        this.chaseT = (this.chaseT || 0) + dt;
        // the player hid while this monster was watching → it goes straight to that hiding place
        if (p.hidden && this.sawHide && this.sawHide === p.hideSpot) {
          const sp = this.sawHide;
          this.goTo(sp.exitPos.x, sp.exitPos.z, dt, this.speeds.chase * 0.8);
          if (Math.hypot(sp.exitPos.x - this.pos.x, sp.exitPos.z - this.pos.z) < 1.0) { this.sawHide = null; g.onCaught(this, 'caught.sawHide'); }
          break;
        }
        if (!sees && !hears) this.lostT += dt;
        if (this.lostT > (this.forceChase ? 99 : 2.2) || (p.hidden && !this.forceChase)) { this.setState('search'); break; }
        if (g.inSafeZone(p.pos) && !this.forceChase) { this.setState('search'); break; }
        const tx = sees ? p.pos.x : this.lastKnown.x, tz = sees ? p.pos.z : this.lastKnown.z;
        // monsters get tired after a long chase: a fair chance to escape
        const tired = !this.forceChase && this.chaseT > 10 ? 0.82 : 1;
        this.goTo(tx, tz, dt, this.speeds.chase * tired);
        if (dist < this.catchRadius + p.radius && !p.hidden && Math.abs(p.pos.y - this.pos.y) < 1.4 && !g.inSafeZone(p.pos) && !((g.graceT || 0) > 0)) g.onCaught(this);
        break;
      }
      case 'search': {
        if (sees) { this.setState('chase'); break; }
        if (hears && !p.hidden) { this.investigate.copy(p.pos); this.lastKnown.copy(p.pos); }
        if (!this.searchInit) {
          this.searchInit = true;
          // look around the last known position, but never "know" where the player hid
          const hid = p.hidden && p.hideSpot ? p.hideSpot : null;
          this.searchPts = [{ x: this.lastKnown.x, z: this.lastKnown.z }];
          for (let i = 0, tries = 0; i < 3 && tries < 20; tries++) {
            const a = Math.random() * Math.PI * 2, r = 2.5 + Math.random() * 5;
            const pt = { x: this.lastKnown.x + Math.cos(a) * r, z: this.lastKnown.z + Math.sin(a) * r };
            if (hid && Math.hypot(pt.x - hid.x, pt.z - hid.z) < 2.2) continue; // no cheating
            if (!g.nav.free(g.nav.idx(pt.x, pt.z))) continue;
            this.searchPts.push(pt); i++;
          }
        }
        const sp = this.searchPts[0];
        if (sp && !(this.pauseT > 0)) {
          if (this.goTo(sp.x, sp.z, dt, this.speeds.search)) { this.searchPts.shift(); this.pauseT = 1.3; }
        }
        if (this.pauseT > 0) { this.pauseT -= dt; this.yaw += dt * 2.2; } // look around
        if (this.stateT > (this.forceChase ? 2 : 10) || (!this.searchPts.length && !(this.pauseT > 0))) this.setState(this.forceChase ? 'chase' : 'return');
        break;
      }
      case 'return': {
        let best = 0, bd = 1e9;
        this.patrol.forEach((w, i) => { const d = Math.hypot(w.x - this.pos.x, w.z - this.pos.z); if (d < bd) { bd = d; best = i; } });
        const w = this.patrol[best];
        if (this.goTo(w.x, w.z, dt, this.speeds.return)) { this.wp = (best + 1) % this.patrol.length; this.setState('patrol'); }
        if (sees) this.setState('chase');
        else if (hears) { this.investigate.copy(p.pos); this.setState('suspicious'); }
        break;
      }
    }
    if (this.state !== 'chase') this.chaseT = 0;

    // stuck recovery: if the monster tries to move but makes no progress for 2.5 s, change plan
    this.progT = (this.progT || 0) + dt;
    if (this.progT > 2.5) {
      const moved = this.progPos ? Math.hypot(this.pos.x - this.progPos.x, this.pos.z - this.progPos.z) : 9;
      const pausing = this.pauseT > 0 || (this.state === 'suspicious' && this.stateT < 1.2);
      if (moved < 0.4 && !pausing) {
        this.path = []; this.pathGoal = null;
        if (this.state === 'patrol') this.wp = (this.wp + 1) % this.patrol.length;
        else if (this.state === 'chase' && !this.forceChase) this.setState('search');
        else if (this.state === 'search') this.searchPts.shift();
        else if (this.state === 'suspicious') this.setState('search');
        else if (this.state === 'return') { this.wp = (this.wp + 1) % this.patrol.length; this.setState('patrol'); }
      }
      this.progT = 0; this.progPos = { x: this.pos.x, z: this.pos.z };
    }
    if (this.forceChase && this.state !== 'chase' && this.state !== 'search') this.setState('chase');

    // keep out of walls (safety) and the safe zones
    for (const c of g.world.colliders) {
      if (c.maxY < 0.45 || c.minY > 1.8) continue;
      const hit = circleVsBox(this.pos.x, this.pos.z, this.radius, c);
      if (hit) { this.pos.x += hit.x; this.pos.z += hit.z; }
    }
    for (const s of g.safeZones) {
      const dx = this.pos.x - s.x, dz = this.pos.z - s.z, d = Math.hypot(dx, dz);
      if (d < s.r + 0.3 && d > 0.01) { this.pos.x = s.x + dx / d * (s.r + 0.3); this.pos.z = s.z + dz / d * (s.r + 0.3); }
    }
    const gy = g.world.groundAt(this.pos.x, this.pos.z, this.pos.y + 0.5, 0.5).y;
    this.pos.y += (Math.max(0, gy) - this.pos.y) * Math.min(1, dt * 10);
    this.lastPos.copy(this.pos);

    // visuals, footsteps, breathing
    this.root.position.copy(this.pos);
    this.root.rotation.y = this.yaw;
    this.model.anim(this.model.parts, this.time, this.moved || 0, this.state);
    this.icon.position.y = this.model.height + 0.6 + Math.sin(this.time * 5) * 0.1;
    if (this.moved > 0.5) {
      this.stepT -= dt * this.moved * 0.45;
      if (this.stepT <= 0) { this.stepT = 1; g.audio.monsterStep(dist, !!this.model.heavy || this.state === 'chase'); if (this.model.heavy && dist < 12) g.cameraCtl.shake = Math.max(g.cameraCtl.shake, 0.25 * (1 - dist / 12)); }
    }
    this.distToPlayer = dist;
    this.seesPlayer = sees;
  }
}
