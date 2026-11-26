// Core engine: renderer, resize, main loop and input (keyboard, mouse, touch).
import * as THREE from './lib/three.module.js';

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.pressedSet = new Set();
    this.lookDX = 0; this.lookDY = 0;
    this.mouseDown = false;
    this.locked = false;
    this.wantLock = false;
    this.onUnlock = null;
    this.joy = { x: 0, y: 0, active: false, id: null };
    this.touchRun = false;
    this.lookTouchId = null; this.lastTouch = null;
    this.isTouch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
    this.enabled = true;
    this.usedLook = false;

    const map = {
      KeyW: 'forward', ArrowUp: 'forward', KeyS: 'back', ArrowDown: 'back',
      KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
      Space: 'jump', ShiftLeft: 'run', ShiftRight: 'run', KeyE: 'interact', Enter: 'interact',
      KeyJ: 'journal', Escape: 'pause', KeyP: 'pause', KeyF: 'flashlight', KeyL: 'lang'
    };
    this.map = map;
    window.addEventListener('keydown', e => {
      const a = map[e.code];
      if (!a) return;
      const tag = (e.target && e.target.tagName) || '';
      if (tag === 'INPUT' || tag === 'SELECT') return;
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
      if (!this.keys.has(a)) this.pressedSet.add(a);
      this.keys.add(a);
    });
    window.addEventListener('keyup', e => { const a = map[e.code]; if (a) this.keys.delete(a); });
    window.addEventListener('blur', () => { this.keys.clear(); });

    // Mouse look (pointer lock, with drag fallback)
    canvas.addEventListener('mousedown', e => {
      this.mouseDown = true;
      if (this.wantLock && !this.locked && !this.isTouch && canvas.requestPointerLock) {
        try { const p = canvas.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (err) { /* sandboxed */ }
      }
    });
    window.addEventListener('mouseup', () => { this.mouseDown = false; });
    this.wheel = 0;
    canvas.addEventListener('wheel', e => { this.wheel += Math.sign(e.deltaY); e.preventDefault(); }, { passive: false });
    window.addEventListener('mousemove', e => {
      if (this.locked || this.mouseDown) {
        this.lookDX += e.movementX || 0; this.lookDY += e.movementY || 0;
        if (Math.abs(e.movementX) > 2) this.usedLook = true;
      }
    });
    document.addEventListener('pointerlockchange', () => {
      const was = this.locked;
      this.locked = document.pointerLockElement === canvas;
      if (was && !this.locked && this.onUnlock) this.onUnlock();
    });
    this._setupTouch();
  }

  _setupTouch() {
    const joyEl = document.getElementById('joystick');
    const knob = document.getElementById('joyKnob');
    const radius = 50;
    if (joyEl) {
      const start = e => {
        e.preventDefault();
        const tch = e.changedTouches[0];
        this.joy.id = tch.identifier; this.joy.active = true;
        const r = joyEl.getBoundingClientRect();
        this.joy.cx = r.left + r.width / 2; this.joy.cy = r.top + r.height / 2;
        move(e);
      };
      const move = e => {
        for (const tch of e.changedTouches) {
          if (tch.identifier !== this.joy.id) continue;
          let dx = tch.clientX - this.joy.cx, dy = tch.clientY - this.joy.cy;
          const d = Math.hypot(dx, dy);
          if (d > radius) { dx *= radius / d; dy *= radius / d; }
          this.joy.x = dx / radius; this.joy.y = -dy / radius;
          if (knob) knob.style.transform = `translate(${dx}px, ${dy}px)`;
        }
      };
      const end = e => {
        for (const tch of e.changedTouches) {
          if (tch.identifier !== this.joy.id) continue;
          this.joy.active = false; this.joy.x = 0; this.joy.y = 0; this.joy.id = null;
          if (knob) knob.style.transform = 'translate(0,0)';
        }
      };
      joyEl.addEventListener('touchstart', start, { passive: false });
      joyEl.addEventListener('touchmove', move, { passive: false });
      joyEl.addEventListener('touchend', end); joyEl.addEventListener('touchcancel', end);
    }
    // look by dragging on canvas
    this.canvas.addEventListener('touchstart', e => {
      for (const tch of e.changedTouches) {
        if (this.lookTouchId === null) { this.lookTouchId = tch.identifier; this.lastTouch = { x: tch.clientX, y: tch.clientY }; }
      }
    }, { passive: true });
    this.canvas.addEventListener('touchmove', e => {
      for (const tch of e.changedTouches) {
        if (tch.identifier === this.lookTouchId) {
          this.lookDX += (tch.clientX - this.lastTouch.x) * 2.2;
          this.lookDY += (tch.clientY - this.lastTouch.y) * 2.2;
          this.lastTouch = { x: tch.clientX, y: tch.clientY };
          this.usedLook = true;
        }
      }
    }, { passive: true });
    const endLook = e => { for (const tch of e.changedTouches) if (tch.identifier === this.lookTouchId) this.lookTouchId = null; };
    this.canvas.addEventListener('touchend', endLook); this.canvas.addEventListener('touchcancel', endLook);

    const bind = (id, action, hold) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener('touchstart', e => {
        e.preventDefault(); e.stopPropagation();
        if (hold) { this.touchRun = !this.touchRun; el.classList.toggle('on', this.touchRun); }
        else this.pressedSet.add(action);
      }, { passive: false });
      el.addEventListener('click', e => { if (!hold) this.pressedSet.add(action); else { this.touchRun = !this.touchRun; el.classList.toggle('on', this.touchRun); } });
    };
    bind('btnJump', 'jump'); bind('btnRun', 'run', true); bind('btnUse', 'interact');
    bind('btnJournal', 'journal'); bind('btnPause', 'pause');
  }

  releaseLock() {
    if (document.pointerLockElement) { try { document.exitPointerLock(); } catch (e) {} }
  }

  axis() {
    if (!this.enabled) return { x: 0, y: 0 };
    let x = 0, y = 0;
    if (this.keys.has('forward')) y += 1;
    if (this.keys.has('back')) y -= 1;
    if (this.keys.has('right')) x += 1;
    if (this.keys.has('left')) x -= 1;
    if (this.joy.active) { x += this.joy.x; y += this.joy.y; }
    const m = Math.hypot(x, y);
    if (m > 1) { x /= m; y /= m; }
    return { x, y };
  }
  isDown(a) { return this.enabled && (this.keys.has(a) || (a === 'run' && this.touchRun)); }
  pressed(a) { if (this.pressedSet.has(a)) { this.pressedSet.delete(a); return this.enabled || a === 'pause'; } return false; }
  peek(a) { return this.pressedSet.has(a); }
  consumeLook() { const r = { x: this.lookDX, y: this.lookDY }; this.lookDX = 0; this.lookDY = 0; return r; }
  clearFrame() { this.pressedSet.clear(); }
}

export class GameEngine {
  constructor(container) {
    this.container = container;
    const canvas = document.createElement('canvas');
    canvas.id = 'gameCanvas';
    container.appendChild(canvas);
    this.canvas = canvas;
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    } catch (e) {
      throw new Error('WebGL is not available in this browser.');
    }
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer = renderer;
    this.camera = new THREE.PerspectiveCamera(62, 1, 0.1, 400);
    this.clock = new THREE.Clock();
    this.quality = 'medium';
    this.input = new Input(canvas);
    this.onResize = this.onResize.bind(this);
    window.addEventListener('resize', this.onResize);
    this.onResize();
    this.time = 0;
    this.fps = 60;
  }

  setQuality(q) {
    this.quality = q;
    const dpr = window.devicePixelRatio || 1;
    const pr = q === 'low' ? Math.min(dpr, 0.85) : q === 'medium' ? Math.min(dpr, 1.25) : Math.min(dpr, 2);
    this.renderer.setPixelRatio(pr);
    this.renderer.shadowMap.enabled = q !== 'low';
    this.onResize();
  }

  onResize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.canvas.style.width = w + 'px'; this.canvas.style.height = h + 'px';
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  start(update) {
    const loop = () => {
      requestAnimationFrame(loop);
      let dt = this.clock.getDelta();
      if (dt > 0.05) dt = 0.05;
      this.time += dt;
      this.fps = this.fps * 0.95 + (1 / Math.max(dt, 0.001)) * 0.05;
      try { update(dt, this.time); } catch (e) { console.error(e); if (window.__reportError) window.__reportError(e); }
      this.input.clearFrame();
    };
    loop();
  }
}
