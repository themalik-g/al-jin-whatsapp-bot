// ─────────────────────────────────────────────
// Al-Jin · core/groupEvents.js
// Welcome / goodbye messages + PDD on membership changes.
// Wired in start.js → 'group-participants.update'
// ─────────────────────────────────────────────
import { getPrefix } from '../core/settings.js';
import { getWelcomeConfig, getPddConfig, getProtRolesConfig } from '../modules/group.js';
import { isOwner } from '../core/identity.js';

// Baileys 7 reports participants as objects ({ id, lid, phoneNumber, admin }), older builds as plain JIDs.
// Everything below works on plain JID strings, so normalise once here.
function toJid(p) {
  if (typeof p === 'string') return p;
  return p?.id || p?.lid || p?.phoneNumber || '';
}

function mentionText(participants) {
  return participants
    .map((p) => '@' + String(p).split('@')[0].split(':')[0])
    .join(' ');
}

// Sends with mentions; if WhatsApp refuses the mention list, retries as plain text. Failures are logged, never thrown.
async function say(sock, chat, text, mentions = []) {
  try {
    await sock.sendMessage(chat, { text, mentions });
  } catch (e) {
    console.error('[groupEvents] send failed:', e?.message || e);
    try { await sock.sendMessage(chat, { text }); } catch (e2) { console.error('[groupEvents] retry failed:', e2?.message || e2); }
  }
}

export function handleGroupParticipantUpdate(sock, update) {
  try {
    const chat = update?.id;
    const action = update?.action;
    const participants = (update?.participants || []).map(toJid).filter(Boolean);
    if (!chat || !action || !participants.length) return;
    if (!String(chat).endsWith('@g.us')) return;

    // extras pack: antifake + "who left" log (async, never blocks the handlers below)
    import('../modules/x-hooks.js').then((m) => m.onParticipants(sock, update)).catch((e) => console.error('[groupEvents:extras]', e.message));

    const welcomeCfg = getWelcomeConfig()[chat];
    const pddCfg = getPddConfig()[chat];
    const protRolesCfg = getProtRolesConfig()[chat];
    const authorJid = update?.author;
    const authorIsOwner = authorJid ? (authorJid.includes(sock.user?.id?.split(':')[0]) || isOwner(authorJid)) : false;

    // Handle Anti-Promote & Anti-Demote
    if (protRolesCfg?.antipromote && action === 'promote' && !authorIsOwner) {
      say(sock, chat, `🛡️ *Anti-Promote Triggered!* Reverting unauthorized promotion by @${authorJid ? authorJid.split('@')[0] : 'unknown'}...`, authorJid ? [authorJid] : []);
      sock.groupParticipantsUpdate(chat, participants, 'demote').catch(() => {});
    }

    if (protRolesCfg?.antidemote && action === 'demote' && !authorIsOwner) {
      say(sock, chat, `🛡️ *Anti-Demote Triggered!* Reverting unauthorized demotion by @${authorJid ? authorJid.split('@')[0] : 'unknown'}...`, authorJid ? [authorJid] : []);
      sock.groupParticipantsUpdate(chat, participants, 'promote').catch(() => {});
    }

    // Handle PDD (Promote/Demote Detection)
    if (pddCfg?.enabled) {
      if (action === 'promote') {
        const text = `👑 *Admin Promotion Detected (PDD)*\n\nThe following member(s) have been promoted to Admin:\n${mentionText(participants)}`;
        say(sock, chat, text, participants);
      } else if (action === 'demote') {
        const text = `⚠️ *Admin Demotion Detected (PDD)*\n\nThe following member(s) have been demoted from Admin:\n${mentionText(participants)}`;
        say(sock, chat, text, participants);
      }
    }

    // Handle Welcome / Goodbye
    if (!welcomeCfg) return;

    // never greet / say goodbye to the bot itself
    const me = String(sock.user?.id || '').split(':')[0].split('@')[0];
    const myLid = String(sock.user?.lid || '').split(':')[0].split('@')[0];
    const people = participants.filter((j) => { const u = j.split('@')[0].split(':')[0]; return u !== me && u !== myLid; });
    if (!people.length) return;

    if (action === 'add' && welcomeCfg.welcome) {
      const text =
        `👋 Welcome ${mentionText(people)}!\n` +
        `Enjoy your stay. Type \`${getPrefix()}help\` to see what the bot can do.`;
      say(sock, chat, text, people);
      return;
    }

    if ((action === 'remove' || action === 'leave') && welcomeCfg.goodbye) {
      const text = `👋 Goodbye ${mentionText(people)}.`;
      say(sock, chat, text, people);
      return;
    }
  } catch (e) {
    console.error('[groupEvents]', e.message);
  }
}
