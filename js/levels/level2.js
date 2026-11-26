// LEVEL 2 — THE SLIPPERY FOREST: friction, smooth vs rough surfaces, friction in everyday life.
import * as THREE from '../lib/three.module.js';
import { texMat, col, glow, glowSprite } from './common.js';
import { crateMesh, consoleDesk, laneMarks } from './props.js';
import { OBJECTIVES, STATIONS, STORY, HINTS, SIGNS } from '../scienceContent.js';
import { L } from '../localization.js';

const O = OBJECTIVES.l2, F = STATIONS.frictionLab, BR = STATIONS.brakes;

export default {
  bounds: { minX: -35, maxX: 35, minZ: -35, maxZ: 35 },
  build(game, B) {
    const scene = B.scene, world = B.world;
    B.sky({ top: '#02060a', bottom: '#14304a', fog: '#0f1e2a', fogNear: 12, fogFar: 62 });
    B.lights({ hemi: ['#5a7aa0', '#0d1a14', 0.7], moon: ['#9fc4ff', 1.0], size: 45 });
    B.ground(90, 90, 'grass', 30);
    world.baseSurface = 'grass';
    B.fenceLine(-35, -34.8, 35, -34.8, 1.6); B.fenceLine(-34.8, -35, -34.8, 35); B.fenceLine(34.8, -35, 34.8, 35);

    // ---- stream with two bridges
    const water = new THREE.Mesh(new THREE.PlaneGeometry(70, 3), texMat('water', 1, { transparent: true, opacity: 0.9 }));
    water.material.map.repeat.set(14, 1); water.rotation.x = -Math.PI / 2; water.position.set(0, 0.03, 4.5); scene.add(water);
    B.onUpdate(dt => { water.material.map.offset.x += dt * 0.05; });
    for (const [a, b] of [[-35, -17], [-13, 13], [17, 35]]) B.wall(a, b, 3.1, 5.9, 2, { sight: false });
    for (const bx of [-15, 15]) {
      B.box(bx, 0, 4.5, 4, 0.22, 4.6, texMat('wood', 2), { surface: 'wood', sight: false, navIgnore: true });
      for (const s of [-1, 1]) B.box(bx + s * 2.05, 0, 4.5, 0.15, 1.0, 4.6, col('#5b3b2a'), { sight: false, cam: false });
    }

    // ---- cliff (north) with icy slope and rocky path
    const cliffMat = texMat('rock', 6);
    const cliff = B.box(0, 0, 27.5, 70, 4, 15, cliffMat, { surface: 'grass', sight: true });
    B.box(0, 4, 27.5, 70, 0.05, 15, texMat('grass', 20), { collide: false });
    B.ramp(-14, -9, 10, 20, 'z', 0, 4, 'ice', texMat('ice', 2, { color: '#d9f3ff' }));
    B.ramp(9, 14, 10, 20, 'z', 0, 4, 'rock', texMat('rock', 2));
    B.sign(SIGNS.icySlope, -11.5, 8.6, 0, { w: 2.4, bg: '#2a5d7a' });
    B.sign(SIGNS.rockyPath, 11.5, 8.6, 0, { w: 2.4 });
    B.sign({ en: '? → ↑', id: '? → ↑' }, 0, 8.5, 0, { w: 1.4 });
    let signRead = false;
    game.addInteractable({ pos: new THREE.Vector3(0, 1.5, 9.2), r: 2.2, label: () => game.t('int.read'), icon: '🪧', action: () => { signRead = true; game.showDialog([HINTS.cliffSign], '🪧'); } });
    { // pines on the cliff top (plain meshes, raised to the plateau)
      const pm = col('#1d3b2a', { roughness: 1 }), tm = col('#3b2a1e');
      for (let i = 0; i < 14; i++) {
        const x = -32 + i * 4.8 + Math.random() * 2, z = 24 + Math.random() * 9;
        if (Math.abs(x) < 6 || (x > -16 && x < -7) || (x > 7 && x < 16)) continue;
        const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.3, 2), tm); tr.position.set(x, 5, z); scene.add(tr);
        const c = new THREE.Mesh(new THREE.ConeGeometry(1.5, 4, 8), pm); c.position.set(x, 7.5, z); c.castShadow = true; scene.add(c);
        world.addCollider({ minX: x - 0.3, maxX: x + 0.3, minZ: z - 0.3, maxZ: z + 0.3, minY: 4, maxY: 8, walkable: false });
      }
    }
    const exitGate = B.gate(0, 31, 0, 4.4, { label: SIGNS.exit, labelColor: '#7cff6b', bulb: '#7cff6b' });
    exitGate.group.position.y = 4;
    world.colliders.slice(-3).forEach(c => { c.minY += 4; c.maxY += 4; });
    B.box(-17.5, 4, 31, 31, 3, 0.5, texMat('leaves', 4), { surface: 'grass' });
    B.box(17.5, 4, 31, 31, 3, 0.5, texMat('leaves', 4), { surface: 'grass' });

    // ---- Friction lanes (southwest)
    B.lantern(-9, -31.5, 6);
    B.sign(SIGNS.frictionLab, -26.5, -21, Math.PI / 2, { w: 2.6 });
    const lanes = [
      { key: 'ice', z: -25, surface: 'ice', tex: 'ice', color: '#5ff7ff' },
      { key: 'grass', z: -21, surface: 'grass', tex: 'grass', color: '#7cff6b' },
      { key: 'mud', z: -17, surface: 'mud', tex: 'mud', color: '#c08552' },
    ];
    const x0 = -23.5, xEnd = -4;
    lanes.forEach(l => {
      B.zone(-25, -3.5, l.z - 1.4, l.z + 1.4, l.surface, l.tex, 0.02, 0.7);
      B.floorLabel(SIGNS[l.key], -26.8, l.z, Math.PI / 2, 2.4, 0.7, l.color, 0.04);
      const block = game.addBody({ kind: 'box', mesh: crateMesh(0.8, 0.8, 0.8), x: x0, z: l.z, hx: 0.4, hy: 0.4, hz: 0.4, roll: 1, standable: false });
      block.frozen = false; l.block = block; l.state = 'idle'; l.dist = null;
      // spring launcher
      const plunger = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.6, 1.2), col('#e74c3c', { metalness: 0.4 })); plunger.position.set(-24.6, 0.4, l.z); scene.add(plunger); l.plunger = plunger;
      const spring = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.6, 8, 1, true), new THREE.MeshStandardMaterial({ color: '#cccccc', wireframe: true })); spring.rotation.z = Math.PI / 2; spring.position.set(-25.0, 0.4, l.z); scene.add(spring);
      world.addCollider({ minX: -25.3, maxX: -24.4, minZ: l.z - 0.6, maxZ: l.z + 0.6, minY: 0, maxY: 0.7, walkable: false, sight: false, cam: false, navIgnore: true });
    });
    for (const z of [-27.5, -23, -19, -14.5]) B.box(-14.2, 0, z, 21.6, 0.3, 0.2, col('#ffd23f', { emissive: '#443300' }), { walkable: false, sight: false, cam: false, navIgnore: true });
    B.box(-3.4, 0, -21, 0.3, 0.6, 13, col('#ff6b6b'), { walkable: false, sight: false, cam: false, navIgnore: true });
    laneMarks(B, x0, -4, -27.0, 2, 0.04, 'x', '#ffffff');
    let labDone = false, labPred = null;
    const launch = l => {
      if (l.state === 'moving') return;
      l.block.reset(); l.block.vel.set(7, 0, 0); l.state = 'moving'; l.dist = null; l.plungerT = 0.25;
      game.audio.boing(); game.audio.whoosh();
    };
    const fmt = v => v.toFixed(1);
    const openLab = () => game.openStation({
      title: F.title, help: F.help,
      cam: { pos: [-13, 9.5, -33], look: [-13, 0, -20] },
      predict: () => (labDone ? null : { q: F.pQ, opts: lanes.map(l => ({ k: l.key, label: F['s_' + l.key], icon: { ice: '🧊', grass: '🌿', mud: '🟫' }[l.key] })), value: () => labPred, pick: k => { labPred = k; } }),
      buttons: [
        { label: F.ice, icon: '🧊', action: () => launch(lanes[0]) },
        { label: F.grass, icon: '🌿', action: () => launch(lanes[1]) },
        { label: F.mud, icon: '🟫', action: () => launch(lanes[2]) },
        { label: STATIONS.reset, icon: '↺', cls: 'ghost', always: true, action: () => lanes.forEach(l => { l.block.reset(); l.state = 'idle'; }) },
      ],
      status: () => lanes.map(l => `<span class="pill ${l.dist != null ? 'on' : ''}">${L(F['s_' + l.key])}: ${l.dist != null ? (l.reached ? '≥ ' : '') + fmt(l.dist) + ' m' + (l.reached ? ' (' + L(F.reachedEnd) + ')' : '') : l.state === 'moving' ? '…' : '—'}</span>`).join(' '),
    });
    consoleDesk(game, B, -6, -29.5, Math.PI, openLab);

    // ---- Brake station (southeast)
    B.lantern(13, -31.5, 5.5);
    B.sign(SIGNS.brakes, 21, -26, -Math.PI / 2, { w: 2.2 });
    const bike = new THREE.Group(); bike.position.set(16, 0, -25); scene.add(bike);
    const frameM = col('#e74c3c', { metalness: 0.5, roughness: 0.4 });
    const wheelG = new THREE.Group(); wheelG.position.set(0.9, 0.7, 0); bike.add(wheelG);
    const tire = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.07, 10, 32), col('#111')); wheelG.add(tire);
    for (let i = 0; i < 8; i++) { const sp = new THREE.Mesh(new THREE.BoxGeometry(0.02, 1.2, 0.02), col('#ddd', { metalness: 0.9 })); sp.rotation.z = i / 8 * Math.PI; wheelG.add(sp); }
    const mark = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), glow('#ffd23f', 2)); mark.position.y = 0.55; wheelG.add(mark);
    const back = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.07, 10, 32), col('#111')); back.position.set(-0.9, 0.7, 0); bike.add(back);
    [[0, 0.95, 0, 1.6, 0.07, 0.3], [-0.45, 0.85, 0, 0.9, 0.06, 0.6], [0.5, 1.05, 0, 0.8, 0.06, -0.9]].forEach(([x, y, z, w, h, r]) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, h), frameM); b.position.set(x, y, z); b.rotation.z = r; bike.add(b); });
    const pads = [];
    for (const s of [-1, 1]) { const pd = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.2, 0.08), col('#333')); pd.position.set(0.9, 1.3, s * 0.18); bike.add(pd); pads.push(pd); }
    const stand = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.25, 0.8), col('#2b2d42')); stand.position.y = 0.12; bike.add(stand);
    world.addCollider({ minX: 14.6, maxX: 17.6, minZ: -25.5, maxZ: -24.5, minY: 0, maxY: 1.4, walkable: false, sight: false });
    const wheel = { w: 0, braking: false, spunFree: 0, freeObs: false, brakeObs: false, braked: false };
    let brakesDone = false;
    const openBrakes = () => game.openStation({
      title: BR.title, help: BR.help,
      cam: { pos: [16, 2.4, -29.5], look: [16.3, 0.9, -25] },
      buttons: [
        { label: BR.spin, icon: '🔄', action: () => { wheel.w = 24; wheel.braking = false; wheel.spunFree = 0; game.audio.whoosh(); } },
        { label: BR.brake, icon: '✊', action: () => { wheel.braking = true; if (wheel.w > 2) wheel.braked = true; game.audio.squish(); } },
        { label: BR.release, icon: '🖐', cls: 'ghost', action: () => { wheel.braking = false; } },
      ],
      status: () => `<div class="meter">🛞 ${L(BR.rpm)}: <span class="bar"><i style="width:${Math.min(100, wheel.w / 24 * 100)}%"></i></span></div>
        <span class="pill ${wheel.freeObs ? 'on' : ''}">${wheel.freeObs ? '✔' : '◻'} 🔄</span> <span class="pill ${wheel.brakeObs ? 'on' : ''}">${wheel.brakeObs ? '✔' : '◻'} ✊</span>`,
    });
    consoleDesk(game, B, 16, -29.2, Math.PI, openBrakes, { color: '#ffd23f' });
    B.onUpdate(dt => {
      const dec = wheel.braking ? 16 : 0.35 + wheel.w * 0.03;
      wheel.w = Math.max(0, wheel.w - dec * dt);
      wheelG.rotation.z -= wheel.w * dt;
      pads.forEach((pd, i) => { pd.position.z = (i ? 1 : -1) * (wheel.braking ? 0.1 : 0.18); });
      if (!wheel.braking && wheel.w > 1) { wheel.spunFree += dt; if (wheel.spunFree > 3 && !wheel.freeObs) { wheel.freeObs = true; game.journal.addObservation('wheelFree'); game.ui.notify('✔ ' + L(BR.spin), 'ok'); } }
      if (wheel.braked && wheel.w === 0 && !wheel.brakeObs) { wheel.brakeObs = true; game.fx.success(16.9, 0.7, -25); game.journal.addObservation('wheelBrake'); game.ui.notify('✔ ' + L(BR.brake), 'ok'); }
      if (wheel.freeObs && wheel.brakeObs && !brakesDone) {
        brakesDone = true;
        setTimeout(() => { game.closeStation(); game.experimentDone('brakes', () => { game.missions.complete('brakes'); game.setCheckpoint(13, -27, 0); }); }, 900);
      }
      // friction lanes
      lanes.forEach(l => {
        if (l.plungerT > 0) { l.plungerT -= dt; l.plunger.position.x = -24.6 + Math.sin((0.25 - l.plungerT) / 0.25 * Math.PI) * 0.6; }
        if (l.state === 'moving' && l.block.speed() < 0.02 && l.block.pos.x > x0 + 0.05) {
          l.state = 'done'; l.dist = l.block.pos.x - x0; l.reached = l.block.pos.x > xEnd - 0.7; l.measured = true;
          game.audio.click(); game.fx.text(l.block.pos.x, 1.6, l.z, l.dist.toFixed(1) + ' m', '#ffd23f'); game.fx.ring(l.block.pos.x, 0, l.z, '#ffd23f', 1.5);
          game.ui.renderStation();
        }
      });
      if (!labDone && lanes.every(l => l.measured)) {
        labDone = true;
        game.journal.addObservation('friction', { i: (lanes[0].reached ? '≥' : '') + fmt(lanes[0].dist), g: fmt(lanes[1].dist), m: fmt(lanes[2].dist) });
        game.journal.award('friction');
        game.ui.notify(L(labPred === 'ice' ? STATIONS.predict.right : STATIONS.predict.wrong), labPred === 'ice' ? 'ok' : 'info');
        game.fx.success(-14, 0, -21);
        setTimeout(() => { game.closeStation(); game.experimentDone('frictionLab', () => { game.missions.complete('lab'); game.setCheckpoint(-9, -27, 0); }); }, 1200);
      }
    });

    // ---- Frozen pond (center-east)
    B.zone(4, 22, -15, -3, 'ice', 'ice', 0.02, 0.4);
    B.sign(SIGNS.pond, 3, -9, -Math.PI / 2, { w: 2.4, bg: '#2a5d7a' });
    for (let i = 0; i < 10; i++) B.rock(4 + Math.random() * 18, i % 2 ? -15.8 : -2.2, 0.5 + Math.random() * 0.3, false);
    let pondT = 0, pondDone = false;

    // ---- mud & sand patches in the forest
    B.zone(-24, -16, -10, -4, 'mud', 'mud', 0.02, 0.6);
    B.zone(-6, 2, 9, 14, 'mud', 'mud', 0.02, 0.6);
    B.zone(22, 30, -2, 6.5, 'sand', 'sand', 0.02, 0.6);
    B.zone(-2, 2, -35, 3, 'stone', 'stone', 0.015, 0.6);

    // ---- trees (keep play areas clear)
    const clear = [[-27, -2, -35, -13], [8, 24, -35, -20], [2, 24, -17, -1], [-3, 3, -35, 9], [-18, -6, 7, 21], [6, 17, 7, 21], [-19, -11, 1, 8], [11, 19, 1, 8], [-35, 35, 19, 35], [-24, -15, -11, -3]];
    const ok = (x, z) => !clear.some(([a, b, c, d]) => x > a - 1 && x < b + 1 && z > c - 1 && z < d + 1);
    let placed = 0, tries = 0;
    while (placed < 85 && tries++ < 2000) {
      const x = -33 + Math.random() * 66, z = -33 + Math.random() * 51;
      if (!ok(x, z)) continue;
      if (z > 2.5 && z < 6.5) continue;
      B.tree(x, z, 0.9 + Math.random() * 0.6, Math.random() < 0.6 ? 'pine' : Math.random() < 0.5 ? 'round' : 'dead');
      placed++;
    }
    for (let i = 0; i < 14; i++) { const x = -32 + Math.random() * 64, z = -32 + Math.random() * 48; if (ok(x, z) && (z < 2 || z > 7)) B.rock(x, z, 0.4 + Math.random() * 0.6); }
    // fallen trees
    for (const [x, z, len] of [[-28, 12, 6], [24, 12, 5], [-12, -2, 5]]) {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.45, len, 10), texMat('bark', 1)); log.rotation.z = Math.PI / 2; log.position.set(x, 0.4, z); log.castShadow = true; scene.add(log);
      world.addCollider({ minX: x - len / 2, maxX: x + len / 2, minZ: z - 0.45, maxZ: z + 0.45, minY: 0, maxY: 0.85, walkable: true, surface: 'wood', sight: false });
    }
    // glowing mushrooms + hanging lanterns
    const shroomCap = glow('#7cf7ff', 1.2), shroomStem = col('#e8e0d0');
    for (let i = 0; i < 30; i++) {
      const x = -33 + Math.random() * 66, z = -33 + Math.random() * 50; if (!ok(x, z)) continue;
      const s = 0.3 + Math.random() * 0.4;
      const st = new THREE.Mesh(new THREE.CylinderGeometry(0.05 * s * 2, 0.07 * s * 2, 0.4 * s), shroomStem); st.position.set(x, 0.2 * s, z); scene.add(st);
      const cp = new THREE.Mesh(new THREE.SphereGeometry(0.22 * s, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), i % 3 ? shroomCap : glow('#ff7ad9', 1.2)); cp.position.set(x, 0.4 * s, z); scene.add(cp);
    }
    for (const [x, z, c] of [[-10, -6, '#ffb347'], [8, 1, '#ffb347'], [-26, 2, '#7cf7ff'], [20, 14, '#ffb347']]) {
      const piv = new THREE.Group(); piv.position.set(x, 4, z); scene.add(piv);
      const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 1.2), col('#222')); rope.position.y = -0.6; piv.add(rope);
      const lamp = new THREE.Mesh(new THREE.OctahedronGeometry(0.2), glow(c, 2)); lamp.position.y = -1.3; piv.add(lamp);
      const gs = glowSprite(c, 2, 0.6); gs.position.y = -1.3; piv.add(gs);
      B.onUpdate((dt, t) => { piv.rotation.z = Math.sin(t * 1.3 + x) * 0.25; });
    }
    B.pointLight('#ffb347', 5, 12, -10, 2.7, -6); B.pointLight('#7cf7ff', 5, 12, -26, 2.7, 2);
    B.particles({ count: 140, area: 66, color: '#c8ff6b', size: 0.13 });
    B.particles({ count: 70, area: 66, y0: 0.1, y1: 1, color: '#6f8fb0', size: 1.1, speed: 0.12 });

    // hiding places
    [['bush', -26, -9, 0], ['bush', -2, -12, Math.PI], ['bush', 25, -18, -Math.PI / 2], ['bush', -22, 13, 0], ['bush', 2, 15, Math.PI],
      ['bush', 28, 14, Math.PI], ['bush', -6, -1, 0], ['bush', 22, -0.5, 0], ['box', 30, -8, -Math.PI / 2], ['locker', -31, 14, Math.PI / 2]].forEach(([k, x, z, y]) => B.hideSpot(k, x, z, y));

    const steps = [
      { id: 'lab', obj: O.lab, target: { x: -6, y: 0, z: -28.5 } },
      { id: 'brakes', obj: O.brakes, target: { x: 16, y: 0, z: -28.4 } },
      { id: 'pond', obj: O.pond, target: { x: 13, y: 0, z: -9 } },
      { id: 'cliff', obj: O.cliff, target: { x: 0, y: 0, z: 9 } },
      { id: 'exit', obj: O.exit, target: { x: 0, y: 4, z: 31 } },
    ];
    let slopeWarned = false, cliffDone = false, exitOpen = false;

    return {
      mood: 'forest', intro: STORY.level2, introIcon: '🌲',
      spawn: { x: 0, z: -31, yaw: 0 },
      tokens: [[-14, 0, -11], [13, 0, -9], [-31, 0, -1], [0, 0, 16.5], [-11.5, 4, 23], [31, 0, -31], [26, 0, 17]],
      monsters: [{ type: 'stalker', nameKey: 'monster.stalker', patrol: [[-22, -1], [-8, -6], [4, 0], [20, 0], [26, 10], [8, 13], [-6, 16], [-24, 8]],
        speeds: { patrol: 2.0, chase: 5.3, search: 2.8 }, vision: { range: 10, fov: 95 }, hearing: 1.7 }],
      steps,
      update(dt) {
        const p = game.player;
        // pond: feel the lack of friction
        if (!pondDone && p.surface === 'ice' && p.pos.x > 4 && p.pos.x < 22 && p.pos.z > -15 && p.pos.z < -3 && p.onGround) {
          pondT += dt;
          if (pondT > 1.8) { pondDone = true; game.fx.success(p.pos.x, p.pos.y, p.pos.z); game.journal.addObservation('pond'); game.ui.notify(L(HINTS.pondSlip), 'ok'); game.missions.complete('pond'); }
        }
        // icy slope
        if (p.slipping && p.surface === 'ice' && !slopeWarned) { slopeWarned = true; game.ui.notify(L(HINTS.iceSlope), 'warn'); game.journal.addObservation('iceSlope'); }
        if (!cliffDone && p.pos.y > 3.8 && p.pos.z > 19.5) {
          cliffDone = true; game.ui.notify(L(HINTS.cliffTop), 'ok'); game.fx.success(p.pos.x, p.pos.y, p.pos.z);
          game.journal.addObservation('iceSlope');
          game.experimentDone('cliff', () => { game.missions.complete('cliff'); game.setCheckpoint(11.5, 22, 0); });
        }
        if (!exitOpen && labDone && brakesDone && pondDone && cliffDone) { exitOpen = true; exitGate.open(); }
        if (!exitOpen && cliffDone && p.pos.z > 29 && !this._w) { this._w = true; game.ui.notify(L(HINTS.needMissions), 'warn'); }
        if (exitOpen && p.pos.z > 31.6 && p.pos.y > 3) game.completeLevel();
        game.ui.refreshStationStatus();
      },
      onRespawn() {},
    };
  },
};
