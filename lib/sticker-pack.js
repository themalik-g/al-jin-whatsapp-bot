// ─────────────────────────────────────────────
//  Al-Jin · lib/sticker-pack.js
//  Sends a list of WebP stickers as ONE real WhatsApp sticker pack (Baileys 7.2.4+, up to 60 stickers).
//  If the installed Baileys cannot send packs (or WhatsApp refuses), the stickers are sent one by one
//  instead — each already carries the pack name/author, so nothing is lost.
//  Opt out of the native path with the env var  STICKERPACK_NATIVE=off.
// ─────────────────────────────────────────────
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const MAX_PACK = 60;

/**
 * @param {Array<{ webp: Buffer, emojis?: string[], animated?: boolean }>} stickers
 * @returns {Promise<'native'|'individual'>}
 */
export async function sendStickerPack(sock, chat, quoted, { name, publisher, description, stickers }) {
  const list = stickers.slice(0, MAX_PACK);
  if (!list.length) throw new Error('no stickers to send');

  if (String(process.env.STICKERPACK_NATIVE || '').toLowerCase() !== 'off') {
    try {
      const items = list.map((s) => ({
        data: s.webp,                  // buffer (7.2.4 key)
        sticker: s.webp,               // same buffer under the older key name — harmless if unused
        emojis: s.emojis?.length ? s.emojis : ['✨'],
        accessibilityLabel: '',
        isAnimated: !!s.animated,
      }));
      await sock.sendMessage(chat, {
        stickerPack: { name, publisher, description: description || 'Made with Al-Jin', cover: list[0].webp, stickers: items },
      }, { quoted, channelCtx: false });
      return 'native';
    } catch (e) {
      console.error('[sticker-pack] native send failed, sending one by one:', e?.message || e);
    }
  }

  for (const s of list) {
    await sock.sendMessage(chat, { sticker: s.webp, ...(s.animated ? { isAnimated: true } : {}) }, { quoted });
    await sleep(700);
  }
  return 'individual';
}
