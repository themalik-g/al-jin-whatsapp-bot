// ─────────────────────────────────────────────
// Al-Jin · lib/chat-theme.js
// Sets / removes the theme everyone in a chat sees.
// Backport of WhiskeySockets/Baileys PR #3340 (merged, not yet released) for Baileys 7.3.0.
// Once a release includes it, this can become sock.sendMessage(chat, { chatTheme }).
// ─────────────────────────────────────────────
import fs from 'node:fs/promises';
import { proto, encryptedStream, MEDIA_PATH_MAP, MEDIA_HKDF_KEY_MAPPING } from '@whiskeysockets/baileys';

const WALLPAPER_MEDIA = 'chat-wallpaper-image';
// Baileys 7.3.0 does not know this media type yet (values from PR #3340)
MEDIA_PATH_MAP[WALLPAPER_MEDIA] ??= '/mms/chat-wallpaper-image';
MEDIA_HKDF_KEY_MAPPING[WALLPAPER_MEDIA] ??= 'Chat Wallpaper';

const argb = (hex) => {
  const m = /^#([\da-f]{6})$/i.exec(hex || '');
  if (!m) throw new Error('Colors must look like #RRGGBB');
  return parseInt(`ff${m[1]}`, 16);
};

const dimLevel = (dim) => {
  if (dim === undefined) return {};
  if (!(dim >= 0 && dim <= 1)) throw new Error('Dim must be between 0 and 1');
  return { dimLevel: dim };
};

async function uploadWallpaper(sock, image) {
  const { mediaKey, encFilePath, fileEncSha256, fileSha256 } = await encryptedStream(image, WALLPAPER_MEDIA);
  try {
    const { directPath } = await sock.waUploadToServer(encFilePath, {
      fileEncSha256B64: fileEncSha256.toString('base64'),
      mediaType: WALLPAPER_MEDIA,
    });
    if (!directPath) throw new Error('Wallpaper upload returned no directPath');
    return { directPath, mediaKey, fileEncSha256, fileSha256 };
  } finally {
    await fs.unlink(encFilePath).catch(() => {});
  }
}

async function wallpaperFields(sock, w) {
  switch (w.type) {
    case 'default':
      return { defaultWallpaper: {} };
    case 'solid':
      return { solidColor: { backgroundLightArgb: argb(w.light), backgroundDarkArgb: argb(w.dark || w.light) } };
    case 'stock':
      return { stockImage: { stockImageId: w.id, ...dimLevel(w.dim) } };
    case 'animated':
      return { animatedWallpaper: { animatedWallpaperId: w.id, ...dimLevel(w.dim) } };
    case 'custom': {
      const dim = dimLevel(w.dim);
      return { customImage: { ...(await uploadWallpaper(sock, w.image)), ...dim } };
    }
    default:
      throw new Error(`Unknown wallpaper type: ${w.type}`);
  }
}

/**
 * theme = false to remove, or { colorScheme?, wallpaper? }. The part left out stays as it is.
 * wallpaper.type: default | solid | stock | animated | custom (custom takes a JPEG Buffer in `image`).
 */
export async function setChatTheme(sock, jid, theme) {
  if (!/@(g\.us|s\.whatsapp\.net|lid)$/.test(jid)) {
    throw new Error('Chat themes work only in groups and private chats');
  }
  const setting = {};
  if (theme === false) {
    setting.clearTheme = true;
  } else {
    if (!theme?.colorScheme && !theme?.wallpaper) throw new Error('A theme needs a color or a wallpaper');
    if (theme.colorScheme) setting.colorSchemeId = theme.colorScheme;
    if (theme.wallpaper) Object.assign(setting, await wallpaperFields(sock, theme.wallpaper));
  }
  // stamped after any upload: phones keep the newest theme
  setting.settingTimestampMs = Date.now();

  const message = proto.Message.fromObject({
    protocolMessage: {
      type: proto.Message.ProtocolMessage.Type.CHAT_THEME_SETTING,
      chatThemeSetting: setting,
    },
  });
  // Android ignores a theme unless it is sent as type="media" mediatype="chat_theme"
  return sock.relayMessage(jid, message, {
    encMediaType: 'chat_theme',
    awaitServerAck: true, // throw if WhatsApp's server rejects it
    additionalAttributes: { type: 'media' },
  });
}
