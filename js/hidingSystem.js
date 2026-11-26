// Hiding places: lockers, bushes, big boxes and tables.
import * as THREE from './lib/three.module.js';

export class HidingSystem {
  constructor(game) {
    this.game = game;
    this.spots = [];
    this.overlay = document.getElementById('hideOverlay');
  }
  clear() { this.spots = []; }

  /** spot: { x, z, yaw (direction the hider looks out), kind, height } */
  add(spot) {
    const s = Object.assign({ kind: 'locker', yaw: 0, height: 1.3 }, spot);
    const f = new THREE.Vector3(Math.sin(s.yaw), 0, Math.cos(s.yaw));
    s.viewPos = new THREE.Vector3(s.x, (s.y || 0) + s.height, s.z).add(f.clone().multiplyScalar(s.kind === 'bush' ? 0.2 : 0.1));
    s.viewYaw = s.yaw;
    s.exitPos = new THREE.Vector3(s.x, s.y || 0, s.z).add(f.clone().multiplyScalar(s.exitDist || 1.25));
    this.spots.push(s);
    this.game.addInteractable({
      pos: new THREE.Vector3(s.x, (s.y || 0) + 1, s.z).add(f.clone().multiplyScalar(0.6)), r: 1.8,
      label: () => this.game.t(this.game.player.hidden ? 'int.unhide' : 'int.hide'),
      enabled: () => !this.game.player.grab && (!this.game.player.hidden || this.game.player.hideSpot === s),
      action: () => (this.game.player.hidden ? this.exit() : this.enter(s)),
      icon: '🫣',
    });
    return s;
  }

  enter(s) {
    const g = this.game, p = g.player;
    // a monster that is watching (or right next to you) sees where you hide
    const watchers = g.monsters.filter(m => m.noticeHiding(p, s));
    p.hidden = true; p.hideSpot = s; p.vel.set(0, 0, 0);
    p.mesh.visible = false;
    g.cameraCtl.mode = 'hide'; g.cameraCtl.hideYaw = 0; g.cameraCtl.hidePitch = 0;
    g.cameraCtl.lookAt.copy(s.viewPos).add(new THREE.Vector3(Math.sin(s.yaw), 0, Math.cos(s.yaw)));
    this.overlay.className = 'hideOverlay ' + s.kind;
    if (s.onEnter) s.onEnter();
    g.audio.hide();
    g.ui.setHiddenHint(true);
    if (watchers.length) { g.ui.notify(g.t('note.sawHide', { name: watchers[0].name }), 'danger'); g.audio.growl(); }
    else if (g.monsters.some(m => m.state === 'chase')) g.ui.notify(g.t('note.hiddenSafe'), 'ok');
  }

  exit() {
    const g = this.game, p = g.player, s = p.hideSpot;
    if (!s) return;
    p.hidden = false; p.hideSpot = null;
    p.mesh.visible = true;
    p.setPosition(s.exitPos.x, s.exitPos.y, s.exitPos.z, s.yaw);
    g.cameraCtl.mode = 'follow';
    g.cameraCtl.yaw = s.yaw + Math.PI * 0; g.cameraCtl.snapBehind(p);
    this.overlay.className = 'hideOverlay hidden';
    if (s.onExit) s.onExit();
    g.audio.hide();
    g.ui.setHiddenHint(false);
  }
}
