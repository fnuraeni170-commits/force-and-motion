// Third-person player controller: walking, running (stamina), jumping,
// surface friction, slopes, conveyors, grabbing (push/pull) and noise for monsters.
import * as THREE from './lib/three.module.js';
import { SURFACES, circleVsBox, G } from './physicsSystem.js';

const PG = 20; // stronger "game" gravity for snappy jumps (≈1.4 m jump)

export class PlayerController {
  constructor(game, character) {
    this.game = game;
    this.character = character;
    this.mesh = character.root;
    this.pos = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.yaw = 0;
    this.radius = 0.35;
    this.onGround = true;
    this.stamina = 100; this.exhausted = false;
    this.hidden = false; this.hideSpot = null;
    this.grab = null; this.grabOffset = new THREE.Vector3();
    this.noise = 0;
    this.surface = 'grass';
    this.stepT = 0;
    this.running = false;
    this.frozen = false;
    this.airTime = 0;
    this.support = null;
    this.flashOn = true;
    this.slipT = 0;
    this.stats = { moved: 0, ran: false, jumped: false };
  }

  setPosition(x, y, z, yaw = 0) {
    this.pos.set(x, y, z); this.vel.set(0, 0, 0); this.yaw = yaw;
    this.mesh.position.copy(this.pos); this.mesh.rotation.y = yaw;
    this.releaseGrab();
  }

  releaseGrab() {
    if (this.grab) { this.grab.grabbed = false; this.grab.vel.set(0, 0, 0); this.grab = null; }
  }

  startGrab(body) {
    this.grab = body; body.grabbed = true; body.vel.set(0, 0, 0);
    this.grabOffset.set(body.pos.x - this.pos.x, 0, body.pos.z - this.pos.z);
    // keep a comfortable distance from the object
    const minD = (body.kind === 'ball' ? body.r : Math.max(body.hx, body.hz)) + this.radius + 0.15;
    const d = Math.hypot(this.grabOffset.x, this.grabOffset.z);
    if (d < minD && d > 0.01) this.grabOffset.multiplyScalar(minD / d);
    this.grabFace = Math.atan2(this.grabOffset.x, this.grabOffset.z);
  }

  update(dt, input, camYaw) {
    const w = this.game.world;
    if (this.hidden || this.frozen) {
      this.noise = 0;
      this.character.animate(dt, { speed: 0, onGround: true });
      return;
    }
    const ax = input.axis();
    const fwd = new THREE.Vector3(Math.sin(camYaw), 0, Math.cos(camYaw));
    const right = new THREE.Vector3(-Math.cos(camYaw), 0, Math.sin(camYaw));
    const move = fwd.multiplyScalar(ax.y).add(right.multiplyScalar(ax.x));
    const mag = Math.min(1, move.length());
    if (mag > 0.01) move.normalize();

    // ground info
    const gInfo = w.groundAt(this.pos.x, this.pos.z, this.pos.y + 0.05, 0.45);
    const surf = SURFACES[gInfo.surface] || SURFACES.grass;
    this.surface = gInfo.surface;

    // running & stamina
    const wantRun = input.isDown('run') && mag > 0.2 && !this.grab;
    if (this.exhausted && this.stamina > 30) this.exhausted = false;
    this.running = wantRun && !this.exhausted && this.onGround !== false;
    if (this.running) { this.stamina -= 17 * dt; if (this.stamina <= 0) { this.stamina = 0; this.exhausted = true; } this.stats.ran = true; }
    else this.stamina = Math.min(100, this.stamina + (mag > 0.1 ? 11 : 18) * dt);

    let maxSpeed = (this.running ? 7.2 : 4.2) * surf.speed;
    if (this.grab) maxSpeed = 2.2 / Math.max(1, this.grab.heavy * 0.8);
    const target = move.clone().multiplyScalar(maxSpeed * mag);

    // traction depends on friction: on ice you can barely change your motion
    const traction = this.onGround ? 3 + 45 * Math.min(1, surf.mu) : 2.5;
    const dv = target.clone().sub(new THREE.Vector3(this.vel.x, 0, this.vel.z));
    const maxDv = traction * dt;
    if (dv.length() > maxDv) dv.setLength(maxDv);
    this.vel.x += dv.x; this.vel.z += dv.z;

    // slopes: gravity pulls you back down unless friction can hold you
    this.slipping = false;
    if (this.onGround && gInfo.support && w.ramps.includes(gInfo.support)) {
      const r = gInfo.support, len = r.axis === 'x' ? r.maxX - r.minX : r.maxZ - r.minZ;
      const grad = (r.h1 - r.h0) / len;
      const sin = grad / Math.sqrt(1 + grad * grad);
      const hold = Math.max(0, 1 - surf.mu * 2.4);
      const a = -PG * sin * hold * 1.3;
      if (surf.mu < 0.1) { this.vel.x -= dv.x * 0.5; this.vel.z -= dv.z * 0.5; } // almost no grip on a slippery slope
      if (Math.abs(a) > 0.5) this.slipping = true;
      if (r.axis === 'x') this.vel.x += a * dt; else this.vel.z += a * dt;
    }
    // conveyors push you
    if (this.onGround && gInfo.conveyor && gInfo.conveyor.on !== false) {
      this.vel.x += (gInfo.conveyor.vx - this.vel.x * 0) * dt * 2.2;
      this.vel.z += (gInfo.conveyor.vz) * dt * 2.2;
      this.onConveyor = true;
    } else this.onConveyor = false;
    if (this.onConveyor && mag < 0.1) {
      // feet stick to the belt: carried at belt speed
      const k = Math.min(1, dt * 4);
      this.vel.x += (gInfo.conveyor.vx - this.vel.x) * k; this.vel.z += (gInfo.conveyor.vz - this.vel.z) * k;
    }

    // jump
    // jump buffer + coyote time: a jump pressed slightly early or just after leaving a ledge still works
    if (input.pressed('jump')) this.jumpBuf = 0.15;
    this.jumpBuf = Math.max(0, (this.jumpBuf || 0) - dt);
    this.coyote = this.onGround ? 0.12 : Math.max(0, (this.coyote || 0) - dt);
    if (this.jumpBuf > 0 && this.coyote > 0 && !this.grab && this.vel.y <= 0.5) {
      this.jumpBuf = 0; this.coyote = 0;
      this.vel.y = 7.4; this.onGround = false; this.game.audio.jump(); this.stats.jumped = true;
      this.noise = Math.max(this.noise, 7);
    }

    // moving platform carry
    if (this.onGround && gInfo.support && gInfo.support.moving) {
      this.pos.x += gInfo.support.dx; this.pos.z += gInfo.support.dz;
    }

    // integrate horizontal with collisions
    let dx = this.vel.x * dt, dz = this.vel.z * dt;
    if (this.grab) {
      const [mx, mz] = this.game.physics.tryMove(this.grab, dx, dz);
      // the body could not move: player is blocked too (can't walk through it)
      if (Math.abs(mx - dx) > 1e-5) { this.vel.x = 0; this.grabBlocked = true; } else this.grabBlocked = false;
      if (Math.abs(mz - dz) > 1e-5) { this.vel.z = 0; this.grabBlocked = this.grabBlocked || true; }
      dx = mx; dz = mz;
      if (!this.grab.grabbed) { this.releaseGrab(); }
      else {
        // keep the grip offset exact
        this.pos.x = this.grab.pos.x - this.grabOffset.x - dx * 0; this.pos.z = this.grab.pos.z - this.grabOffset.z;
        dx = 0; dz = 0;
      }
      this.grabMoving = Math.hypot(mx, mz) > 1e-4;
      if (this.grabMoving) { this.scrapeT = (this.scrapeT || 0) - dt; if (this.scrapeT <= 0) { this.scrapeT = 0.22; this.game.audio.scrape(this.grab.heavy || 1); if (this.game.fx && this.grab.kind === 'box') this.game.fx.dust(this.grab.pos.x, this.grab.pos.y, this.grab.pos.z, 0.25); } }
      this.grabDir = { x: mx, z: mz };
    }
    this.pos.x += dx; this.pos.z += dz;
    this.collide();

    // vertical
    const g = w.groundAt(this.pos.x, this.pos.z, this.pos.y + 0.05, 0.45);
    this.vel.y -= PG * dt;
    let ny = this.pos.y + this.vel.y * dt;
    const wasGround = this.onGround;
    if (ny <= g.y + 0.001 && this.vel.y <= 0) {
      if (!wasGround && this.airTime > 0.35) { this.game.audio.land(); this.noise = Math.max(this.noise, 6); }
      ny = g.y; this.vel.y = 0; this.onGround = true; this.airTime = 0;
    } else if (wasGround && this.vel.y <= 0 && this.pos.y - g.y < 0.35 && this.pos.y - g.y > 0) {
      ny = g.y; this.vel.y = 0; this.onGround = true; // step down / walk down ramps
    } else { this.onGround = false; this.airTime += dt; }
    // head bump on ceilings (colliders above)
    this.pos.y = ny;
    this.support = this.onGround ? g.support : null;
    if (this.pos.y < -8) { this.game.onPlayerFell(); return; }

    // facing
    const hs = Math.hypot(this.vel.x, this.vel.z);
    if (this.grab) {
      const ty = this.grabFace;
      this.yaw = lerpAngle(this.yaw, ty, Math.min(1, dt * 10));
    } else if (hs > 0.3 && mag > 0.05) {
      const ty = Math.atan2(this.vel.x, this.vel.z);
      this.yaw = lerpAngle(this.yaw, ty, Math.min(1, dt * 12));
    }
    this.mesh.position.copy(this.pos);
    this.mesh.rotation.y = this.yaw;

    // footsteps & noise
    const movingSpeed = hs;
    if (this.onGround && movingSpeed > 0.8) {
      this.stepT -= dt * movingSpeed * (this.running ? 0.48 : 0.55);
      if (this.stepT <= 0) { this.stepT = 1; this.game.audio.footstep(surf.sound, this.running); }
      this.stats.moved += movingSpeed * dt;
    }
    const base = this.running ? 13 : movingSpeed > 0.5 ? 3.5 : 0;
    this.noise = Math.max(base, this.noise - dt * 12);
    this.character.animate(dt, { speed: movingSpeed, onGround: this.onGround, running: this.running, grab: !!this.grab, flashOn: this.flashOn });
  }

  collide() {
    const w = this.game.world;
    const feet = this.pos.y, head = this.pos.y + 1.6;
    for (let it = 0; it < 2; it++) {
      for (const c of w.colliders) {
        if (c.maxY <= feet + 0.4 || c.minY >= head) continue;
        const hit = circleVsBox(this.pos.x, this.pos.z, this.radius, c);
        if (hit) {
          this.pos.x += hit.x; this.pos.z += hit.z;
          const vn = this.vel.x * hit.nx + this.vel.z * hit.nz;
          if (vn < 0) { this.vel.x -= vn * hit.nx; this.vel.z -= vn * hit.nz; }
        }
      }
      for (const b of w.bodies) {
        if (b === this.grab || b.frozen && b.ghost) continue;
        const top = b.pos.y + b.hy * 2;
        if (top <= feet + 0.4 || b.pos.y >= head) continue;
        if (b.kind === 'ball') {
          const dx = this.pos.x - b.pos.x, dz = this.pos.z - b.pos.z, d = Math.hypot(dx, dz), rr = this.radius + b.r;
          if (d < rr && d > 1e-5) {
            const nx = dx / d, nz = dz / d;
            this.pos.x += nx * (rr - d) * 0.6; this.pos.z += nz * (rr - d) * 0.6;
            if (!b.frozen && !b.kickLocked) {
              // a walking push: the ball receives velocity in the push direction
              const pv = -(this.vel.x * nx + this.vel.z * nz);
              if (pv > 0.2) {
                const k = this.running ? 1.25 : 1.05;
                b.vel.x += -nx * pv * k - b.vel.x * 0.1; b.vel.z += -nz * pv * k - b.vel.z * 0.1;
                b.pos.x -= nx * (rr - d) * 0.4; b.pos.z -= nz * (rr - d) * 0.4;
                if (this.game.onKickBall) this.game.onKickBall(b);
              }
            }
          }
        } else {
          const hit = circleVsBox(this.pos.x, this.pos.z, this.radius, b.aabb());
          if (hit) {
            this.pos.x += hit.x; this.pos.z += hit.z;
            const vn = this.vel.x * hit.nx + this.vel.z * hit.nz;
            if (vn < 0) { this.vel.x -= vn * hit.nx; this.vel.z -= vn * hit.nz; }
            this.lastBumped = b;
          }
        }
      }
    }
    const B = w.bounds;
    this.pos.x = Math.max(B.minX + 0.5, Math.min(B.maxX - 0.5, this.pos.x));
    this.pos.z = Math.max(B.minZ + 0.5, Math.min(B.maxZ - 0.5, this.pos.z));
  }
}

function lerpAngle(a, b, t) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}
