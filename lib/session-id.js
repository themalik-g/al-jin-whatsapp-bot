// ─────────────────────────────────────────────
//  Al-Jin · lib/session-id.js
//  Connect with a short Session ID (Aljin + 8-10 letters/digits, e.g. Aljink7x2mq4p9a) made by the
//  Al-Jin session site, instead of pairing again.
//
//  The site keeps your login in its own SQLite file under that short ID. On start this file
//  downloads it ONCE over HTTPS and builds your local session file (instances/main/session/auth.db).
//
//  Settings (env / .env / panel variables / top of index.js):
//    SESSION_ID    Aljink7x2mq4p9a                   (empty = normal pairing)
//    SESSION_API   https://your-session-site.example (the address of the Al-Jin session site)
//    SESSION_SYNC  off   → never upload refreshed login data back to the site
// ─────────────────────────────────────────────
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { importSnapshot } from './sqlite-auth.js';

export const ID_RE = /^aljin[a-z0-9]{8,10}$/i;
const LEGACY_RE = /^JIN_/;
const DEFAULT_API = '';              // optional: put your site address here to skip SESSION_API
const MARKER = '.session-id';        // remembers WHICH session id the local files came from
const SYNC_DELAY_MS = 10 * 60 * 1000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const readSafe = (f) => { try { return fs.readFileSync(f, 'utf8').trim(); } catch { return ''; } };
const sha = (t) => crypto.createHash('sha256').update(t).digest('hex');

/** 'aLJINK7X2MQ4P9A' → 'Aljink7x2mq4p9a'; null when it is not a valid ID. */
export function normalizeId(s) {
  const t = String(s || '').trim();
  return ID_RE.test(t) ? 'Aljin' + t.slice(5).toLowerCase() : null;
}

export function sessionConfig(env = process.env) {
  const raw = String(env.SESSION_ID || env.JIN_SESSION_ID || '').trim();
  if (!raw) return null;
  if (LEGACY_RE.test(raw)) return { id: raw, error: 'this is an old JIN_ Session ID — link again on the new Al-Jin session site to get an "Aljin…" ID' };
  const id = normalizeId(raw);
  if (!id) return { id: raw, error: 'SESSION_ID is not valid — it must look like Aljink7x2mq4p9a (Aljin + 8 to 10 letters/digits)' };
  const api = String(env.SESSION_API || env.JIN_SESSION_API || DEFAULT_API).trim().replace(/\/+$/, '');
  if (!/^https?:\/\//i.test(api)) return { id, error: 'SESSION_API is missing — set it to the address of your Al-Jin session site' };
  return { id, api };
}

async function fetchLogin(cfg) {
  let err = null;
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch(`${cfg.api}/s/${cfg.id}`, { signal: AbortSignal.timeout(15000), headers: { accept: 'application/json' } });
      if (r.ok) return { text: await r.text() };
      if (r.status === 404) return { err: new Error('Session ID not found — check it was copied completely') };
      if (r.status === 429) return { err: new Error('too many tries from this address — wait a few minutes and start again') };
      err = new Error(`session site answered HTTP ${r.status}`);
    } catch (e) { err = new Error(`could not reach the session site (${e?.message || e})`); }
    if (i < 2) await sleep(1500 * (i + 1));
  }
  return { err };
}

/**
 * Makes sure `dir` (…/instances/main/session) holds the login of SESSION_ID (as auth.db).
 * Never throws. Returns { skipped } | { ok, already } | { ok, restored } | { ok:false, error }.
 */
export async function restoreSession(dir, log = console.log) {
  const cfg = sessionConfig();
  if (!cfg) return { skipped: true };
  if (cfg.error) { log(`[session-id] ${cfg.error}`); return { ok: false, error: cfg.error }; }
  try {
    const creds = path.join(dir, 'creds.json');
    const have = fs.existsSync(creds);
    if (have && readSafe(path.join(dir, MARKER)) === cfg.id) return { ok: true, already: true };

    const { text, err } = await fetchLogin(cfg);
    if (err) { log(`[session-id] ${err.message}`); return { ok: false, error: err.message }; }
    let j = null; try { j = JSON.parse(text); } catch {}
    if (!(j?.creds || j)?.noiseKey) { const m = 'the stored login is not valid'; log(`[session-id] ${m}`); return { ok: false, error: m }; }

    if (have || fs.existsSync(path.join(dir, 'auth.db'))) {   // a different login is already here → keep it as a backup, never mix two logins
      try { fs.renameSync(dir, `${dir}.old-${Date.now()}`); } catch { fs.rmSync(dir, { recursive: true, force: true }); }
    }
    fs.mkdirSync(dir, { recursive: true });
    const n = importSnapshot(dir, j);
    fs.writeFileSync(path.join(dir, MARKER), cfg.id);
    log(`[session-id] login restored from your Session ID (${n} keys)`);
    return { ok: true, restored: true };
  } catch (e) {
    log(`[session-id] restore failed: ${e?.message || e}`);
    return { ok: false, error: e?.message || String(e) };
  }
}

// ─────────────────────────────────────────────
//  Helpers for commands that take a Session ID instead of a phone number
//  (.kb / .kbstart, .setsession, .addsession)
// ─────────────────────────────────────────────
const FIND_ID_RE = /JIN_[A-Za-z0-9]{24,64}/;

/** First Session ID found in any of the given texts (or null). */
export function findSessionId(...parts) {
  for (const p of parts) {
    const m = String(p ?? '').match(FIND_ID_RE);
    if (m && ID_RE.test(m[0])) return m[0];
  }
  return null;
}

/** Address of the session store: SESSION_API / JIN_SESSION_API variable, else the built-in default. */
export function sessionApiBase(env = process.env) {
  return String(env.SESSION_API || env.JIN_SESSION_API || DEFAULT_API || '').trim().replace(/\/+$/, '');
}

/** JIN_abcd…wxyz — safe to show in a chat. */
export const maskSessionId = (id) => (id && id.length > 14 ? `${id.slice(0, 8)}…${id.slice(-4)}` : '…');

/**
 * Downloads and validates the saved login of a Session ID.
 * Returns { creds, text } or { error }. Never throws.
 */
export async function downloadSessionCreds(id, api = sessionApiBase()) {
  try {
    if (!ID_RE.test(String(id || ''))) return { error: 'that is not a valid Session ID (it looks like JIN_xxxxxxxxxxxxxxxxxxxxxxxxxxxx)' };
    if (!/^https?:\/\//i.test(api || '')) return { error: 'SESSION_API is missing — set it (variable SESSION_API, or at the top of index.js) to the address of your session store' };
    const { text, err } = await fetchCreds({ id, api });
    if (err) return { error: err.message };
    let creds = null; try { creds = JSON.parse(text); } catch {}
    if (!creds?.noiseKey || !creds?.signedIdentityKey) return { error: 'the stored login is not valid' };
    return { creds, text };
  } catch (e) { return { error: e?.message || String(e) }; }
}

/** Phone number (digits) of the account inside a creds.json, or ''. */
export function numberFromCreds(creds) {
  const m = String(creds?.me?.id || '').match(/^(\d{8,15})(?::\d+)?@/);
  return m ? m[1] : '';
}

/**
 * Wraps Baileys' saveCreds: refreshed login data is uploaded back to the site (at most once per
 * 10 minutes) so a host that wipes its disk on restart still comes back with fresh data.
 */
export function wrapSaveCreds(saveCreds, dir, log = () => {}) {
  const cfg = sessionConfig();
  if (!cfg || cfg.error || /^(off|0|false|no)$/i.test(process.env.SESSION_SYNC || '')) return saveCreds;
  let timer = null, last = null;
  const push = async () => {
    timer = null;
    try {
      if (readSafe(path.join(dir, MARKER)) !== cfg.id) return;
      const text = fs.readFileSync(path.join(dir, 'creds.json'), 'utf8');
      if (!JSON.parse(text)?.me?.id) return;
      const h = sha(text);
      if (h === last) return;
      const r = await fetch(`${cfg.api}/s/${cfg.id}`, {
        method: 'PUT', body: text, headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout(15000),
      });
      if (r.ok) last = h; else log(`[session-id] sync skipped (HTTP ${r.status})`);
    } catch {}
  };
  return async (...a) => {
    const out = await saveCreds(...a);
    if (!timer) { timer = setTimeout(push, SYNC_DELAY_MS); timer.unref?.(); }
    return out;
  };
}
