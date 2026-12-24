// ─────────────────────────────────────────────
// Al-Jin · core/log-filter.js — master switch for all message/media logging
//   .logging                     status
//   .logging on                  log every chat (clears the "only" list)
//   .logging off                 no logging at all
//   .logging only <targets…>     only these groups / people (number, jid, lid, mention, reply, "here")
// Covers ghost (antidelete / antiedit / media + sticker relay), lurk status saving and the text logs.
// ─────────────────────────────────────────────
import fs from 'node:fs';
import { inState } from './paths.js';
import { getCachedPnForLid, resolvePnToLid, resolveLidToPn } from './jid-resolver.js';

const FILE = () => inState('logging.json');
const read = () => {
  try { const s = JSON.parse(fs.readFileSync(FILE(), 'utf8')); return { mode: s.mode || 'on', only: s.only || [] }; }
  catch { return { mode: 'on', only: [] }; }
};
// same person with a device suffix → one id; the domain is kept so a lid never matches a number
const norm = (jid) => {
  const [user, server] = String(jid || '').split('@');
  return server ? `${user.split(':')[0]}@${server}` : '';
};
const FIELDS = ['remoteJid', 'remoteJidAlt', 'participant', 'participantAlt', 'participantPn', 'participantLid', 'senderPn', 'senderLid'];

/** true when something belonging to these message keys may be logged. */
export function shouldLog(...keys) {
  const s = read();
  if (s.mode === 'off') return false;
  if (s.mode !== 'only') return true;
  return keys.some((k) => FIELDS.some((f) => {
    const id = norm(k?.[f]);
    if (!id) return false;
    if (s.only.includes(id)) return true;
    const pn = id.endsWith('@lid') ? getCachedPnForLid(id) : null;
    return !!pn && s.only.includes(norm(String(pn).includes('@') ? pn : `${pn}@s.whatsapp.net`));
  }));
}

// a person has two ids (number and lid): remember both
async function aliases(sock, id, chat) {
  const out = [id];
  try {
    let other = null;
    if (id.endsWith('@lid')) other = await resolveLidToPn(sock, id, chat.endsWith('@g.us') ? chat : null);
    else if (id.endsWith('@s.whatsapp.net')) other = await resolvePnToLid(sock, id);
    if (typeof other === 'string' && other) {
      out.push(norm(other.includes('@') ? other : `${other}@${id.endsWith('@lid') ? 's.whatsapp.net' : 'lid'}`));
    }
  } catch { /* mapping not known yet */ }
  return out;
}

export async function loggingCommand(sock, chat, msg, args = []) {
  const say = (text) => sock.sendMessage(chat, { text }, { quoted: msg });
  const sub = String(args[0] || '').toLowerCase();
  const save = (s) => fs.writeFileSync(FILE(), JSON.stringify(s));

  if (sub === 'on' || sub === 'off') {
    save({ mode: sub, only: [] });
    return say(sub === 'on' ? '📝 Logging *ON* for every chat.' : '📝 Logging *OFF*. Nothing is logged or relayed.');
  }
  if (sub === 'only') {
    const ctx = msg.message?.extendedTextMessage?.contextInfo;
    const tokens = args.slice(1).join(' ').split(/[\s,]+/).filter(Boolean);
    const found = [...(ctx?.mentionedJid || [])];
    const bad = [];
    for (const t of tokens) {
      if (t.toLowerCase() === 'here') found.push(chat);
      else if (/^@\d+$/.test(t) && ctx?.mentionedJid?.length) continue; // already taken from the mention
      else if (/^[\d-]+(:\d+)?@(g\.us|lid|s\.whatsapp\.net)$/.test(t)) found.push(t);
      else if (/^\+?\d{8,15}$/.test(t)) found.push(`${t.replace('+', '')}@s.whatsapp.net`);
      else bad.push(t);
    }
    if (!tokens.length && !found.length && ctx?.participant) found.push(ctx.participant);
    if (bad.length || !found.length) {
      return say(`📝 ${bad.length ? `Not understood: ${bad.join(' ')}\n` : ''}Use *.logging only* with a number, group jid (…@g.us), lid (…@lid), mention, reply or "here".`);
    }
    const only = new Set();
    for (const j of found) for (const a of await aliases(sock, norm(j), chat)) only.add(a);
    save({ mode: 'only', only: [...only] });
    return say(`📝 Logging *only*:\n${[...only].map((j) => `• ${j}`).join('\n')}`);
  }
  const s = read();
  return say(`📝 Logging: *${s.mode.toUpperCase()}*${s.mode === 'only' ? `\n${s.only.map((j) => `• ${j}`).join('\n')}` : ''}\n\n.logging on | off | only <jid/lid/number>`);
}
