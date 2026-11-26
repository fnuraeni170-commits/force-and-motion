// Animated 3D background for the language & main menu: the gates of Motion Park at night.
import * as THREE from './lib/three.module.js';
import { MONSTER_BUILDERS } from './monsterAI.js';

export class MenuScene {
  constructor(game) {
    this.game = game;
    const s = new THREE.Scene(); this.scene = s;
    s.fog = new THREE.Fog('#1b1233', 15, 70);
    s.background = new THREE.Color('#130c26');
    this.camera = new THREE.PerspectiveCamera(55, 1, 0.1, 300);
    s.add(new THREE.HemisphereLight('#7a70c0', '#1a1030', 0.8));
    const moon = new THREE.DirectionalLight('#b0c0ff', 1); moon.position.set(-10, 20, -15); s.add(moon);
    // sky gradient
    const cv = document.createElement('canvas'); cv.width = 2; cv.height = 256; const x = cv.getContext('2d');
    const gr = x.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#04020c'); gr.addColorStop(0.7, '#2e1a5a'); gr.addColorStop(1, '#5a2a6a');
    x.fillStyle = gr; x.fillRect(0, 0, 2, 256);
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    s.add(new THREE.Mesh(new THREE.SphereGeometry(150, 24, 12), new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false })));
    const pts = []; for (let i = 0; i < 500; i++) { const a = Math.random() * Math.PI * 2, b = Math.random() * 1.2 + 0.2; pts.push(Math.cos(a) * Math.cos(b) * 140, Math.sin(b) * 140, Math.sin(a) * Math.cos(b) * 140); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    s.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: '#fff', size: 0.7, fog: false })));
    const moonM = new THREE.Mesh(new THREE.SphereGeometry(6, 20, 14), new THREE.MeshBasicMaterial({ color: '#f6f1d5', fog: false })); moonM.position.set(-40, 45, -100); s.add(moonM);

    const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshStandardMaterial({ color: '#1e2a22', roughness: 1 }));
    ground.rotation.x = -Math.PI / 2; s.add(ground);
    const path = new THREE.Mesh(new THREE.PlaneGeometry(5, 60), new THREE.MeshStandardMaterial({ color: '#3a3346', roughness: 0.9 }));
    path.rotation.x = -Math.PI / 2; path.position.set(0, 0.01, -10); s.add(path);

    // gate + neon
    const metal = new THREE.MeshStandardMaterial({ color: '#2d2440', metalness: 0.6, roughness: 0.4 });
    for (const sx of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(1, 7, 1), metal); p.position.set(sx * 4, 3.5, 0); s.add(p); }
    const arch = new THREE.Mesh(new THREE.TorusGeometry(4, 0.3, 8, 30, Math.PI), metal); arch.position.y = 7; s.add(arch);
    const sc = document.createElement('canvas'); sc.width = 1024; sc.height = 256; const c = sc.getContext('2d');
    c.font = 'bold 150px "Trebuchet MS", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.shadowColor = '#ff4fd8'; c.shadowBlur = 30; c.fillStyle = '#ff4fd8'; c.fillText('MOTION PARK', 512, 135); c.shadowBlur = 8; c.fillStyle = '#fff'; c.fillText('MOTION PARK', 512, 135);
    const st = new THREE.CanvasTexture(sc); st.colorSpace = THREE.SRGBColorSpace;
    this.sign = new THREE.Mesh(new THREE.PlaneGeometry(8, 2), new THREE.MeshBasicMaterial({ map: st, transparent: true, toneMapped: false }));
    this.sign.position.set(0, 8.6, 0.3); s.add(this.sign);
    this.bulbs = [];
    for (let i = 0; i < 18; i++) {
      const a = i / 17 * Math.PI; const b = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 6), new THREE.MeshStandardMaterial({ color: '#ffb347', emissive: '#ffb347', emissiveIntensity: 2 }));
      b.position.set(Math.cos(a) * 4, 7 + Math.sin(a) * 4, 0.35); s.add(b); this.bulbs.push(b);
    }
    const pl = new THREE.PointLight('#ff4fd8', 20, 18, 1.5); pl.position.set(0, 8, 3); s.add(pl);
    const pl2 = new THREE.PointLight('#5ff7ff', 10, 25, 1.5); pl2.position.set(-12, 6, -12); s.add(pl2);

    // ferris wheel
    this.wheel = new THREE.Group(); this.wheel.position.set(-14, 11, -18); s.add(this.wheel);
    const wm = new THREE.MeshStandardMaterial({ color: '#4b3b6b', metalness: 0.5, roughness: 0.5 });
    this.wheel.add(new THREE.Mesh(new THREE.TorusGeometry(9, 0.2, 6, 40), wm));
    this.cabins = [];
    for (let i = 0; i < 10; i++) {
      const a = i / 10 * Math.PI * 2;
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.15, 9, 0.15), wm); spoke.rotation.z = a; spoke.position.set(Math.sin(-a) * 4.5, Math.cos(a) * 4.5, 0); this.wheel.add(spoke);
      const cab = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.2, 1.2), new THREE.MeshStandardMaterial({ color: ['#ff4fd8', '#5ff7ff', '#ffd23f'][i % 3], emissive: ['#ff4fd8', '#5ff7ff', '#ffd23f'][i % 3], emissiveIntensity: 0.4 }));
      cab.userData.a = a; this.wheel.add(cab); this.cabins.push(cab);
    }
    for (const sx of [-1, 1]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.4, 13, 0.4), wm); leg.position.set(-14 + sx * 3, 5, -18); leg.rotation.z = sx * 0.25; s.add(leg); }

    // trees
    const tm = new THREE.MeshStandardMaterial({ color: '#16281d', roughness: 1 });
    for (let i = 0; i < 40; i++) {
      const x0 = (Math.random() < 0.5 ? -1 : 1) * (6 + Math.random() * 30), z0 = -5 - Math.random() * 40;
      const tr = new THREE.Mesh(new THREE.ConeGeometry(1.5 + Math.random(), 5 + Math.random() * 3, 7), tm); tr.position.set(x0, 3, z0); s.add(tr);
    }
    // peeking monster behind the gate
    const m = MONSTER_BUILDERS.creeper(); m.root.position.set(5.5, 0, -6); m.root.rotation.y = -0.4; m.root.scale.setScalar(0.9); s.add(m.root);
    m.parts.eyes.forEach(e => e.emissive.set('#ff2d55'));
    this.monster = m;
    const m2 = MONSTER_BUILDERS.giant(); m2.root.position.set(-7, 0, -14); m2.root.rotation.y = 0.5; s.add(m2.root); this.monster2 = m2;
    // fog wisps
    const fogPts = []; for (let i = 0; i < 200; i++) fogPts.push((Math.random() - 0.5) * 60, Math.random() * 1.5, -Math.random() * 40 + 10);
    const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute(fogPts, 3));
    this.fog = new THREE.Points(fg, new THREE.PointsMaterial({ color: '#8f7cc8', size: 1.2, transparent: true, opacity: 0.25, depthWrite: false }));
    s.add(this.fog);
  }

  update(dt, time) {
    const cam = this.camera;
    cam.aspect = window.innerWidth / window.innerHeight; cam.updateProjectionMatrix();
    cam.position.set(Math.sin(time * 0.08) * 6, 3.2 + Math.sin(time * 0.2) * 0.4, 16 + Math.cos(time * 0.08) * 2);
    cam.lookAt(0, 5.5, -4);
    this.wheel.rotation.z += dt * 0.08;
    this.cabins.forEach(c => { const a = c.userData.a + this.wheel.rotation.z; c.position.set(Math.cos(a) * 9, Math.sin(a) * 9, 0); c.rotation.z = -this.wheel.rotation.z; });
    this.bulbs.forEach((b, i) => { b.material.emissiveIntensity = (Math.sin(time * 4 - i * 0.6) > 0) ? 2.5 : 0.4; });
    this.sign.material.opacity = Math.sin(time * 19) > 0.95 ? 0.3 : 1;
    this.monster.anim(this.monster.parts, time, 0.3, 'patrol');
    this.monster.root.position.x = 5.5 + Math.sin(time * 0.5) * 0.6;
    this.monster2.anim(this.monster2.parts, time, 0.2, 'patrol');
    this.fog.rotation.y = Math.sin(time * 0.05) * 0.1;
    this.game.engine.renderer.render(this.scene, cam);
  }
}
