// FORCE & MOTION 3D: THE GREAT ESCAPE — game bootstrap and state machine.
import * as THREE from './lib/three.module.js';
import { GameEngine } from './gameEngine.js';
import { AudioManager } from './audioManager.js';
import { UIManager } from './uiManager.js';
import { t, hasChosenLanguage, setLang, getLang, applyI18n } from './localization.js';
import { load, save } from './storage.js';
import { ScienceJournal } from './scienceJournal.js';
import { CheckpointSystem, loadProgress, saveProgress } from './checkpointSystem.js';
import { ChaseSystem } from './chaseSystem.js';
import { HidingSystem } from './hidingSystem.js';
import { MissionSystem } from './missionSystem.js';
import { CameraController } from './cameraController.js';
import { Character, CustomizationRoom, loadConfig, hasSavedConfig } from './characterCustomization.js';
import { PlayerController } from './playerController.js';
import { Body, circleVsBox } from './physicsSystem.js';
import { loadLevel, LEVEL_COUNT } from './levelManager.js';
import { MenuScene } from './menuScene.js';

const DEFAULT_SETTINGS = { master: 0.7, music: 0.6, sfx: 0.8, mute: false, jumpscare: 'gentle', scarySounds: true, sensitivity: 1, invertY: false, quality: 'medium' };

class Game {
  constructor() {
    this.settings = Object.assign({}, DEFAULT_SETTINGS, load('settings', {}) || {});
    if (!load('settings', null) && /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent)) this.settings.quality = 'low';
    this.engine = new GameEngine(document.getElementById('gameRoot'));
    this.engine.setQuality(this.settings.quality);
    this.audio = new AudioManager(this.settings);
    this.ui = new UIManager(this);
    this.journal = new ScienceJournal(this);
    this.progress = loadProgress();
    this.checkpoints = new CheckpointSystem(this);
    this.chase = new ChaseSystem(this);
    this.hiding = new HidingSystem(this);
    this.cameraCtl = new CameraController(this.engine.camera, this.settings);
    this.character = new Character(loadConfig());
    this.player = new PlayerController(this, this.character);
    this.missions = null;
    this.scene = new THREE.Scene();
    this.world = null; this.physics = null; this.nav = null;
    this.monsters = []; this.interactables = []; this.safeZones = []; this.tokens = [];
    this.level = null; this.levelNum = 0;
    this.state = 'boot';
    this.time = 0;
    this.menuScene = new MenuScene(this);
    this.room = new CustomizationRoom(this.engine, this.audio);
    this.engine.input.onUnlock = () => { if (this.state === 'playing' && !this.ui.stationDef) this.pause(); };
    window.addEventListener('pointerdown', () => this.audio.unlock(), { once: false });
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.state === 'playing' && !this.ui.stationDef) this.pause(); });
  }

  t(k, p) { return t(k, p); }

  boot() {
    document.getElementById('loading').classList.add('hidden');
    applyI18n(document);
    this.engine.start((dt, time) => this.update(dt, time));
    if (!hasChosenLanguage()) { this.state = 'lang'; this.ui.showLang(() => this.toMenu()); }
    else this.toMenu();
  }

  applySettings() {
    save('settings', this.settings);
    this.audio.applyVolumes();
    if (this.engine.quality !== this.settings.quality) this.engine.setQuality(this.settings.quality);
  }

  // ------------------------------------------------------------------ flow
  toMenu() {
    this.state = 'menu';
    this.ui.closeStation && this.ui.stationDef && this.ui.closeStation();
    this.ui.showHUD(false); this.ui.setTimer(null); this.ui.setCrystals(null); this.ui.tutorial(null); this.ui.setHiddenHint(false);
    document.getElementById('hideOverlay').className = 'hideOverlay hidden';
    this.engine.input.wantLock = false; this.engine.input.releaseLock();
    this.audio.setChase(false); this.audio.setMood('menu'); this.audio.setMonsterProximity(0, false);
    this.ui.setDanger(0);
    this.ui.showMenu();
  }

  newGame() {
    const go = () => {
      this.progress = { started: true, level: 1, unlocked: 1, completed: [], tokens: {}, finished: false };
      saveProgress(this.progress); this.journal.reset();
      this.openCustomize(() => this.startLevel(1));
    };
    if (this.progress.started) this.ui.confirmNew(go); else go();
  }

  continueGame() { this.startLevel(Math.min(this.progress.level || 1, this.progress.unlocked || 1)); }

  openCustomize(after) {
    this.state = 'custom';
    this.ui.hideMenu();
    this.room.open(cfg => {
      this.character.build(cfg);
      if (after) after(); else this.toMenu();
    });
  }

  async startLevel(n) {
    if (this.state === 'loading') return;
    this.state = 'loading';
    this.ui.hideMenu();
    await this.ui.fade(true, 400);
    try {
      this.character.build(loadConfig());
      await loadLevel(this, n);
    } catch (e) {
      console.error(e); if (window.__reportError) window.__reportError(e);
    }
    this.levelNum = n; this.levelTime = 0;
    this.progress.level = n; this.progress.started = true; saveProgress(this.progress);
    this.ui.showHUD(true);
    this.ui.refreshAll();
    this.updateTokenHud();
    this.audio.setMood(this.level.mood);
    this.engine.input.wantLock = true;
    this.state = 'playing';
    await this.ui.fade(false, 600);
    if (this.level.intro) this.showDialog(this.level.intro, this.level.introIcon || '📓', () => this.ui.titleCard(n));
    else this.ui.titleCard(n);
  }

  // modal helpers (pause the world while a dialog is open)
  enterModal() { if (this.state === 'playing') this.state = 'modal'; this.engine.input.releaseLock(); this.ui.setInteract(null); this.ui.setGrabHint(false); }
  leaveModal() { if (this.state === 'modal') this.state = 'playing'; }

  showDialog(pages, icon, done) { this.enterModal(); this.ui.dialog(pages, () => { this.leaveModal(); if (done) done(); }, icon); }
  experimentDone(id, done) { this.enterModal(); this.ui.experimentDone(id, () => { this.leaveModal(); if (done) done(); }); }
  quiz(qs, done) { this.enterModal(); this.ui.quiz(qs, () => { this.leaveModal(); if (done) done(); }); }

  pause() {
    if (this.state !== 'playing') return;
    if (this.ui.stationDef) this.closeStation();
    this.state = 'paused'; this.engine.input.releaseLock();
    this.ui.pause();
  }
  resume() { if (this.state === 'paused') this.state = 'playing'; }

  openJournal() {
    if (this.state !== 'playing') return;
    this.state = 'paused'; this.engine.input.releaseLock();
    this.ui.journal(() => { this.state = 'playing'; });
  }

  openStation(def) {
    this.player.frozen = true; this.player.releaseGrab();
    this.engine.input.wantLock = false; this.engine.input.releaseLock();
    if (def.cam) { this.cameraCtl.mode = 'fixed'; this.cameraCtl.fixed = { pos: new THREE.Vector3(...def.cam.pos), look: new THREE.Vector3(...def.cam.look) }; }
    const userClose = def.onClose;
    def.onClose = () => {
      this.player.frozen = false; this.engine.input.wantLock = true;
      this.cameraCtl.mode = 'follow'; this.cameraCtl.fixed = null;
      if (userClose) userClose();
    };
    this.ui.station(def);
  }
  closeStation() { if (this.ui.stationDef) this.ui.closeStation(); }

  addInteractable(it) { this.interactables.push(it); return it; }
  addBody(o) { const b = new Body(o); this.physics.add(b); if (o.mesh && !o.mesh.parent) this.scene.add(o.mesh); return b; }
  inSafeZone(p) { for (const s of this.safeZones) if (Math.hypot(p.x - s.x, p.z - s.z) < s.r) return true; return false; }

  setCheckpoint(x, z, yaw = 0, silent = false) {
    const y = this.world.groundAt(x, z, 50, 0.5).y;
    this.checkpoints.set(x, Math.max(0, y), z, yaw, silent);
  }

  notify(txt, type) { this.ui.notify(txt, type); }

  // ------------------------------------------------------------------ events
  emitNoise(x, z, r) {
    this.noiseId = (this.noiseId || 0) + 1;
    this.noiseEvents = (this.noiseEvents || []).filter(n => this.time - n.t < 0.5);
    this.noiseEvents.push({ id: this.noiseId, x, z, r, t: this.time });
  }

  async onCaught(m, msgKey = null) {
    if (this.state !== 'playing') return;
    this.state = 'caught';
    this.ui.setInteract(null);
    this.closeStation();
    this.player.releaseGrab();
    this.engine.input.releaseLock();
    this.audio.setChase(false);
    this.audio.jumpscare(this.settings.jumpscare);
    this.cameraCtl.shake = this.settings.jumpscare === 'full' ? 0.8 : 0.3;
    await this.ui.jumpscare(m.type, this.settings.jumpscare);
    this.ui.caught(m, msgKey, () => this.retry(), () => this.toMenu());
  }

  async onTimeUp(m) {
    if (this.state !== 'playing') return;
    this.state = 'caught';
    this.audio.setChase(false);
    this.audio.jumpscare(this.settings.jumpscare);
    await this.ui.jumpscare(m ? m.type : 'master', this.settings.jumpscare);
    this.ui.caught(m, 'caught.timeup', () => this.retry(), () => this.toMenu());
  }

  retry() {
    this.checkpoints.respawn();
    this.graceT = 3; // a few seconds of safety after respawning: fair retries
    this.state = 'playing';
  }

  onPlayerFell() {
    this.checkpoints.respawn();
    this.graceT = 3;
    if (this.fx) this.fx.fail(this.player.pos.x, this.player.pos.y, this.player.pos.z);
  }

  updateTokenHud() {
    const got = this.tokens.filter(x => x.collected).length;
    this.ui.setTokens(got, this.tokens.length);
  }

  collectToken(tk) {
    tk.collected = true; tk.mesh.visible = false;
    this.audio.token(); this.journal.addToken();
    const key = 'l' + this.levelNum; const list = this.progress.tokens[key] || (this.progress.tokens[key] = []);
    if (!list.includes(tk.id)) list.push(tk.id);
    saveProgress(this.progress);
    this.ui.notify(t('note.token'), 'token');
    this.updateTokenHud();
    if (this.tokens.every(x => x.collected)) this.journal.award('collector');
  }

  completeLevel() {
    if (this.state !== 'playing') return;
    this.state = 'complete';
    this.engine.input.releaseLock();
    this.audio.setChase(false);
    const n = this.levelNum;
    if (!this.progress.completed.includes(n)) this.progress.completed.push(n);
    this.progress.unlocked = Math.max(this.progress.unlocked, Math.min(LEVEL_COUNT, n + 1));
    if (n < LEVEL_COUNT) this.progress.level = n + 1;
    saveProgress(this.progress);
    const secs = Math.round(this.levelTime), time = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
    const stats = { level: n, tokens: this.tokens.filter(x => x.collected).length, total: this.tokens.length, time };
    this.audio.victory();
    if (n >= LEVEL_COUNT) {
      this.progress.finished = true; saveProgress(this.progress);
      this.journal.award('escape');
      setTimeout(() => this.ui.victory({ tokens: this.journal.data.tokens, badges: this.journal.data.badges.length },
        () => this.startLevel(1), () => this.toMenu()), 600);
    } else {
      this.ui.levelComplete(stats, () => this.startLevel(n + 1), () => this.toMenu());
    }
  }

  // ------------------------------------------------------------------ loop
  update(dt, time) {
    this.time = time;
    const input = this.engine.input;
    if (input.pressed('lang') && this.state !== 'lang') { setLang(getLang() === 'en' ? 'id' : 'en'); this.ui.notify(t('note.langChanged'), 'info'); }

    switch (this.state) {
      case 'lang': case 'menu': case 'boot': case 'loading':
        if (this.state === 'loading' && this.level) { this.renderGame(dt, time, false); break; }
        this.menuScene.update(dt, time);
        return;
      case 'custom':
        this.room.update(dt, time);
        return;
      case 'playing':
        this.updatePlaying(dt, time);
        break;
      case 'modal': case 'paused': case 'complete':
        this.renderGame(dt, time, false);
        break;
      case 'caught':
        this.renderGame(dt, time, false);
        break;
      case 'cinematic':
        if (this.level && this.level.update) this.level.update(dt, time);
        this.builder && this.builder.update(dt, time);
        this.renderGame(dt, time, false);
        break;
    }
  }

  updatePlaying(dt, time) {
    const input = this.engine.input, p = this.player;
    this.levelTime += dt;
    if (this.graceT > 0) this.graceT -= dt;
    if (input.pressed('pause')) { if (this.ui.stationDef) this.closeStation(); else { this.pause(); return; } }
    if (input.pressed('journal')) { this.openJournal(); return; }
    if (input.pressed('flashlight')) { p.flashOn = !p.flashOn; this.audio.click(); }

    // camera look
    const look = input.consumeLook();
    if (!p.frozen) this.cameraCtl.look(look.x, look.y);
    if (input.wheel) { this.cameraCtl.dist = Math.max(3, Math.min(8.5, this.cameraCtl.dist + input.wheel * 0.5)); input.wheel = 0; }
    // gentle auto-follow: when the player walks without touching the camera, it swings behind them
    if (Math.abs(look.x) + Math.abs(look.y) > 0.5) this.lastLookT = time;
    const hs = Math.hypot(p.vel.x, p.vel.z);
    if (!p.frozen && !p.grab && !p.hidden && p.onGround && !p.slipping && hs > 1.5 && time - (this.lastLookT || 0) > 1.5 && input.axis().y > 0.3 && Math.abs(input.axis().x) > 0.2) {
      // only when steering while walking forward, on ground with grip, and never more than a gentle turn
      let d = p.yaw - this.cameraCtl.yaw; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
      if (Math.abs(d) < 1.4 && (p.surface !== 'ice')) this.cameraCtl.yaw += d * Math.min(1, dt * 1.1);
    }

    p.update(dt, input, this.cameraCtl.yaw);
    this.physics.update(dt);
    for (const m of this.monsters) m.update(dt);
    if (this.level && this.level.update) this.level.update(dt, time);
    this.builder && this.builder.update(dt, time);
    this.missions.update(dt, time);
    this.chase.update(dt);
    if (this.state !== 'playing') { this.renderGame(dt, time, true); return; }

    // tokens
    for (const tk of this.tokens) {
      if (tk.collected) continue;
      tk.mesh.rotation.y += dt * 2.5;
      tk.mesh.position.y = tk.y + 0.9 + Math.sin(time * 3 + tk.id) * 0.15;
      if (!p.hidden && Math.hypot(p.pos.x - tk.x, p.pos.z - tk.z) < 1.0 && Math.abs(p.pos.y + 0.8 - (tk.y + 0.9)) < 1.4) this.collectToken(tk);
    }

    // interaction
    let best = null, bestD = 1e9, label = null;
    if (!p.frozen) {
      if (p.grab) { label = t('int.release'); }
      else {
        for (const it of this.interactables) {
          if (it.enabled && !it.enabled()) continue;
          const dx = it.pos.x - p.pos.x, dz = it.pos.z - p.pos.z, dy = it.pos.y - (p.pos.y + 1);
          const d = Math.hypot(dx, dz);
          if (d <= it.r && Math.abs(dy) < 1.8 && d < bestD) { bestD = d; best = it; }
        }
        if (!p.hidden) {
          for (const b of this.world.bodies) {
            if (!b.grabbable || b.frozen || Math.abs(b.pos.y - p.pos.y) > 0.8) continue;
            const hit = circleVsBox(p.pos.x, p.pos.z, p.radius + 0.75, b.aabb());
            if (!hit) continue;
            const d = Math.hypot(b.pos.x - p.pos.x, b.pos.z - p.pos.z) - Math.max(b.hx, b.hz);
            if (d < bestD) { bestD = d; best = { grabBody: b }; }
          }
        }
        if (best) label = best.grabBody ? t('int.grab') : (best.label ? best.label() : '');
      }
    }
    this.ui.setInteract(label);
    if (input.pressed('interact')) {
      if (p.grab) { p.releaseGrab(); this.audio.click(); }
      else if (best) {
        if (best.grabBody) { p.startGrab(best.grabBody); this.audio.push(); if (this.level.onGrab) this.level.onGrab(best.grabBody); }
        else best.action();
      }
    }

    // HUD
    this.ui.setStamina(p.stamina, p.exhausted);
    this.ui.setGrabHint(!!p.grab);
    this.ui.setSafe(this.inSafeZone(p.pos) && !p.hidden);
    this.renderGame(dt, time, true);
  }

  renderGame(dt, time, live) {
    if (!this.level) return;
    if (!live) {
      // keep tokens and decorations alive but frozen gameplay
      this.tokens.forEach(tk => { if (!tk.collected) tk.mesh.rotation.y += dt; });
    }
    this.cameraCtl.update(dt, this.player, this.world, time);
    if (this.fx) { this.fx.update(live ? dt : 0); this.fx.setNoise(this.player.pos.x, this.player.pos.y, this.player.pos.z, this.player.noise, live && !this.player.hidden); }
    // flashlight follows the hand / headlamp
    const fl = this.flashlight;
    if (fl) {
      fl.visible = this.player.flashOn && !this.player.hidden;
      this.character.flashTip.getWorldPosition(fl.position);
      const yaw = this.player.yaw;
      fl.target.position.set(fl.position.x + Math.sin(yaw) * 8, fl.position.y - 1.2, fl.position.z + Math.cos(yaw) * 8);
      fl.target.updateMatrixWorld();
    }
    if (this.builder && this.builder.moonLight) {
      const p = this.player.pos, d = this.builder.moonLight;
      d.position.set(p.x + 25, 45, p.z + 30); d.target.position.set(p.x, 0, p.z); d.target.updateMatrixWorld();
    }
    this.engine.renderer.render(this.scene, this.engine.camera);
  }
}

// ---------------------------------------------------------------- boot
function showError(e) {
  const box = document.getElementById('errorBox');
  if (!box) return;
  box.classList.remove('hidden');
  box.textContent = '⚠️ ' + (e && e.message ? e.message : String(e));
}
window.__reportError = showError;

try {
  const game = new Game();
  window.__game = game;
  game.boot();
} catch (e) {
  console.error(e);
  showError(e);
  document.getElementById('loading').classList.add('hidden');
}
