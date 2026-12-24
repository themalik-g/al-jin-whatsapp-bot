// core/settings.js — persistent JSON-backed settings store
import fs from 'node:fs';
import path from 'node:path';
import { storePath } from './paths.js';
import { sessionLocal } from './context.js';

const FILE = () => path.join(storePath(), 'settings.json');

const DEFAULTS = {
  prefix: '.',
};

const S = sessionLocal(() => ({ cache: null }));   // one settings object per session

function load() {
  const st = S();
  if (st.cache) return st.cache;
  try {
    const raw = fs.readFileSync(FILE(), 'utf8');
    st.cache = { ...DEFAULTS, ...JSON.parse(raw) };
  } catch {
    st.cache = { ...DEFAULTS };
  }
  return st.cache;
}

function persist() {
  try {
    fs.mkdirSync(path.dirname(FILE()), { recursive: true });
    fs.writeFileSync(FILE(), JSON.stringify(load(), null, 2));
  } catch (e) {
    console.error('[settings] persist failed:', e.message);
  }
}

export function getPrefix() {
  return load().prefix || '.';
}

export function setPrefix(p) {
  const s = load();
  s.prefix = p;
  persist();
}

export function getSetting(key) {
  return load()[key];
}

export function setSetting(key, value) {
  const s = load();
  s[key] = value;
  persist();
}

export function getReplyMode() {
  // text              plain text, numbered replies
  // poll              multi-select poll; every newly ticked option runs its command
  // buttons (default) real WhatsApp buttons / list menus (see getButtonEngine)
  // list              one "Select option" button that opens a list menu to pick from
  // A saved mode is honoured only when the owner chose it (replyModeSet flag).
  const st = load();
  const m = (st.replyModeSet ? st.replyMode : null) || process.env.WRAITH_REPLY_MODE;
  if (m === 'poll') return 'poll';
  if (m === 'buttons') return 'buttons';
  if (m === 'list') return 'list';
  if (m === 'text') return 'text';
  return 'buttons';
}

// Which code builds the buttons: 'baileys' = Baileys 7.3+ built-in messages, 'builtin' = lib/native-buttons.js
export function getButtonEngine() {
  return load().buttonEngine === 'builtin' ? 'builtin' : 'baileys';
}

export function setButtonEngine(engine) {
  const s = load();
  s.buttonEngine = engine === 'builtin' ? 'builtin' : 'baileys';
  persist();
}

export function setReplyMode(mode) {
  const s = load();
  s.replyMode = mode === 'poll' ? 'poll' : mode === 'buttons' ? 'buttons' : mode === 'list' ? 'list' : 'text';
  s.replyModeSet = true;
  persist();
}
