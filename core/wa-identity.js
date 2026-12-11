// core/wa-identity.js
import fs from 'node:fs';
import path from 'node:path';
import { sessionPath } from './paths.js';

// Same tuple as Browsers.androidPhone('Chrome') in the Android-companion forks: [os, browser, version].
// It is what shows under "Linked devices". The identity WhatsApp actually trusts (ANDROID_PHONE, which is
// what makes view-once media arrive) is injected by core/baileys-android-patch.js.
export const DEVICE_OS = process.env.WA_DEVICE_OS || 'Chrome';
export const DEVICE_BROWSER_NAME = process.env.WA_DEVICE_BROWSER || 'Android';
export const DEVICE_VERSION = process.env.WA_DEVICE_VERSION || '15';
export const DEVICE_BROWSER = [DEVICE_OS, DEVICE_BROWSER_NAME, DEVICE_VERSION];

// Toggle for WhatsApp Business accounts. Set WA_BUSINESS_ACCOUNT=1 in .env
// if the linked account is a Business account (primary shows <platform name="smbi">).
export const IS_BUSINESS_ACCOUNT =
  process.env.WA_BUSINESS_ACCOUNT === '1' || process.env.WA_BUSINESS_ACCOUNT === 'true';

// Bump when the identity WhatsApp stores at pairing time changes → older sessions get a re-pair warning.
export const IDENTITY_PROFILE = 'android-companion-v2';

function markerFile() {
  try {
    return path.join(sessionPath(), 'device-identity.json');
  } catch {
    return null;
  }
}

/**
 * Call right before the socket is created for a session that is NOT registered yet (about to pair).
 * It records which identity the phone will link, so a later check can tell new sessions from old ones.
 */
export function stampIdentity() {
  const file = markerFile();
  if (!file) return;
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(
      file,
      JSON.stringify(
        {
          profile: IDENTITY_PROFILE,
          os: DEVICE_OS,
          browser: DEVICE_BROWSER_NAME,
          version: DEVICE_VERSION,
          business: IS_BUSINESS_ACCOUNT,
          stampedAt: Date.now(),
        },
        null,
        2
      )
    );
  } catch {}
}

/**
 * Warns when the session on disk was paired under a different identity than the code now uses.
 * (No marker at all = the session was paired before this feature existed → treated as the old web identity.)
 */
export function checkIdentityDrift(log = console.log) {
  const file = markerFile();
  if (!file) return { changed: false, previous: null };

  let previous = null;
  try {
    previous = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    /* no marker */
  }

  const changed =
    !previous ||
    previous.profile !== IDENTITY_PROFILE ||
    previous.business !== IS_BUSINESS_ACCOUNT;

  if (changed) {
    log(
      `⚠ no Android-identity marker for this session. If it was linked before the Android patch (or its creds.json was ` +
        `imported), WhatsApp treats it as a web device and will NOT send view-once media to it. Fix: stop the bot, ` +
        `delete this session's "session" folder, start again and pair with a NEW code.`
    );
  }
  return { changed, previous };
}
