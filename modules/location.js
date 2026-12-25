// modules/location.js — location request + handler
import { newsletterContext } from '../lib/buttons.js';
import { digitsOf } from '../core/identity.js';

export async function reqlocationCommand(sock, chat, msg) {
  const text = '📍 *Location Request*\n\nTap *Send location* below, or use 📎 Attach → Location.\n\n_Provided by 𝐀𝐥-𝐉𝐢𝐧_';
  try {
    await sock.sendMessage(chat, { text, contextInfo: newsletterContext() }, { quoted: msg });
    // Baileys 7.3+ built-in location prompt (it carries no text of its own)
    await sock.sendMessage(chat, { requestLocation: true }, { quoted: msg, channelCtx: false });
  } catch (e) {
    console.error('[reqlocation]', e?.message || e);
    await sock.sendMessage(chat, { text: '⚠️ The location button could not be sent. Use 📎 Attach → Location.' }, { quoted: msg }).catch(() => {});
  }
}

export async function handleIncomingLocation(sock, chat, msg) {
  try {
    const loc = msg.message?.locationMessage || msg.message?.liveLocationMessage;
    if (!loc) return;
    const sender = msg.key.participant || msg.key.remoteJid;
    const lat = loc.degreesLatitude;
    const lng = loc.degreesLongitude;
    const name = loc.name || loc.address || 'Shared Location';
    const text = [
      '📍 *Location Received*',
      '',
      `• *From:* @${digitsOf(sender)}`,
      `• *Latitude:* \`${lat}\``,
      `• *Longitude:* \`${lng}\``,
      name !== 'Shared Location' ? `• *Label:* ${name}` : '',
      `• *Google Maps:* https://maps.google.com/?q=${lat},${lng}`,
      '',
      'Provided by 𝐀𝐥-𝐉𝐢𝐧',
    ].filter(Boolean).join('\n');

    await sock.sendMessage(
      chat,
      { text, mentions: [sender], contextInfo: newsletterContext() },
      { quoted: msg }
    );
  } catch (e) {
    console.error('[handleIncomingLocation]', e.message);
  }
}
