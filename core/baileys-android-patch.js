// core/baileys-android-patch.js
// ─────────────────────────────────────────────────────────────────────────────
// Al-Jin's OWN "Android companion" identity (no third-party Baileys fork needed).
//
// WHY: since late 2026 WhatsApp no longer fans out view-once media to "web-class" linked devices.
// Those sessions only get an empty stub (`view_once_unavailable_fanout`). A device that registers as
// an ANDROID_PHONE companion IS served the real media. The forks that "have view-once" do exactly
// this (DeviceProps.platformType = ANDROID_PHONE + a MACOS web handshake, because WhatsApp rejects
// Platform.WEB). We do the same thing here, at runtime, on the stock @whiskeysockets/baileys:
//
//   registration (DeviceProps)  → platformType = ANDROID_PHONE (16)      ← what makes WA send view-once
//   handshake    (ClientPayload)→ userAgent MACOS / "Mac" / 14.4.1 / 23E224, webInfo = WEB_BROWSER
//                                  (Business accounts: SMB_ANDROID / "Android" / 14)
//
// IMPORTANT: the identity is fixed when the phone links the device. A session that was paired before
// this patch is still a web-class device → delete its session folder and pair again.
//
// Safe by design: every wrapper is idempotent, never throws, and falls back to a no-op (with a log
// line) if a Baileys release moves something. Nothing in node_modules is edited.
// ─────────────────────────────────────────────────────────────────────────────
import * as BaileysNS from '@whiskeysockets/baileys';

const proto = BaileysNS.proto || BaileysNS.default?.proto;

export const IS_BUSINESS =
  process.env.WA_BUSINESS_ACCOUNT === '1' || process.env.WA_BUSINESS_ACCOUNT === 'true';

const log = (...a) => console.log('[android-patch]', ...a);
const dbg = (...a) => { if (process.env.WA_PATCH_DEBUG) console.error('[android-patch:debug]', ...a); };

// Enum values (looked up from the loaded proto first, hard-coded fallback = WA's published numbers)
const E = (path, fallback) => {
  try { const v = path.reduce((o, k) => o?.[k], proto); return typeof v === 'number' ? v : fallback; } catch { return fallback; }
};
export const PLATFORM = {
  ANDROID_PHONE: E(['DeviceProps', 'PlatformType', 'ANDROID_PHONE'], 16),     // DeviceProps.platformType
  MACOS:         E(['ClientPayload', 'UserAgent', 'Platform', 'MACOS'], 24),   // UserAgent.platform
  SMB_ANDROID:   E(['ClientPayload', 'UserAgent', 'Platform', 'SMB_ANDROID'], 10),
  WEB_BROWSER:   E(['ClientPayload', 'WebInfo', 'WebSubPlatform', 'WEB_BROWSER'], 0),
};

const stats = { deviceProps: 0, clientPayload: 0, wrapped: [], skipped: [] };

/** Mutates the DeviceProps that Baileys sends at registration (this is what WhatsApp stores for the device). */
export function patchDeviceProps(m) {
  if (!m || typeof m !== 'object') return m;
  m.platformType = PLATFORM.ANDROID_PHONE;
  stats.deviceProps++;
  if (stats.deviceProps === 1) log(`registration: DeviceProps.platformType → ANDROID_PHONE (${PLATFORM.ANDROID_PHONE})`);
  return m;
}

/** Mutates the ClientPayload (registration + every login), so both always carry the SAME identity. */
export function patchClientPayload(m) {
  if (!m || typeof m !== 'object') return m;
  if (!m.userAgent || typeof m.userAgent !== 'object') m.userAgent = {};
  const ua = m.userAgent;
  if (IS_BUSINESS) {
    ua.platform = PLATFORM.SMB_ANDROID; ua.device = 'Android'; ua.osVersion = '14'; ua.osBuildNumber = '14';
  } else {
    ua.platform = PLATFORM.MACOS; ua.device = 'Mac'; ua.osVersion = '14.4.1'; ua.osBuildNumber = '23E224';
  }
  // webInfo must exist even when browser[1] is "Android" (Baileys omits it then → registration is rejected)
  if (!m.webInfo) m.webInfo = { webSubPlatform: PLATFORM.WEB_BROWSER };
  stats.clientPayload++;
  if (stats.clientPayload === 1) log(`handshake: userAgent → ${IS_BUSINESS ? 'SMB_ANDROID/Android' : 'MACOS/Mac 14.4.1'} + webInfo`);
  return m;
}

// Replace obj[key] with a wrapper. Works on plain writable props AND on frozen/getter-only ones
// (falls back to Object.defineProperty). Never throws. Marks the wrapper so it is applied only once.
function wrap(obj, key, label, make) {
  try {
    const orig = obj?.[key];
    if (typeof orig !== 'function') { stats.skipped.push(label); return dbg(`${label}: not a function — skipped`); }
    if (orig.__aljinAndroid) return;                     // already wrapped (module loaded twice)
    const wrapped = make(orig);
    wrapped.__aljinAndroid = true;
    try { obj[key] = wrapped; }
    catch { Object.defineProperty(obj, key, { value: wrapped, writable: true, configurable: true }); }
    if (obj[key] !== wrapped) throw new Error('assignment ignored');
    stats.wrapped.push(label);
  } catch (e) { stats.skipped.push(label); dbg(`${label}: not patchable — skipped:`, e?.message); }
}

if (!proto) {
  log('WARNING: Baileys `proto` export not found — Android identity NOT applied (view-once will not arrive).');
} else {
  // DeviceProps — encode is what Baileys calls (proto.DeviceProps.encode(companion).finish())
  wrap(proto.DeviceProps, 'encode', 'DeviceProps.encode', (orig) => function (message, ...r) {
    try { patchDeviceProps(message); } catch (e) { dbg('DeviceProps.encode:', e?.message); }
    return orig.call(this, message, ...r);
  });
  wrap(proto.DeviceProps, 'fromObject', 'DeviceProps.fromObject', (orig) => function (object, ...r) {
    try { patchDeviceProps(object); } catch (e) { dbg('DeviceProps.fromObject:', e?.message); }
    return orig.call(this, object, ...r);
  });
  // ClientPayload — Baileys builds it with fromObject (login + registration); encode/create covered too
  for (const k of ['fromObject', 'create', 'encode']) {
    wrap(proto.ClientPayload, k, `ClientPayload.${k}`, (orig) => function (arg, ...r) {
      try { patchClientPayload(arg); } catch (e) { dbg(`ClientPayload.${k}:`, e?.message); }
      return orig.call(this, arg, ...r);
    });
  }
  if (!stats.wrapped.some((l) => l.startsWith('DeviceProps')) || !stats.wrapped.some((l) => l.startsWith('ClientPayload'))) {
    log(`WARNING: could not hook Baileys protobufs (skipped: ${stats.skipped.join(', ')}). View-once will not arrive; set WA_PATCH_DEBUG=1 and send me the output.`);
  }
}

/** For logging at startup. `registrationSeen` becomes true only once Baileys really used the patched DeviceProps. */
export function androidPatchStatus() {
  return {
    hooked: stats.wrapped.slice(),
    skipped: stats.skipped.slice(),
    registrationSeen: stats.deviceProps > 0,
    handshakeSeen: stats.clientPayload > 0,
    business: IS_BUSINESS,
  };
}

/** Kept so existing imports (start.js) keep working. The socket needs no wrapping any more. */
export function applyAndroidCompanionPatch(makeWASocket) { return makeWASocket; }
