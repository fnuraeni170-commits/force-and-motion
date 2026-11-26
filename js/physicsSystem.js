// Simplified but scientifically meaningful physics:
// - pushes/pulls change velocity, friction (mu * g) decelerates objects,
// - gravity pulls objects down and along slopes, balls bounce off walls,
// - every surface has its own friction coefficient.
import * as THREE from './lib/three.module.js';

export const G = 9.8;

export const SURFACES = {
  grass: { mu: 0.45, speed: 1.0, sound: 'grass' },
  mud: { mu: 0.85, speed: 0.62, sound: 'mud' },
  sand: { mu: 0.7, speed: 0.85, sound: 'sand' },
  ice: { mu: 0.04, speed: 1.0, sound: 'ice' },
  wood: { mu: 0.35, speed: 1.0, sound: 'wood' },
  polished: { mu: 0.18, speed: 1.0, sound: 'wood' },
  stone: { mu: 0.6, speed: 1.0, sound: 'stone' },
  rock: { mu: 0.9, speed: 0.9, sound: 'stone' },
  metal: { mu: 0.3, speed: 1.0, sound: 'metal' },
  rubber: { mu: 0.9, speed: 1.0, sound: 'rubber' },
  track: { mu: 0.12, speed: 1.0, sound: 'metal' },
};

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export function circleVsBox(px, pz, r, c) {
  const cx = clamp(px, c.minX, c.maxX), cz = clamp(pz, c.minZ, c.maxZ);
  let dx = px - cx, dz = pz - cz;
  const d2 = dx * dx + dz * dz;
  if (d2 >= r * r) return null;
  if (d2 > 1e-9) { const d = Math.sqrt(d2); return { x: dx / d * (r - d), z: dz / d * (r - d), nx: dx / d, nz: dz / d }; }
  // centre inside the box: push out along the smallest penetration
  const l = px - c.minX, rr = c.maxX - px, b = pz - c.minZ, f = c.maxZ - pz;
  const m = Math.min(l, rr, b, f);
  if (m === l) return { x: -(l + r), z: 0, nx: -1, nz: 0 };
  if (m === rr) return { x: rr + r, z: 0, nx: 1, nz: 0 };
  if (m === b) return { x: 0, z: -(b + r), nx: 0, nz: -1 };
  return { x: 0, z: f + r, nx: 0, nz: 1 };
}

function boxOverlap(a, b) {
  return a.minX < b.maxX && a.maxX > b.minX && a.minZ < b.maxZ && a.maxZ > b.minZ;
}

export class World {
  constructor(bounds) {
    this.bounds = bounds;
    this.colliders = [];
    this.ramps = [];
    this.zones = [];
    this.voids = [];
    this.conveyors = [];
    this.bodies = [];
    this.baseSurface = 'grass';
    this.floorY = 0;
  }
  addCollider(o) {
    const c = Object.assign({ walkable: true, sight: true, cam: true, surface: 'wood', dx: 0, dz: 0 }, o);
    this.colliders.push(c); return c;
  }
  removeCollider(c) { const i = this.colliders.indexOf(c); if (i >= 0) this.colliders.splice(i, 1); }
  addRamp(o) { const r = Object.assign({ surface: 'wood' }, o); this.ramps.push(r); return r; }
  addZone(o) { this.zones.push(o); return o; }
  addVoid(o) { this.voids.push(o); return o; }
  addConveyor(o) { this.conveyors.push(o); return o; }

  inRect(r, x, z) { return x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ; }

  rampHeight(r, x, z) {
    const f = r.axis === 'x' ? (x - r.minX) / (r.maxX - r.minX) : (z - r.minZ) / (r.maxZ - r.minZ);
    return r.h0 + (r.h1 - r.h0) * clamp(f, 0, 1);
  }

  /** Highest supporting surface at (x,z) that is not above yRef + step. */
  groundAt(x, z, yRef, step = 0.45, exclude = null) {
    let y = -50, surface = this.baseSurface, support = null;
    let inVoid = false;
    for (const v of this.voids) if (this.inRect(v, x, z)) { inVoid = true; break; }
    if (!inVoid) { y = this.floorY; }
    for (const r of this.ramps) {
      if (!this.inRect(r, x, z)) continue;
      const h = this.rampHeight(r, x, z);
      if (h <= yRef + step + 0.2 && h > y) { y = h; surface = r.surface; support = r; }
    }
    for (const c of this.colliders) {
      if (!c.walkable || !this.inRect(c, x, z)) continue;
      if (c.maxY <= yRef + step && c.maxY > y) { y = c.maxY; surface = c.surface; support = c; }
    }
    for (const b of this.bodies) {
      if (b === exclude || b.kind === 'ball' || !b.standable) continue;
      if (x >= b.pos.x - b.hx && x <= b.pos.x + b.hx && z >= b.pos.z - b.hz && z <= b.pos.z + b.hz) {
        const top = b.pos.y + b.hy * 2;
        if (top <= yRef + step && top > y) { y = top; surface = 'wood'; support = b; }
      }
    }
    if (support === null && !inVoid) {
      for (let i = this.zones.length - 1; i >= 0; i--) { const zn = this.zones[i]; if (this.inRect(zn, x, z)) { surface = zn.surface; break; } }
    }
    let conveyor = null;
    if (support === null || (support && support.conveyorOk)) {
      for (const cv of this.conveyors) if (this.inRect(cv, x, z) && Math.abs(y - (cv.y || 0)) < 0.3) { conveyor = cv; break; }
    }
    return { y, surface, support, conveyor };
  }

  /** Is the 2D segment blocked by a sight-blocking collider taller than minTop? */
  segmentBlocked(x1, z1, x2, z2, eyeY = 1.2) {
    for (const c of this.colliders) {
      if (!c.sight || c.maxY < eyeY || c.minY > eyeY + 0.6) continue;
      if (segAABB(x1, z1, x2, z2, c)) return true;
    }
    return false;
  }

  /** Camera ray: returns fraction (0..1) of the segment that is free. */
  rayFraction(from, to) {
    let best = 1;
    const dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z;
    for (const c of this.colliders) {
      if (!c.cam) continue;
      let tmin = 0, tmax = 1;
      const axes = [[from.x, dx, c.minX, c.maxX], [from.y, dy, c.minY, c.maxY], [from.z, dz, c.minZ, c.maxZ]];
      let hit = true;
      for (const [o, d, mn, mx] of axes) {
        if (Math.abs(d) < 1e-9) { if (o < mn || o > mx) { hit = false; break; } }
        else {
          let t1 = (mn - o) / d, t2 = (mx - o) / d;
          if (t1 > t2) [t1, t2] = [t2, t1];
          tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2);
          if (tmin > tmax) { hit = false; break; }
        }
      }
      if (hit && tmin > 0.02 && tmin < best) best = tmin;
    }
    return best;
  }
}

function segAABB(x1, z1, x2, z2, c) {
  let tmin = 0, tmax = 1;
  const dx = x2 - x1, dz = z2 - z1;
  for (const [o, d, mn, mx] of [[x1, dx, c.minX, c.maxX], [z1, dz, c.minZ, c.maxZ]]) {
    if (Math.abs(d) < 1e-9) { if (o < mn || o > mx) return false; }
    else {
      let t1 = (mn - o) / d, t2 = (mx - o) / d;
      if (t1 > t2) [t1, t2] = [t2, t1];
      tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2);
      if (tmin > tmax) return false;
    }
  }
  return true;
}

export class Body {
  constructor(o) {
    this.kind = o.kind || 'box';            // 'box' | 'cart' | 'ball'
    this.mesh = o.mesh;
    this.pos = new THREE.Vector3(o.x || 0, o.y || 0, o.z || 0); // bottom-centre
    this.vel = new THREE.Vector3();
    this.hx = o.hx || 0.5; this.hy = o.hy || 0.5; this.hz = o.hz || 0.5;
    this.r = o.r || 0.4;
    if (this.kind === 'ball') { this.hx = this.hz = this.r; this.hy = this.r; }
    this.roll = o.roll ?? (this.kind === 'ball' ? 0.06 : this.kind === 'cart' ? 0.12 : 1);
    this.restitution = o.restitution ?? (this.kind === 'ball' ? 0.55 : 0.05);
    this.grabbable = !!o.grabbable;
    this.standable = o.standable ?? (this.kind === 'box');
    this.heavy = o.heavy ?? 1;
    this.home = this.pos.clone();
    this.homeY = this.pos.y;
    this.onGround = true;
    this.surface = 'grass';
    this.grabbed = false;
    this.frozen = !!o.frozen;
    this.tag = o.tag || '';
    this.onFall = o.onFall || null;
    this.onLand = o.onLand || null;
    this.lateralOnly = o.lateralOnly || null; // 'x' | 'z' lock movement to an axis
    this.muOverride = null;
    this.wheels = o.wheels || [];
    this.spin = new THREE.Quaternion();
    this.sync();
  }
  aabb(x = this.pos.x, z = this.pos.z) { return { minX: x - this.hx, maxX: x + this.hx, minZ: z - this.hz, maxZ: z + this.hz }; }
  reset() { this.pos.copy(this.home); this.vel.set(0, 0, 0); this.grabbed = false; this.sync(); }
  speed() { return Math.hypot(this.vel.x, this.vel.z); }
  sync() {
    if (!this.mesh) return;
    this.mesh.position.set(this.pos.x, this.pos.y + (this.kind === 'ball' ? this.r : this.hy), this.pos.z);
  }
}

export class PhysicsSystem {
  constructor(world, audio) { this.world = world; this.audio = audio; }

  add(body) { this.world.bodies.push(body); return body; }

  blocksBody(c, b) { return c.maxY > b.pos.y + 0.25 && c.minY < b.pos.y + b.hy * 2 - 0.05; }

  /** Overlap test for placing body at (x,z). Returns the blocking thing or null. */
  overlapAt(b, x, z) {
    const w = this.world;
    if (b.kind === 'ball') {
      for (const c of w.colliders) if (this.blocksBody(c, b) && circleVsBox(x, z, b.r, c)) return c;
    } else {
      const a = b.aabb(x, z);
      for (const c of w.colliders) if (this.blocksBody(c, b) && boxOverlap(a, c)) return c;
    }
    for (const o of w.bodies) {
      if (o === b || o.frozen && o.hidden) continue;
      if (Math.abs(o.pos.y - b.pos.y) > Math.max(o.hy, b.hy) * 1.6) continue;
      if (b.kind !== 'ball' && o.kind !== 'ball' && boxOverlap(b.aabb(x, z), o.aabb())) return o;
    }
    return null;
  }

  /** Try to move a body (used by the player when grabbing). Returns actual [dx,dz]. */
  tryMove(b, dx, dz) {
    let mx = 0, mz = 0;
    if (b.lateralOnly === 'x') dz = 0;
    if (b.lateralOnly === 'z') dx = 0;
    if (dx && !this.overlapAt(b, b.pos.x + dx, b.pos.z)) { b.pos.x += dx; mx = dx; }
    if (dz && !this.overlapAt(b, b.pos.x, b.pos.z + dz)) { b.pos.z += dz; mz = dz; }
    const g = this.world.groundAt(b.pos.x, b.pos.z, b.pos.y + 0.3, 0.3, b);
    if (g.y < b.pos.y - 0.05) { b.grabbed = false; } // pushed over an edge: it will fall
    else b.pos.y = g.y;
    b.sync();
    return [mx, mz];
  }

  update(dt) {
    const w = this.world;
    const sub = 2, h = dt / sub;
    for (let s = 0; s < sub; s++) {
      for (const b of w.bodies) {
        if (b.frozen || b.grabbed) continue;
        this.step(b, h);
      }
      // ball vs box/ball interactions
      for (let i = 0; i < w.bodies.length; i++) {
        const a = w.bodies[i]; if (a.frozen) continue;
        for (let j = i + 1; j < w.bodies.length; j++) {
          const b = w.bodies[j]; if (b.frozen) continue;
          if (a.kind !== 'ball' && b.kind !== 'ball') continue;
          if (Math.abs(a.pos.y - b.pos.y) > 1.2) continue;
          const ball = a.kind === 'ball' ? a : b, other = ball === a ? b : a;
          let hit;
          if (other.kind === 'ball') {
            const dx = ball.pos.x - other.pos.x, dz = ball.pos.z - other.pos.z, d = Math.hypot(dx, dz), rr = ball.r + other.r;
            if (d < rr && d > 1e-6) hit = { x: dx / d * (rr - d), z: dz / d * (rr - d), nx: dx / d, nz: dz / d };
          } else hit = circleVsBox(ball.pos.x, ball.pos.z, ball.r, other.aabb());
          if (!hit) continue;
          ball.pos.x += hit.x * 0.5; ball.pos.z += hit.z * 0.5;
          const vn = ball.vel.x * hit.nx + ball.vel.z * hit.nz;
          const on = other.vel.x * hit.nx + other.vel.z * hit.nz;
          if (vn - on < 0) {
            const imp = (vn - on);
            ball.vel.x -= imp * hit.nx * 0.9; ball.vel.z -= imp * hit.nz * 0.9;
            if (!other.grabbed && other.kind === 'ball') { other.vel.x += imp * hit.nx * 0.9; other.vel.z += imp * hit.nz * 0.9; }
            else if (!other.grabbed) { other.vel.x += imp * hit.nx * 0.15 / other.heavy; other.vel.z += imp * hit.nz * 0.15 / other.heavy; }
          }
        }
      }
    }
    for (const b of w.bodies) b.sync && this.visual(b, dt);
  }

  step(b, dt) {
    const w = this.world;
    const g = w.groundAt(b.pos.x, b.pos.z, b.pos.y + 0.05, 0.3, b);
    b.surface = g.surface;
    const air = b.pos.y > g.y + 0.03;
    if (air) {
      b.vel.y -= G * dt;
      b.onGround = false;
    } else {
      if (!b.onGround && b.vel.y < -3 && b.onLand) b.onLand(b, -b.vel.y);
      if (!b.onGround && b.vel.y < -3 && this.audio) this.audio.thud(Math.min(0.3, -b.vel.y * 0.03));
      if (!b.onGround && b.vel.y < -3) { if (this.onNoise) this.onNoise(b.pos.x, b.pos.z, 6 + Math.min(10, -b.vel.y * 1.5)); if (this.onImpact) this.onImpact(b, -b.vel.y); }
      b.pos.y = g.y; b.vel.y = 0; b.onGround = true;
      // slope (gravity component along the ramp)
      if (g.support && w.ramps.includes(g.support)) {
        const r = g.support, len = r.axis === 'x' ? r.maxX - r.minX : r.maxZ - r.minZ;
        const grad = (r.h1 - r.h0) / len; // rise per metre along +axis
        const sin = grad / Math.sqrt(1 + grad * grad);
        const a = -G * sin * (b.kind === 'ball' ? 0.71 : 1); // rolling balls: 5/7 of g sin(theta)
        if (b.kind !== 'box' || Math.abs(sin) > (SURFACES[g.surface] || SURFACES.grass).mu) {
          if (r.axis === 'x') b.vel.x += a * dt; else b.vel.z += a * dt;
        }
      }
      // conveyor drags objects along
      if (g.conveyor && g.conveyor.on !== false) {
        const k = Math.min(1, dt * 3);
        b.vel.x += (g.conveyor.vx - b.vel.x) * k; b.vel.z += (g.conveyor.vz - b.vel.z) * k;
      }
      // friction: constant deceleration mu * g (rolling objects feel much less)
      const mu = (b.muOverride ?? (SURFACES[g.surface] || SURFACES.grass).mu) * b.roll;
      const sp = Math.hypot(b.vel.x, b.vel.z);
      if (sp > 0) {
        const dec = mu * G * dt;
        if (sp <= dec) { b.vel.x = 0; b.vel.z = 0; }
        else { b.vel.x -= b.vel.x / sp * dec; b.vel.z -= b.vel.z / sp * dec; }
        // visible friction: rough surfaces kick up dust while something slides over them
        if (this.onSlide && sp > 0.8 && mu > 0.3) { b.dustT = (b.dustT || 0) + dt; if (b.dustT > 0.12) { b.dustT = 0; this.onSlide(b, g.surface, sp); } }
      }
    }
    // integrate X / Z separately against static colliders
    const nx = b.pos.x + b.vel.x * dt;
    const blockX = this.overlapAt(b, nx, b.pos.z);
    if (!blockX) b.pos.x = nx; else { this.bounce(b, blockX, 'x'); }
    const nz = b.pos.z + b.vel.z * dt;
    const blockZ = this.overlapAt(b, b.pos.x, nz);
    if (!blockZ) b.pos.z = nz; else { this.bounce(b, blockZ, 'z'); }
    if (b.kind === 'ball') {
      // resolve any residual penetration (round shape against corners)
      for (const c of w.colliders) {
        if (!this.blocksBody(c, b)) continue;
        const hit = circleVsBox(b.pos.x, b.pos.z, b.r, c);
        if (hit) { b.pos.x += hit.x; b.pos.z += hit.z; }
      }
    }
    b.pos.y += b.vel.y * dt;
    const g2 = w.groundAt(b.pos.x, b.pos.z, b.pos.y + 0.3, 0.3, b);
    if (b.pos.y < g2.y && b.vel.y <= 0 && g2.y - b.pos.y < 0.6) { b.pos.y = g2.y; }
    if (b.pos.y < -6) {
      if (b.onFall) b.onFall(b); else b.reset();
    }
  }

  bounce(b, c, axis) {
    const v = axis === 'x' ? b.vel.x : b.vel.z;
    if (Math.abs(v) > 2.5 && this.audio) this.audio.thud(Math.min(0.25, Math.abs(v) * 0.03));
    if (Math.abs(v) > 2.5) { if (this.onNoise) this.onNoise(b.pos.x, b.pos.z, 5 + Math.min(12, Math.abs(v) * 2)); if (this.onImpact) this.onImpact(b, Math.abs(v)); }
    const nv = -v * b.restitution;
    if (axis === 'x') b.vel.x = nv; else b.vel.z = nv;
    if (c && c instanceof Body && !c.frozen && !c.grabbed) {
      // transfer some motion to a loose body we bumped into
      if (axis === 'x') c.vel.x += v * 0.5 / c.heavy; else c.vel.z += v * 0.5 / c.heavy;
    }
  }

  visual(b, dt) {
    b.sync();
    if (!b.mesh) return;
    const sp = b.speed();
    if (b.kind === 'ball' && sp > 0.01) {
      const axis = new THREE.Vector3(b.vel.z, 0, -b.vel.x).normalize();
      const q = new THREE.Quaternion().setFromAxisAngle(axis, sp * dt / b.r);
      b.mesh.quaternion.premultiply(q);
    }
    if (b.wheels.length && sp > 0.01) {
      const dir = (b.lateralOnly === 'z' ? Math.sign(b.vel.z) : Math.sign(b.vel.x || b.vel.z));
      b.wheels.forEach(wh => { wh.rotation.x += dir * sp * dt / 0.18; });
    }
  }
}
