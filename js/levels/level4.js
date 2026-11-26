// LEVEL 4 — THE FINAL ESCAPE: MONSTER'S ARENA. Integrates push/pull, friction, direction, gravity + timed chase.
import * as THREE from '../lib/three.module.js';
import { texMat, col, glow, glowSprite, getTex } from './common.js';
import { crateMesh, ballMesh, targetPad, deflector, consoleDesk } from './props.js';
import { OBJECTIVES, STATIONS, STORY, HINTS, SIGNS, EXPERIMENTS } from '../scienceContent.js';
import { L } from '../localization.js';

const O = OBJECTIVES.l4, SF = STATIONS.surface;
const SURF_TEX = { ice: ['ice', '#eaf8ff'], polished: ['polished', '#ffffff'], rubber: ['rubber', '#ffffff'] };

export default {
  bounds: { minX: -33, maxX: 33, minZ: -33, maxZ: 33 },
  build(game, B) {
    const scene = B.scene, world = B.world;
    B.sky({ top: '#0a0216', bottom: '#3a1456', fog: '#1e0f33', fogNear: 18, fogFar: 85 });
    B.lights({ hemi: ['#8a6cc8', '#1a0f2a', 0.8], moon: ['#c8b0ff', 1.0], size: 45 });
    B.ground(120, 120, 'arena', 30);
    world.baseSurface = 'stone';

    // ---- arena walls + grandstands
    const wallM = texMat('stone', 1); wallM.map.repeat.set(16, 1);
    B.box(0, 0, -33, 67, 3.5, 1, wallM); B.box(-33, 0, 0, 1, 3.5, 67, wallM); B.box(33, 0, 0, 1, 3.5, 67, wallM); B.box(0, 0, 33, 67, 3.5, 1, wallM);
    const standM = col('#2a1d40', { roughness: 0.9 });
    const eyes = [];
    for (let i = 0; i < 4; i++) {
      for (const [x, z, w, d] of [[0, -35 - i * 1.6, 70 + i * 6, 1.6], [0, 35 + i * 1.6, 70 + i * 6, 1.6], [-35 - i * 1.6, 0, 1.6, 70], [35 + i * 1.6, 0, 1.6, 70]]) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, 1, d), standM); m.position.set(x, 3.5 + i * 1.1, z); scene.add(m);
      }
    }
    const eyeGeo = new THREE.SphereGeometry(0.09, 6, 6), eyeMat = glow('#ffd23f', 2);
    for (let i = 0; i < 90; i++) {
      const side = i % 4, row = (i * 7) % 4, u = ((i * 37) % 60) - 30;
      const base = 35 + row * 1.6;
      const pos = side === 0 ? [u, 4.4 + row * 1.1, -base] : side === 1 ? [u, 4.4 + row * 1.1, base] : side === 2 ? [-base, 4.4 + row * 1.1, u] : [base, 4.4 + row * 1.1, u];
      for (const o of [-0.13, 0.13]) { const e = new THREE.Mesh(eyeGeo, eyeMat); e.position.set(pos[0] + (side > 1 ? 0 : o), pos[1], pos[2] + (side > 1 ? o : 0)); scene.add(e); }
    }
    // sweeping light beams (additive cones)
    const beams = [];
    for (const [x, z, c] of [[-30, -30, '#ff4fd8'], [30, -30, '#5ff7ff'], [-30, 30, '#ffd23f'], [30, 30, '#7cff6b']]) {
      const piv = new THREE.Group(); piv.position.set(x, 9, z); scene.add(piv);
      const beam = new THREE.Mesh(new THREE.ConeGeometry(3, 26, 20, 1, true), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.07, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      beam.position.y = -13; piv.add(beam); beams.push(piv);
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.6, 10, 8), glow(c, 2)); piv.add(lamp);
    }
    B.onUpdate((dt, t) => beams.forEach((b, i) => { b.rotation.x = Math.sin(t * 0.5 + i) * 0.6; b.rotation.z = Math.cos(t * 0.4 + i * 2) * 0.6; }));
    // centre ring + torches
    const ring = new THREE.Mesh(new THREE.RingGeometry(7, 7.4, 64), new THREE.MeshBasicMaterial({ color: '#21d4c4', transparent: true, opacity: 0.5 })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.03; scene.add(ring);
    for (const [x, z] of [[-10, -28], [10, -28], [-31, -20], [31, -20], [-31, 6], [31, 6]]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.2, 2.2, 8), col('#333')); post.position.set(x, 1.1, z); scene.add(post);
      const fire = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.7, 8), glow('#ff7a1a', 3)); fire.position.set(x, 2.5, z); scene.add(fire);
      const sp = glowSprite('#ff9f1c', 2.5, 0.7); sp.position.set(x, 2.6, z); scene.add(sp);
      B.onUpdate((dt, t) => { fire.scale.y = 1 + Math.sin(t * 13 + x) * 0.2; });
      world.addCollider({ minX: x - 0.2, maxX: x + 0.2, minZ: z - 0.2, maxZ: z + 0.2, minY: 0, maxY: 2.5, walkable: false, sight: false, cam: false });
    }
    B.pointLight('#ff9f1c', 8, 16, -10, 2.6, -28); B.pointLight('#ff9f1c', 8, 16, 10, 2.6, -28);

    // ---- crystals HUD + gate slots
    let crystals = 0;
    const slots = [];
    const exitGate = B.gate(0, 30, 0, 5, { label: SIGNS.exit, labelColor: '#7cff6b', bulb: '#ff4fd8' });
    for (let i = 0; i < 4; i++) { const s = new THREE.Mesh(new THREE.OctahedronGeometry(0.3), col('#333', { emissive: '#000' })); s.position.set(-2.25 + i * 1.5, 4.8, 29.6); scene.add(s); slots.push(s); }
    game.ui.setCrystals(0);
    const crystalMesh = (color) => { const g = new THREE.Group(); const c = new THREE.Mesh(new THREE.OctahedronGeometry(0.35), glow(color, 2.5)); c.scale.y = 1.5; g.add(c); const sp = glowSprite(color, 2.2, 0.7); g.add(sp); scene.add(g); return g; };
    const gainCrystal = (color) => {
      crystals++; game.ui.setCrystals(crystals); game.fx.success(game.player.pos.x, game.player.pos.y, game.player.pos.z); game.fx.burst(-2.25 + (crystals - 1) * 1.5, 4.8, 29.6, color, 24, 2);
      slots[crystals - 1].material = glow(color, 3);
      game.ui.notify(L(HINTS.crystal, { n: crystals }), 'ok'); game.audio.achievement();
    };

    // ---- final pit with moving platforms + exit platform
    world.addVoid({ minX: -33, maxX: 33, minZ: 19, maxZ: 24 });
    const pit = new THREE.Mesh(new THREE.PlaneGeometry(66, 5), new THREE.MeshBasicMaterial({ color: '#05010a' })); pit.rotation.x = -Math.PI / 2; pit.position.set(0, 0.02, 21.5); scene.add(pit);
    const pitGlow = new THREE.Mesh(new THREE.PlaneGeometry(66, 5), new THREE.MeshBasicMaterial({ color: '#8b2cff', transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false })); pitGlow.rotation.x = -Math.PI / 2; pitGlow.position.set(0, -1.5, 21.5); scene.add(pitGlow);
    for (const z of [18.95, 24.05]) { const edge = new THREE.Mesh(new THREE.BoxGeometry(66, 0.08, 0.1), glow('#ff4fd8', 1.5)); edge.position.set(0, 0.05, z); scene.add(edge); }
    const platforms = [];
    for (const [phase, amp] of [[0, 7], [Math.PI / 2, 7]]) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.4, 5.6), texMat('plate', 1)); m.receiveShadow = true; m.castShadow = true; scene.add(m);
      const e = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.06, 5.7), glow('#5ff7ff', 1.2)); e.position.y = 0.2; m.add(e);
      const c = world.addCollider({ minX: -1.6, maxX: 1.6, minZ: 18.7, maxZ: 24.3, minY: -0.4, maxY: 0, walkable: true, surface: 'metal', sight: false, cam: false, navIgnore: true });
      c.moving = true; platforms.push({ m, c, phase, amp, x: 0 });
    }
    const updPlatforms = (t, dt) => platforms.forEach(p => {
      const nx = Math.sin(t * 0.45 + p.phase) * p.amp;
      p.c.dx = nx - p.x; p.c.dz = 0; p.x = nx;
      p.c.minX = nx - 1.6; p.c.maxX = nx + 1.6; p.m.position.set(nx, -0.2, 21.5);
    });

    // ================= C1: push or pull? (west)
    const roomM = texMat('brick', 1);
    B.box(-29.6, 0, -3.75, 6.2, 3.2, 0.5, roomM); B.box(-29.6, 0, -8.25, 6.2, 3.2, 0.5, roomM);
    B.box(-26.75, 0, -7.75, 0.5, 3.2, 1.0, roomM); B.box(-26.75, 0, -4.25, 0.5, 3.2, 1.0, roomM);
    B.box(-28, 0, -6, 0.25, 0.3, 3.5, col('#ffd23f', { emissive: '#443300' }), { sight: false, cam: false, navIgnore: true });
    B.sign(SIGNS.c1, -24.3, -9.3, Math.PI / 2, { w: 2.2 });
    const c1Crystal = crystalMesh('#ff4fd8'); c1Crystal.position.set(-30.8, 1.5, -6);
    B.box(-30.8, 0, -6, 0.6, 0.9, 0.6, col('#444'), { sight: false });
    const block = game.addBody({ kind: 'box', mesh: crateMesh(1.6, 1.6, 1.6, 'stone'), x: -27, z: -6, hx: 0.8, hy: 0.8, hz: 0.8, grabbable: true, heavy: 2 });
    let c1 = { done: false, pushWarn: false, crystal: false };
    game.addInteractable({ pos: new THREE.Vector3(-30.2, 1, -6), r: 1.9, label: () => game.t('int.crystal'), enabled: () => c1.done && !c1.crystal, icon: '💎',
      action: () => { c1.crystal = true; c1Crystal.visible = false; gainCrystal('#ff4fd8'); game.experimentDone('c1', () => { game.missions.complete('c1'); game.setCheckpoint(-22, -6, Math.PI / 2); }); } });

    // ================= C2: choose the surface (northwest)
    B.lantern(-11.5, 1, 3.2);
    const tx = -16, z0 = 0.4, zA = 4.5, zB = 7.5;
    B.zone(tx - 1.5, tx + 1.5, z0, zA, 'metal', 'plate', 0.02, 0.8);
    const landZone = { minX: tx - 1.5, maxX: tx + 1.5, minZ: zA, maxZ: zB, surface: 'ice' };
    world.addZone(landZone);
    const landMat = new THREE.MeshStandardMaterial({ map: getTex('ice', 1), roughness: 0.1 });
    const landMesh = new THREE.Mesh(new THREE.PlaneGeometry(3, 3), landMat); landMesh.rotation.x = -Math.PI / 2; landMesh.position.set(tx, 0.025, (zA + zB) / 2); scene.add(landMesh);
    const plate = targetPad(scene, tx, 5.7, 2.6, 1.4, '#ffd23f', 0.035);
    B.floorLabel(SIGNS.plate, tx + 2.6, 5.7, Math.PI / 2, 1.8, 0.45, '#ffd23f', 0.04);
    world.addVoid({ minX: tx - 1.5, maxX: tx + 1.5, minZ: zB, maxZ: 10.5 });
    const pit2 = new THREE.Mesh(new THREE.PlaneGeometry(3, 3), new THREE.MeshBasicMaterial({ color: '#05010a' })); pit2.rotation.x = -Math.PI / 2; pit2.position.set(tx, 0.03, 9); scene.add(pit2);
    for (const s of [-1, 1]) B.box(tx + s * 1.65, 0, 5.4, 0.3, 0.45, 10.2, col('#ff9f1c', { emissive: '#442200' }), { sight: false, cam: false, walkable: false });
    B.box(tx, 0, 10.65, 3.6, 1.2, 0.3, col('#ff9f1c'), { sight: false, cam: false });
    B.sign(SIGNS.c2, tx - 2.6, -1.5, 0, { w: 2.2 });
    const crate = game.addBody({ kind: 'box', mesh: crateMesh(0.9, 0.9, 0.9), x: tx, z: 1.0, hx: 0.45, hy: 0.45, hz: 0.45, roll: 1, standable: false });
    let c2 = { surface: 'ice', running: false, t: 0, done: false, msg: null };
    crate.onFall = b => { game.fx.fail(tx, 0, 9); b.reset(); c2.running = false; c2.msg = SF.slidOff; game.ui.notify(L(SF.slidOff), 'warn'); game.audio.fail(); game.ui.refreshStationStatus(); };
    const setSurface = s => {
      c2.surface = s; landZone.surface = s;
      const [tn, c] = SURF_TEX[s]; landMat.map = getTex(tn, 1); landMat.color.set(c); landMat.roughness = s === 'ice' ? 0.1 : s === 'polished' ? 0.25 : 1; landMat.needsUpdate = true;
      game.audio.click();
    };
    const openC2 = () => game.openStation({
      title: SF.title, help: SF.help, cam: { pos: [tx + 6, 5.5, 2.5], look: [tx, 0, 5.5] },
      buttons: [
        { label: SF.ice, icon: '🧊', action: () => setSurface('ice') },
        { label: SF.wood, icon: '🪵', action: () => setSurface('polished') },
        { label: SF.rubber, icon: '🟫', action: () => setSurface('rubber') },
        { label: SF.launch, icon: '🚀', cls: 'go', disabled: () => c2.running || c2.done, action: () => { crate.reset(); crate.vel.set(0, 0, 6); c2.running = true; c2.t = 0; c2.msg = null; game.audio.boing(); } },
      ],
      status: () => `<div>${L(SF.current, { s: L(SF['s_' + c2.surface]) })}</div>${c2.msg ? `<div class="meter">${L(c2.msg)}</div>` : ''}`,
    });
    consoleDesk(game, B, -12.6, 2.2, -Math.PI / 2, openC2, { color: '#ffd23f', enabled: () => crystals >= 1 });

    // ================= C3: redirect the big ball (northeast)
    B.lantern(13.5, 2.2, 3.2);
    B.zone(9.5, 27, 5, 16.5, 'metal', 'plate', 0.02, 0.5);
    for (const [x0, x1, z0, z1] of [[9.3, 27.2, 4.8, 5.0], [9.3, 27.2, 16.5, 16.7], [9.3, 9.5, 5, 16.5], [27, 27.2, 5, 16.5]]) B.box((x0 + x1) / 2, 0, (z0 + z1) / 2, x1 - x0, 0.45, z1 - z0, col('#21d4c4', { emissive: '#053a36' }), { navIgnore: true, sight: false, cam: false, walkable: false });
    B.ramp(23.2, 26.9, 7.3, 8.7, 'x', 0, 1.3, 'metal', col('#5a6672', { metalness: 0.6 }));
    B.sign(SIGNS.c3, 12, 3.6, 0, { w: 2.2 });
    const bigBall = game.addBody({ kind: 'ball', mesh: ballMesh(0.6, '#21d4c4', { stripe: '#ff4fd8' }), x: 26.3, y: 1.3, z: 8, r: 0.6, roll: 0.05, restitution: 0.5 });
    bigBall.frozen = true; bigBall.kickLocked = true;
    const d3 = [deflector(game, B, 16, 8, 2, { color: '#ff4fd8' }), deflector(game, B, 16, 13, 1, { color: '#ff4fd8' }), deflector(game, B, 12, 8, 1, { color: '#ff4fd8' })];
    const goal3 = new THREE.Group(); goal3.position.set(23, 0, 13); scene.add(goal3);
    const gh = new THREE.Mesh(new THREE.CircleGeometry(0.85, 24), col('#000')); gh.rotation.x = -Math.PI / 2; gh.position.y = 0.035; goal3.add(gh);
    const gr = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.08, 8, 24), glow('#7cff6b', 2)); gr.rotation.x = Math.PI / 2; gr.position.y = 0.06; goal3.add(gr);
    B.floorLabel(SIGNS.goal, 23, 14.9, Math.PI, 1.6, 0.5, '#7cff6b', 0.04);
    let c3 = { active: false, t: 0, done: false };
    game.addInteractable({ pos: new THREE.Vector3(25.5, 1, 6.2), r: 2.0, label: () => game.t('int.release_ball'), enabled: () => !c3.active && !c3.done && crystals >= 2, icon: '⚪',
      action: () => { bigBall.reset(); bigBall.frozen = false; bigBall.vel.set(-0.4, 0, 0); c3.active = true; c3.t = 0; game.audio.lever(); } });

    // ================= C4: gravity + ramp (east)
    B.box(25, 0, -15, 6, 2.5, 6, texMat('stone', 2), { surface: 'stone' });
    B.ramp(17, 22, -13.6, -12, 'x', 0, 2.5, 'stone', texMat('stone', 1));
    // railings on the platform edge (gaps for the two chutes on the south side)
    const railM = col('#ffd23f', { emissive: '#332200' });
    for (const [x0, x1] of [[22, 23.2], [24.8, 26.2], [27.8, 28]]) B.box((x0 + x1) / 2, 2.5, -18, x1 - x0, 0.5, 0.2, railM, { sight: false, cam: false, walkable: false });
    B.box(28, 2.5, -15, 0.2, 0.5, 6, railM, { sight: false, cam: false, walkable: false });
    B.box(25, 2.5, -12, 6, 0.5, 0.2, railM, { sight: false, cam: false, walkable: false, });
    B.box(22, 2.5, -16.2, 0.2, 0.5, 3.6, railM, { sight: false, cam: false, walkable: false });
    B.ramp(23.2, 24.8, -23.5, -18, 'z', 0, 2.5, 'metal', col('#7cff6b', { emissive: '#0a3300', metalness: 0.4 }));
    B.ramp(26.2, 27.8, -23.5, -18, 'z', 0, 2.5, 'metal', col('#ff6b6b', { emissive: '#330000', metalness: 0.4 }));
    for (const x of [23.1, 24.9, 26.1, 27.9]) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.3, 5.8), railM); r.position.set(x, 1.4, -20.75); r.rotation.x = -Math.atan2(2.5, 5.5); scene.add(r); }
    B.sign(SIGNS.c4, 19, -16.5, -Math.PI / 2, { w: 2.2 });
    const socket = new THREE.Group(); socket.position.set(24, 0, -25); scene.add(socket);
    const sk = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.12, 8, 24), glow('#ffd23f', 2)); sk.rotation.x = Math.PI / 2; sk.position.y = 0.1; socket.add(sk);
    const skd = new THREE.Mesh(new THREE.CircleGeometry(0.6, 20), col('#000')); skd.rotation.x = -Math.PI / 2; skd.position.y = 0.03; socket.add(skd);
    B.box(24, 0, -27.2, 6, 0.5, 0.3, railM, { sight: false, cam: false, navIgnore: true });
    const gBall = game.addBody({ kind: 'ball', mesh: ballMesh(0.45, '#ffd23f', { stripe: '#8b2cff' }), x: 25, y: 2.5, z: -15, r: 0.45, roll: 0.08, restitution: 0.4 });
    let c4 = { done: false, hint: false, watchT: 0 };

    // ---- hiding places
    [['locker', -32.1, 10, Math.PI / 2], ['locker', 32.1, -4, -Math.PI / 2], ['locker', 32.1, 17, -Math.PI / 2], ['locker', -32.1, -20, Math.PI / 2],
      ['box', -6, -20, 0], ['box', 8, -22, 0], ['box', -22, 14, 0], ['table', 3, 5, 0], ['table', -6, 12, Math.PI], ['box', 14, -6, 0]].forEach(([k, x, z, y]) => B.hideSpot(k, x, z, y));
    B.particles({ count: 120, area: 64, y0: 0.5, y1: 8, color: '#ff4fd8', size: 0.1, speed: 0.3 });

    // ---- fireworks for the ending
    const fw = [];
    const firework = (x, z) => {
      const n = 40, c = new THREE.Color().setHSL(Math.random(), 1, 0.6);
      const pos = new Float32Array(n * 3), vel = [];
      for (let i = 0; i < n; i++) { pos.set([x, 10, z], i * 3); const v = new THREE.Vector3().randomDirection().multiplyScalar(4 + Math.random() * 3); vel.push(v); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const pts = new THREE.Points(g, new THREE.PointsMaterial({ color: c, size: 0.5, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
      scene.add(pts); fw.push({ pts, vel, t: 0 }); game.audio.thud(0.15);
    };

    // ---- final run state
    const fin = { active: false, time: 60, won: false };
    const master = () => game.monsters[0];
    const startFinal = () => {
      fin.active = true; fin.time = 60;
      exitGate.open();
      const m = master(); m.forceChase = true; m.speeds.chase = 5.4; m.setState('chase');
      game.ui.notify(L(HINTS.finalRun), 'danger'); game.audio.growl();
      game.cameraCtl.shake = 0.6;
    };

    const steps = [
      { id: 'c1', obj: O.c1, target: { x: -25, y: 0, z: -6 } },
      { id: 'c2', obj: O.c2, target: { x: -12.6, y: 0, z: 2.2 } },
      { id: 'c3', obj: O.c3, target: { x: 25.5, y: 0, z: 6.2 } },
      { id: 'c4', obj: O.c4, target: { x: 17, y: 0, z: -12.8 } },
      { id: 'c5', obj: O.c5, target: { x: 0, y: 0, z: 30 } },
    ];

    return {
      mood: 'arena', intro: STORY.level4, introIcon: '🎪',
      spawn: { x: 0, z: -28, yaw: 0 },
      tokens: [[-30, 0, -30], [30, 0, -30], [26.5, 2.5, -13.5], [-30, 0, 16], [0, 0, -6], [19, 0, 1], [3, 0, 28]],
      monsters: [{ type: 'master', nameKey: 'monster.master', patrol: [[-8, -14], [8, -14], [11, -2], [6, 12], [-6, 12], [-11, -2]],
        speeds: { patrol: 2.3, chase: 5.0, search: 2.8 }, vision: { range: 15, fov: 120 }, hearing: 1.2, catchRadius: 1.4, radius: 1.0 }],
      steps,
      navRegion: (x, z) => z < 18.5,
      update(dt, t) {
        const p = game.player;
        updPlatforms(t, dt);
        // C1: pushing fails, pulling works
        if (!c1.done) {
          if (p.grab === block && p.grabBlocked && !c1.pushWarn) {
            const ax = game.engine.input.axis();
            if (ax.x !== 0 || ax.y !== 0) { c1.pushWarn = true; game.ui.notify(L(HINTS.pushFail), 'warn'); }
          }
          if (block.pos.x > -25.4 || Math.abs(block.pos.z + 6) > 1.7) {
            c1.done = true; game.ui.notify(L(HINTS.pullOk), 'ok'); game.journal.addObservation('pullBlock'); game.audio.success();
          }
        }
        // C2: crate stops on the plate?
        if (c2.running) {
          c2.t += dt;
          if (crate.speed() < 0.02 && c2.t > 0.4 && crate.pos.y > -0.1) {
            c2.running = false;
            const onPlate = crate.pos.z > 5.0 && crate.pos.z < 6.4;
            if (onPlate && !c2.done) {
              c2.done = true; c2.msg = SF.stopped; plate.setColor('#7cff6b'); game.journal.addObservation('surfaceTest');
              gainCrystal('#ffd23f');
              setTimeout(() => { game.closeStation(); game.experimentDone('c2', () => { game.missions.complete('c2'); game.setCheckpoint(-11.5, -1, 0); }); }, 1000);
            } else if (!onPlate) { c2.msg = null; game.audio.fail(); game.fx.fail(crate.pos.x, 0, crate.pos.z); }
            game.ui.refreshStationStatus();
          }
        }
        // C3
        if (c3.active) {
          c3.t += dt; d3.forEach(d => d.check(bigBall, dt));
          if (Math.hypot(bigBall.pos.x - 23, bigBall.pos.z - 13) < 0.8) {
            c3.active = false; c3.done = true; bigBall.frozen = true; bigBall.mesh.visible = false; gr.material.emissive.set('#5ff7ff');
            game.ui.notify(L(HINTS.ballGoal), 'ok'); gainCrystal('#21d4c4');
            game.experimentDone('c3', () => { game.missions.complete('c3'); game.setCheckpoint(14, 3, 0); });
          } else if ((c3.t > 2.5 && bigBall.speed() < 0.08) || c3.t > 14) {
            game.fx.fail(bigBall.pos.x, 0, bigBall.pos.z); c3.active = false; bigBall.reset(); bigBall.frozen = true; game.ui.notify(L(HINTS.ballMissed), 'warn'); game.audio.fail();
          }
        }
        // C4
        if (!c4.done) {
          if (!c4.hint && crystals >= 3 && p.pos.y > 2 && p.pos.x > 21.5) { c4.hint = true; game.ui.notify(L(HINTS.kickBall), 'info'); }
          gBall.kickLocked = crystals < 3;
          if (Math.hypot(gBall.pos.x - 24, gBall.pos.z + 25) < 0.8 && gBall.pos.y < 0.5) {
            c4.done = true; gBall.frozen = true; gBall.pos.set(24, 0.05, -25); gBall.sync(); sk.material.emissive.set('#7cff6b');
            game.ui.notify(L(HINTS.socket), 'ok'); gainCrystal('#7cff6b');
            game.experimentDone('c4', () => { game.missions.complete('c4'); game.setCheckpoint(16, -8, 0); startFinal(); });
          } else if (gBall.pos.y < 2.3 && !c4.done) {
            c4.watchT += dt;
            if ((c4.watchT > 2 && gBall.speed() < 0.1) || gBall.pos.y < -1 || c4.watchT > 8) {
              if (gBall.pos.x > 25.5) { game.ui.notify(L(HINTS.chuteWrong), 'warn'); game.fx.fail(gBall.pos.x, 0, gBall.pos.z); }
              gBall.reset(); c4.watchT = 0;
            }
          } else c4.watchT = 0;
        }
        // C5 timed escape
        if (fin.active && !fin.won) {
          fin.time -= dt; game.ui.setTimer(fin.time);
          if (fin.time <= 0) { fin.active = false; game.ui.setTimer(null); game.onTimeUp(master()); }
          if (p.pos.z > 29.6 && p.pos.y > -0.5) {
            fin.won = true; fin.active = false; game.ui.setTimer(null);
            game.missions.complete('c5');
            game.state = 'cinematic'; game.audio.setChase(false); game.audio.victory();
            for (let i = 0; i < 6; i++) setTimeout(() => firework(-12 + Math.random() * 24, 26 + Math.random() * 10), i * 450);
            const from = game.engine.camera.position.clone();
            game.cameraCtl.startCinematic({ from, to: new THREE.Vector3(0, 6, 14), lookFrom: new THREE.Vector3(p.pos.x, 1.5, p.pos.z), look: new THREE.Vector3(0, 4, 30), dur: 3, hold: 1.2,
              onDone: () => { game.state = 'playing'; game.completeLevel(); } });
          }
        }
        // fireworks
        for (let i = fw.length - 1; i >= 0; i--) {
          const f = fw[i]; f.t += dt; const a = f.pts.geometry.attributes.position;
          for (let k = 0; k < f.vel.length; k++) { f.vel[k].y -= 3 * dt; a.setXYZ(k, a.getX(k) + f.vel[k].x * dt, a.getY(k) + f.vel[k].y * dt, a.getZ(k) + f.vel[k].z * dt); }
          a.needsUpdate = true; f.pts.material.opacity = Math.max(0, 1 - f.t / 2);
          if (f.t > 2) { scene.remove(f.pts); fw.splice(i, 1); }
        }
        if (crystals < 4 && p.pos.z > 25 && !this._w) { this._w = true; game.ui.notify(L(HINTS.gateLocked), 'warn'); }
        if (p.pos.z < 17) this._w = false;
        game.ui.refreshStationStatus();
      },
      onRespawn() {
        if (fin.active || (c4.done && !fin.won)) {
          // restart the timed escape from the checkpoint
          setTimeout(() => startFinal(), 400);
        }
        if (!c4.done && gBall.pos.y < 1) gBall.reset();
      },
    };
  },
};
