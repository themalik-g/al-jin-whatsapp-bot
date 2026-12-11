import * as BaileysNS from '@whiskeysockets/baileys';
const proto = BaileysNS.proto || BaileysNS.default?.proto;
const dbg = (...a) => { if (process.env.WA_PATCH_DEBUG) console.error('[android-patch]', ...a); };

// Replace obj[key] with a wrapper; never throws (frozen / getter-only / missing -> skipped).
function wrap(obj, key, make) {
  try {
    const orig = obj?.[key];
    if (typeof orig !== 'function') return dbg(`${key} not found - skipped`);
    obj[key] = make(orig);
  } catch (e) { dbg(`${key} not patchable - skipped:`, e?.message); }
}

// ---- Configuration ----
//   WA_UA_ANDROID=0        -> disable everything below (back to stock behaviour + old Mac identity)
//   WA_UA_PLATFORM=<n>     -> force userAgent.platform (default 0 = ANDROID, same as StableBail)
//   WA_UA_OSVER=<text>     -> osVersion (default 0.1; real Android versions break the handshake)
//   WA_UA_WEBINFO=1        -> keep webInfo in the payload (StableBail sends none)
//   WA_ANDROID_TUPLE=a,b,c -> browser tuple handed to Baileys (default Android,Chrome,15, see Patch 3)
//   WA_BUSINESS_ACCOUNT=1  -> use SMB_ANDROID platform
const off = (v) => ['0', 'false', 'off'].includes(String(v).toLowerCase());
const on = (v) => ['1', 'true', 'on'].includes(String(v).toLowerCase());
const ENABLED = !off(process.env.WA_UA_ANDROID ?? '1');
const IS_BUSINESS = on(process.env.WA_BUSINESS_ACCOUNT ?? '0');
const KEEP_WEBINFO = on(process.env.WA_UA_WEBINFO ?? '0');

const UAP = proto?.ClientPayload?.UserAgent?.Platform || {};
const PLATFORM = {
  ANDROID: UAP.ANDROID ?? 0,
  SMB_ANDROID: UAP.SMB_ANDROID ?? 10,
  MACOS: UAP.MACOS ?? 24,
};
const ANDROID_PHONE = proto?.DeviceProps?.PlatformType?.ANDROID_PHONE ?? 16;

// The tuple that makes STOCK Baileys emit StableBail's pairing stanza:
//   getCompanionPlatformId(['Android','Chrome',..]) -> 1 (Chrome)
//   display `${browser[1]} (${browser[0]})`          -> 'Chrome (Android)'
const TUPLE = (process.env.WA_ANDROID_TUPLE || 'Android,Chrome,15').split(',').map((s) => s.trim());

// ---- Patch 1: DeviceProps (registration only): platform = ANDROID_PHONE, os = 'Chrome' ----
wrap(proto?.DeviceProps, 'encode', (orig) => function patchedDevicePropsEncode(message) {
  try {
    if (ENABLED && message) {
      message.platformType = ANDROID_PHONE;
      if (message.os === TUPLE[0]) message.os = TUPLE[1] || 'Chrome'; // StableBail reports os 'Chrome'
    }
  } catch (e) { dbg('DeviceProps:', e?.message); }
  return orig.call(this, message);
});

// ---- Patch 2: userAgent of BOTH the registration and the login payload ----
let uaLogged = { registration: false, login: false };
wrap(proto?.ClientPayload, 'fromObject', (orig) => function patchedClientPayloadFromObject(object) {
  try {
    if (ENABLED && object) {
      const kind = (object.devicePairingData || object.regData) ? 'registration' : 'login';
      const ua = object.userAgent;
      const before = ua ? `platform=${ua.platform} device=${ua.device} os=${ua.osVersion}` : 'none';
      if (ua) {
        const forced = process.env.WA_UA_PLATFORM;
        ua.platform = forced !== undefined && forced !== '' ? Number(forced)
          : (IS_BUSINESS ? PLATFORM.SMB_ANDROID : PLATFORM.ANDROID);
        ua.device = 'Android';
        ua.osVersion = process.env.WA_UA_OSVER || '0.1';
        ua.osBuildNumber = '0.1';
      }
      if (!KEEP_WEBINFO) delete object.webInfo; // StableBail sends no webInfo for Android
      if (!uaLogged[kind]) {
        uaLogged[kind] = true;
        console.log(`[android-ua] ${kind} payload: was {${before}} -> now {platform=${ua?.platform} device=${ua?.device} os=${ua?.osVersion} webInfo=${object.webInfo ? 'yes' : 'no'}}`);
      }
    }
  } catch (e) { dbg('ClientPayload:', e?.message); }
  return orig.call(this, object);
});

// ---- Patch 3: browser tuple, applied when the socket is CREATED ----
// Baileys copies `browser` out of the config once, at creation, so changing config later (what the old
// patch tried inside requestPairingCode) never had any effect. We hand it the tuple up front instead.
export function applyAndroidCompanionPatch(makeWASocket) {
  return function patchedMakeWASocket(config) {
    let cfg = config;
    try {
      if (ENABLED && config && TUPLE.length >= 2) {
        cfg = { ...config, browser: TUPLE };
        console.log(`[android-ua] browser tuple -> [${TUPLE.join(', ')}] (pairing shows as "${TUPLE[1]} (${TUPLE[0]})")`);
      }
    } catch (e) { dbg('tuple:', e?.message); cfg = config; }
    return makeWASocket(cfg);
  };
}
