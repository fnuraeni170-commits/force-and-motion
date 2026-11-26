// Visual feedback effects: sparkle bursts (success), dust puffs (impacts, friction),
// floating ✔ / ✖ labels, expanding rings and the player's "noise ring".
import * as THREE from './lib/three.module.js';

let dotTex = null;
function dot() {
  if (dotTex) return dotTex;
  const cv = document.createElement('canvas'); cv.width = cv.height = 64; const x = cv.getContext('2d');
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.4, 'rgba(255,255,255,0.6)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64); dotTex = new THREE.CanvasTexture(cv); return dotTex;
}

export class Effects {
  constructor(scene) {
    this.scene = scene; this.items = [];
    // noise ring around the player: shows how far your footsteps can be heard
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.94, 1, 48), new THREE.MeshBasicMaterial({ color: '#ffd23f', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.renderOrder = 2; scene.add(ring); this.noiseRing = ring;
  }

  burst(x, y, z, color = '#7cff6b', n = 30, speed = 4) {
    const pos = new Float32Array(n * 3), vel = [];
    for (let i = 0; i < n; i++) { pos.set([x, y, z], i * 3); vel.push(new THREE.Vector3().randomDirection().multiplyScalar(speed * (0.4 + Math.random() * 0.6)).add(new THREE.Vector3(0, speed * 0.6, 0))); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pts = new THREE.Points(g, new THREE.PointsMaterial({ color, size: 0.35, map: dot(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.scene.add(pts);
    this.items.push({ kind: 'burst', obj: pts, vel, t: 0, life: 1.3, grav: 6 });
  }

  dust(x, y, z, scale = 1, color = '#bfae98') {
    const n = Math.round(10 + 10 * scale), pos = new Float32Array(n * 3), vel = [];
    for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2; pos.set([x + Math.cos(a) * 0.3, y + 0.1, z + Math.sin(a) * 0.3], i * 3); vel.push(new THREE.Vector3(Math.cos(a) * 1.5 * scale, 0.6 + Math.random() * scale, Math.sin(a) * 1.5 * scale)); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pts = new THREE.Points(g, new THREE.PointsMaterial({ color, size: 0.45 * scale + 0.2, map: dot(), transparent: true, opacity: 0.7, depthWrite: false }));
    this.scene.add(pts);
    this.items.push({ kind: 'dust', obj: pts, vel, t: 0, life: 0.9, grav: -0.5, drag: 3 });
  }

  ring(x, y, z, color = '#7cff6b', maxR = 3) {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 40), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide }));
    m.rotation.x = -Math.PI / 2; m.position.set(x, y + 0.06, z); this.scene.add(m);
    this.items.push({ kind: 'ring', obj: m, t: 0, life: 0.9, maxR });
  }

  text(x, y, z, str, color = '#7cff6b') {
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 128; const c = cv.getContext('2d');
    c.font = 'bold 84px "Trebuchet MS", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.lineWidth = 10; c.strokeStyle = 'rgba(0,0,0,0.75)'; c.strokeText(str, 128, 68); c.fillStyle = color; c.fillText(str, 128, 68);
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
    sp.scale.set(1.6, 0.8, 1); sp.position.set(x, y, z); sp.renderOrder = 10; this.scene.add(sp);
    this.items.push({ kind: 'text', obj: sp, t: 0, life: 1.8, y0: y });
  }

  success(x, y, z) { this.burst(x, y + 0.5, z, '#7cff6b', 36); this.burst(x, y + 0.5, z, '#ffd23f', 20, 3); this.ring(x, y, z, '#7cff6b', 3.5); this.text(x, y + 2, z, '✔', '#7cff6b'); }
  fail(x, y, z) { this.burst(x, y + 0.4, z, '#ff6b6b', 18, 2.5); this.text(x, y + 1.8, z, '✖', '#ff6b6b'); }

  setNoise(x, y, z, radius, visible) {
    const r = this.noiseRing;
    r.position.set(x, y + 0.05, z);
    const target = visible && radius > 4.5 ? Math.min(0.45, radius / 30) : 0;
    r.material.opacity += (target - r.material.opacity) * 0.2;
    const s = Math.max(0.5, radius);
    r.scale.set(s, s, s);
    r.material.color.set(radius > 9 ? '#ff6b6b' : '#ffd23f');
  }

  update(dt) {
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i]; it.t += dt; const k = it.t / it.life;
      if (it.kind === 'burst' || it.kind === 'dust') {
        const a = it.obj.geometry.attributes.position;
        for (let j = 0; j < it.vel.length; j++) {
          const v = it.vel[j]; v.y -= it.grav * dt; if (it.drag) v.multiplyScalar(Math.max(0, 1 - it.drag * dt));
          a.setXYZ(j, a.getX(j) + v.x * dt, a.getY(j) + v.y * dt, a.getZ(j) + v.z * dt);
        }
        a.needsUpdate = true; it.obj.material.opacity = (it.kind === 'dust' ? 0.7 : 1) * (1 - k);
      } else if (it.kind === 'ring') {
        const s = 0.3 + k * it.maxR; it.obj.scale.set(s, s, s); it.obj.material.opacity = 0.9 * (1 - k);
      } else if (it.kind === 'text') {
        it.obj.position.y = it.y0 + k * 0.8; it.obj.material.opacity = k < 0.7 ? 1 : (1 - k) / 0.3;
      }
      if (k >= 1) {
        this.scene.remove(it.obj); it.obj.geometry && it.obj.geometry.dispose();
        if (it.obj.material.map && it.kind === 'text') it.obj.material.map.dispose();
        it.obj.material.dispose(); this.items.splice(i, 1);
      }
    }
  }
}
