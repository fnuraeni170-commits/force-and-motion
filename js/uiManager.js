// All HTML UI: menus, HUD, modals, station panels, quizzes, notifications, jumpscare.
import { t, L, getLang, setLang, onLangChange, applyI18n } from './localization.js';
import { EXPERIMENTS, STATIONS } from './scienceContent.js';

const $ = id => document.getElementById(id);
function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

const FACE_COLORS = { creeper: ['#6b3fa0', '#2ec4b6'], stalker: ['#141a24', '#9cff6b'], giant: ['#e8772e', '#ffd23f'], master: ['#5b2a86', '#d7263d'] };

export class UIManager {
  constructor(game) {
    this.game = game;
    this.modalState = null;
    this.stationDef = null;
    this.objective = null;
    onLangChange(() => this.refreshAll());
    document.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (b && !b.disabled) game.audio.click();
    });
  }

  refreshAll() {
    applyI18n(document);
    const aw = this._aw; this._aw = undefined; this.setAwareness(aw);
    if ($('menuScreen') && !$('menuScreen').classList.contains('hidden')) this.renderMenu();
    if (this.modalState) this._renderModal();
    if (this.stationDef) this.renderStation();
    this.setObjective(this.objective);
    if (this.tutorialKey) this.tutorial(this.tutorialKey);
    this.setHiddenHint(this.hiddenHint);
    if (this.game.levelNum) $('levelLabel').textContent = t('level.label', { n: this.game.levelNum }) + ' · ' + t('level.' + this.game.levelNum);
  }

  // ---------------- Screens
  showLang(onPick) {
    $('langScreen').classList.remove('hidden');
    $('langScreen').querySelectorAll('[data-lang]').forEach(b => {
      b.onclick = () => { this.game.audio.unlock(); setLang(b.dataset.lang); $('langScreen').classList.add('hidden'); onPick(); };
    });
  }

  showMenu() { $('menuScreen').classList.remove('hidden'); this.renderMenu(); }
  hideMenu() { $('menuScreen').classList.add('hidden'); }

  renderMenu() {
    const g = this.game, pr = g.progress;
    const items = [
      ['newGame', '▶', () => g.newGame()],
      ['continue', '⏩', () => g.continueGame(), !pr.started],
      ['levelSelect', '🗺️', () => this.levelSelect(), pr.unlocked < 2 && !pr.finished],
      ['customize', '🧒', () => g.openCustomize()],
      ['journal', '📘', () => this.journal()],
      ['howTo', '❓', () => this.howTo()],
      ['settings', '⚙️', () => this.settings()],
      ['language', '🌐', () => setLang(getLang() === 'en' ? 'id' : 'en')],
    ];
    $('menuButtons').innerHTML = items.map(([k, ic, , dis]) => `<button class="menuBtn ${dis ? 'dim' : ''}" data-m="${k}"><span>${ic}</span>${t('menu.' + k)}</button>`).join('');
    items.forEach(([k, , fn, dis]) => {
      const b = $('menuButtons').querySelector(`[data-m="${k}"]`);
      b.onclick = () => { this.game.audio.unlock(); if (dis && k === 'continue') this.notify(t('menu.noSave'), 'info'); else if (!dis) fn(); };
      b.onmouseenter = () => this.game.audio.hover();
    });
    $('menuTagline').textContent = t('menu.tagline');
  }

  levelSelect() {
    const pr = this.game.progress;
    this.modal({
      render: () => `<h2>🗺️ ${t('menu.levelSelect')}</h2><div class="levelGrid">${[1, 2, 3, 4].map(n => {
        const ok = n <= pr.unlocked;
        return `<button class="levelCard l${n} ${ok ? '' : 'locked'}" data-lv="${n}" ${ok ? '' : 'disabled'}><b>${t('level.label', { n })}</b><span>${t('level.' + n)}</span><small>${ok ? t('level.' + n + '.sub') : '🔒 ' + t('menu.locked')}</small></button>`;
      }).join('')}</div><div class="modalFoot"><button class="btn" data-close>${t('menu.back')}</button></div>`,
      bind: box => box.querySelectorAll('[data-lv]').forEach(b => b.onclick = () => { this.closeModal(); this.game.startLevel(+b.dataset.lv); }),
    });
  }

  confirmNew(onYes) {
    this.modal({
      render: () => `<h2>⚠️</h2><p>${t('menu.confirmNew')}</p><div class="modalFoot"><button class="btn" data-close>${t('menu.no')}</button><button class="btn primary" id="cfYes">${t('menu.yes')}</button></div>`,
      bind: box => { box.querySelector('#cfYes').onclick = () => { this.closeModal(); onYes(); }; },
    });
  }

  // ---------------- Modal
  modal(state) {
    this.modalState = state;
    $('modal').classList.remove('hidden');
    this._renderModal();
  }
  _renderModal() {
    const s = this.modalState, box = $('modalBox');
    box.className = 'modalBox ' + (s.cls || '');
    box.innerHTML = s.render();
    box.querySelectorAll('[data-close]').forEach(b => b.onclick = () => this.closeModal());
    if (s.bind) s.bind(box);
  }
  closeModal(silent) {
    const s = this.modalState;
    this.modalState = null;
    $('modal').classList.add('hidden');
    if (s && s.onClose && !silent) s.onClose();
  }
  get modalOpen() { return !!this.modalState; }

  howTo(onClose) {
    this.modal({
      cls: 'wide', onClose,
      render: () => `<h2>❓ ${t('howto.title')}</h2><p class="lead">${t('howto.goal')}</p>
        <div class="cols"><div><h4>⌨️ ${t('howto.desktop')}</h4><ul>${[1, 2, 3, 4, 5, 6].map(i => `<li>${t('howto.k' + i)}</li>`).join('')}</ul></div>
        <div><h4>📱 ${t('howto.mobile')}</h4><ul>${[1, 2, 3].map(i => `<li>${t('howto.m' + i)}</li>`).join('')}</ul></div></div>
        <p class="monsterTip">👁️ ${t('howto.monsters')}</p><p class="monsterTip">🔊 ${t('howto.noise')}</p>
        <div class="modalFoot"><button class="btn primary" data-close>${t('dialog.close')}</button></div>`,
    });
  }

  settings(onClose) {
    const g = this.game, s = g.settings;
    const sel = (key, opts) => `<div class="seg">${opts.map(([v, lbl]) => `<button class="${s[key] === v ? 'sel' : ''}" data-set="${key}" data-val="${v}">${t(lbl)}</button>`).join('')}</div>`;
    this.modal({
      cls: 'wide', onClose,
      render: () => `<h2>⚙️ ${t('settings.title')}</h2><div class="settings">
        <label>${t('settings.language')}</label><div class="seg"><button class="${getLang() === 'en' ? 'sel' : ''}" data-lang="en">English</button><button class="${getLang() === 'id' ? 'sel' : ''}" data-lang="id">Bahasa Indonesia</button></div>
        <label>${t('settings.master')}</label><input type="range" min="0" max="1" step="0.05" value="${s.master}" data-range="master">
        <label>${t('settings.music')}</label><input type="range" min="0" max="1" step="0.05" value="${s.music}" data-range="music">
        <label>${t('settings.sfx')}</label><input type="range" min="0" max="1" step="0.05" value="${s.sfx}" data-range="sfx">
        <label>${t('settings.mute')}</label>${sel('mute', [[true, 'on'], [false, 'off']])}
        <label>${t('settings.jumpscare')}</label>${sel('jumpscare', [['full', 'settings.js.full'], ['gentle', 'settings.js.gentle'], ['off', 'settings.js.off']])}
        <label>${t('settings.scary')}</label>${sel('scarySounds', [[true, 'on'], [false, 'off']])}
        <label>${t('settings.sensitivity')}</label><input type="range" min="0.3" max="2.5" step="0.1" value="${s.sensitivity}" data-range="sensitivity">
        <label>${t('settings.invert')}</label>${sel('invertY', [[true, 'on'], [false, 'off']])}
        <label>${t('settings.quality')}</label>${sel('quality', [['low', 'settings.q.low'], ['medium', 'settings.q.medium'], ['high', 'settings.q.high']])}
        </div><div class="modalFoot"><button class="btn primary" data-close>${t('settings.close')}</button></div>`,
      bind: box => {
        box.querySelectorAll('[data-set]').forEach(b => b.onclick = () => {
          let v = b.dataset.val; if (v === 'true') v = true; else if (v === 'false') v = false;
          s[b.dataset.set] = v; g.applySettings(); this._renderModal();
        });
        box.querySelectorAll('[data-range]').forEach(r => r.oninput = () => { s[r.dataset.range] = parseFloat(r.value); g.applySettings(); });
        box.querySelectorAll('[data-lang]').forEach(b => b.onclick = () => setLang(b.dataset.lang));
      },
    });
  }

  pause() {
    const g = this.game;
    this.modal({
      cls: 'pause',
      onClose: () => g.resume(),
      render: () => `<h2>⏸ ${t('pause.title')}</h2><div class="stack">
        <button class="btn primary" data-close>${t('pause.resume')}</button>
        <button class="btn" id="pJ">📘 ${t('menu.journal')}</button>
        <button class="btn" id="pH">❓ ${t('menu.howTo')}</button>
        <button class="btn" id="pS">⚙️ ${t('menu.settings')}</button>
        <button class="btn" id="pL">🌐 ${t('menu.language')}</button>
        <button class="btn" id="pC">↺ ${t('pause.checkpoint')}</button>
        <button class="btn danger" id="pM">🏠 ${t('pause.mainMenu')}</button></div>`,
      bind: box => {
        box.querySelector('#pJ').onclick = () => { this.closeModal(true); this.journal(() => this.pause()); };
        box.querySelector('#pH').onclick = () => { this.closeModal(true); this.howTo(() => this.pause()); };
        box.querySelector('#pS').onclick = () => { this.closeModal(true); this.settings(() => this.pause()); };
        box.querySelector('#pL').onclick = () => setLang(getLang() === 'en' ? 'id' : 'en');
        box.querySelector('#pC').onclick = () => { this.closeModal(); g.checkpoints.respawn(); };
        box.querySelector('#pM').onclick = () => { this.closeModal(true); g.toMenu(); };
      },
    });
  }

  journal(onClose) {
    const j = this.game.journal;
    this.modal({
      cls: 'wide journalModal', onClose,
      render: () => j.render(),
      bind: box => box.querySelectorAll('[data-jtab]').forEach(b => b.onclick = () => { j.tab = b.dataset.jtab; this._renderModal(); }),
    });
  }

  dialog(pages, onDone, icon = '📓') {
    let i = 0;
    this.modal({
      cls: 'dialog', onClose: onDone,
      render: () => `<div class="dlgIcon">${icon}</div><p class="dlgText">${L(pages[i])}</p><div class="modalFoot"><span class="pageNo">${i + 1} / ${pages.length}</span><button class="btn primary" id="dNext">${i < pages.length - 1 ? t('dialog.next') : t('dialog.close')}</button></div>`,
      bind: box => { box.querySelector('#dNext').onclick = () => { if (i < pages.length - 1) { i++; this._renderModal(); } else this.closeModal(); }; },
    });
  }

  experimentDone(id, onDone) {
    const exp = EXPERIMENTS[id];
    this.game.journal.completeExperiment(id);
    this.game.audio.success();
    this.modal({
      cls: 'dialog exp',
      render: () => `<div class="dlgIcon">🔬</div><h3>${t('exp.complete')}</h3><h4>${L(exp.title)}</h4><p class="dlgText">${L(exp.explain)}</p><div class="modalFoot"><button class="btn primary" id="eNext">${t('exp.continue')}</button></div>`,
      bind: box => { box.querySelector('#eNext').onclick = () => { this.closeModal(true); this.quiz(exp.quiz || [], onDone); }; },
    });
  }

  quiz(questions, onDone) {
    if (!questions.length) { if (onDone) onDone(); return; }
    let i = 0, answered = false, wrongOnce = false, feedback = '';
    const order = questions.map(q => shuffle(q.o.map((o, k) => k)));
    this.modal({
      cls: 'dialog quiz',
      render: () => {
        const q = questions[i];
        return `<div class="quizHead">🧪 ${t('quiz.title')} <span>${t('quiz.of', { i: i + 1, n: questions.length })}</span></div>
          <p class="qText">${L(q.q)}</p>
          <div class="answers">${order[i].map(k => `<button class="ans ${answered && k === q.a ? 'right' : ''}" data-a="${k}" ${answered ? 'disabled' : ''}>${L(q.o[k])}</button>`).join('')}</div>
          <div class="qFeedback ${answered ? 'ok' : feedback ? 'bad' : ''}">${feedback}</div>
          ${answered ? `<div class="modalFoot"><button class="btn primary" id="qNext">${t('quiz.continue')}</button></div>` : ''}`;
      },
      bind: box => {
        box.querySelectorAll('[data-a]').forEach(b => b.onclick = () => {
          const q = questions[i];
          if (+b.dataset.a === q.a) {
            answered = true; feedback = '✅ ' + t('quiz.correct') + L(q.e);
            if (!wrongOnce) this.game.journal.quizFirstTry();
            this.game.audio.success();
          } else {
            wrongOnce = true; feedback = '🤔 ' + t('quiz.wrong');
            this.game.audio.fail(); b.classList.add('wrong'); b.disabled = true;
            box.querySelector('.qFeedback').className = 'qFeedback bad'; box.querySelector('.qFeedback').textContent = feedback;
            return;
          }
          this._renderModal();
        });
        const n = box.querySelector('#qNext');
        if (n) n.onclick = () => {
          if (i < questions.length - 1) { i++; answered = false; wrongOnce = false; feedback = ''; this._renderModal(); }
          else { this.closeModal(true); if (onDone) onDone(); }
        };
      },
    });
  }

  // ---------------- Station panel (experiments)
  station(def) { this.stationDef = def; $('stationPanel').classList.remove('hidden'); this.renderStation(); }
  closeStation() { const d = this.stationDef; this.stationDef = null; $('stationPanel').classList.add('hidden'); if (d && d.onClose) d.onClose(); }
  renderStation() {
    const d = this.stationDef; if (!d) return;
    const p = $('stationPanel');
    // predict-then-test: the experiment buttons unlock only after the player commits to a prediction
    const pr = typeof d.predict === 'function' ? d.predict() : d.predict;
    const needPredict = pr && pr.value() == null;
    let predHtml = '';
    if (pr && needPredict) predHtml = `<div class="predict"><b>🤔 ${L(STATIONS.predict.title)}</b> ${L(pr.q)}<div class="stBtns">${pr.opts.map((o, k) => `<button class="stBtn predictBtn" data-pr="${k}">${o.icon || ''} ${L(o.label)}</button>`).join('')}</div></div>`;
    else if (pr) { const o = pr.opts.find(o => o.k === pr.value()); predHtml = `<div class="predict done">🤔 ${L(STATIONS.predict.yours, { p: o ? L(o.label) : '' })}</div>`; }
    p.innerHTML = `<div class="stHead"><b>🔬 ${L(d.title)}</b><button class="x" id="stClose" title="${L(STATIONS.close)}">✕</button></div>
      <p class="stHelp">${L(d.help)}</p>${predHtml}
      <div class="stBtns">${d.buttons.map((b, k) => `<button class="stBtn ${b.cls || ''}" data-st="${k}" ${(b.disabled && b.disabled()) || (needPredict && !b.always) ? 'disabled' : ''}>${b.icon || ''} ${L(b.label)}</button>`).join('')}</div>
      <div class="stStatus">${d.status ? d.status() : ''}</div>`;
    p.querySelectorAll('[data-pr]').forEach(b => b.onclick = () => { pr.pick(pr.opts[+b.dataset.pr].k); this.renderStation(); });
    p.querySelectorAll('[data-st]').forEach(b => b.onclick = () => { d.buttons[+b.dataset.st].action(); this.renderStation(); });
    p.querySelector('#stClose').onclick = () => this.closeStation();
  }
  refreshStationStatus() { const d = this.stationDef; if (d && d.status) { const el = $('stationPanel').querySelector('.stStatus'); if (el) el.innerHTML = d.status(); } }

  // ---------------- HUD
  showHUD(v) { $('hud').classList.toggle('hidden', !v); $('touchControls').classList.toggle('hidden', !v || !this.game.engine.input.isTouch); document.body.classList.toggle('touch', !!this.game.engine.input.isTouch); }
  setObjective(obj) { this.objective = obj; $('objText').textContent = obj ? L(obj) : ''; $('objective').classList.toggle('hidden', !obj); if (obj) { $('objective').classList.remove('pop'); void $('objective').offsetWidth; $('objective').classList.add('pop'); } }
  setCompass(c) {
    const el = $('compass');
    if (!c) { el.classList.add('hidden'); return; }
    el.classList.remove('hidden');
    $('compassArrow').style.transform = `rotate(${-c.angle}rad)`;
    $('compassDist').textContent = Math.round(c.dist) + ' m';
  }
  setTokens(n, total) { $('tokenCount').textContent = `${n} / ${total}`; }
  setStamina(v, ex) { $('staminaBar').style.width = v + '%'; $('staminaWrap').classList.toggle('ex', ex); $('staminaWrap').classList.toggle('full', v >= 99.5); }
  setInteract(txt) {
    const el = $('interactHint');
    if (!txt) { el.classList.add('hidden'); return; }
    el.classList.remove('hidden');
    const key = this.game.engine.input.isTouch ? '✋' : 'E';
    el.innerHTML = `<kbd>${key}</kbd> ${txt}`;
  }
  setGrabHint(v) { $('grabHint').classList.toggle('hidden', !v); if (v) $('grabHint').textContent = t('hud.grabbing'); }
  setHiddenHint(v) { this.hiddenHint = v; const el = $('hiddenHint'); el.classList.toggle('hidden', !v); if (v) el.textContent = t(this.game.engine.input.isTouch ? 'hud.hiddenTouch' : 'hud.hidden'); }
  setDanger(v) { $('vignette').style.opacity = v.toFixed(2); $('dangerLabel').classList.toggle('show', v > 0.5); $('dangerLabel').textContent = t('hud.danger'); }
  setAwareness(k) {
    if (k === this._aw) return; this._aw = k;
    const el = $('awareness'); if (!el) return;
    const icon = { hidden: '🫣', seen: '👁️', heard: '👂', found: '😱', safe: '🏮' }[k];
    el.className = k ? 'aw ' + k : 'aw off'; el.innerHTML = k ? `${icon} ${t('hud.aw.' + k)}` : '';
  }
  setSafe(v) { $('safeLabel').classList.toggle('show', v); $('safeLabel').textContent = '🏮 ' + t('hud.safe'); }
  flashCheckpoint() { const el = $('cpFlash'); el.textContent = '💾 ' + t('hud.checkpoint'); el.classList.remove('show'); void el.offsetWidth; el.classList.add('show'); }
  setTimer(sec) {
    const el = $('timerBox');
    if (sec == null) { el.classList.add('hidden'); return; }
    el.classList.remove('hidden'); el.classList.toggle('urgent', sec < 15);
    el.textContent = '⏱ ' + Math.ceil(sec) + 's';
  }
  setCrystals(n) {
    const el = $('crystals');
    if (n == null) { el.classList.add('hidden'); return; }
    el.classList.remove('hidden');
    el.innerHTML = [0, 1, 2, 3].map(i => `<span class="${i < n ? 'on' : ''}">◆</span>`).join('');
  }
  tutorial(key) {
    this.tutorialKey = key;
    const el = $('tutorialBox');
    if (!key) { el.classList.add('hidden'); return; }
    el.classList.remove('hidden'); el.innerHTML = '🎓 ' + t(key);
  }

  notify(text, type = 'info') {
    const el = document.createElement('div');
    el.className = 'toast ' + type; el.textContent = text;
    $('toasts').appendChild(el);
    while ($('toasts').children.length > 4) $('toasts').firstChild.remove();
    setTimeout(() => el.classList.add('out'), 3200);
    setTimeout(() => el.remove(), 3800);
  }
  badgeToast(icon, text) {
    const el = document.createElement('div');
    el.className = 'badgeToast'; el.innerHTML = `<span>${icon}</span>${text}`;
    document.body.appendChild(el);
    setTimeout(() => el.classList.add('out'), 3500);
    setTimeout(() => el.remove(), 4200);
  }

  // ---------------- Transitions & big screens
  fade(on, ms = 500) {
    return new Promise(res => { const f = $('fade'); f.style.transition = `opacity ${ms}ms`; f.style.opacity = on ? '1' : '0'; f.style.pointerEvents = on ? 'all' : 'none'; setTimeout(res, ms); });
  }

  titleCard(n) {
    const el = $('titleCard');
    el.innerHTML = `<small>${t('level.label', { n })}</small><h1>${t('level.' + n)}</h1><p>${t('level.' + n + '.sub')}</p>`;
    el.classList.remove('hidden', 'show'); void el.offsetWidth; el.classList.add('show');
    setTimeout(() => el.classList.add('hidden'), 4200);
  }

  jumpscare(type, level) {
    return new Promise(res => {
      if (level === 'off') { res(); return; }
      const [c1, c2] = FACE_COLORS[type] || FACE_COLORS.creeper;
      const el = $('jumpscare');
      el.className = 'jumpscare ' + level;
      el.innerHTML = `<svg viewBox="0 0 200 200" class="face"><circle cx="100" cy="105" r="88" fill="${c1}" stroke="#000" stroke-width="5"/>
        <ellipse cx="68" cy="85" rx="24" ry="${type === 'stalker' ? 10 : 28}" fill="#fff"/><ellipse cx="132" cy="85" rx="24" ry="${type === 'stalker' ? 10 : 28}" fill="#fff"/>
        <circle cx="72" cy="90" r="11" fill="#ff2d55"/><circle cx="128" cy="90" r="11" fill="#ff2d55"/>
        <path d="M45 135 Q100 190 155 135 Q100 160 45 135" fill="#2a0a14" stroke="#000" stroke-width="4"/>
        <polygon points="62,140 72,140 67,154" fill="#fff"/><polygon points="95,147 105,147 100,162" fill="#fff"/><polygon points="128,140 138,140 133,154" fill="#fff"/>
        <path d="M35 40 L55 70 L70 45 Z" fill="${c2}"/><path d="M165 40 L145 70 L130 45 Z" fill="${c2}"/></svg><div class="boo">BOO!</div>`;
      el.classList.remove('hidden');
      setTimeout(() => { el.classList.add('hidden'); res(); }, level === 'full' ? 1300 : 1100);
    });
  }

  caught(monster, msgKey, onRetry, onMenu) {
    this.modal({
      cls: 'caught',
      render: () => `<h1 class="caughtTitle">${t('caught.title')}</h1><p>${t(msgKey || 'caught.msg', { name: monster ? monster.name : '' })}</p><p class="tip">💡 ${t('caught.tip')}</p>
        <div class="stack"><button class="btn primary" id="cR">↺ ${t('caught.retry')}</button><button class="btn" id="cM">🏠 ${t('caught.menu')}</button></div>`,
      bind: box => { box.querySelector('#cR').onclick = () => { this.closeModal(true); onRetry(); }; box.querySelector('#cM').onclick = () => { this.closeModal(true); onMenu(); }; },
    });
  }

  levelComplete(stats, onNext, onMenu) {
    this.modal({
      cls: 'complete',
      render: () => `<div class="stars">⭐⭐⭐</div><h1>${t('complete.title')}</h1><h3>${t('level.' + stats.level)}</h3>
        <p>🪙 ${t('complete.tokens', { n: stats.tokens, total: stats.total })}</p><p>⏱ ${t('complete.time', { t: stats.time })}</p>
        <div class="stack"><button class="btn primary" id="lN">${t('complete.next')} ▶</button><button class="btn" id="lM">🏠 ${t('complete.menu')}</button></div>`,
      bind: box => { box.querySelector('#lN').onclick = () => { this.closeModal(true); onNext(); }; box.querySelector('#lM').onclick = () => { this.closeModal(true); onMenu(); }; },
    });
  }

  victory(stats, onAgain, onMenu) {
    this.modal({
      cls: 'victory wide',
      render: () => `<div class="trophy">🏆</div><h1>${t('victory.title')}</h1><p>${t('victory.msg')}</p>
        <p>🪙 ${t('victory.tokens', { n: stats.tokens })} · 🎖️ ${t('victory.badges', { n: stats.badges })}</p>
        <div class="stack"><button class="btn primary" id="vM">🏠 ${t('victory.menu')}</button><button class="btn" id="vA">↺ ${t('victory.again')}</button><button class="btn" id="vJ">📘 ${t('menu.journal')}</button></div>`,
      bind: box => {
        box.querySelector('#vM').onclick = () => { this.closeModal(true); onMenu(); };
        box.querySelector('#vA').onclick = () => { this.closeModal(true); onAgain(); };
        box.querySelector('#vJ').onclick = () => { this.closeModal(true); this.journal(() => this.victory(stats, onAgain, onMenu)); };
      },
    });
  }
}
