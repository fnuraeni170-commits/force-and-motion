// Checkpoints (respawn points) and saved game progress (localStorage).
import * as THREE from './lib/three.module.js';
import { load, save } from './storage.js';

export function loadProgress() {
  const p = load('progress', null);
  return Object.assign({ started: false, level: 1, unlocked: 1, completed: [], tokens: {}, finished: false }, p || {});
}
export function saveProgress(p) { save('progress', p); }

export class CheckpointSystem {
  constructor(game) { this.game = game; this.pos = new THREE.Vector3(); this.yaw = 0; }

  set(x, y, z, yaw = 0, silent = false) {
    this.pos.set(x, y, z); this.yaw = yaw;
    if (!silent) { this.game.ui.flashCheckpoint(); this.game.ui.notify(this.game.t('note.checkpoint'), 'ok'); if (this.game.fx) { this.game.fx.ring(x, y, z, '#5ff7ff', 2.5); this.game.fx.burst(x, y + 0.5, z, '#5ff7ff', 24, 3); } this.game.audio.achievement(); }
    const pr = this.game.progress; pr.level = this.game.levelNum; pr.started = true; saveProgress(pr);
  }

  respawn() {
    const g = this.game;
    if (g.player.hidden) g.hiding.exit();
    g.player.setPosition(this.pos.x, this.pos.y, this.pos.z, this.yaw);
    g.player.stamina = 100; g.player.exhausted = false;
    g.cameraCtl.mode = 'follow'; g.cameraCtl.snapBehind(g.player);
    g.monsters.forEach(m => m.reset());
    g.chase.reset();
    if (g.level && g.level.onRespawn) g.level.onRespawn();
  }
}
