// Reusable physics props (meshes for boxes, carts, balls) and puzzle helpers.
import * as THREE from '../lib/three.module.js';
import { texMat, col, glow } from './common.js';

export function crateMesh(w = 1, h = 1, d = 1, tex = 'crate') {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), texMat(tex, 1));
  m.castShadow = true; m.receiveShadow = true; return m;
}

/** Wheeled cart. axis = direction it mostly rolls ('x' or 'z'). Returns {mesh, wheels} */
export function cartMesh(w, h, d, color = '#c0392b', axis = 'x', cargo = true) {
  const g = new THREE.Group();
  const bed = new THREE.Mesh(new THREE.BoxGeometry(w, h * 0.55, d), col(color, { metalness: 0.3, roughness: 0.5 }));
  bed.position.y = -h / 2 + 0.28 + h * 0.275; bed.castShadow = true; bed.receiveShadow = true; g.add(bed);
  const rim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.06, 0.08, d + 0.06), col('#222', { metalness: 0.6 }));
  rim.position.y = bed.position.y + h * 0.275; g.add(rim);
  const wheels = [];
  const wgeo = new THREE.CylinderGeometry(0.2, 0.2, 0.12, 14), wmat = col('#1b1b1b', { roughness: 0.8 }), hub = col('#d9d9d9', { metalness: 0.8 });
  const hx = w / 2 - 0.3, hz = d / 2 + 0.02;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const outer = new THREE.Group(); outer.position.set(sx * (axis === 'x' ? hx : w / 2 + 0.02), -h / 2 + 0.2, sz * (axis === 'x' ? hz : d / 2 - 0.3));
    if (axis === 'x') outer.rotation.y = Math.PI / 2;
    const pivot = new THREE.Group(); outer.add(pivot);
    const wh = new THREE.Mesh(wgeo, wmat); wh.rotation.z = Math.PI / 2; wh.castShadow = true; pivot.add(wh);
    const hb = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.05, 0.3), hub); pivot.add(hb);
    g.add(outer); wheels.push(pivot);
  }
  if (cargo) {
    const c1 = new THREE.Mesh(new THREE.BoxGeometry(w * 0.35, h * 0.5, d * 0.7), texMat('crate', 1)); c1.position.set(-w * 0.2, bed.position.y + h * 0.5, 0); c1.castShadow = true; g.add(c1);
    const c2 = new THREE.Mesh(new THREE.BoxGeometry(w * 0.3, h * 0.35, d * 0.6), texMat('crate', 1)); c2.position.set(w * 0.22, bed.position.y + h * 0.42, 0.05); c2.rotation.y = 0.3; c2.castShadow = true; g.add(c2);
  }
  return { mesh: g, wheels };
}

export function ballMesh(r, color, o = {}) {
  const g = new THREE.Group();
  const { stripe, ...mo } = o;
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 16), col(color, Object.assign({ roughness: 0.35 }, mo)));
  m.castShadow = true; g.add(m);
  // stripes so rolling is visible
  const s = new THREE.Mesh(new THREE.TorusGeometry(r * 1.001, r * 0.08, 6, 32), col(stripe || '#ffffff', { roughness: 0.4 }));
  g.add(s);
  const s2 = s.clone(); s2.rotation.y = Math.PI / 2; g.add(s2);
  return g;
}

/** A glowing target pad on the floor. */
export function targetPad(scene, x, z, w, d, color = '#7cff6b', y = 0.03) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.35, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); scene.add(m);
  const edge = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(w, d)), new THREE.LineBasicMaterial({ color }));
  edge.rotation.x = -Math.PI / 2; edge.position.set(x, y + 0.01, z); scene.add(edge);
  return { mesh: m, edge, setColor(c) { m.material.color.set(c); edge.material.color.set(c); } };
}

/** Distance markers along a lane. */
export function laneMarks(B, x0, x1, z, step = 2, y = 0.03, axis = 'x', color = '#ffffff') {
  for (let v = 0; v <= Math.abs(x1 - x0) + 0.01; v += step) {
    const pos = x0 + Math.sign(x1 - x0) * v;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(axis === 'x' ? 0.06 : 1.6, axis === 'x' ? 1.6 : 0.06), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.5 }));
    m.rotation.x = -Math.PI / 2;
    if (axis === 'x') m.position.set(pos, y, z); else m.position.set(z, y, pos);
    B.scene.add(m);
    B.floorLabel(v + ' m', axis === 'x' ? pos : z + 1.1, axis === 'x' ? z + 1.1 : pos, 0, 0.9, 0.3, color, y + 0.005);
  }
}

/** Rotatable deflector (mirror-like bumper) that reflects a rolling ball. */
export function deflector(game, B, x, z, state = 0, o = {}) {
  // states: 0 = '/', 1 = '\', 2 = off (lowered)
  const g = new THREE.Group(); g.position.set(x, 0, z); B.scene.add(g);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.85, 0.15, 20), col('#2a2a36', { metalness: 0.5 })); base.position.y = 0.075; g.add(base);
  const paddle = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.55, 0.16), glow(o.color || '#ff9f1c', 0.8)); paddle.position.y = 0.42; paddle.castShadow = true; g.add(paddle);
  const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.3, 3), glow('#ffffff', 1)); arrow.position.y = 0.8; g.add(arrow);
  const d = { x, z, state, cool: 0, group: g, paddle };
  const apply = () => {
    paddle.visible = d.state !== 2;
    const ang = d.state === 0 ? Math.PI / 4 : -Math.PI / 4; // '/' line goes along (1,0,1)
    paddle.rotation.y = -ang + Math.PI / 2 - Math.PI / 2; // align box length with line direction
    paddle.rotation.y = d.state === 0 ? -Math.PI / 4 : Math.PI / 4;
    arrow.visible = d.state !== 2;
  };
  apply();
  game.addInteractable({ pos: new THREE.Vector3(x, 1, z), r: 1.9, label: () => game.t('int.rotate'), action: () => { d.state = (d.state + 1) % 3; apply(); game.audio.click(); game.audio.whoosh(); }, icon: '🔄' });
  d.apply = apply;
  /** Reflect a ball's velocity if it touches this deflector. Returns true when it deflected. */
  d.check = (ball, dt) => {
    d.cool -= dt;
    if (d.state === 2 || d.cool > 0) return false;
    const dx = ball.pos.x - x, dz = ball.pos.z - z;
    if (Math.hypot(dx, dz) > 0.55) return false;
    const L = d.state === 0 ? new THREE.Vector2(1, 1).normalize() : new THREE.Vector2(-1, 1).normalize();
    const v = new THREE.Vector2(ball.vel.x, ball.vel.z);
    const dot = v.dot(L);
    const r = L.clone().multiplyScalar(2 * dot).sub(v); // reflect across the paddle line
    ball.vel.x = r.x; ball.vel.z = r.y;
    ball.pos.x = x; ball.pos.z = z;
    d.cool = 0.6;
    game.audio.boing();
    paddle.scale.set(1.15, 1.15, 1.15); setTimeout(() => paddle.scale.set(1, 1, 1), 120);
    return true;
  };
  return d;
}

/** Simple console (where the player starts an experiment). */
export function consoleDesk(game, B, x, z, rotY, onUse, o = {}) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rotY; B.scene.add(g);
  const desk = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.0, 0.7), col('#2b2d42', { metalness: 0.4 })); desk.position.y = 0.5; desk.castShadow = true; g.add(desk);
  const screen = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.6, 0.06), glow(o.color || '#5ff7ff', 0.9)); screen.position.set(0, 1.35, -0.15); screen.rotation.x = -0.3; g.add(screen);
  const btns = ['#ff4f6d', '#ffd23f', '#7cff6b'];
  btns.forEach((c, i) => { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.05, 12), glow(c, 1.2)); b.position.set(-0.35 + i * 0.35, 1.03, 0.15); g.add(b); });
  const fwd = new THREE.Vector3(Math.sin(rotY), 0, Math.cos(rotY));
  B.world.addCollider({ minX: x - 0.75, maxX: x + 0.75, minZ: z - 0.75, maxZ: z + 0.75, minY: 0, maxY: 1.0, walkable: false, cam: false, sight: false });
  game.addInteractable({ pos: new THREE.Vector3(x, 1, z).add(fwd.clone().multiplyScalar(0.8)), r: 2.0, label: () => game.t(o.labelKey || 'int.lab'), enabled: o.enabled, action: onUse, icon: '🔬' });
  B.onUpdate((dt, t) => { screen.material.emissiveIntensity = 0.7 + Math.sin(t * 3) * 0.25; });
  return g;
}
