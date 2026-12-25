// ─────────────────────────────────────────────
// Al-Jin · lib/command-count.js
// Counts commands from the code that dispatches them (used by .commandcount and scripts/count-commands.js).
//   unique  = different commands (aliases and numbered shortcuts not counted)
//   all     = every name you can type (unique + aliases + .wp1–.wp10)
// Not counted: .jin2 / .jincreate2 … (any number works), translated names and your own aliases.
// Order matches router.js: text effects → x-registry → main switch.
// ─────────────────────────────────────────────
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { THEME_COMMANDS, THEME_OFF } from './theme-commands.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const between = (text, start, end) => {
  const a = text.indexOf(start);
  const b = text.indexOf(end, a);
  if (a < 0 || b < 0) throw new Error(`marker not found: ${start}`);
  return text.slice(a + start.length, b);
};
const list = (body) => new Function(`return [${body}\n]`)();

export function countCommands() {
  // name → command it belongs to (first route wins, as in the router)
  const names = new Map();
  const add = (command, verbs) => verbs.forEach((v) => { if (!names.has(v)) names.set(v, command); });

  // 1) text effects
  const effectsBody = between(read('lib/ephoto360.js'), 'EPHOTO_EFFECTS = {', '\n};');
  const effects = Object.keys(new Function(`return {${effectsBody}\n}`)());
  effects.forEach((v) => add(`fx:${v}`, [v]));

  // 2) x-registry (voice effect names are spread in from x-audio.js)
  let table = between(read('modules/x-registry.js'), 'const TABLE = [', '\n];');
  if (table.includes('...EFFECT')) {
    const { EFFECTS, EFFECT_NAMES } = loadEffects();
    table = { body: table, EFFECTS, EFFECT_NAMES };
  }
  const rows = typeof table === 'string'
    ? list(table)
    : new Function('EFFECTS', 'EFFECT_NAMES', `return [${table.body}\n]`)(table.EFFECTS, table.EFFECT_NAMES);
  for (const [verb, mod, fn, , ...aliases] of rows) add(`x:${mod}.${fn}`, [verb, ...aliases]);

  function loadEffects() {
    const src = between(read('modules/x-audio.js'), 'EFFECTS = {', '\n};');
    const EFFECTS = new Function(`return {${src}\n}`)();
    return { EFFECTS, EFFECT_NAMES: Object.keys(EFFECTS) };
  }

  // 3) main switch in router.js: stacked cases, or cases running the same call, are aliases
  const body = between(read('router.js'), 'switch (verb) {', 'default: break;');
  const cases = [...body.matchAll(/case '([^']+)':/g)];
  const sameAs = { reset: 'restart', resetwp: 'wp', readqr: 'qr' };
  const groups = [];
  let pending = [];
  cases.forEach((m, i) => {
    pending.push(m[1]);
    const code = body.slice(m.index + m[0].length, cases[i + 1]?.index ?? body.length).trim();
    if (!code) return;
    groups.push({ verbs: pending, code });
    pending = [];
  });
  const byCode = new Map();
  for (const { verbs, code } of groups) {
    if (!byCode.has(code)) byCode.set(code, `r:${verbs[0]}`);
    add(byCode.get(code), verbs);
  }
  for (const [alias, target] of Object.entries(sameAs)) {
    if (names.has(alias) && names.has(target)) names.set(alias, names.get(target));
  }

  const shortcuts = Array.from({ length: 10 }, (_, i) => `wp${i + 1}`);
  shortcuts.forEach((v) => names.set(v, names.get('wp')));

  // every theme option (lib/theme-commands.js); .wp1–.wp10 are short names for the presets
  for (const t of THEME_COMMANDS) {
    add(`theme:${t.verb}`, [t.verb]);
    if (t.shortcut) names.set(t.shortcut, `theme:${t.verb}`);
  }
  add(names.get('wp'), [THEME_OFF]);

  return { unique: new Set(names.values()).size, all: names.size, names };
}
