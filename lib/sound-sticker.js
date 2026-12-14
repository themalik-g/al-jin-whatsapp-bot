// ─────────────────────────────────────────────
// Al-Jin · lib/sound-sticker.js
// Native WhatsApp sound stickers (one message: sticker + audio).
// Baileys 7.2.1 can RECEIVE them; it has no official "send" option yet, so the message is built here.
// Before using it we check that the installed proto really keeps the audio field (protobuf silently
// drops unknown fields). If it does not, soundStickerField() returns null and .sticker falls back to
// sticker + separate audio. Turn off with WA_SOUND_STICKER=0.
// Uses only public Baileys calls — no node_modules edit, nothing touches login or the socket.
// ─────────────────────────────────────────────
import * as BaileysNS from '@whiskeysockets/baileys';
import { newsletterContext } from './buttons.js';
import { markOwn } from './i18n.js';

const B = (n) => BaileysNS[n] ?? BaileysNS.default?.[n];
let cachedField;

/** Name of the audio field inside stickerMessage, or null when this Baileys build cannot encode it. */
export function soundStickerField(proto = B('proto')) {
  if (cachedField !== undefined) return cachedField;
  cachedField = null;
  for (const field of ['audioMessage', 'audio']) {
    try {
      const msg = proto.Message.fromObject({ audioStickerMessage: { message: { stickerMessage: { [field]: { seconds: 7 } } } } });
      const back = proto.Message.decode(proto.Message.encode(msg).finish());
      if (Number(back.audioStickerMessage?.message?.stickerMessage?.[field]?.seconds) === 7) { cachedField = field; break; }
    } catch {}
  }
  return cachedField;
}

export const soundStickersEnabled = () => process.env.WA_SOUND_STICKER !== '0' && !!soundStickerField();

/** Sends one sticker that carries its own Ogg/Opus audio. Throws if it cannot. */
export async function sendSoundSticker(sock, chat, { stickerPath, audioPath, seconds, isAnimated }, { quoted } = {}) {
  const field = soundStickerField();
  if (!field) throw new Error('this Baileys build cannot encode sound stickers');
  const prepare = B('prepareWAMessageMedia');
  const upload = { upload: sock.waUploadToServer };

  const { stickerMessage } = await prepare({ sticker: { url: stickerPath }, ...(isAnimated ? { isAnimated: true } : {}) }, upload);
  const { audioMessage } = await prepare({ audio: { url: audioPath }, mimetype: 'audio/ogg; codecs=opus', ...(seconds ? { seconds } : {}) }, upload);

  const quote = quoted?.key?.id && quoted.message ? {
    stanzaId: quoted.key.id,
    participant: quoted.key.participant || (quoted.key.fromMe ? B('jidNormalizedUser')(sock.user?.id) : quoted.key.remoteJid),
    quotedMessage: quoted.message,
  } : {};
  const contextInfo = String(chat).endsWith('@newsletter') ? quote : newsletterContext(quote);

  const content = B('proto').Message.fromObject({
    audioStickerMessage: { message: { stickerMessage: { ...stickerMessage, contextInfo, [field]: audioMessage } } },
  });
  const messageId = B('generateMessageIDV2')(sock.user?.id);
  markOwn(messageId);
  await sock.relayMessage(chat, content, { messageId });
  return messageId;
}
