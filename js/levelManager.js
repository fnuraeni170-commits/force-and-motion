// Loads levels: resets the world, builds the environment, spawns monsters, tokens and missions.
import * as THREE from './lib/three.module.js';
import { World, PhysicsSystem } from './physicsSystem.js';
import { NavGrid, Monster } from './monsterAI.js';
import { MissionSystem } from './missionSystem.js';
import { Effects } from './effects.js';
import { LevelBuilder, glow, glowSprite } from './levels/common.js';
import level1 from './levels/level1.js';
import level2 from './levels/level2.js';
import level3 from './levels/level3.js';
import level4 from './levels/level4.js';

export const LEVELS = { 1: level1, 2: level2, 3: level3, 4: level4 };
export const LEVEL_COUNT = 4;

function disposeScene(scene) {
  scene.traverse(o => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) {
      const ms = Array.isArray(o.material) ? o.material : [o.material];
      ms.forEach(m => { if (m.map) m.map.dispose(); m.dispose(); });
    }
  });
}

let tokenAssets = null;
function tokenMesh() {
  if (!tokenAssets) {
    tokenAssets = {
      coin: new THREE.CylinderGeometry(0.38, 0.38, 0.1, 24),
      mat: new THREE.MeshStandardMaterial({ color: '#ffd23f', emissive: '#ff9f1c', emissiveIntensity: 0.9, metalness: 0.7, roughness: 0.25 }),
      ring: new THREE.TorusGeometry(0.3, 0.04, 6, 20),
      ringMat: new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#7cf7ff', emissiveIntensity: 1.5 }),
      arrow: new THREE.ConeGeometry(0.12, 0.25, 3),
    };
  }
  const g = new THREE.Group();
  const c = new THREE.Mesh(tokenAssets.coin, tokenAssets.mat); c.rotation.x = Math.PI / 2; g.add(c);
  const r = new THREE.Mesh(tokenAssets.ring, tokenAssets.ringMat); g.add(r);
  const a = new THREE.Mesh(tokenAssets.arrow, tokenAssets.ringMat); a.rotation.z = -Math.PI / 2; a.position.z = 0.07; g.add(a);
  const a2 = a.clone(); a2.position.z = -0.07; a2.rotation.z = Math.PI / 2; g.add(a2);
  const s = glowSprite('#ffd23f', 1.6, 0.5); g.add(s);
  return g;
}

export async function loadLevel(game, n) {
  const def = LEVELS[n];
  if (game.builder) game.builder.dispose();
  if (game.player.mesh.parent) game.player.mesh.parent.remove(game.player.mesh);
  if (game.scene) disposeScene(game.scene);
  tokenAssets = null;
  game.closeStation();
  if (game.player.hidden) { game.player.hidden = false; game.player.hideSpot = null; game.player.mesh.visible = true; }
  game.cameraCtl.mode = 'follow'; game.cameraCtl.cine = null;
  document.getElementById('hideOverlay').className = 'hideOverlay hidden';
  game.ui.setHiddenHint(false); game.ui.setTimer(null); game.ui.setCrystals(null); game.ui.tutorial(null);

  game.scene = new THREE.Scene();
  game.world = new World(def.bounds);
  game.physics = new PhysicsSystem(game.world, game.audio);
  game.physics.onNoise = (x, z, r) => game.emitNoise(x, z, r);
  game.physics.onImpact = (b, v) => game.fx && game.fx.dust(b.pos.x, b.pos.y, b.pos.z, Math.min(1.5, v / 5));
  game.noiseEvents = []; game.graceT = 0;
  const DUST = { mud: '#6b4a32', sand: '#d9b77d', grass: '#7a9a5a', rubber: '#8a8698', stone: '#a8a8b0', rock: '#a08f80' };
  game.physics.onSlide = (b, surf, sp) => game.fx && game.fx.dust(b.pos.x, b.pos.y, b.pos.z, Math.min(0.8, sp / 6), DUST[surf] || '#bfae98');
  game.interactables = []; game.safeZones = []; game.monsters = []; game.tokens = [];
  game.hiding.clear();
  game.chase.reset();
  game.missions = new MissionSystem(game);
  game.fx = new Effects(game.scene);
  game.onKickBall = null;

  // player + flashlight
  game.scene.add(game.player.mesh);
  game.player.mesh.visible = true;
  game.player.mesh.traverse(o => { if (o.isMesh) o.castShadow = true; });
  const fl = new THREE.SpotLight('#fff4d6', 45, 26, 0.48, 0.55, 1.4);
  game.scene.add(fl); game.scene.add(fl.target);
  game.flashlight = fl;
  game.player.flashOn = true;

  const B = new LevelBuilder(game);
  game.builder = B;
  const lv = def.build(game, B);
  B.flushInstances();
  game.level = lv;

  game.nav = new NavGrid(game.world, { safeZones: game.safeZones, region: lv.navRegion, inflate: 0.6 });
  game.monsters = (lv.monsters || []).map(cfg => new Monster(game, cfg));

  const collected = game.progress.tokens['l' + n] || [];
  (lv.tokens || []).forEach((p, i) => {
    const mesh = tokenMesh();
    const tk = { id: i, x: p[0], y: p[1], z: p[2], mesh, collected: collected.includes(i) };
    mesh.position.set(tk.x, tk.y + 0.9, tk.z); mesh.visible = !tk.collected;
    game.scene.add(mesh); game.tokens.push(tk);
  });

  const s = lv.spawn;
  game.player.setPosition(s.x, game.world.groundAt(s.x, s.z, 20).y, s.z, s.yaw || 0);
  game.player.stamina = 100; game.player.frozen = false;
  game.setCheckpoint(s.x, s.z, s.yaw || 0, true);
  game.cameraCtl.snapBehind(game.player);
  game.cameraCtl.pos.copy(game.cameraCtl._desired(new THREE.Vector3()));
  game.missions.setSteps(lv.steps || []);
  // warm up shaders to avoid a stutter on the first frames
  try { game.engine.renderer.compile(game.scene, game.engine.camera); } catch (e) { /* ignore */ }
  await new Promise(r => setTimeout(r, 30));
}
