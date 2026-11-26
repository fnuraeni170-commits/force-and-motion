// Mission steps, objective text, 3D beacon and HUD compass pointing to the next goal.
import * as THREE from './lib/three.module.js';

export class MissionSystem {
  constructor(game) {
    this.game = game;
    this.steps = []; this.index = 0; this.done = new Set();
    this.beacon = this._makeBeacon();
  }

  _makeBeacon() {
    const g = new THREE.Group();
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 30, 16, 1, true),
      new THREE.MeshBasicMaterial({ color: '#7cf7ff', transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
    beam.position.y = 15; g.add(beam);
    const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.35, 0.7, 4), new THREE.MeshBasicMaterial({ color: '#7cf7ff' }));
    arrow.rotation.x = Math.PI; arrow.position.y = 3; g.add(arrow);
    g.userData.arrow = arrow;
    return g;
  }

  setSteps(steps) {
    this.steps = steps; this.index = 0; this.done = new Set();
    this.game.scene.add(this.beacon);
    this._show();
  }

  get current() { return this.steps[this.index] || null; }
  isDone(id) { return this.done.has(id); }

  complete(id) {
    if (this.done.has(id)) return false;
    this.done.add(id);
    const cur = this.current;
    if (cur && cur.id === id) {
      while (this.current && this.done.has(this.current.id)) this.index++;
      this._show();
      this.game.audio.success();
    }
    return true;
  }

  _show() {
    const c = this.current;
    this.game.ui.setObjective(c ? c.obj : null);
    if (c && c.onStart) c.onStart();
    this.beacon.visible = !!(c && c.target);
  }

  targetPos() {
    const c = this.current; if (!c || !c.target) return null;
    return typeof c.target === 'function' ? c.target() : c.target;
  }

  update(dt, time) {
    const tp = this.targetPos();
    if (!tp) { this.beacon.visible = false; this.game.ui.setCompass(null); return; }
    this.beacon.visible = true;
    this.beacon.position.set(tp.x, tp.y || 0, tp.z);
    this.beacon.userData.arrow.position.y = 3 + (tp.arrowY || 0) + Math.sin(time * 3) * 0.3;
    this.beacon.userData.arrow.rotation.y += dt * 2;
    const p = this.game.player.pos;
    const dx = tp.x - p.x, dz = tp.z - p.z;
    const dist = Math.hypot(dx, dz);
    const ang = Math.atan2(dx, dz) - this.game.cameraCtl.yaw;
    this.game.ui.setCompass({ angle: ang, dist });
  }
}
