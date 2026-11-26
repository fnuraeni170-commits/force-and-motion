// Global chase state: music, warnings, danger vignette, breathing, heartbeat, "Master Hider" badge.
export class ChaseSystem {
  constructor(game) {
    this.game = game;
    this.chasing = false;
    this.noteT = {};
    this.hidFromChase = new Set();
    this.heartT = 0;
  }

  _throttle(key, sec) {
    const now = performance.now() / 1000;
    if (this.noteT[key] && now - this.noteT[key] < sec) return false;
    this.noteT[key] = now; return true;
  }

  onSpotted(m) {
    const g = this.game;
    g.audio.alert();
    if (this._throttle('spot' + m.type, 3)) { g.ui.notify(g.t('note.spotted', { name: m.name }), 'danger'); g.audio.growl(); }
    g.cameraCtl.shake = Math.max(g.cameraCtl.shake, 0.35);
  }
  onSuspicious(m) {
    const g = this.game;
    g.audio.suspicious();
    if (this._throttle('sus' + m.type, 5)) g.ui.notify(g.t('note.suspicious', { name: m.name }), 'warn');
  }
  onSearch(m) {
    const g = this.game;
    if (g.player.hidden) {
      this.hidFromChase.add(m);
      if (this._throttle('search' + m.type, 6)) g.ui.notify(g.t('note.searching', { name: m.name }), 'warn');
    }
  }
  onLost(m) {
    const g = this.game;
    if (this._throttle('lost' + m.type, 5)) g.ui.notify(g.t('note.lost', { name: m.name }), 'info');
    if (this.hidFromChase.has(m)) { this.hidFromChase.delete(m); g.journal.award('hider'); }
  }

  reset() { this.hidFromChase.clear(); this.chasing = false; this.game.audio.setChase(false); this.game.ui.setDanger(0); }

  update(dt) {
    const g = this.game;
    let chasing = false, near = 1e9;
    for (const m of g.monsters) {
      if (m.state === 'chase') chasing = true;
      if (m.distToPlayer !== undefined) near = Math.min(near, m.distToPlayer);
    }
    if (chasing !== this.chasing) { this.chasing = chasing; g.audio.setChase(chasing); }
    const prox = Math.max(0, 1 - near / 14);
    g.audio.setMonsterProximity(prox, chasing);
    g.ui.setDanger(chasing ? 0.55 + prox * 0.45 : prox * 0.35);
    g.cameraCtl.fovBoost = chasing ? 6 : (g.player.running ? 3 : 0);
    // awareness indicator: hidden / seen / heard
    let aw = null;
    if (g.player.hidden) aw = g.monsters.some(m => m.sawHide && m.state === 'chase') ? 'found' : 'hidden';
    else if (g.monsters.some(m => m.seesPlayer)) aw = 'seen';
    else if (g.monsters.some(m => m.state === 'suspicious' || m.state === 'search')) aw = 'heard';
    g.ui.setAwareness(aw);
    if (g.player.hidden && near < 8) {
      this.heartT -= dt;
      if (this.heartT <= 0) { this.heartT = 0.4 + near / 10; g.audio.heartbeat(0.6 + prox * 0.4); }
    }
  }
}
