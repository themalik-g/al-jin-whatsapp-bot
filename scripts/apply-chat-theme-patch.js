// ─────────────────────────────────────────────
// Al-Jin · scripts/apply-chat-theme-patch.js
// Baileys 7.3.0: makes a chat theme keep type="media" mediatype="chat_theme" when it is
// re-sent after a phone asks for a retry (part of WhiskeySockets/Baileys PR #3340).
// Idempotent, keeps a backup, never fails the install. Undo with --revert.
// ─────────────────────────────────────────────
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TARGET = path.join(ROOT, 'node_modules', '@whiskeysockets', 'baileys', 'lib', 'Socket', 'messages-send.js');
const BACKUP = `${TARGET}.theme.orig`;
const MARKER = 'ALJIN-PATCH:CHAT-THEME';
const say = (m) => console.log(`[theme-patch] ${m}`);

// 34 = Message.ProtocolMessage.Type.CHAT_THEME_SETTING
const line = `\n    if (message?.protocolMessage?.type === 34) return 'chat_theme'; // ${MARKER}`;

export function patch(src) {
  if (src.includes("'chat_theme'")) return src; // already patched, or a release that has it
  const fns = [
    /const getEncMediaType = \(message, depth = 0\) => \{/,
    /const getMediaType = \(message\) => \{/,
  ];
  if (!fns.every((re) => re.test(src))) return null;
  return fns.reduce((out, re) => out.replace(re, (m) => m + line), src);
}

function main() {
  if (!fs.existsSync(TARGET)) return say('Baileys is not installed yet — skipped.');
  if (process.argv.includes('--revert')) {
    if (!fs.existsSync(BACKUP)) return say('no backup found — nothing to revert.');
    fs.copyFileSync(BACKUP, TARGET);
    return say('reverted.');
  }
  const src = fs.readFileSync(TARGET, 'utf8');
  const out = patch(src);
  if (out === src) return say('nothing to do.');
  if (out === null) return say('Baileys file looks different — skipped.');
  fs.copyFileSync(TARGET, BACKUP);
  fs.writeFileSync(TARGET, out);
  say('applied.');
}

try { main(); } catch (e) { say(`skipped: ${e.message}`); }
