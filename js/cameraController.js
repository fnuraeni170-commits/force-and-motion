// Dynamic third-person camera with obstacle avoidance, chase shake,
// hiding view and scripted cinematic shots.
import * as THREE from './lib/three.module.js';

export class CameraController {
  constructor(camera, settings) {
    this.camera = camera;
    this.settings = settings;
    this.yaw = 0; this.pitch = 0.32;
    this.dist = 5.2; this.curDist = 5.2;
    this.mode = 'follow';
    this.shake = 0;
    this.fovBoost = 0;
    this.target = new THREE.Vector3();
    this.pos = new THREE.Vector3(0, 5, -8);
    this.lookAt = new THREE.Vector3();
    this.cine = null;
    this.hideYaw = 0; this.hidePitch = 0;
  }

  snapBehind(player) {
    this.yaw = player.yaw; this.pitch = 0.32;
    this.target.copy(player.pos).add(new THREE.Vector3(0, 1.5, 0));
    this._desired(this.pos);
    this.lookAt.copy(this.target);
  }

  look(dx, dy) {
    const s = this.settings.sensitivity * 0.0032;
    const inv = this.settings.invertY ? -1 : 1;
    if (this.mode === 'hide') {
      this.hideYaw = THREE.MathUtils.clamp(this.hideYaw - dx * s, -1.0, 1.0);
      this.hidePitch = THREE.MathUtils.clamp(this.hidePitch - dy * s * inv, -0.4, 0.4);
      return;
    }
    this.yaw -= dx * s;
    this.pitch = THREE.MathUtils.clamp(this.pitch + dy * s * inv, -0.35, 1.2);
  }

  _desired(out) {
    const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    out.set(
      this.target.x - Math.sin(this.yaw) * cp * this.curDist,
      this.target.y + sp * this.curDist + 0.3,
      this.target.z - Math.cos(this.yaw) * cp * this.curDist
    );
    return out;
  }

  startCinematic(shot) { this.cine = Object.assign({ t: 0 }, shot); }

  update(dt, player, world, time) {
    const cam = this.camera;
    if (this.cine) {
      const c = this.cine; c.t += dt;
      const k = Math.min(1, c.t / (c.dur || 2));
      const e = k * k * (3 - 2 * k);
      const p = c.from.clone().lerp(c.to, e);
      cam.position.copy(p);
      const la = (c.lookFrom || c.look).clone().lerp(c.look, e);
      cam.lookAt(la);
      if (c.t >= (c.dur || 2) + (c.hold || 0)) { const done = c.onDone; this.cine = null; if (done) done(); }
      return;
    }
    if (this.mode === 'fixed' && this.fixed) {
      const k = Math.min(1, dt * 3);
      cam.position.lerp(this.fixed.pos, k);
      this.lookAt.lerp(this.fixed.look, k);
      cam.lookAt(this.lookAt);
      this.pos.copy(cam.position);
      this.applyFov(dt, 0);
      return;
    }
    if (this.mode === 'hide' && player.hideSpot) {
      const s = player.hideSpot;
      cam.position.lerp(s.viewPos, Math.min(1, dt * 6));
      const yaw = s.viewYaw + this.hideYaw;
      const dir = new THREE.Vector3(Math.sin(yaw), this.hidePitch, Math.cos(yaw));
      this.lookAt.lerp(cam.position.clone().add(dir), Math.min(1, dt * 8));
      cam.lookAt(this.lookAt);
      this.applyFov(dt, 0);
      return;
    }
    this.target.lerp(new THREE.Vector3(player.pos.x, player.pos.y + 1.45, player.pos.z), Math.min(1, dt * 12));
    // obstacle avoidance: pull the camera in front of walls
    this.curDist = this.dist;
    const want = this._desired(new THREE.Vector3());
    const f = world ? world.rayFraction(this.target, want) : 1;
    const allowed = Math.max(1.2, this.dist * f - 0.3);
    this.curDist = allowed;
    const des = this._desired(new THREE.Vector3());
    const g = world ? world.groundAt(des.x, des.z, des.y + 1, 0.5).y : 0;
    if (des.y < g + 0.4) des.y = g + 0.4;
    this.pos.lerp(des, Math.min(1, dt * (f < 0.99 ? 18 : 9)));
    cam.position.copy(this.pos);
    if (this.shake > 0) {
      this.shake = Math.max(0, this.shake - dt);
      const a = this.shake * 0.25;
      cam.position.x += (Math.random() - 0.5) * a; cam.position.y += (Math.random() - 0.5) * a;
    }
    this.lookAt.lerp(this.target, Math.min(1, dt * 14));
    cam.lookAt(this.lookAt);
    this.applyFov(dt, this.fovBoost);
  }

  applyFov(dt, boost) {
    const target = 62 + boost;
    if (Math.abs(this.camera.fov - target) > 0.05) {
      this.camera.fov += (target - this.camera.fov) * Math.min(1, dt * 4);
      this.camera.updateProjectionMatrix();
    }
  }
}
