// ─────────────────────────────────────────────
//  Al-Jin · lib/native-schedule.js
//  Thin wrapper over Baileys 7.2.4+ built-in scheduled messages
//  (`scheduledTimestamp` when sending, `unscheduleMessage` to cancel).
//
//  Safety: the built-in scheduler is OFF until the owner has run  `.schedule native test`  and
//  then  `.schedule native on`.  Until then (and whenever a native call fails) Al-Jin's own
//  scheduler is used, so a message can never be sent early by accident.
// ─────────────────────────────────────────────
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readJson, writeJsonAtomic } from '../core/state-io.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const FILE = path.join(here, '..', 'state', 'schedule-mode.json');

export const nativeAvailable = (sock) => typeof sock?.unscheduleMessage === 'function';

export const getMode = () => ({ native: false, unit: 'ms', ...(readJson(FILE, {}) || {}) });
export function setMode(patch) {
  const next = { ...getMode(), ...patch };
  writeJsonAtomic(FILE, next);
  return next;
}
export const nativeEnabled = (sock) => nativeAvailable(sock) && getMode().native === true;

const stamp = (ms) => (getMode().unit === 's' ? Math.floor(ms / 1000) : ms);

/** Schedules `content` (any sendMessage content) with WhatsApp itself. Returns the message key. */
export async function sendScheduled(sock, jid, content, whenMs) {
  const ts = stamp(whenMs);
  const sent = await sock.sendMessage(jid, { ...content, scheduledTimestamp: ts }, { scheduledTimestamp: ts, channelCtx: false });
  if (!sent?.key?.id) throw new Error('WhatsApp did not return a message key');
  return sent.key;
}

/** Cancels a natively scheduled message; tries the call shapes Baileys has used. */
export async function cancelScheduled(sock, key, jid) {
  if (!nativeAvailable(sock)) throw new Error('this Baileys build has no unscheduleMessage');
  const attempts = [() => sock.unscheduleMessage(key), () => sock.unscheduleMessage(jid, key.id), () => sock.unscheduleMessage(key.id)];
  let last;
  for (const run of attempts) {
    try { await run(); return true; } catch (e) { last = e; }
  }
  throw last || new Error('unscheduleMessage failed');
}
