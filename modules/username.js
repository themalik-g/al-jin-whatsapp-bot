// ─────────────────────────────────────────────
//  Al-Jin · modules/username.js          (owner only · Baileys 7.2.4+)
//  .username                  your username (and whether this Baileys build supports usernames)
//  .username check <name>     is a username free?
//  .username set <name>       claim / change your username
//  .username key              show your username key (sent to your DM)
//  .username key set <key>    change the key
//  .username find <name>      look up the account behind a username
//  .username of [@user|reply|number]   username of a contact (seen in contacts.update)
//  .username list             every username the bot has seen
//  .username methods          which username functions this Baileys build exposes
//
//  The Baileys username calls are looked up by name at run time, so the command never crashes on a
//  build that names them differently — it says what is missing and `.username methods` shows what exists.
// ─────────────────────────────────────────────
import { safe, reply, usage, prefix, targetJid } from '../lib/x.js';
import { usernameStore } from '../lib/baileys-extras.js';
import { ownerJid } from '../core/identity.js';

const NAMES = {
  get: ['getUsername', 'fetchUsername', 'getMyUsername'],
  set: ['setUsername', 'updateUsername', 'changeUsername'],
  check: ['checkUsername', 'checkUsernameAvailability', 'isUsernameAvailable'],
  getKey: ['getUsernameKey', 'fetchUsernameKey'],
  setKey: ['setUsernameKey', 'updateUsernameKey', 'changeUsernameKey', 'resetUsernameKey'],
  find: ['findUserByUsername', 'getUserByUsername', 'lookupUsername', 'resolveUsername'],
};

const find = (sock, list) => list.find((n) => typeof sock[n] === 'function');
async function call(sock, kind, ...args) {
  const name = find(sock, NAMES[kind]);
  if (!name) throw new Error(`this Baileys build has no ${NAMES[kind].join(' / ')} — update to 7.2.4+ (see \`${prefix()}username methods\`)`);
  return sock[name](...args);
}
const show = (v) => (typeof v === 'string' ? v : JSON.stringify(v, (_, x) => (typeof x === 'bigint' ? String(x) : x), 2));
const clean = (s) => String(s || '').replace(/^@/, '').trim();
const digits = (j) => String(j || '').split('@')[0].split(':')[0].replace(/\D/g, '');

export const username = safe('username', async (sock, chat, msg, args) => {
  const sub = (args[0] || 'me').toLowerCase();
  const P = prefix();

  if (sub === 'methods') {
    const all = [...new Set([...Object.keys(sock), ...Object.getOwnPropertyNames(Object.getPrototypeOf(sock) || {})])]
      .filter((k) => /username/i.test(k) && typeof sock[k] === 'function').sort();
    return reply(sock, chat, msg, `🏷️ *username functions in this Baileys build*\n\n${all.length ? all.map((n) => `• ${n}`).join('\n') : '• none — update Baileys to 7.2.4 or newer'}`);
  }

  if (sub === 'me' || sub === 'status') {
    let value = sock.user?.username || sock.authState?.creds?.me?.username || null;
    if (!value && find(sock, NAMES.get)) { try { value = await call(sock, 'get'); } catch {} }
    return reply(sock, chat, msg, `🏷️ *your username*\n\n${value ? show(value) : '_not set / not available_'}\n\n_${P}username set <name> · ${P}username key · ${P}username find <name>_`);
  }

  if (sub === 'check') {
    const name = clean(args[1]);
    if (!name) return usage(sock, chat, msg, `Usage: \`${P}username check <name>\``);
    return reply(sock, chat, msg, `🔎 *${name}*\n\n${show(await call(sock, 'check', name))}`);
  }

  if (sub === 'set') {
    const name = clean(args[1]);
    if (!name) return usage(sock, chat, msg, `Usage: \`${P}username set <name>\``);
    if (find(sock, NAMES.check)) {
      const r = await call(sock, 'check', name);
      if (r === false || r?.available === false) return reply(sock, chat, msg, `❌ *${name}* is not available.`);
    }
    await call(sock, 'set', name);
    return reply(sock, chat, msg, `✅ Username set to *${name}*.`);
  }

  if (sub === 'key') {
    if (args[1]?.toLowerCase() === 'set') {
      const key = String(args[2] || '').trim();
      if (!key) return usage(sock, chat, msg, `Usage: \`${P}username key set <key>\``);
      await call(sock, 'setKey', key);
      return reply(sock, chat, msg, '✅ Username key updated.');
    }
    const k = await call(sock, 'getKey');
    const out = `🔑 *your username key*\n\n${show(k)}\n\n_Keep it private._`;
    const dm = ownerJid();
    if (dm && dm !== chat) { await sock.sendMessage(dm, { text: out }); return reply(sock, chat, msg, '🔑 Sent to your private chat.'); }
    return reply(sock, chat, msg, out);
  }

  if (sub === 'find' || sub === 'lookup') {
    const name = clean(args[1]);
    if (!name) return usage(sock, chat, msg, `Usage: \`${P}username find <name>\``);
    return reply(sock, chat, msg, `👤 *@${name}*\n\n${show(await call(sock, 'find', name)) || '_not found_'}`);
  }

  if (sub === 'of') {
    const jid = targetJid(msg, args.slice(1));
    if (!jid) return usage(sock, chat, msg, `Usage: \`${P}username of @user\` (or reply to them / type their number)`);
    const want = digits(jid);
    const hit = Object.entries(usernameStore().data).find(([id]) => digits(id) === want);
    return reply(sock, chat, msg, hit ? `🏷️ *${want}* → @${hit[1].username}` : `🏷️ No username seen yet for *${want}*. Usernames appear when WhatsApp sends a contact update.`);
  }

  if (sub === 'list') {
    const rows = Object.entries(usernameStore().data);
    if (!rows.length) return reply(sock, chat, msg, '🏷️ No usernames seen yet.');
    return reply(sock, chat, msg, `🏷️ *usernames seen* · ${rows.length}\n\n${rows.slice(-40).map(([id, v]) => `• ${digits(id)} → @${v.username}`).join('\n')}`);
  }

  return usage(sock, chat, msg, [
    '🏷️ *username*',
    `\`${P}username\` · \`${P}username check <name>\` · \`${P}username set <name>\``,
    `\`${P}username key\` · \`${P}username key set <key>\``,
    `\`${P}username find <name>\` · \`${P}username of @user\` · \`${P}username list\` · \`${P}username methods\``,
  ]);
});
