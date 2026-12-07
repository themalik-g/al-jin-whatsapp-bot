// core/baileys-android-patch.js
import { proto } from '@whiskeysockets/baileys';

const PLATFORM = {
  ANDROID: 0,
  SMB_ANDROID: 10,
  MACOS: 24,
};

const WEB_BROWSER_SUB =
  proto.ClientPayload?.WebInfo?.WebSubPlatform?.WEB_BROWSER ?? 0;
const RELEASE_CHANNEL =
  proto.ClientPayload?.UserAgent?.ReleaseChannel?.RELEASE ?? 0;
const ANDROID_PHONE_TYPE =
  proto.DeviceProps?.PlatformType?.ANDROID_PHONE ?? 16;

const MODE = (process.env.WA_PLATFORM_MODE || 'smb').toLowerCase();
const IS_BUSINESS =
  process.env.WA_BUSINESS_ACCOUNT === '1' || process.env.WA_BUSINESS_ACCOUNT === 'true';

function pickPlatform() {
  if (MODE === 'smb') return PLATFORM.SMB_ANDROID;
  if (MODE === 'android') return PLATFORM.ANDROID;
  if (MODE === 'macos') return PLATFORM.MACOS;
  // auto: SMB_ANDROID for business, ANDROID for personal (though issue #2782 shows ANDROID may be rejected on business)
  return IS_BUSINESS ? PLATFORM.SMB_ANDROID : PLATFORM.SMB_ANDROID;
}

const DEVICE_INFO = {
  platform: pickPlatform(),
  device: process.env.WA_DEVICE_MODEL || 'Pixel 7',
  osVersion: process.env.WA_OS_VERSION || '14',
  osBuildNumber: process.env.WA_OS_BUILD || 'UP1A.231005.007',
  manufacturer: process.env.WA_MANUFACTURER || 'Google',
  appVersion: { primary: 2, secondary: 24, tertiary: 25, quaternary: 100 },
};

if (process.env.WA_PATCH_DEBUG) {
  console.log('[android-patch] mode:', MODE, '| platform:', DEVICE_INFO.platform,
    '| device:', DEVICE_INFO.device, '| os:', DEVICE_INFO.osVersion);
}

// ── Patch 1: rewrite UserAgent + force webInfo present on every ClientPayload ──
const _origFromObject = proto.ClientPayload.fromObject;
proto.ClientPayload.fromObject = function patchedFromObject(object) {
  try {
    if (object) {
      if (!object.userAgent) object.userAgent = {};
      object.userAgent.platform = DEVICE_INFO.platform;
      object.userAgent.device = DEVICE_INFO.device;
      object.userAgent.osVersion = DEVICE_INFO.osVersion;
      object.userAgent.osBuildNumber = DEVICE_INFO.osBuildNumber;
      object.userAgent.manufacturer = DEVICE_INFO.manufacturer;
      object.userAgent.releaseChannel = RELEASE_CHANNEL;
      object.userAgent.appVersion = DEVICE_INFO.appVersion;

      // Issue #2782: webInfo must be present; Baileys omits it for android browsers.
      if (!object.webInfo) {
        object.webInfo = { webSubPlatform: WEB_BROWSER_SUB };
      }
    }
  } catch (e) {
    if (process.env.WA_PATCH_DEBUG) console.error('[android-patch] ClientPayload:', e?.message);
  }
  return _origFromObject.call(this, object);
};

// ── Patch 2: cosmetic DeviceProps.platformType = ANDROID_PHONE ──
// Issue #2782: the phone label is "Android Phone" for every platform value, so this
// is cosmetic; kept so Linked Devices looks right even on the macos fallback.
const _origDevicePropsEncode = proto.DeviceProps.encode;
proto.DeviceProps.encode = function patchedDevicePropsEncode(message) {
  try {
    if (message) message.platformType = ANDROID_PHONE_TYPE;
  } catch (e) {
    if (process.env.WA_PATCH_DEBUG) console.error('[android-patch] DeviceProps:', e?.message);
  }
  return _origDevicePropsEncode.call(this, message);
};

// ── Wrapper: keep the pairing stanza on the Chrome path ──
// Baileys already hardcodes companion_platform_id = Chrome(1) inside requestPairingCode.
// This wrapper only swaps the browser tuple to Chrome during the pairing call so any
// version that derives the companion id from browser[1] also lands on Chrome.
export function applyAndroidCompanionPatch(makeWASocket) {
  return function patchedMakeWASocket(config) {
    const sock = makeWASocket(config);

    if (typeof sock.requestPairingCode === 'function') {
      const orig = sock.requestPairingCode.bind(sock);
      sock.requestPairingCode = async function patchedRequestPairingCode(number, customCode) {
        const originalBrowser = config.browser;
        if (originalBrowser) {
          config.browser = [originalBrowser[0], 'Chrome', originalBrowser[2]];
        }
        try {
          return await orig(number, customCode);
        } finally {
          if (originalBrowser) config.browser = originalBrowser;
        }
      };
    }

    return sock;
  };
}

export function platformInfo() {
  return {
    mode: MODE,
    platform: DEVICE_INFO.platform,
    platformName: Object.keys(PLATFORM).find(k => PLATFORM[k] === DEVICE_INFO.platform),
    isBusiness: IS_BUSINESS,
    device: DEVICE_INFO.device,
    osVersion: DEVICE_INFO.osVersion,
  };
}
