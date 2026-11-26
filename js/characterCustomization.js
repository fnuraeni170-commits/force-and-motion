// Procedural 3D player character + the 3D character customization room.
import * as THREE from './lib/three.module.js';
import { t, onLangChange } from './localization.js';
import { load, save } from './storage.js';

export const PALETTE = {
  skin: ['#f8d9bf', '#eec19b', '#d9a07a', '#b87850', '#8d5a3b', '#5e3b26'],
  hair: ['#2b1b12', '#5a3a22', '#141414', '#c9853f', '#ecc576', '#9b3b2b', '#4a6cff', '#c35ad6'],
  outfit: ['#e8a33a', '#3a8fd9', '#e0484f', '#3fb36b', '#8b5cf6', '#f3f3f3', '#2a2d36', '#ff7aa8'],
  acc: ['#ffcc33', '#33d1ff', '#ff5577', '#66dd66', '#222222', '#ffffff'],
};
export const HAIRS = ['short', 'sidepart', 'spiky', 'curly', 'medium', 'long', 'ponytail', 'pigtails', 'bun'];
export const HAIRS_BY_GENDER = {
  boy: ['short', 'sidepart', 'spiky', 'curly', 'medium'],
  girl: ['long', 'ponytail', 'pigtails', 'bun', 'medium', 'curly', 'short'],
};
export const OUTFITS = ['explorer', 'hoodie', 'casual', 'sport'];
export const ACCS = ['glasses', 'backpack', 'cap', 'flashlight'];

export function defaultConfig() {
  return { gender: 'girl', skin: PALETTE.skin[1], hair: 'ponytail', hairColor: PALETTE.hair[1], outfit: 'explorer',
    outfitColor: PALETTE.outfit[0], acc: { glasses: false, backpack: true, cap: false, flashlight: true }, accColor: PALETTE.acc[0] };
}
export function loadConfig() {
  const c = load('char', null);
  if (!c || typeof c !== 'object') return defaultConfig();
  return Object.assign(defaultConfig(), c, { acc: Object.assign(defaultConfig().acc, c.acc || {}) });
}
export function saveConfig(c) { save('char', c); }
export function hasSavedConfig() { return !!load('char', null); }

function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
export function randomConfig() {
  const gender = pick(['boy', 'girl']);
  return { gender, skin: pick(PALETTE.skin), hair: pick(HAIRS_BY_GENDER[gender]), hairColor: pick(PALETTE.hair),
    outfit: pick(OUTFITS), outfitColor: pick(PALETTE.outfit),
    acc: { glasses: Math.random() < 0.4, backpack: Math.random() < 0.6, cap: Math.random() < 0.3, flashlight: Math.random() < 0.7 },
    accColor: pick(PALETTE.acc) };
}

const mat = (color, rough = 0.7, extra = {}) => new THREE.MeshStandardMaterial(Object.assign({ color, roughness: rough, metalness: 0 }, extra));
function shade(hex, f) { const c = new THREE.Color(hex); c.multiplyScalar(f); return c; }

export class Character {
  constructor(cfg) {
    this.root = new THREE.Group();
    this.root.name = 'player';
    this.phase = 0; this.blinkT = 2; this.time = 0;
    this.build(cfg);
  }

  build(cfg) {
    this.cfg = JSON.parse(JSON.stringify(cfg));
    if (!HAIRS_BY_GENDER[cfg.gender] || !HAIRS_BY_GENDER[cfg.gender].includes(cfg.hair)) { this.cfg.hair = cfg.hair = HAIRS_BY_GENDER[cfg.gender === 'boy' ? 'boy' : 'girl'][0]; }
    // dispose and remove the previous model completely (no leftover hair meshes)
    this.root.traverse(o => { if (o.isMesh) { o.geometry.dispose(); (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => m.dispose()); } });
    while (this.root.children.length) this.root.remove(this.root.children[0]);
    this.tail = null; this.tails = null; this.hair = null;
    const R = this.root;
    const skin = mat(cfg.skin, 0.6);
    const hairM = mat(cfg.hairColor, 0.55);
    const top = mat(cfg.outfitColor, 0.75);
    const accM = mat(cfg.accColor, 0.4, { metalness: 0.2 });
    const dark = mat('#222831', 0.6);
    const white = mat('#ffffff', 0.4);
    const o = cfg.outfit;
    const pantsColor = { explorer: '#8a7650', hoodie: '#2d3142', casual: '#3b5b9a', sport: cfg.outfitColor }[o];
    const pants = mat(o === 'sport' ? shade(cfg.outfitColor, 0.7) : pantsColor, 0.8);
    const shorts = o === 'sport' || (o === 'casual' && cfg.gender === 'girl');

    const body = new THREE.Group(); R.add(body); this.body = body;
    const cast = m => { m.castShadow = true; return m; };

    // Legs
    this.legs = [];
    for (const s of [-1, 1]) {
      const pivot = new THREE.Group(); pivot.position.set(0.11 * s, 0.6, 0); body.add(pivot);
      if (shorts) {
        const up = cast(new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.085, 0.24, 10), pants)); up.position.y = -0.12; pivot.add(up);
        const low = cast(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.065, 0.3, 10), skin)); low.position.y = -0.38; pivot.add(low);
        const sock = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.072, 0.08, 10), white); sock.position.y = -0.5; pivot.add(sock);
      } else {
        const leg = cast(new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.08, 0.54, 10), pants)); leg.position.y = -0.27; pivot.add(leg);
      }
      const shoe = cast(new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.1, 0.28), o === 'sport' ? white : dark));
      shoe.position.set(0, -0.56, 0.04); pivot.add(shoe);
      const sole = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.03, 0.29), mat(o === 'sport' ? cfg.outfitColor : '#5a4632')); sole.position.set(0, -0.6, 0.04); pivot.add(sole);
      this.legs.push(pivot);
    }
    // Hips / skirt
    if (o === 'casual' && cfg.gender === 'girl') {
      const skirt = cast(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.32, 0.26, 14), mat(shade(cfg.outfitColor, 0.75)))); skirt.position.y = 0.6; body.add(skirt);
    } else {
      const hips = cast(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.16, 12), pants)); hips.position.y = 0.64; body.add(hips);
    }
    // Torso
    const torso = cast(new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.26, 6, 14), top));
    torso.position.y = 0.92; torso.scale.set(1, 1, 0.85); body.add(torso); this.torso = torso;

    if (o === 'explorer') {
      const vestM = mat('#5c4a2e', 0.8);
      for (const s of [-1, 1]) {
        const v = cast(new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.4, 0.05), vestM)); v.position.set(0.11 * s, 0.95, 0.18); body.add(v);
        const p = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.08, 0.03), mat('#7a6342')); p.position.set(0.11 * s, 0.86, 0.21); body.add(p);
      }
      const belt = new THREE.Mesh(new THREE.TorusGeometry(0.205, 0.03, 6, 20), mat('#3b2a1a')); belt.rotation.x = Math.PI / 2; belt.position.y = 0.7; belt.scale.set(1, 0.85, 1); body.add(belt);
      const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.05, 0.02), mat('#d9b44a', 0.3, { metalness: 0.7 })); buckle.position.set(0, 0.7, 0.18); body.add(buckle);
    } else if (o === 'hoodie') {
      const hood = cast(new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.6), top)); hood.position.set(0, 1.2, -0.2); hood.rotation.x = -1.9; hood.scale.set(1.15, 0.75, 0.9); body.add(hood);
      const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.1, 0.03), mat(shade(cfg.outfitColor, 0.8))); pocket.position.set(0, 0.8, 0.19); body.add(pocket);
      for (const s of [-1, 1]) { const st = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.16), white); st.position.set(0.05 * s, 1.12, 0.2); body.add(st); }
    } else if (o === 'sport') {
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.06, 0.4), white); stripe.position.set(0, 1.0, 0); body.add(stripe);
      const num = new THREE.Mesh(new THREE.CircleGeometry(0.07, 16), white); num.position.set(0, 0.86, 0.195); body.add(num);
    } else {
      const star = new THREE.Mesh(new THREE.CircleGeometry(0.06, 5), mat('#ffe066', 0.5, { emissive: '#443300' })); star.position.set(0.07, 1.0, 0.195); body.add(star);
    }

    // Arms
    this.arms = [];
    const shortSleeve = o === 'casual' || o === 'sport';
    for (const s of [-1, 1]) {
      const pivot = new THREE.Group(); pivot.position.set(0.3 * s, 1.18, 0); body.add(pivot);
      const up = cast(new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.16, 4, 8), top)); up.position.y = -0.12; pivot.add(up);
      const fore = cast(new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.16, 4, 8), shortSleeve ? skin : top)); fore.position.y = -0.32; pivot.add(fore);
      const hand = cast(new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), skin)); hand.position.y = -0.47; pivot.add(hand);
      if (o === 'sport') { const band = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.05, 10), white); band.position.y = -0.38; pivot.add(band); }
      this.arms.push(pivot);
    }
    // Head
    const head = new THREE.Group(); head.position.y = 1.5; body.add(head); this.head = head;
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.12, 8), skin); neck.position.y = -0.2; head.add(neck);
    const skull = cast(new THREE.Mesh(new THREE.SphereGeometry(0.3, 24, 18), skin)); skull.scale.set(1, 0.95, 0.95); head.add(skull);
    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), skin); ear.position.set(0.29 * s, 0, 0); head.add(ear);
    }
    this.eyes = [];
    for (const s of [-1, 1]) {
      const eye = new THREE.Group(); eye.position.set(0.105 * s, 0.03, 0.245); head.add(eye);
      const w = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 10), white); w.scale.z = 0.6; eye.add(w);
      const p = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 8), mat('#1d1a2b', 0.2)); p.position.z = 0.03; eye.add(p);
      const g = new THREE.Mesh(new THREE.SphereGeometry(0.014, 6, 6), mat('#ffffff', 0.1, { emissive: '#ffffff', emissiveIntensity: 0.6 })); g.position.set(0.015, 0.018, 0.06); eye.add(g);
      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.018, 0.02), mat(cfg.hairColor)); brow.position.set(0, 0.095, 0.03); brow.rotation.z = -0.15 * s; eye.add(brow);
      if (cfg.gender === 'girl') {
        const lash = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.012, 0.012), dark); lash.position.set(0.055 * s, 0.05, 0.03); lash.rotation.z = 0.6 * s; eye.add(lash);
      }
      const cheek = new THREE.Mesh(new THREE.CircleGeometry(0.04, 12), mat('#ff8fa3', 0.8, { transparent: true, opacity: 0.55 }));
      cheek.position.set(0.17 * s, -0.07, 0.235); cheek.rotation.y = 0.5 * s; head.add(cheek);
      this.eyes.push(eye);
    }
    const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.014, 6, 12, Math.PI), mat('#8a2f3a')); mouth.position.set(0, -0.1, 0.26); mouth.rotation.z = Math.PI; head.add(mouth);
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), mat(shade(cfg.skin, 0.92))); nose.position.set(0, -0.03, 0.285); head.add(nose);

    // Hair — built as shells that hug the scalp (head-local space: skull r=0.3 at origin,
    // eyes y=0.03, brows y≈0.13, mouth y=-0.1, chin y≈-0.29, face front z≈0.285).
    // Rules: nothing in front of the ears (z > -0.04) may go below the brow line,
    // and back/side hair always stays behind the ear plane so it can never cover the jaw or chin.
    const hair = new THREE.Group(); hair.name = 'hair'; head.add(hair);
    this.hair = hair;
    const h = cfg.hair;
    const R0 = 0.322;
    const addHair = (geo, x, y, z, opts = {}) => {
      const m = cast(new THREE.Mesh(geo, hairM));
      m.position.set(x, y, z);
      if (opts.rx) m.rotation.x = opts.rx; if (opts.ry) m.rotation.y = opts.ry; if (opts.rz) m.rotation.z = opts.rz;
      if (opts.s) m.scale.set(opts.s[0], opts.s[1], opts.s[2]);
      hair.add(m); return m;
    };
    // scalp cap: front hairline lifted above the eyebrows, ears left uncovered
    const scalp = () => addHair(new THREE.SphereGeometry(R0, 28, 14, 0, Math.PI * 2, 0, 1.25), 0, 0.005, -0.005, { rx: -0.3 });
    // back of the head (nape): only the rear half, starting behind the ears
    const nape = (thetaEnd, flare = 1) => addHair(new THREE.SphereGeometry(R0 + 0.004, 24, 12, Math.PI + 0.32, Math.PI - 0.64, 1.15, thetaEnd - 1.15), 0, 0, -0.01, { s: [flare, 1, flare] });
    const bangs = (sx = 1.25, side = 0) => addHair(new THREE.SphereGeometry(0.2, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), side, 0.165, 0.19, { s: [sx, 0.42, 0.62], rz: side ? -side * 2 : 0 });
    const strand = (x, y, z, len, r = 0.065, rz = 0, rx = 0) => addHair(new THREE.CapsuleGeometry(r, len, 4, 10), x, y, z, { rz, rx });
    // deterministic pseudo-random so curls look the same in the preview and in the game
    let seed = 7;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

    if (h === 'short') {
      scalp(); nape(1.78); bangs(1.15);
    } else if (h === 'sidepart') {
      scalp(); nape(1.8);
      addHair(new THREE.SphereGeometry(0.2, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), 0.05, 0.19, 0.17, { s: [1.35, 0.5, 0.75], rz: -0.25 });
      addHair(new THREE.SphereGeometry(0.12, 12, 8), -0.1, 0.27, 0.1, { s: [1.2, 0.6, 1] }); // little quiff
    } else if (h === 'spiky') {
      scalp(); nape(1.75);
      for (let i = 0; i < 11; i++) {
        const a = (i / 11) * Math.PI * 2;
        const ring = i % 2 ? 0.16 : 0.12;
        const sp = addHair(new THREE.ConeGeometry(0.075, 0.2, 6), Math.sin(a) * ring, 0.27, Math.cos(a) * ring * 0.9 - 0.04);
        sp.rotation.set(Math.cos(a) * 0.75, 0, -Math.sin(a) * 0.75);
      }
      addHair(new THREE.ConeGeometry(0.09, 0.24, 6), 0, 0.36, -0.02);
      // short fringe spikes pointing up/forward, kept above the brows
      for (const x of [-0.09, 0, 0.09]) addHair(new THREE.ConeGeometry(0.05, 0.13, 5), x, 0.25, 0.2, { rx: 0.9 });
    } else if (h === 'curly') {
      // curls placed on the scalp surface only (never on the lower face)
      for (let i = 0; i < 70 && hair.children.length < 34; i++) {
        const th = rnd() * 1.95, ph = rnd() * Math.PI * 2;
        const x = Math.sin(th) * Math.cos(ph) * 0.31, y = Math.cos(th) * 0.31, z = Math.sin(th) * Math.sin(ph) * 0.31;
        if (z > -0.14 && y < 0.17) continue;           // in front of / near the ears and below the brows → no (curl radius margin)
        if (y < -0.16) continue;                        // not lower than the nape
        if (z > -0.04 && Math.abs(x) > 0.2 && y < 0.2) continue; // keep the temples & ears free
        addHair(new THREE.SphereGeometry(0.08 + rnd() * 0.025, 9, 7), x * 1.04, y * 1.04 + 0.01, z * 1.04);
      }
      addHair(new THREE.SphereGeometry(R0 - 0.01, 20, 10, 0, Math.PI * 2, 0, 1.2), 0, 0.01, -0.01, { rx: -0.3 }); // fills gaps
    } else if (h === 'medium') {
      scalp(); nape(2.15, 1.04); bangs(1.3);
      for (const s of [-1, 1]) strand(0.28 * s, -0.04, -0.12, 0.16, 0.07);
    } else if (h === 'long') {
      scalp(); nape(2.2, 1.05); bangs(1.3);
      const drape = addHair(new THREE.CapsuleGeometry(0.19, 0.4, 4, 12), 0, -0.33, -0.21, { s: [1.05, 1, 0.42] });
      drape.name = 'drape';
      for (const s of [-1, 1]) strand(0.27 * s, -0.22, -0.13, 0.34, 0.07, s * 0.05);
    } else if (h === 'ponytail') {
      scalp(); nape(1.85); bangs(1.25);
      const tie = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.018, 6, 12), accM); tie.position.set(0, 0.1, -0.33); hair.add(tie);
      const tailPivot = new THREE.Group(); tailPivot.position.set(0, 0.1, -0.36); hair.add(tailPivot);
      const tail = cast(new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.32, 4, 10), hairM)); tail.position.set(0, -0.2, -0.06); tail.rotation.x = 0.3; tailPivot.add(tail);
      this.tail = tailPivot;
    } else if (h === 'pigtails') {
      scalp(); nape(1.85); bangs(1.25);
      this.tails = [];
      for (const s of [-1, 1]) {
        const piv = new THREE.Group(); piv.position.set(0.23 * s, 0.08, -0.2); hair.add(piv);
        const tie = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.016, 6, 12), accM); tie.rotation.y = Math.PI / 2; piv.add(tie);
        const t2 = cast(new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.24, 4, 10), hairM)); t2.position.set(0.07 * s, -0.17, -0.02); t2.rotation.z = 0.35 * s; piv.add(t2);
        this.tails.push(piv);
      }
    } else if (h === 'bun') {
      scalp(); nape(1.8); bangs(1.2);
      addHair(new THREE.SphereGeometry(0.13, 14, 10), 0, 0.31, -0.13);
      const tie = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.018, 6, 16), accM); tie.position.set(0, 0.24, -0.11); tie.rotation.x = Math.PI / 2 - 0.5; hair.add(tie);
    }

    // Accessories
    if (cfg.acc.glasses) {
      for (const s of [-1, 1]) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.013, 6, 18), accM); ring.position.set(0.105 * s, 0.03, 0.3); head.add(ring);
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.012, 0.25), accM); arm.position.set(0.19 * s, 0.04, 0.17); head.add(arm);
      }
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.012, 0.012), accM); bridge.position.set(0, 0.04, 0.3); head.add(bridge);
    }
    if (cfg.acc.cap) {
      const capM = new THREE.Mesh(new THREE.SphereGeometry(0.338, 20, 10, 0, Math.PI * 2, 0, 1.3), accM); capM.position.y = 0.04; capM.rotation.x = -0.28; head.add(capM);
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.23, 0.035, 20, 1, false, -Math.PI / 2, Math.PI), accM); brim.position.set(0, 0.17, 0.25); brim.rotation.x = -0.12; brim.scale.z = 1.3; head.add(brim);
      const btn = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 6), white); btn.position.y = 0.4; head.add(btn);
    }
    if (cfg.acc.backpack) {
      const bp = cast(new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.42, 0.18), accM)); bp.position.set(0, 0.95, -0.27); body.add(bp);
      const flap = new THREE.Mesh(new THREE.BoxGeometry(0.37, 0.14, 0.19), mat(shade(cfg.accColor, 0.75))); flap.position.set(0, 1.11, -0.27); body.add(flap);
      const pk = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.05), mat(shade(cfg.accColor, 0.85))); pk.position.set(0, 0.84, -0.37); body.add(pk);
      for (const s of [-1, 1]) { const st = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.45, 0.03), dark); st.position.set(0.13 * s, 0.98, 0.19); body.add(st); }
    }
    // flashlight (in right hand) — tip used as spotlight origin
    this.flashTip = new THREE.Object3D();
    if (cfg.acc.flashlight) {
      const fl = new THREE.Group(); fl.position.set(0, -0.5, 0.05); this.arms[0].add(fl);
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.03, 0.26, 10), accM); tube.rotation.x = Math.PI / 2; tube.position.z = 0.08; fl.add(tube);
      const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.04, 0.05, 12), mat('#ffffcc', 0.2, { emissive: '#fff3b0', emissiveIntensity: 1 })); lens.rotation.x = Math.PI / 2; lens.position.z = 0.22; fl.add(lens);
      this.flashTip.position.z = 0.26; fl.add(this.flashTip);
      this.hasFlashlight = true;
    } else {
      this.flashTip.position.set(0, 1.2, 0.3); body.add(this.flashTip);
      // small headlamp
      const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.04, 10), mat('#ffffcc', 0.2, { emissive: '#fff3b0', emissiveIntensity: 0.8 }));
      lamp.rotation.x = Math.PI / 2; lamp.position.set(0, 0.2, 0.29); head.add(lamp);
      const strap = new THREE.Mesh(new THREE.TorusGeometry(0.305, 0.015, 6, 24), dark); strap.rotation.x = Math.PI / 2 - 0.2; strap.position.y = 0.17; head.add(strap);
      this.hasFlashlight = false;
    }
  }

  animate(dt, o = {}) {
    const speed = o.speed || 0, onGround = o.onGround !== false;
    this.time += dt;
    const amp = Math.min(1, speed / 4.5) * (o.running ? 0.95 : 0.7);
    this.phase += dt * (3 + speed * 2.1);
    const sw = Math.sin(this.phase) * amp;
    const k = Math.min(1, dt * 12);
    const lerp = (obj, target) => { obj.rotation.x += (target - obj.rotation.x) * k; };
    if (!onGround) {
      lerp(this.legs[0], -0.6); lerp(this.legs[1], 0.35);
      lerp(this.arms[0], -2.4); lerp(this.arms[1], -2.4);
    } else if (o.grab) {
      lerp(this.legs[0], sw * 0.6); lerp(this.legs[1], -sw * 0.6);
      lerp(this.arms[0], -1.45); lerp(this.arms[1], -1.45);
    } else {
      lerp(this.legs[0], sw); lerp(this.legs[1], -sw);
      const flash = this.hasFlashlight && o.flashOn !== false ? -0.9 : 0;
      lerp(this.arms[0], flash ? flash - sw * 0.15 : -sw * 0.9);
      lerp(this.arms[1], sw * 0.9);
    }
    this.arms[0].rotation.z = 0.12; this.arms[1].rotation.z = -0.12;
    // landing squash & stretch
    if (onGround && this.wasAir) this.squash = 0.22;
    this.wasAir = !onGround;
    this.squash = Math.max(0, (this.squash || 0) - dt * 1.4);
    const sq = this.squash * Math.sin(this.squash / 0.22 * Math.PI);
    this.body.scale.set(1 + sq * 0.6, 1 - sq, 1 + sq * 0.6);
    const bob = onGround ? Math.abs(Math.sin(this.phase)) * 0.06 * amp : 0;
    const breathe = Math.sin(this.time * 2) * 0.012;
    this.body.position.y = bob + breathe * (speed < 0.2 ? 1 : 0);
    this.body.rotation.x = o.running ? 0.12 : o.grab ? 0.15 : 0;
    this.head.rotation.y = speed < 0.2 ? Math.sin(this.time * 0.7) * 0.25 : 0;
    if (this.tail) this.tail.rotation.x = Math.sin(this.phase) * 0.18 * amp + (onGround ? 0 : -0.3);
    if (this.tails) this.tails.forEach((p, i) => { p.rotation.z = Math.sin(this.phase + i) * 0.15 * amp; });
    // blink
    this.blinkT -= dt;
    const s = this.blinkT < 0.12 ? 0.15 : 1;
    if (this.blinkT < 0) this.blinkT = 2 + Math.random() * 3;
    this.eyes.forEach(e => { e.scale.y = s; });
  }
}

// ---------------------------------------------------------------------------
export class CustomizationRoom {
  constructor(engine, audio) {
    this.engine = engine; this.audio = audio;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#120b24');
    scene.fog = new THREE.Fog('#120b24', 8, 22);
    this.scene = scene;
    scene.add(new THREE.HemisphereLight('#8a7cff', '#1a0f2e', 0.9));
    const key = new THREE.SpotLight('#ffe2b8', 60, 14, 0.6, 0.5, 1.5); key.position.set(2.5, 5, 4); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0006; key.shadow.normalBias = 0.02; scene.add(key);
    const fill = new THREE.DirectionalLight('#ffe9d6', 0.9); fill.position.set(-1, 2, 5); scene.add(fill); // soft face fill light
    const rim = new THREE.SpotLight('#43e0ff', 40, 12, 0.7, 0.6, 1.5); rim.position.set(-3, 3, -3); scene.add(rim);
    const rim2 = new THREE.PointLight('#ff4fd8', 6, 8); rim2.position.set(3, 1.5, -2); scene.add(rim2);
    // podium
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.45, 0.3, 40), new THREE.MeshStandardMaterial({ color: '#2a1f4a', roughness: 0.4, metalness: 0.3 }));
    pod.position.y = -0.15; pod.receiveShadow = true; scene.add(pod);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.33, 0.03, 8, 64), new THREE.MeshStandardMaterial({ color: '#43e0ff', emissive: '#43e0ff', emissiveIntensity: 2 }));
    ring.rotation.x = Math.PI / 2; ring.position.y = 0.01; scene.add(ring); this.ring = ring;
    const floor = new THREE.Mesh(new THREE.CircleGeometry(20, 48), new THREE.MeshStandardMaterial({ color: '#160f2b', roughness: 0.9 }));
    floor.rotation.x = -Math.PI / 2; floor.position.y = -0.3; floor.receiveShadow = true; scene.add(floor);
    // spooky arches & floating motes
    const archM = new THREE.MeshStandardMaterial({ color: '#2c2350', roughness: 0.8 });
    for (let i = 0; i < 7; i++) {
      const a = Math.PI * 0.6 + (i / 6) * Math.PI * 0.8;
      const arch = new THREE.Mesh(new THREE.TorusGeometry(1.4, 0.15, 8, 20, Math.PI), archM);
      arch.position.set(Math.cos(a) * 7, -0.3, Math.sin(a) * 7 - 1); arch.lookAt(0, -0.3, 0); scene.add(arch);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), new THREE.MeshStandardMaterial({ color: '#ffb347', emissive: '#ffb347', emissiveIntensity: 3 }));
      bulb.position.copy(arch.position).add(new THREE.Vector3(0, 1.4, 0)); scene.add(bulb);
    }
    const g = new THREE.BufferGeometry(); const pts = [];
    for (let i = 0; i < 150; i++) pts.push((Math.random() - 0.5) * 16, Math.random() * 6, (Math.random() - 0.5) * 16 - 2);
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    this.motes = new THREE.Points(g, new THREE.PointsMaterial({ color: '#b9a8ff', size: 0.05, transparent: true, opacity: 0.8 }));
    scene.add(this.motes);
    this.camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
    this.yaw = 0.4; this.spin = 0;
    this.cfg = loadConfig();
    this.character = new Character(this.cfg);
    this.character.root.traverse(o => { if (o.isMesh) o.castShadow = true; });
    scene.add(this.character.root);
    this.panel = document.getElementById('customPanel');
    this.tab = 'body';
    onLangChange(() => { if (this.active) this.renderPanel(); });
  }

  open(onDone) {
    this.active = true; this.onDone = onDone;
    this.cfg = loadConfig();
    this.character.build(this.cfg);
    this.renderPanel();
    document.getElementById('customScreen').classList.remove('hidden');
  }
  close() {
    this.active = false;
    document.getElementById('customScreen').classList.add('hidden');
  }

  setCfg(fn) {
    fn(this.cfg); this.character.build(this.cfg); saveConfig(this.cfg); this.spin = 0.6;
    this.audio.click(); this.renderPanel();
  }

  renderPanel() {
    const c = this.cfg;
    const tabs = ['body', 'hair', 'outfit', 'acc'];
    const sw = (key, list, cur) => `<div class="swatches">${list.map(col => `<button class="swatch ${col === cur ? 'sel' : ''}" style="background:${col}" data-k="${key}" data-v="${col}" aria-label="${col}"></button>`).join('')}</div>`;
    const chips = (key, list, cur, prefix) => `<div class="chips">${list.map(v => `<button class="chip ${v === cur ? 'sel' : ''}" data-k="${key}" data-v="${v}">${t(prefix + v)}</button>`).join('')}</div>`;
    let body = '';
    if (this.tab === 'body') {
      body = `<h4>${t('custom.character')}</h4><div class="chips"><button class="chip big ${c.gender === 'boy' ? 'sel' : ''}" data-k="gender" data-v="boy">👦 ${t('custom.boy')}</button><button class="chip big ${c.gender === 'girl' ? 'sel' : ''}" data-k="gender" data-v="girl">👧 ${t('custom.girl')}</button></div>
        <h4>${t('custom.skin')}</h4>${sw('skin', PALETTE.skin, c.skin)}`;
    } else if (this.tab === 'hair') {
      body = `<h4>${t('custom.hair')}</h4>${chips('hair', HAIRS_BY_GENDER[c.gender], c.hair, 'hair.')}<h4>${t('custom.hairColor')}</h4>${sw('hairColor', PALETTE.hair, c.hairColor)}`;
    } else if (this.tab === 'outfit') {
      body = `<h4>${t('custom.outfit')}</h4>${chips('outfit', OUTFITS, c.outfit, 'outfit.')}<h4>${t('custom.outfitColor')}</h4>${sw('outfitColor', PALETTE.outfit, c.outfitColor)}`;
    } else {
      body = `<h4>${t('custom.accessories')}</h4><div class="chips">${ACCS.map(a => `<button class="chip toggle ${c.acc[a] ? 'sel' : ''}" data-k="acc" data-v="${a}">${c.acc[a] ? '✔ ' : ''}${t('acc.' + a)}</button>`).join('')}</div><h4>${t('custom.accColor')}</h4>${sw('accColor', PALETTE.acc, c.accColor)}`;
    }
    this.panel.innerHTML = `
      <h2>${t('custom.title')}</h2>
      <div class="tabs">${tabs.map(tb => `<button class="tab ${tb === this.tab ? 'sel' : ''}" data-tab="${tb}">${t('tab.' + tb)}</button>`).join('')}</div>
      <div class="tabBody">${body}</div>
      <div class="customFoot"><button class="btn ghost" id="cRandom">🎲 ${t('custom.random')}</button><button class="btn primary" id="cDone">${t('custom.done')}</button></div>
      <p class="hint">↻ ${t('custom.rotate')}</p>`;
    this.panel.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { this.tab = b.dataset.tab; this.audio.click(); this.renderPanel(); });
    this.panel.querySelectorAll('[data-k]').forEach(b => b.onclick = () => {
      const k = b.dataset.k, v = b.dataset.v;
      this.setCfg(cfg => {
        if (k === 'acc') cfg.acc[v] = !cfg.acc[v];
        else cfg[k] = v;
        if (k === 'gender' && !HAIRS_BY_GENDER[v].includes(cfg.hair)) cfg.hair = HAIRS_BY_GENDER[v][0];
      });
    });
    this.panel.querySelector('#cRandom').onclick = () => this.setCfg(cfg => Object.assign(cfg, randomConfig()));
    this.panel.querySelector('#cDone').onclick = () => { saveConfig(this.cfg); this.audio.success(); this.close(); if (this.onDone) this.onDone(this.cfg); };
  }

  update(dt, time) {
    const look = this.engine.input.consumeLook();
    this.yaw += look.x * 0.01;
    if (!this.engine.input.mouseDown && this.engine.input.lookTouchId === null) this.yaw += dt * 0.25;
    this.spin = Math.max(0, this.spin - dt);
    this.character.root.rotation.y = this.yaw + Math.sin(this.spin * 10) * this.spin * 0.6;
    this.character.root.position.y = Math.max(0, Math.sin(this.spin * 8)) * this.spin * 0.25;
    this.character.animate(dt, { speed: 0 });
    this.ring.material.emissiveIntensity = 1.5 + Math.sin(time * 3) * 0.5;
    this.motes.rotation.y += dt * 0.03;
    const wide = window.innerWidth > window.innerHeight;
    this.camera.aspect = window.innerWidth / window.innerHeight;
    const close = this.tab === 'hair' || this.tab === 'acc';
    const wantPos = close ? new THREE.Vector3(wide ? 0.55 : 0, 1.6, wide ? 2.4 : 3.2) : new THREE.Vector3(wide ? 1.1 : 0, 1.35, wide ? 5.0 : 6.2);
    const wantLook = close ? new THREE.Vector3(wide ? 0.45 : 0, wide ? 1.4 : 1.15, 0) : new THREE.Vector3(wide ? 0.9 : 0, wide ? 0.95 : 0.55, 0);
    const k = Math.min(1, dt * 5);
    if (!this.camLook) { this.camLook = wantLook.clone(); this.camera.position.copy(wantPos); }
    this.camera.position.lerp(wantPos, k); this.camLook.lerp(wantLook, k);
    this.camera.lookAt(this.camLook);
    this.camera.updateProjectionMatrix();
    this.engine.renderer.render(this.scene, this.camera);
  }
}
