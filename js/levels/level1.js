// LEVEL 1 — THE HAUNTED PLAYGROUND: push & pull, effects of force.
import * as THREE from '../lib/three.module.js';
import { texMat, col, glow, glowSprite } from './common.js';
import { crateMesh, cartMesh, ballMesh, targetPad, laneMarks, consoleDesk } from './props.js';
import { OBJECTIVES, STATIONS, STORY, OBS, HINTS, SIGNS } from '../scienceContent.js';
import { L } from '../localization.js';

const O = OBJECTIVES.l1, S = STATIONS.forceLab;

export default {
  bounds: { minX: -30, maxX: 30, minZ: -30, maxZ: 30 },
  build(game, B) {
    const scene = B.scene, world = B.world;
    B.sky({ top: '#05030f', bottom: '#28164a', fog: '#1c1236', fogNear: 16, fogFar: 75 });
    B.lights({ size: 40 });
    B.ground(80, 80, 'grass', 28);
    world.baseSurface = 'grass';

    // paths & play areas
    B.zone(-1.5, 1.5, -30, 18, 'stone', 'stone', 0.012, 0.6);
    B.zone(-14, 14, -2, 1, 'stone', 'stone', 0.013, 0.6);
    B.zone(-11, -5, 3, 9, 'sand', 'sand', 0.014);
    [[-11.1, 6, 0.2, 6], [-4.9, 6, 0.2, 6], [-8, 2.9, 6, 0.2], [-8, 9.1, 6, 0.2]].forEach(([x, z, w, d]) => B.box(x, 0, z, w + 0.1, 0.25, d + 0.1, texMat('wood', 1), { navIgnore: true, sight: false, cam: false }));

    // boundary fences
    B.fenceLine(-30, -29.8, 30, -29.8); B.fenceLine(-29.8, -30, -29.8, 30); B.fenceLine(29.8, -30, 29.8, 30); B.fenceLine(-30, 29.8, 30, 29.8);
    // inner fence with the locked gate
    B.fenceLine(-30, 18, -2.7, 18); B.fenceLine(2.7, 18, 30, 18);
    const innerGate = B.gate(0, 18, 0, 4.2, { bulb: '#ffb347' });
    // exit corridor of hedges + alcove
    const hedge = texMat('leaves', 2);
    B.box(-2.45, 0, 23.25, 0.5, 2.6, 9.5, hedge);
    B.box(2.45, 0, 20.5, 0.5, 2.6, 4, hedge);
    B.box(2.45, 0, 27.2, 0.5, 2.6, 2.0, hedge);
    B.box(6.45, 0, 24.25, 0.5, 2.6, 4.5, hedge);
    B.box(4.45, 0, 22.25, 4.5, 2.6, 0.5, hedge);
    B.box(4.45, 0, 26.25, 4.5, 2.6, 0.5, hedge);
    // region north of the inner fence is blocked except the corridor (keeps monster nav tidy)
    for (const [x0, x1] of [[-30, -2.7], [6.7, 30]]) world.addCollider({ minX: x0, maxX: x1, minZ: 18.3, maxZ: 29.8, minY: 0, maxY: 3, walkable: false, sight: false, cam: false });
    for (let i = 0; i < 14; i++) { B.tree(-27 + i * 1.8, 22 + Math.random() * 6, 0.9 + Math.random() * 0.5, i % 3 ? 'round' : 'dead', false); B.tree(9 + i * 1.5, 21 + Math.random() * 7, 0.9 + Math.random() * 0.5, i % 2 ? 'pine' : 'dead', false); }
    const exitGate = B.gate(0, 28.4, 0, 4.2, { label: SIGNS.exit, labelColor: '#7cff6b', bulb: '#7cff6b' });
    B.neon('MOTION PARK', 0, 6.5, 18.2, 0, '#ff4fd8', 6, 1.5, { flicker: true });

    // perimeter trees
    for (let i = 0; i < 26; i++) {
      const a = i / 26 * Math.PI * 2;
      const x = Math.max(-28, Math.min(28, Math.cos(a) * 27.5)), z = Math.max(-28, Math.min(16, Math.sin(a) * 27.5));
      B.tree(x, z, 0.9 + Math.random() * 0.5, ['round', 'dead', 'pine'][i % 3]);
    }

    // lights
    B.lampPost(-2.5, -20, '#ffb347', true, false);
    B.lampPost(-6, 1.8, '#ff9f5a', true, true);
    B.lampPost(10, 1.8, '#b48cff', false, true);
    B.lampPost(3.2, 16.5, '#7cff6b', true, false);
    B.lampPost(16, -16, '#ffb347', false, true);
    B.particles({ count: 90, area: 55, color: '#c8ff6b', size: 0.14 });
    B.particles({ count: 60, area: 55, y0: 0.2, y1: 1.2, color: '#8f7cc8', size: 0.9, speed: 0.15 });

    // ---------- Playground decoration
    // swings
    {
      const sx = 10, sz = -22, m = col('#5a4a7a', { metalness: 0.5 });
      for (const s of [-1, 1]) for (const k of [-1, 1]) { const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 3.4), m); leg.position.set(sx + s * 2.2 + k * 0.4, 1.6, sz); leg.rotation.z = -k * 0.25; leg.castShadow = true; scene.add(leg); }
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 4.6), m); bar.rotation.z = Math.PI / 2; bar.position.set(sx, 3.2, sz); scene.add(bar);
      const seats = [];
      for (const off of [-1, 1]) {
        const piv = new THREE.Group(); piv.position.set(sx + off, 3.2, sz); scene.add(piv);
        for (const r of [-0.25, 0.25]) { const ch = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 2.3), col('#999')); ch.position.set(r, -1.15, 0); piv.add(ch); }
        const seat = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.07, 0.35), col('#c0392b')); seat.position.y = -2.3; seat.castShadow = true; piv.add(seat);
        seats.push(piv);
      }
      B.onUpdate((dt, t) => { seats[0].rotation.x = Math.sin(t * 1.4) * 0.5; seats[1].rotation.x = Math.sin(t * 1.1 + 2) * 0.25; });
      world.addCollider({ minX: sx - 2.8, maxX: sx - 2.0, minZ: sz - 0.3, maxZ: sz + 0.3, minY: 0, maxY: 3.3, walkable: false });
      world.addCollider({ minX: sx + 2.0, maxX: sx + 2.8, minZ: sz - 0.3, maxZ: sz + 0.3, minY: 0, maxY: 3.3, walkable: false });
    }
    // carousel
    {
      const cx = 12, cz = 7, grp = new THREE.Group(); grp.position.set(cx, 0, cz); scene.add(grp);
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 0.35, 24), col('#6b2f7a', { roughness: 0.5 })); disc.position.y = 0.18; disc.castShadow = true; grp.add(disc);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(2.8, 1.4, 12), col('#e0485f')); roof.position.y = 3.6; grp.add(roof);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 3.4), col('#f2c14e', { metalness: 0.7 })); pole.position.y = 1.9; grp.add(pole);
      for (let i = 0; i < 6; i++) {
        const a = i / 6 * Math.PI * 2; const p = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 3), pole.material); p.position.set(Math.cos(a) * 1.8, 1.8, Math.sin(a) * 1.8); grp.add(p);
        const horse = new THREE.Mesh(new THREE.CapsuleGeometry(0.25, 0.6, 4, 8), col(['#ffffff', '#5ff7ff', '#ffd23f'][i % 3])); horse.rotation.z = Math.PI / 2; horse.position.set(Math.cos(a) * 1.8, 1.2, Math.sin(a) * 1.8); horse.rotation.y = -a; horse.castShadow = true; grp.add(horse);
      }
      for (let i = 0; i < 12; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 6), glow(i % 2 ? '#ffd23f' : '#ff4fd8', 2)); const a = i / 12 * Math.PI * 2; b.position.set(Math.cos(a) * 2.75, 2.95, Math.sin(a) * 2.75); grp.add(b); }
      B.onUpdate(dt => { grp.rotation.y += dt * 0.25; });
      world.addCollider({ minX: cx - 1.9, maxX: cx + 1.9, minZ: cz - 1.9, maxZ: cz + 1.9, minY: 0, maxY: 0.35, walkable: true, surface: 'wood', sight: false });
      world.addCollider({ minX: cx - 0.3, maxX: cx + 0.3, minZ: cz - 0.3, maxZ: cz + 0.3, minY: 0, maxY: 3.5, walkable: false });
    }
    // seesaw
    {
      const x = -8, z = 13, grp = new THREE.Group(); grp.position.set(x, 0.55, z); scene.add(grp);
      const fulcrum = new THREE.Mesh(new THREE.ConeGeometry(0.4, 0.6, 4), col('#444')); fulcrum.position.set(x, 0.3, z); scene.add(fulcrum);
      const plank = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.12, 0.45), texMat('wood', 1)); plank.castShadow = true; grp.add(plank);
      for (const s of [-1, 1]) { const h = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.03, 6, 10), col('#ffd23f')); h.position.set(s * 1.7, 0.25, 0); grp.add(h); }
      B.onUpdate((dt, t) => { grp.rotation.z = Math.sin(t * 0.9) * 0.28; });
      world.addCollider({ minX: x - 2.1, maxX: x + 2.1, minZ: z - 0.25, maxZ: z + 0.25, minY: 0, maxY: 0.8, walkable: false, sight: false });
    }
    // toy blocks, fallen trash cans, balloons
    [[-14, -4, '#e0485f'], [-13, -3.4, '#3a8fd9'], [-13.5, -3.6, '#ffd23f', 0.6], [18, 11, '#3fb36b'], [19, 12, '#8b5cf6']].forEach(([x, z, c, y = 0]) => B.box(x, y, z, 0.6, 0.6, 0.6, col(c, { roughness: 0.6 }), { rotY: Math.random(), navIgnore: true }));
    for (const [x, z] of [[-4, -8], [16, 15]]) { const can = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.3, 0.9, 12), col('#4c5966', { metalness: 0.6 })); can.rotation.z = Math.PI / 2; can.position.set(x, 0.35, z); can.castShadow = true; scene.add(can); }
    for (let i = 0; i < 5; i++) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 10), glow(['#ff4fd8', '#5ff7ff', '#ffd23f', '#ff6b6b', '#7cff6b'][i], 0.6)); b.scale.y = 1.2;
      const bx = -20 + i * 9, bz = 15 - (i % 2) * 30;
      scene.add(b); B.onUpdate((dt, t) => { b.position.set(bx + Math.sin(t * 0.3 + i) * 2, 5 + Math.sin(t * 0.7 + i) * 0.8, bz + Math.cos(t * 0.2 + i) * 2); });
    }

    // ---------- hiding places
    [['locker', -3.6, 15.9, Math.PI], ['bush', -20, 2, 0], ['box', 18, 10, -Math.PI / 2], ['table', 5, -12, 0], ['bush', 24, 4, -Math.PI / 2],
      ['locker', 28.6, -21, -Math.PI / 2], ['bush', -25, 10, 0], ['box', -9, -22, 0]].forEach(([k, x, z, y]) => B.hideSpot(k, x, z, y));

    // ---------- Start: bench + notebook
    B.box(3, 0, -22, 2.2, 0.5, 0.7, texMat('wood', 1), { navIgnore: true });
    const nb = new THREE.Group(); nb.position.set(3, 0.55, -22); scene.add(nb);
    const book = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.08, 0.65), col('#8e44ad')); nb.add(book);
    const page = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.09, 0.6), col('#fff7df')); page.position.y = 0.01; page.position.x = 0.02; nb.add(page);
    const nbGlow = glowSprite('#ffd23f', 1.8, 0.8); nbGlow.position.y = 0.3; nb.add(nbGlow);
    B.onUpdate((dt, t) => { nb.rotation.y = Math.sin(t) * 0.2; nbGlow.material.opacity = 0.5 + Math.sin(t * 4) * 0.3; });
    let notebookTaken = false;
    game.addInteractable({ pos: new THREE.Vector3(3, 1, -21.3), r: 2.0, label: () => game.t('int.notebook'), enabled: () => !notebookTaken, icon: '📓',
      action: () => {
        notebookTaken = true; nb.visible = false; game.journal.data.notebook = true; game.journal.persist();
        tut.stage = 'done'; tut.t = 4; game.ui.tutorial('tut.done');
        game.showDialog(STORY.notebook, '📓', () => game.missions.complete('notebook'));
      } });

    // ---------- FORCE LAB (west)
    B.lantern(-17, -16.8, 6.5);
    B.zone(-24, -10, -14, -8, 'rubber', 'rubber', 0.02, 1);
    B.sign(SIGNS.forceLab, -25.2, -11, Math.PI / 2, { w: 2.2 });
    for (const [x0, x1, z0, z1] of [[-24.2, -9.8, -14.2, -14], [-24.2, -9.8, -8, -7.8], [-24.2, -24, -14, -8], [-10, -9.8, -14, -8]]) {
      B.box((x0 + x1) / 2, 0, (z0 + z1) / 2, x1 - x0, 0.32, z1 - z0, col('#ffd23f', { emissive: '#553300', emissiveIntensity: 0.3 }), { navIgnore: true, sight: false, cam: false, walkable: false });
    }
    laneMarks(B, -22.5, -10.5, -9.0, 2, 0.03, 'x', '#ffd23f');
    const ballM = ballMesh(0.4, '#e74c3c', { stripe: '#ffffff' });
    const ball = game.addBody({ kind: 'ball', mesh: ballM, x: -22.5, z: -11, r: 0.4, roll: 0.13, restitution: 0.6 });
    ball.kickLocked = false;
    // clay on a pedestal
    B.box(-13, 0, -15.6, 0.8, 0.9, 0.8, col('#3a3a48'), { navIgnore: true });
    const clay = new THREE.Mesh(new THREE.SphereGeometry(0.32, 20, 14), col('#d98b5f', { roughness: 0.9 })); clay.position.set(-13, 1.22, -15.6); clay.castShadow = true; scene.add(clay);
    const press = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.12, 16), col('#9aa0a6', { metalness: 0.8 })); press.position.set(-13, 2.2, -15.6); scene.add(press);
    let clayT = 0, clayDone = false;
    B.onUpdate(dt => {
      if (clayT > 0) {
        clayT = Math.max(0, clayT - dt);
        const k = 1 - clayT / 0.6; // 0→1
        press.position.y = 2.2 - Math.sin(Math.min(1, k * 1.6) * Math.PI / 2) * 0.82;
        if (k > 0.5) { clay.scale.set(1.45, 0.5, 1.45); clay.position.y = 1.05; }
      } else press.position.y += (2.2 - press.position.y) * Math.min(1, dt * 3);
    });

    const found = { start: false, faster: false, stop: false, direction: false, shape: false };
    let usedSmall = false, usedBig = false, labDone = false, labPred = null;
    const moving = () => ball.speed() > 0.25;
    const markFound = (k, obsKey) => {
      if (!found[k]) { found[k] = true; game.journal.addObservation(obsKey || k); game.ui.notify('✔ ' + L(S['e_' + k]), 'ok'); game.audio.success(); }
      if (usedSmall && usedBig && !game.journal.hasObservation('bigSmall')) { game.journal.addObservation('bigSmall'); game.ui.notify(L(labPred === 'big' ? STATIONS.predict.right : STATIONS.predict.wrong), labPred === 'big' ? 'ok' : 'info'); }
      game.fx.burst(ball.pos.x, 0.6, ball.pos.z, '#7cff6b', 14, 2.5);
      if (Object.values(found).every(Boolean) && !labDone) {
        labDone = true;
        game.journal.award('forceFinder'); game.fx.success(-17, 0, -11);
        setTimeout(() => { game.closeStation(); game.experimentDone('forceLab', () => { game.missions.complete('lab'); game.setCheckpoint(-17, -12.5, Math.PI); }); }, 1300);
      }
    };
    const dir = () => { const s = ball.speed(); return s > 0.01 ? { x: ball.vel.x / s, z: ball.vel.z / s } : { x: 1, z: 0 }; };
    const openLab = () => {
      game.openStation({
        title: S.title, help: S.help,
        cam: { pos: [-16.5, 6.5, -20.5], look: [-16.5, 0, -10.5] },
        predict: () => (labDone ? null : { q: S.pQ, opts: [{ k: 'big', label: S.pBig, icon: '💥' }, { k: 'small', label: S.pSmall, icon: '👉' }, { k: 'same', label: S.pSame, icon: '🟰' }], value: () => labPred, pick: k => { labPred = k; } }),
        buttons: [
          { label: S.small, icon: '👉', action: () => { if (!moving()) { ball.vel.set(3.2, 0, 0); usedSmall = true; markFound('start'); } else { const d = dir(); ball.vel.x += d.x * 1.5; ball.vel.z += d.z * 1.5; markFound('faster'); } game.audio.push(); } },
          { label: S.big, icon: '💥', action: () => { if (!moving()) { ball.vel.set(7, 0, 0); usedBig = true; markFound('start'); } else { const d = dir(); ball.vel.x += d.x * 4; ball.vel.z += d.z * 4; markFound('faster'); } game.audio.whoosh(); } },
          { label: S.again, icon: '⏩', action: () => { if (!moving()) { game.ui.notify(L(S.needMoving), 'warn'); return; } const d = dir(); ball.vel.x += d.x * 2.5; ball.vel.z += d.z * 2.5; markFound('faster'); game.audio.whoosh(); } },
          { label: S.against, icon: '✋', action: () => { if (!moving()) { game.ui.notify(L(S.needMoving), 'warn'); return; } ball.vel.set(0, 0, 0); markFound('stop'); game.audio.thud(0.15); } },
          { label: S.side, icon: '↪️', action: () => { if (!moving()) { game.ui.notify(L(S.needMoving), 'warn'); return; } const s = ball.speed(); ball.vel.z += (ball.pos.z > -11 ? -1 : 1) * Math.max(2.5, s * 0.9); markFound('direction'); game.audio.push(); } },
          { label: S.clay, icon: '🫓', action: () => { clayT = 0.6; game.audio.squish(); if (!clayDone) { clayDone = true; setTimeout(() => markFound('shape'), 500); } } },
          { label: S.resetBall, icon: '↺', cls: 'ghost', always: true, action: () => { ball.reset(); clay.scale.set(1, 1, 1); clay.position.y = 1.22; } },
        ],
        status: () => `<b>${L(S.found)}:</b> ${['start', 'faster', 'stop', 'direction', 'shape'].map(k => `<span class="pill ${found[k] ? 'on' : ''}">${found[k] ? '✔' : '◻'} ${L(S['e_' + k])}</span>`).join(' ')}
          <div class="meter">🔴 ${ball.speed().toFixed(1)} m/s</div>`,
      });
    };
    consoleDesk(game, B, -17, -15.3, Math.PI, openLab);

    // ---------- PUSH BOX + PLATFORM + LEVER (east)
    const plat = B.box(22, 0, -6, 8, 2, 8, texMat('brick', 2), { surface: 'stone' });
    B.box(22, 2, -6, 8.2, 0.12, 8.2, texMat('wood', 3), { collide: false });
    // ice slide on the south side: too slippery to climb!
    B.ramp(21, 23, -14, -10, 'z', 0, 2, 'ice', texMat('ice', 1, { color: '#b8e6ff' }));
    for (const s of [-1, 1]) B.box(22 + s * 1.1, 0, -12, 0.15, 0.6, 4, col('#ff6b6b'), { collide: false });
    B.sign({ en: 'SLIPPERY SLIDE', id: 'PEROSOTAN LICIN' }, 24.5, -14.5, Math.PI, { w: 2.2 });
    const pad = targetPad(scene, 17.3, -6, 1.4, 1.4, '#7cff6b');
    const box = game.addBody({ kind: 'box', mesh: crateMesh(1, 1, 1), x: 10, z: -14, hx: 0.5, hy: 0.5, hz: 0.5, grabbable: true, heavy: 1.4 });
    let boxPlaced = false, grabbedOnce = false;
    const lever = B.lever(21, 2, -6, -Math.PI / 2, () => {
      innerGate.open();
      game.journal.addObservation('lever');
      game.ui.notify(L(HINTS.leverPulled), 'ok');
      game.missions.complete('box'); game.missions.complete('lever');
      game.setCheckpoint(0, 15.5, 0);
      game.cameraCtl.shake = 0.3;
    }, { label: SIGNS.pull });

    // ---------- CART in the exit corridor
    const cm = cartMesh(3.4, 1.2, 1.6, '#2e86de', 'x');
    const cart = game.addBody({ kind: 'cart', mesh: cm.mesh, wheels: cm.wheels, x: 0, z: 24.2, hx: 1.7, hy: 0.6, hz: 0.8, grabbable: true, heavy: 1.6, roll: 0.25, standable: false });
    let cartDone = false, exitOpen = false;

    // ---------- tutorial
    const tut = { stage: 'move', t: 0 };
    game.ui.tutorial('tut.move');
    const p0 = new THREE.Vector3(0, 0, -26);

    // ---------- missions
    const steps = [
      { id: 'notebook', obj: O.notebook, target: { x: 3, y: 0.5, z: -22 } },
      { id: 'lab', obj: O.lab, target: { x: -17, y: 0, z: -14.3 } },
      { id: 'box', obj: O.box, target: () => (boxPlaced ? { x: 22, y: 2, z: -6 } : grabbedOnce ? { x: 17.3, y: 0, z: -6 } : { x: box.pos.x, y: 1, z: box.pos.z }) },
      { id: 'lever', obj: O.lever, target: { x: 21, y: 2, z: -6 } },
      { id: 'cart', obj: O.cart, target: () => ({ x: cart.pos.x, y: 1.2, z: cart.pos.z }) },
      { id: 'exit', obj: O.exit, target: { x: 0, y: 0, z: 28.4 } },
    ];

    return {
      mood: 'playground',
      spawn: { x: 0, z: -26, yaw: 0 },
      tokens: [[22, 2, -3.5], [-20, 0, 6], [16, 0, 14], [-27, 0, -24], [-1.2, 0, 27], [26, 0, -26], [-24, 0, 14]],
      monsters: [{ type: 'creeper', nameKey: 'monster.creeper', patrol: [[-6, -4], [6, -5], [8, 3], [6, 12], [-3, 12.5], [-12, 0]], speeds: { patrol: 2.1, chase: 5.0, search: 2.6 }, vision: { range: 13, fov: 110 }, hearing: 1 }],
      steps,
      onGrab: b => { if (b === box) grabbedOnce = true; },
      update(dt, time) {
        const p = game.player, input = game.engine.input;
        // tutorial progression
        if (tut.stage === 'move' && p.pos.distanceTo(p0) > 3) { tut.stage = 'look'; game.ui.tutorial('tut.look'); }
        else if (tut.stage === 'look' && input.usedLook) { tut.stage = 'run'; game.ui.tutorial('tut.run'); }
        else if (tut.stage === 'run' && p.stats.ran) { tut.stage = 'jump'; game.ui.tutorial('tut.jump'); }
        else if (tut.stage === 'jump' && p.stats.jumped) { tut.stage = 'interact'; game.ui.tutorial('tut.interact'); }
        else if (tut.stage === 'done') { tut.t -= dt; if (tut.t <= 0) { tut.stage = 'off'; game.ui.tutorial(null); } }

        // box puzzle
        if (!boxPlaced && box.pos.x > 16.0 && box.pos.x < 17.7 && box.pos.z > -9.6 && box.pos.z < -2.4 && box.pos.y < 0.2) {
          boxPlaced = true; pad.setColor('#5ff7ff'); game.fx.success(17.3, 0, -6);
          game.journal.addObservation('boxPush'); game.journal.unlockVocab(['push']); game.journal.award('firstPush');
          game.ui.notify(L(HINTS.boxPlaced), 'ok'); game.missions.complete('box');
        }
        // cart puzzle
        if (!cartDone && Math.abs(cart.pos.x) > 0.45) {
          cartDone = true; game.fx.success(cart.pos.x, 0.5, cart.pos.z);
          game.ui.notify(L(HINTS.cartMoved), 'ok'); game.audio.success();
          game.journal.award('firstPush');
          game.player.releaseGrab();
          game.experimentDone('pushPull', () => { game.missions.complete('cart'); game.setCheckpoint(0, 21, 0); });
        }
        if (!exitOpen && cartDone && lever.pulled && labDone) { exitOpen = true; exitGate.open(); }
        if (!exitOpen && p.pos.z > 27 && game.missions.isDone('cart') && !labDone && !this._warned) { this._warned = true; game.ui.notify(L(HINTS.needMissions), 'warn'); }
        if (exitOpen && p.pos.z > 28.6) game.completeLevel();
        game.ui.refreshStationStatus();
      },
      onRespawn() { if (ball.pos.y < -1) ball.reset(); },
    };
  },
};
