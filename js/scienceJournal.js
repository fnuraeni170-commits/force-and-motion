// Science Journal: vocabulary, observations, completed experiments, tokens and badges.
import { load, save } from './storage.js';
import { t, L } from './localization.js';
import { VOCAB, OBS, EXPERIMENTS, STORY } from './scienceContent.js';

export const BADGES = ['firstPush', 'forceFinder', 'friction', 'speed', 'direction', 'gravity', 'hider', 'collector', 'quizWhiz', 'escape'];
const BADGE_ICON = { firstPush: '📦', forceFinder: '💪', friction: '🔍', speed: '🏎️', direction: '🧭', gravity: '🍎', hider: '🫣', collector: '🪙', quizWhiz: '🧠', escape: '🏆' };

function blank() { return { vocab: ['force', 'motion'], experiments: [], observations: [], badges: [], tokens: 0, firstTry: 0, notebook: false }; }

export class ScienceJournal {
  constructor(game) {
    this.game = game;
    this.data = Object.assign(blank(), load('journal', {}) || {});
    this.tab = 'vocab';
  }
  reset() { this.data = blank(); this.persist(); }
  persist() { save('journal', this.data); }

  unlockVocab(ids) {
    let changed = false;
    (ids || []).forEach(id => { if (!this.data.vocab.includes(id)) { this.data.vocab.push(id); changed = true; } });
    if (changed) this.persist();
  }
  addObservation(key, params) {
    const i = this.data.observations.findIndex(o => o.k === key);
    const entry = { k: key, p: params || null };
    if (i >= 0) this.data.observations[i] = entry; else this.data.observations.push(entry);
    this.persist();
  }
  hasObservation(key) { return this.data.observations.some(o => o.k === key); }
  completeExperiment(id) {
    if (!this.data.experiments.includes(id)) this.data.experiments.push(id);
    const exp = EXPERIMENTS[id];
    if (exp) this.unlockVocab(exp.vocab);
    this.persist();
  }
  addToken() { this.data.tokens++; this.persist(); }
  quizFirstTry() {
    this.data.firstTry++; this.persist();
    if (this.data.firstTry >= 5) this.award('quizWhiz');
  }
  award(id) {
    if (this.data.badges.includes(id)) return;
    this.data.badges.push(id); this.persist();
    this.game.audio.achievement();
    this.game.ui.badgeToast(BADGE_ICON[id], t('note.achievement', { name: t('badge.' + id) }));
  }

  render() {
    const d = this.data;
    const tabs = ['vocab', 'experiments', 'observations', 'badges'];
    const names = { vocab: 'journal.vocab', experiments: 'journal.experiments', observations: 'journal.observations', badges: 'journal.badges' };
    let body = '';
    if (this.tab === 'vocab') {
      body = `<table class="vocab"><thead><tr><th>Bahasa Indonesia</th><th>English</th><th></th></tr></thead><tbody>${VOCAB.map(v => {
        const k = d.vocab.includes(v.id);
        return `<tr class="${k ? '' : 'locked'}"><td><b>${v.idn}</b></td><td><b>${v.en}</b></td><td>${k ? L(v.d) : '🔒 ' + t('journal.locked')}</td></tr>`;
      }).join('')}</tbody></table>`;
    } else if (this.tab === 'experiments') {
      const list = d.experiments.filter(id => EXPERIMENTS[id]);
      body = list.length ? list.map(id => `<div class="jcard"><h4>✅ ${L(EXPERIMENTS[id].title)}</h4><p>${L(EXPERIMENTS[id].explain)}</p></div>`).join('') : `<p class="empty">${t('journal.noExp')}</p>`;
      if (d.notebook) body = `<div class="jcard note"><h4>📓 ${t('journal.notebook')}</h4>${STORY.notebook.map(p => `<p>${L(p)}</p>`).join('')}</div>` + body;
    } else if (this.tab === 'observations') {
      body = d.observations.length ? `<ul class="obs">${d.observations.map(o => `<li>🔎 ${L(OBS[o.k], o.p || undefined)}</li>`).join('')}</ul>` : `<p class="empty">${t('journal.noObs')}</p>`;
    } else {
      body = `<p class="tokens">🪙 ${t('journal.tokens', { n: d.tokens })}</p><div class="badges">${BADGES.map(b => {
        const has = d.badges.includes(b);
        return `<div class="badge ${has ? 'got' : ''}"><div class="bicon">${has ? BADGE_ICON[b] : '🔒'}</div><b>${t('badge.' + b)}</b><small>${t('badge.' + b + '.d')}</small></div>`;
      }).join('')}</div>`;
    }
    return `<div class="journal"><h2>📘 ${t('journal.title')}</h2>
      <div class="tabs">${tabs.map(x => `<button class="tab ${x === this.tab ? 'sel' : ''}" data-jtab="${x}">${t(names[x])}</button>`).join('')}</div>
      <div class="jbody">${body}</div>
      <div class="modalFoot"><button class="btn primary" data-close>${t('journal.close')}</button></div></div>`;
  }
}
