// LEVEL 3 — THE MYSTERY MOTION FACTORY: speed, direction of motion, gravity.
import * as THREE from '../lib/three.module.js';
import { texMat, col, glow, glowSprite, getTex } from './common.js';
import { crateMesh, cartMesh, ballMesh, targetPad, laneMarks, deflector, consoleDesk } from './props.js';
import { OBJECTIVES, STATIONS, STORY, HINTS, SIGNS } from '../scienceContent.js';
import { L } from '../localization.js';

const O = OBJECTIVES.l3, R = STATIONS.race, T = STATIONS.tower;
const G = 9.8;

export default {
  bounds: { minX: -30, maxX: 30, minZ: -30, maxZ: 30 },
  build(game, B) {
    const scene = B.scene, world = B.world;
    B.sky({ top: '#07040a', bottom: '#2a1a12', fog: '#1a120e', fogNear: 14, fogFar: 70, moon: false });
    B.lights({ hemi: ['#a08a70', '#1a120c', 0.75], moon: ['#ffd9a8', 0.8], size: 40 });
    B.ground(70, 70, 'concrete', 14);
    world.baseSurface = 'stone';

    // ---- walls (brick) with exit gap north
    const brick = texMat('brick', 1); brick.map.repeat.set(10, 1.2);
    B.box(0, 0, -30, 61, 6, 1, brick); B.box(-30, 0, 0, 1, 6, 61, brick); B.box(30, 0, 0, 1, 6, 61, brick);
    B.box(-16.75, 0, 30, 26.5, 6, 1, brick); B.box(16.75, 0, 30, 26.5, 6, 1, brick);
    B.box(0, 4.6, 30, 7, 1.4, 1, brick);
    // glowing windows
    for (let i = 0; i < 10; i++) { const w = new THREE.Mesh(new THREE.PlaneGeometry(2, 1.4), glow(i % 3 ? '#ffb347' : '#5ff7ff', 0.5)); w.position.set(-27 + i * 6, 4, -29.45); scene.add(w); }
    // ceiling trusses
    const truss = col('#3a3030', { metalness: 0.6 });
    for (let i = -24; i <= 24; i += 8) { const b = new THREE.Mesh(new THREE.BoxGeometry(60, 0.4, 0.4), truss); b.position.set(0, 7.5, i); scene.add(b); }
    for (let i = -24; i <= 24; i += 12) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 60), truss); b.position.set(i, 7.7, 0); scene.add(b); }
    // hanging lamps
    for (const [x, z, light] of [[-14, -14, true], [14, -14, false], [0, 0, true], [-14, 14, false], [14, 14, true], [0, 22, false]]) {
      const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 2.5), col('#111')); cable.position.set(x, 6.3, z); scene.add(cable);
      const shade = new THREE.Mesh(new THREE.ConeGeometry(0.6, 0.5, 12, 1, true), col('#3d4a3d', { side: THREE.DoubleSide, metalness: 0.5 })); shade.position.set(x, 5, z); scene.add(shade);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), glow('#ffd59a', 3)); bulb.position.set(x, 4.8, z); scene.add(bulb);
      if (light) B.pointLight('#ffcf8a', 10, 18, x, 4.5, z);
    }
    // pipes & gears on walls
    const pipeM = col('#6b4f3a', { metalness: 0.7, roughness: 0.4 });
    for (const z of [-29.2, 29.2]) for (const y of [2.5, 3.2]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 58), pipeM); p.rotation.z = Math.PI / 2; p.position.set(0, y, z); scene.add(p); }
    const gears = [];
    for (const [x, z, ry] of [[-29.4, -6, Math.PI / 2], [29.4, 8, -Math.PI / 2], [-29.4, 18, Math.PI / 2]]) {
      const g = new THREE.Group(); g.position.set(x, 3.5, z); g.rotation.y = ry; scene.add(g);
      g.add(new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 0.2, 20), col('#b8862e', { metalness: 0.8 })).rotateX(Math.PI / 2));
      for (let i = 0; i < 12; i++) { const tt = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.4, 0.2), col('#b8862e', { metalness: 0.8 })); const a = i / 12 * Math.PI * 2; tt.position.set(Math.cos(a) * 1.35, Math.sin(a) * 1.35, 0); tt.rotation.z = a; g.add(tt); }
      gears.push(g);
    }
    B.onUpdate(dt => gears.forEach((g, i) => { g.children.forEach(c => {}); g.rotation.z += dt * (i % 2 ? 0.6 : -0.6); }));
    // machines & crate stacks (obstacles)
    for (const [x, z, w, d, h, c] of [[-20, -4, 4, 3, 3, '#3d5a73'], [20, -2, 3, 4, 3.5, '#6b3f3f'], [-6, 18, 4, 2.5, 2.5, '#3f6b4a'], [7, 8, 2.5, 2.5, 2, '#5a4a7a'], [-22, 22, 3, 3, 4, '#3d5a73']]) {
      B.box(x, 0, z, w, h, d, col(c, { metalness: 0.5, roughness: 0.5 }));
      const panel = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.6, 0.6), glow(['#7cff6b', '#ff4f6d', '#5ff7ff'][(x + z + 99) % 3 | 0], 0.8)); panel.position.set(x, h * 0.6, z + d / 2 + 0.01); scene.add(panel);
    }
    for (const [x, z] of [[-10, -10], [12, -4], [-14, 4], [24, 24], [-25, 10], [4, 24]]) { B.box(x, 0, z, 1.4, 1.4, 1.4, texMat('crate', 1)); if (Math.random() < 0.6) B.box(x + 0.2, 1.4, z - 0.1, 1.2, 1.2, 1.2, texMat('crate', 1)); }
    // piston hammer (decor)
    { const piston = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.2, 1.2), col('#777', { metalness: 0.8 })); piston.position.set(-20, 5, -4); scene.add(piston);
      B.onUpdate((dt, t) => { piston.position.y = 3.6 + Math.abs(Math.sin(t * 1.5)) * 1.6; }); }

    // ---- conveyors
    const belts = [];
    const addBelt = (minX, maxX, minZ, maxZ, vx, vz) => {
      const tex = getTex('belt', 1); const w = maxX - minX, d = maxZ - minZ;
      if (vx) { tex.rotation = Math.PI / 2; tex.center.set(0.5, 0.5); }
      tex.repeat.set(vx ? d / 2 : w / 2, vx ? w / 2 : d / 2);
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.12, d), [col('#222'), col('#222'), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7 }), col('#222'), col('#ffd23f'), col('#ffd23f')]);
      m.position.set((minX + maxX) / 2, 0.06, (minZ + maxZ) / 2); m.receiveShadow = true; scene.add(m);
      world.addConveyor({ minX, maxX, minZ, maxZ, vx, vz, y: 0 });
      world.addZone({ minX, maxX, minZ, maxZ, surface: 'metal' });
      belts.push({ tex, v: (vx || vz) });
    };
    addBelt(-1.3, 1.3, -16, -4, 0, 2.4);
    addBelt(-16, -4, -0.3, 2.1, -2.4, 0);
    addBelt(4, 16, 3, 5.4, 2.4, 0);
    B.onUpdate(dt => belts.forEach(b => { b.tex.offset.y -= dt * Math.abs(b.v) * 0.5; }));
    let beltHint = false;

    // ================= SPEED RACE (southwest)
    B.lantern(-6, -27.5, 5.5);
    B.sign(SIGNS.race, -27.5, -20, Math.PI / 2, { w: 2.6 });
    const rStart = -25, rFinish = -9;
    for (const z of [-22, -18]) {
      B.zone(-27, -7.5, z - 1, z + 1, 'track', 'plate', 0.02, 0.7);
      for (const s of [-1, 1]) { const rail = new THREE.Mesh(new THREE.BoxGeometry(19.5, 0.06, 0.06), col('#ccc', { metalness: 0.9 })); rail.position.set(-17.25, 0.06, z + s * 0.45); scene.add(rail); }
    }
    B.box(-17.25, 0, -20, 19.5, 0.3, 0.15, col('#ffd23f', { emissive: '#443300' }), { navIgnore: true, walkable: false, sight: false, cam: false });
    B.box(-7.3, 0, -20, 0.3, 0.8, 5, col('#ff6b6b'), { navIgnore: true, sight: false, cam: false });
    B.box(-17.25, 0, -23.2, 19.5, 0.3, 0.15, col('#ffd23f', { emissive: '#443300' }), { navIgnore: true, walkable: false, sight: false, cam: false });
    B.box(-17.25, 0, -16.8, 19.5, 0.3, 0.15, col('#ffd23f', { emissive: '#443300' }), { navIgnore: true, walkable: false, sight: false, cam: false });
    // finish line (checkered)
    { const cv = document.createElement('canvas'); cv.width = 64; cv.height = 256; const x = cv.getContext('2d'); for (let i = 0; i < 4; i++) for (let j = 0; j < 16; j++) { x.fillStyle = (i + j) % 2 ? '#fff' : '#111'; x.fillRect(i * 16, j * 16, 16, 16); }
      const tx = new THREE.CanvasTexture(cv); const m = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 6), new THREE.MeshBasicMaterial({ map: tx })); m.rotation.x = -Math.PI / 2; m.position.set(rFinish, 0.03, -20); scene.add(m);
      B.neon(SIGNS.finish, rFinish, 3, -15.6, 0, '#ffffff', 2.6, 0.7); }
    laneMarks(B, rStart, rFinish, -23.8, 2, 0.04, 'x', '#ffd23f');
    const carts = ['#e74c3c', '#3a8fd9'].map((c, i) => {
      const cm = cartMesh(1.2, 0.8, 1.0, c, 'x', false);
      const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.3), col(c, { side: THREE.DoubleSide, emissive: c, emissiveIntensity: 0.4 })); flag.position.set(0, 0.8, 0); cm.mesh.add(flag);
      const b = game.addBody({ kind: 'cart', mesh: cm.mesh, wheels: cm.wheels, x: rStart, z: i ? -18 : -22, hx: 0.6, hy: 0.4, hz: 0.5, roll: 0.12, lateralOnly: 'x', standable: false });
      b.color = i ? 'blue' : 'red';
      return b;
    });
    const flagMat = [col('#e74c3c', { emissive: '#e74c3c', emissiveIntensity: 0.6, side: THREE.DoubleSide }), col('#3a8fd9', { emissive: '#3a8fd9', emissiveIntensity: 0.6, side: THREE.DoubleSide })];
    const flags = carts.map((c, i) => { const g = new THREE.Group(); const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.6), col('#ddd')); pole.position.y = 0.8; g.add(pole); const f = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.4), flagMat[i]); f.position.set(0.3, 1.4, 0); g.add(f); g.visible = false; scene.add(g); return g; });
    const race = { running: false, t: 0, at2: null, finish: [null, null], done: false, bigIdx: 1, mode: 'force', forceDone: false, massDone: false, predF: null, predM: null };
    // cargo that makes the red cart heavier (3x the mass) for the Mass Race
    const cargo = new THREE.Group(); cargo.visible = false; carts[0].mesh.add(cargo);
    for (const [x, y] of [[-0.25, 0.25], [0.25, 0.25], [0, 0.62]]) { const c = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.36, 0.6), col('#6b6f78', { metalness: 0.7 })); c.position.set(x, y, 0); c.castShadow = true; cargo.add(c); }
    const startRace = (redV, blueV, mode = 'force') => {
      if (race.running) return;
      carts.forEach(c => c.reset()); flags.forEach(f => (f.visible = false));
      cargo.visible = mode === 'mass';
      carts[0].heavy = mode === 'mass' ? 3 : 1;
      carts[0].vel.set(redV, 0, 0); carts[1].vel.set(blueV, 0, 0);
      race.running = true; race.t = 0; race.at2 = null; race.finish = [null, null]; race.bigIdx = blueV > redV ? 1 : 0; race.mode = mode;
      game.audio.whoosh(); game.audio.boing();
      game.fx.burst(rStart - 0.5, 0.6, -22, '#ffd23f', 12, 2); game.fx.burst(rStart - 0.5, 0.6, -18, '#ffd23f', 12, 2);
    };
    let raceDone = false;
    const PUSH = 5; // the same push (impulse) for both carts in the Mass Race: speed = push / mass
    const openRace = () => game.openStation({
      title: R.title, help: R.help, cam: { pos: [-16, 8.5, -29], look: [-16, 0, -19] },
      predict: () => (!race.forceDone ? { q: R.pForce, opts: [{ k: 'big', label: R.pBig, icon: '💪' }, { k: 'small', label: R.pSmall, icon: '🤏' }, { k: 'same', label: R.pSame, icon: '🟰' }], value: () => race.predF, pick: k => { race.predF = k; } }
        : !race.massDone ? { q: R.pMass, opts: [{ k: 'light', label: R.pLight, icon: '🪶' }, { k: 'heavy', label: R.pHeavy, icon: '🧱' }, { k: 'same', label: R.pSame, icon: '🟰' }], value: () => race.predM, pick: k => { race.predM = k; } } : null),
      buttons: [
        { label: R.race1, icon: '🏁', disabled: () => race.forceDone && !race.massDone, action: () => startRace(3, 6) },
        { label: R.race2, icon: '🏁', disabled: () => race.forceDone && !race.massDone, action: () => startRace(6, 3) },
        { label: R.race3, icon: '⚖️', cls: 'go', disabled: () => !race.forceDone, action: () => startRace(PUSH / 3, PUSH / 1, 'mass') },
        { label: STATIONS.reset, icon: '↺', cls: 'ghost', always: true, action: () => { race.running = false; carts.forEach(c => c.reset()); flags.forEach(f => (f.visible = false)); } },
      ],
      status: () => {
        let s = `<div class="meter">⏱ ${L(R.time, { t: race.t.toFixed(1) })}</div>`;
        if (race.at2) s += `<div>🚩 ${L(R.at2, { r: race.at2[0].toFixed(1), b: race.at2[1].toFixed(1) })}</div>`;
        const fi = race.finish.map((f, i) => (f != null ? [f, i] : null)).filter(Boolean).sort((a, b) => a[0] - b[0]);
        if (fi.length) s += `<div>🏆 ${L(R.finish, { c: L(fi[0][1] ? R.blue : R.red) + (race.mode === 'mass' && !fi[0][1] ? ' (' + L(R.loaded) + ')' : ''), t: fi[0][0].toFixed(1) })}</div>`;
        if (race.verdict) s += `<div class="meter">${L(race.verdict)}</div>`;
        return s;
      },
    });
    consoleDesk(game, B, -8.5, -25.5, Math.PI, openRace);
    B.onUpdate(dt => {
      if (!race.running) return;
      race.t += dt;
      if (!race.at2 && race.t >= 2) { race.at2 = carts.map(c => c.pos.x - rStart); flags.forEach((f, i) => { f.visible = true; f.position.set(carts[i].pos.x, 0, carts[i].pos.z + (i ? 0.8 : -0.8)); }); game.audio.click(); }
      carts.forEach((c, i) => { if (race.finish[i] == null && c.pos.x >= rFinish) race.finish[i] = race.t; });
      if (race.finish.every(f => f != null) || race.t > 14) {
        race.running = false;
        const winner = race.finish[0] == null ? 1 : race.finish[1] == null ? 0 : (race.finish[0] < race.finish[1] ? 0 : 1);
        game.fx.success(carts[winner].pos.x, 0.5, carts[winner].pos.z);
        if (race.mode === 'force' && race.at2 && !race.forceDone) {
          race.forceDone = true;
          const big = race.bigIdx, small = 1 - big;
          game.journal.addObservation('race', { f: race.at2[big].toFixed(1), s: race.at2[small].toFixed(1) });
          race.verdict = race.predF === 'big' ? STATIONS.predict.right : STATIONS.predict.wrong;
        } else if (race.mode === 'mass' && race.at2 && !race.massDone) {
          race.massDone = true;
          game.journal.addObservation('mass', { e: race.at2[1].toFixed(1), l: race.at2[0].toFixed(1) });
          race.verdict = race.predM === 'light' ? STATIONS.predict.right : STATIONS.predict.wrong;
        }
        game.ui.renderStation();
        if (!raceDone && race.forceDone && race.massDone) {
          raceDone = true;
          game.journal.award('speed');
          setTimeout(() => { game.closeStation(); game.experimentDone('speedRace', () => { game.missions.complete('race'); game.setCheckpoint(-6, -23, 0); }); }, 2200);
        }
      }
    });

    // ================= DIRECTION PUZZLE (southeast)
    B.zone(7.5, 22.5, -28.5, -7.5, 'metal', 'plate', 0.02, 0.5);
    for (const [x0, x1, z0, z1] of [[7.3, 22.7, -28.7, -28.5], [7.3, 22.7, -7.5, -7.3], [22.5, 22.7, -28.5, -7.5], [7.3, 7.5, -28.5, -17], [7.3, 7.5, -14, -7.5]]) {
      B.box((x0 + x1) / 2, 0, (z0 + z1) / 2, x1 - x0, 0.45, z1 - z0, col('#ff9f1c', { emissive: '#442200' }), { navIgnore: true, sight: false, cam: false, walkable: false });
    }
    B.sign(SIGNS.direction, 6.2, -12, -Math.PI / 2, { w: 2.4 });
    B.lantern(13.6, -26.6, 4);
    // chute (gravity starts the ball rolling)
    B.ramp(9.3, 10.7, -28.4, -25.0, 'z', 1.3, 0, 'metal', col('#5a6672', { metalness: 0.6 }));
    const hopper = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.4, 0.8, 12, 1, true), col('#4a5560', { metalness: 0.6, side: THREE.DoubleSide })); hopper.position.set(10, 1.9, -28); scene.add(hopper);
    const dBall = game.addBody({ kind: 'ball', mesh: ballMesh(0.38, '#9b59b6', { stripe: '#ffd23f' }), x: 10, y: 1.25, z: -27.9, r: 0.38, roll: 0.06, restitution: 0.5 });
    dBall.frozen = true; dBall.kickLocked = true;
    const defl = [deflector(game, B, 10, -19, 2), deflector(game, B, 18, -19, 1), deflector(game, B, 10, -12, 1)];
    const goal = new THREE.Group(); goal.position.set(18, 0, -11); scene.add(goal);
    const hole = new THREE.Mesh(new THREE.CircleGeometry(0.7, 24), col('#000')); hole.rotation.x = -Math.PI / 2; hole.position.y = 0.035; goal.add(hole);
    const gring = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.07, 8, 24), glow('#7cff6b', 2)); gring.rotation.x = Math.PI / 2; gring.position.y = 0.06; goal.add(gring);
    const gsp = glowSprite('#7cff6b', 2.5, 0.6); gsp.position.y = 0.5; goal.add(gsp);
    B.floorLabel(SIGNS.goal, 18, -9.2, 0, 1.6, 0.5, '#7cff6b', 0.04);
    let dRoll = { active: false, t: 0 }, dirDone = false;
    game.addInteractable({ pos: new THREE.Vector3(11.4, 1, -27.2), r: 2.0, label: () => game.t('int.release_ball'), enabled: () => !dRoll.active && !dirDone, icon: '⚪',
      action: () => { dBall.reset(); dBall.frozen = false; dBall.vel.set(0, 0, 0.3); dRoll.active = true; dRoll.t = 0; game.audio.lever(); } });
    B.onUpdate(dt => {
      if (!dRoll.active) return;
      dRoll.t += dt;
      defl.forEach(d => d.check(dBall, dt));
      if (Math.hypot(dBall.pos.x - 18, dBall.pos.z + 11) < 0.65) {
        dRoll.active = false; dirDone = true; dBall.frozen = true; dBall.mesh.visible = false;
        gring.material.emissive.set('#5ff7ff'); game.audio.success(); game.fx.success(18, 0, -11);
        game.ui.notify(L(HINTS.ballGoal), 'ok'); game.journal.addObservation('deflect'); game.journal.award('direction');
        game.experimentDone('direction', () => { game.missions.complete('direction'); game.setCheckpoint(12, -9, 0); });
      } else if ((dRoll.t > 2 && dBall.speed() < 0.08) || dRoll.t > 12 || dBall.pos.y < -1) {
        game.fx.fail(dBall.pos.x, 0, dBall.pos.z); dRoll.active = false; dBall.reset(); dBall.frozen = true; game.ui.notify(L(HINTS.ballMissed), 'warn'); game.audio.fail();
      }
    });

    // ================= DROP TOWER (northwest)
    B.lantern(-10, 16, 5.5);
    const tw = new THREE.Group(); tw.position.set(-18, 0, 12); scene.add(tw);
    const towerM = col('#4a4f5a', { metalness: 0.6 });
    for (const [x, z] of [[-2.2, -1], [2.2, -1], [-2.2, 1], [2.2, 1]]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.2, 7.4, 0.2), towerM); p.position.set(x, 3.7, z); p.castShadow = true; tw.add(p); }
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.25, 2.2), towerM); topBar.position.y = 7.2; tw.add(topBar);
    for (let h = 1; h <= 6; h++) { const r = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.04, 0.04), col('#ffd23f')); r.position.set(0, h, -1); tw.add(r); }
    { const cv = document.createElement('canvas'); cv.width = 64; cv.height = 512; const x = cv.getContext('2d'); x.fillStyle = '#ffd23f'; x.font = 'bold 34px sans-serif'; x.textAlign = 'center';
      for (let h = 1; h <= 6; h++) x.fillText(h + 'm', 32, 512 - h * (512 / 7) + 12);
      const rt = new THREE.CanvasTexture(cv); rt.colorSpace = THREE.SRGBColorSpace;
      const ruler = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 7), new THREE.MeshBasicMaterial({ map: rt, transparent: true, toneMapped: false })); ruler.position.set(-2.7, 3.5, -0.9); tw.add(ruler); }
    for (const x of [-1, 1]) { const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.08, 20), glow('#5ff7ff', 0.5)); pad.position.set(x, 0.04, 0); tw.add(pad); }
    world.addCollider({ minX: -20.4, maxX: -15.6, minZ: 10.8, maxZ: 13.2, minY: 0, maxY: 7.3, walkable: false, sight: false });
    B.sign(SIGNS.tower, -18, 14.5, 0, { w: 2.4 });
    const mkObj = kind => {
      let m;
      if (kind === 'iron') m = new THREE.Mesh(new THREE.SphereGeometry(0.3, 18, 14), col('#5d6670', { metalness: 0.9, roughness: 0.3 }));
      else if (kind === 'rubber') m = new THREE.Mesh(new THREE.SphereGeometry(0.3, 18, 14), col('#e74c3c', { roughness: 0.6 }));
      else if (kind === 'flat') m = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.01, 0.5), col('#fffbe8', { roughness: 0.9 }));
      else m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.22, 0), col('#fffbe8', { flatShading: true }));
      m.castShadow = true; tw.add(m); m.visible = false; return m;
    };
    const objs = { iron: mkObj('iron'), rubber: mkObj('rubber'), flat: mkObj('flat'), crumpled: mkObj('crumpled') };
    // terminal velocities (air resistance): balls ~ none, crumpled paper ~ 5 m/s, flat paper ~ 0.9 m/s
    const vt = { iron: 120, rubber: 60, flat: 0.9, crumpled: 5 };
    const drop = { active: false, items: [], results: null, idx: 0 };
    const dropsDone = [false, false, false];
    const startDrop = (a, b, idx) => {
      if (drop.active) return;
      Object.values(objs).forEach(o => (o.visible = false));
      drop.items = [a, b].map((k, i) => ({ k, m: objs[k], x: i ? 1 : -1, y: 6.8, v: 0, t: 0, landed: null, ph: Math.random() * 6 }));
      drop.items.forEach(it => { it.m.visible = true; it.m.position.set(it.x, it.y, 0); it.m.rotation.set(0, 0, 0); });
      drop.active = true; drop.t = 0; drop.idx = idx; drop.results = null; game.audio.click();
    };
    let towerDone = false;
    const pred = { p1: null, p3: null };
    const openTower = () => game.openStation({
      title: T.title, help: T.help, cam: { pos: [-11.5, 4.2, 19], look: [-18, 3.2, 12] },
      predict: () => (!dropsDone[0] ? { q: T.p1, opts: [{ k: 'iron', label: T.iron, icon: '⚫' }, { k: 'rubber', label: T.rubber, icon: '🔴' }, { k: 'same', label: T.pSame, icon: '🟰' }], value: () => pred.p1, pick: k => { pred.p1 = k; } }
        : !dropsDone[2] ? { q: T.p3, opts: [{ k: 'flat', label: T.flat, icon: '📄' }, { k: 'crumpled', label: T.crumpled, icon: '⚪' }, { k: 'same', label: T.pSame, icon: '🟰' }], value: () => pred.p3, pick: k => { pred.p3 = k; } } : null),
      buttons: [
        { label: T.d1, icon: '⚫🔴', action: () => startDrop('iron', 'rubber', 0) },
        { label: T.d2, icon: '🔴📄', always: true, action: () => startDrop('rubber', 'flat', 1) },
        { label: T.d3, icon: '📄⚪', action: () => startDrop('flat', 'crumpled', 2) },
      ],
      status: () => {
        let s = `<span class="pill ${dropsDone[0] ? 'on' : ''}">1 ${dropsDone[0] ? '✔' : '◻'}</span> <span class="pill ${dropsDone[1] ? 'on' : ''}">2 ${dropsDone[1] ? '✔' : '◻'}</span> <span class="pill ${dropsDone[2] ? 'on' : ''}">3 ${dropsDone[2] ? '✔' : '◻'}</span>`;
        if (drop.items.length) s += `<div class="meter">${drop.items.map(it => `${L(T[it.k])}: ${it.landed != null ? '⬇ ' + it.landed.toFixed(2) + ' s' : '…'}`).join(' · ')}</div>`;
        return s;
      },
    });
    consoleDesk(game, B, -12.6, 12, Math.PI / 2, openTower, { color: '#ffd23f' });
    B.onUpdate(dt => {
      if (!drop.active) return;
      let all = true;
      drop.items.forEach(it => {
        if (it.landed != null) return;
        all = false; it.t += dt;
        const k = G / (vt[it.k] * vt[it.k]);
        it.v += (G - k * it.v * it.v) * dt; // gravity down, air resistance up
        it.y -= it.v * dt;
        if (it.k === 'flat') { it.m.rotation.z = Math.sin(it.t * 3 + it.ph) * 0.6; it.m.rotation.x = Math.cos(it.t * 2.3) * 0.4; it.m.position.x = it.x + Math.sin(it.t * 2 + it.ph) * 0.4; }
        else if (it.k === 'crumpled') it.m.rotation.x += dt * 3;
        else it.m.position.x = it.x;
        const floor = it.k === 'flat' ? 0.09 : it.k === 'crumpled' ? 0.25 : 0.38;
        if (it.y <= floor) { it.y = floor; it.landed = it.t; game.fx.dust(-18 + it.x, 0, 12, it.k === 'iron' ? 0.8 : 0.3); game.audio.thud(it.k === 'iron' ? 0.3 : it.k === 'rubber' ? 0.2 : 0.03); if (it.k === 'flat') it.m.rotation.set(0, 0, 0); }
        it.m.position.y = it.y;
      });
      if (all) {
        drop.active = false;
        const i = drop.idx;
        if (!dropsDone[i]) {
          dropsDone[i] = true; game.journal.addObservation('drop' + (i + 1)); game.ui.notify('✔ ' + L([T.d1, T.d2, T.d3][i]), 'ok');
          if (i === 0) game.ui.notify(L(pred.p1 === 'same' ? STATIONS.predict.right : STATIONS.predict.wrong), pred.p1 === 'same' ? 'ok' : 'info');
          if (i === 2) game.ui.notify(L(pred.p3 === 'crumpled' ? STATIONS.predict.right : STATIONS.predict.wrong), pred.p3 === 'crumpled' ? 'ok' : 'info');
          game.fx.success(-18, 0.2, 12);
          game.ui.renderStation();
        }
        if (dropsDone.every(Boolean) && !towerDone) {
          towerDone = true; game.journal.award('gravity');
          setTimeout(() => { game.closeStation(); game.experimentDone('gravityTower', () => { game.missions.complete('tower'); game.setCheckpoint(-10, 12, 0); }); }, 1500);
        }
      }
    });

    // ================= GRAVITY RAMP + BUCKET (northeast)
    B.box(23, 0, 12, 6, 3.5, 8, col('#4a4f5a', { metalness: 0.5 }), { surface: 'metal' });
    B.box(26.5, 0, 6.5, 1, 3.5, 1, col('#333'));
    B.ramp(12, 20, 10.8, 13.2, 'x', 0, 3.5, 'metal', texMat('plate', 2));
    for (const s of [-1, 1]) { const rail = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.25, 0.1), col('#ffd23f')); rail.position.set(16, 1.9, 12 + s * 1.25); rail.rotation.z = Math.atan2(3.5, 8); scene.add(rail); }
    B.sign(SIGNS.rampLab, 20.5, 7.5, Math.PI, { w: 2.4, y: 0 });
    B.lantern(20.6, 5.2, 3.6);
    const rBall = game.addBody({ kind: 'ball', mesh: ballMesh(0.45, '#f39c12', { stripe: '#2c3e50' }), x: 20.8, y: 3.5, z: 12, r: 0.45, roll: 0.06, restitution: 0.3 });
    rBall.frozen = true; rBall.kickLocked = true;
    const stopper = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.8, 1.6), col('#e74c3c')); stopper.position.set(20.5, 3.9, 12); scene.add(stopper);
    const pad = targetPad(scene, 9.5, 12, 1.8, 1.8, '#ffd23f');
    const bm = cartMesh(1.4, 1.0, 1.4, '#16a085', 'x', false);
    const bucketVis = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.45, 0.7, 16, 1, true), col('#95a5a6', { metalness: 0.7, side: THREE.DoubleSide })); bucketVis.position.y = 0.45; bm.mesh.add(bucketVis);
    const bucket = game.addBody({ kind: 'cart', mesh: bm.mesh, wheels: bm.wheels, x: 4, z: 12.5, hx: 0.7, hy: 0.5, hz: 0.7, grabbable: true, roll: 0.25, standable: false });
    // shutter at the north wall
    const shutter = new THREE.Mesh(new THREE.BoxGeometry(6.6, 4.6, 0.3), texMat('plate', 2)); shutter.position.set(0, 2.3, 29.7); shutter.castShadow = true; scene.add(shutter);
    const shutterCol = world.addCollider({ minX: -3.3, maxX: 3.3, minZ: 29.4, maxZ: 30.1, minY: 0, maxY: 4.6, walkable: false });
    B.neon(SIGNS.exit, 0, 5.4, 29.3, Math.PI, '#7cff6b', 3, 0.8);
    const pulley = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.1, 8, 20), col('#b8862e', { metalness: 0.8 })); pulley.position.set(3.8, 5.2, 29.3); scene.add(pulley);
    let shutterT = 0, rampState = { active: false, t: 0 }, rampDone = false, exitOpen = false;
    { // release lever (visual)
      const lb = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.4, 0.5), col('#3a3a44', { metalness: 0.6 })); lb.position.set(18.2, 0.2, 8.4); scene.add(lb);
      const st = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1), col('#aaa', { metalness: 0.8 })); st.position.set(18.2, 0.9, 8.4); st.rotation.x = 0.4; scene.add(st);
      const kn = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), glow('#ff9f1c', 1.5)); kn.position.set(18.2, 1.35, 8.6); scene.add(kn);
      world.addCollider({ minX: 17.9, maxX: 18.5, minZ: 8.15, maxZ: 8.65, minY: 0, maxY: 0.4, walkable: true, sight: false, cam: false });
    }
    game.addInteractable({ pos: new THREE.Vector3(18.2, 1, 7.6), r: 1.9, label: () => game.t('int.release_ball'), enabled: () => !rampState.active && !rampDone, icon: '🟠',
      action: () => { rBall.reset(); rBall.frozen = false; rBall.vel.set(-1.4, 0, 0); rampState.active = true; rampState.t = 0; rampState.maxV = 0; stopper.visible = false; game.audio.lever(); } });
    B.onUpdate(dt => {
      if (rampState.active) {
        rampState.t += dt; rampState.maxV = Math.max(rampState.maxV, rBall.speed());
        const inPlace = Math.hypot(bucket.pos.x - 9.5, bucket.pos.z - 12) < 1.3;
        if (inPlace && Math.hypot(rBall.pos.x - bucket.pos.x, rBall.pos.z - bucket.pos.z) < 1.3 && rBall.pos.y < 1) {
          rampState.active = false; rampDone = true; rBall.frozen = true;
          rBall.pos.set(bucket.pos.x, 0.55, bucket.pos.z); rBall.sync();
          game.audio.thud(0.3); game.audio.success();
          game.ui.notify(L(HINTS.shutterOpen), 'ok'); game.journal.addObservation('rampSpeed'); game.fx.success(bucket.pos.x, 0.5, bucket.pos.z);
          game.experimentDone('gravityRamp', () => { game.missions.complete('ramp'); game.setCheckpoint(12, 6, 0); });
        } else if ((rampState.t > 3 && rBall.speed() < 0.1) || rampState.t > 9 || rBall.pos.y < -1) {
          game.fx.fail(rBall.pos.x, 0, rBall.pos.z); rampState.active = false; rBall.reset(); rBall.frozen = true; stopper.visible = true;
          game.ui.notify(L(HINTS.bucketMissing), 'warn'); game.audio.fail();
        }
      }
      pad.setColor(Math.hypot(bucket.pos.x - 9.5, bucket.pos.z - 12) < 1.3 ? '#7cff6b' : '#ffd23f');
      if (exitOpen && shutterT < 1) { shutterT = Math.min(1, shutterT + dt * 0.4); shutter.position.y = 2.3 + shutterT * 4.2; pulley.rotation.z += dt * 4; }
    });

    // ================= LOADING DOCK: a ramp is a simple machine (west)
    B.box(-26.75, 0, -9.5, 5.5, 1.0, 5, texMat('plate', 2), { surface: 'metal' });
    for (const s of [-1, 1]) B.box(-26.75, 0, -9.5 + s * 2.55, 5.5, 1.0, 0.1, texMat('hazard', 1), { collide: false, cast: false });
    B.ramp(-24, -18.5, -10.6, -8.4, 'x', 1.0, 0, 'wood', texMat('wood', 2));
    B.sign(SIGNS.dock, -27, -12.8, 0, { w: 2.4 });
    const dockPad = targetPad(scene, -27.2, -9.5, 2.2, 2.2, '#ffd23f', 1.03);
    const heavyCrate = game.addBody({ kind: 'box', mesh: crateMesh(0.9, 0.9, 0.9, 'metal'), x: -16, z: -12.4, hx: 0.45, hy: 0.45, hz: 0.45, grabbable: true, heavy: 2.2 });
    const dock = { done: false, warned: false };

    // ---- hiding places
    [['locker', -28.6, -15.6, Math.PI / 2], ['locker', -28.6, 2, Math.PI / 2], ['locker', 28.6, -6, -Math.PI / 2], ['locker', 28.6, 22, -Math.PI / 2], ['locker', -8, 28.6, Math.PI],
      ['box', 4, -14, -Math.PI / 2], ['box', -22, 6, 0], ['table', 4, 18, Math.PI], ['table', -24, -14, 0], ['locker', 12, -28.6, 0]].forEach(([k, x, z, y]) => B.hideSpot(k, x, z, y));

    B.particles({ count: 80, area: 58, y0: 0.5, y1: 6, color: '#ffb347', size: 0.08, speed: 0.3 });
    B.particles({ count: 50, area: 58, y0: 0.1, y1: 1.2, color: '#5a4a3a', size: 1.2, speed: 0.1 });

    const steps = [
      { id: 'race', obj: O.race, target: { x: -8.5, y: 0, z: -26.5 } },
      { id: 'direction', obj: O.direction, target: { x: 11.4, y: 0, z: -27 } },
      { id: 'tower', obj: O.tower, target: { x: -12, y: 0, z: 12 } },
      { id: 'ramp', obj: O.ramp, target: () => (Math.hypot(bucket.pos.x - 9.5, bucket.pos.z - 12) < 1.3 ? { x: 18.2, y: 0, z: 8 } : { x: bucket.pos.x, y: 1, z: bucket.pos.z }) },
      { id: 'dock', obj: O.dock, target: () => (heavyCrate.pos.x < -19 ? { x: -27.2, y: 1, z: -9.5 } : { x: heavyCrate.pos.x, y: 1, z: heavyCrate.pos.z }) },
      { id: 'exit', obj: O.exit, target: { x: 0, y: 0, z: 29 } },
    ];

    return {
      mood: 'factory', intro: STORY.level3, introIcon: '🏭',
      spawn: { x: 0, z: -27, yaw: 0 },
      tokens: [[-26, 0, -27], [24, 3.5, 14], [26, 0, -26], [-26, 0, 26], [0, 0, 7], [14, 0, 26], [-17, 0, 0]],
      monsters: [{ type: 'giant', nameKey: 'monster.giant', patrol: [[-10, -8], [8, -9], [12, 8], [2, 13], [-10, 8]],
        speeds: { patrol: 1.8, chase: 4.7, search: 2.4, return: 2.2 }, vision: { range: 16, fov: 120 }, hearing: 1.0, catchRadius: 1.4, radius: 0.9 }],
      steps,
      update(dt) {
        const p = game.player;
        if (!beltHint && p.onConveyor) { beltHint = true; game.ui.notify(L(HINTS.conveyor), 'info'); }
        if (!dock.done) {
          if (p.grab === heavyCrate && p.grabBlocked && heavyCrate.pos.y < 0.1 && heavyCrate.pos.x < -22.5 && !dock.warned) {
            dock.warned = true; game.ui.notify(L(HINTS.dockBlocked), 'warn'); game.fx.fail(heavyCrate.pos.x, 0.5, heavyCrate.pos.z);
          }
          if (heavyCrate.pos.y > 0.95 && heavyCrate.pos.x < -24.3) {
            dock.done = true; p.releaseGrab(); dockPad.setColor('#7cff6b');
            game.fx.success(heavyCrate.pos.x, 1, heavyCrate.pos.z); game.audio.success();
            game.ui.notify(L(HINTS.dockDone), 'ok'); game.journal.addObservation('dock');
            game.experimentDone('dock', () => { game.missions.complete('dock'); game.setCheckpoint(-21, -6, 0); });
          }
        }
        if (!exitOpen && raceDone && dirDone && towerDone && rampDone && dock.done) { exitOpen = true; world.removeCollider(shutterCol); game.audio.door(); }
        if (!exitOpen && p.pos.z > 27 && !this._w) { this._w = true; game.ui.notify(L(HINTS.needMissions), 'warn'); }
        if (p.pos.z < 26) this._w = false;
        if (exitOpen && p.pos.z > 29.2) game.completeLevel();
        game.ui.refreshStationStatus();
      },
      onRespawn() {},
    };
  },
};
