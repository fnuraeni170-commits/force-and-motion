// Safe localStorage wrapper (localStorage can throw in private mode / sandboxed frames)
const PREFIX = 'fm3d_';
const memory = {};

export function load(key, fallback) {
  try {
    const raw = window.localStorage.getItem(PREFIX + key);
    if (raw === null || raw === undefined) return key in memory ? memory[key] : fallback;
    return JSON.parse(raw);
  } catch (e) {
    return key in memory ? memory[key] : fallback;
  }
}

export function save(key, value) {
  memory[key] = value;
  try { window.localStorage.setItem(PREFIX + key, JSON.stringify(value)); } catch (e) { /* ignore */ }
}

export function remove(key) {
  delete memory[key];
  try { window.localStorage.removeItem(PREFIX + key); } catch (e) { /* ignore */ }
}
