// ─────────────────────────────────────────────
// Al-Jin · modules/theme.js
// Chat Wallpapers & Profile Picture (DP) commands
// ─────────────────────────────────────────────
import { downloadContentFromMessage } from '@whiskeysockets/baileys';
import { sendWithCta } from '../lib/buttons.js';
import { setChatTheme } from '../lib/chat-theme.js';
import { isSenderAdmin, isBotAdmin } from '../lib/x.js';
import { isOwner } from '../core/identity.js';

// Preset Wallpaper configurations (High Resolution Curated Wallpapers)
export const WALLPAPER_PRESETS = [
  { id: 1, name: 'Aesthetic Mountain', url: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?w=1080&q=80' },
  { id: 2, name: 'Neon Cyberpunk', url: 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=1080&q=80' },
  { id: 3, name: 'Nature Forest', url: 'https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?w=1080&q=80' },
  { id: 4, name: 'Starry Galaxy', url: 'https://images.unsplash.com/photo-1519681393784-d120267933ba?w=1080&q=80' },
  { id: 5, name: 'Sunset Beach', url: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=1080&q=80' },
  { id: 6, name: 'Dark Minimalist', url: 'https://images.unsplash.com/photo-1550684848-fac1c5b4e853?w=1080&q=80' },
  { id: 7, name: 'Deep Space', url: 'https://images.unsplash.com/photo-1534447677768-be436bb09401?w=1080&q=80' },
  { id: 8, name: 'Neon Waves', url: 'https://images.unsplash.com/photo-1509114397022-ed747cca3f65?w=1080&q=80' },
  { id: 9, name: 'Forest Fog', url: 'https://images.unsplash.com/photo-1513836279014-a89f7a76ae86?w=1080&q=80' },
  { id: 10, name: 'Abstract Gradient', url: 'https://images.unsplash.com/photo-1541701494587-cb58502866ab?w=1080&q=80' },
];

async function extractQuotedImageBuffer(msg) {
  try {
    const q = msg.message?.extendedTextMessage?.contextInfo?.quotedMessage;
    const imageNode = q?.imageMessage || msg.message?.imageMessage;
    if (!imageNode) return null;

    const stream = await downloadContentFromMessage(imageNode, 'image');
    let buffer = Buffer.alloc(0);
    for await (const chunk of stream) {
      buffer = Buffer.concat([buffer, chunk]);
    }
    return buffer.length > 0 ? buffer : null;
  } catch (e) {
    console.error('[theme] extractQuotedImageBuffer failed:', e.message);
    return null;
  }
}

// ─────────────────────────────────────────────
// Wallpaper / theme handler — changes the theme everyone in the chat sees
// ─────────────────────────────────────────────
const SIGN = `\n\nProvided by 𝐀𝐥-𝐉𝐢𝐧`;

const COLORS = ['Default', 'WhatsApp-Green', 'Royal-Blue', 'Pearl-Indigo', 'Dark-Cerulean', 'Tyrian-Purple',
  'Dune-Mono', 'Sunset-Orange', 'Charcoal-Green', 'Merino-Teal', 'Persian-Plum', 'Brown', 'Cream', 'Emerald',
  'Lemon', 'Lime', 'Pink', 'Red', 'Sunrise-Orange', 'Warm-Yellow'];
const STOCK = ['sunset', 'copper_blue', 'neon_dusk', 'fresh_rose', 'orange', 'morning', 'peach', 'bloom', 'dusk',
  'laser', 'violet', 'leak', 'lilac', 'night', 'space', 'blue_gray', 'muk', 'late_night'];
const ANIMATED = ['gradient', 'iridescent', 'aurora', 'lavaLamp'];

const pick = (list, value) => {
  const found = list.find((x) => x.toLowerCase() === String(value || '').toLowerCase());
  if (!found) throw new Error(`Choose one of: ${list.join(', ')}`);
  return found;
};

// The theme changes for everyone, so: group admins (or the owner) in groups, only the owner in private chats
async function refusal(sock, chat, msg) {
  const owner = msg.key.fromMe || isOwner(msg.key.participant || msg.key.remoteJid);
  if (!chat.endsWith('@g.us')) return owner ? null : 'Only the owner can change this chat\'s theme.';
  if (!owner && !(await isSenderAdmin(sock, chat, msg))) return 'Only group admins can change the group theme.';
  const meta = await sock.groupMetadata(chat);
  // if only admins may edit group info, phones silently ignore a theme from a non-admin
  if (meta.restrict && !(await isBotAdmin(sock, chat))) return 'Make me an admin first, or WhatsApp ignores the theme.';
  return null;
}

function helpText() {
  let text = `🖼️ *Chat Theme*\n\n`;
  text += `• \`.wp1\` to \`.wp10\` — preset wallpaper\n`;
  text += `• Reply to a photo with \`.wp\` — use it as wallpaper\n`;
  text += `• \`.wp color Royal-Blue\` — chat colors\n`;
  text += `• \`.wp solid #587D6B\` — one-color wallpaper\n`;
  text += `• \`.wp stock sunset\` — WhatsApp's own pictures\n`;
  text += `• \`.wp anim aurora\` — animated wallpaper\n`;
  text += `• \`.reset wp\` — remove the theme\n\n*Presets*\n`;
  WALLPAPER_PRESETS.forEach((w) => { text += `*${w.id}.* ${w.name}\n`; });
  return `${text}\n*Colors:* ${COLORS.join(', ')}\n*Stock:* ${STOCK.join(', ')}\n*Animated:* ${ANIMATED.join(', ')}${SIGN}`;
}

export async function wpCommand(sock, chat, msg, args = [], indexOverride = null) {
  const say = (text) => sendWithCta(sock, chat, text, { quoted: msg });
  try {
    const sub = String(args[0] || '').toLowerCase();
    const isReset = indexOverride === 'reset' || sub === 'reset';

    let theme = null;
    let label = '';
    if (isReset) {
      theme = false;
    } else if (!indexOverride && sub === 'color') {
      const colorScheme = pick(COLORS, args[1]);
      theme = { colorScheme };
      label = colorScheme;
    } else if (!indexOverride && sub === 'solid') {
      theme = { wallpaper: { type: 'solid', light: args[1], dark: args[2] } };
      label = args.slice(1, 3).join(' / ');
    } else if (!indexOverride && sub === 'stock') {
      const name = pick(STOCK, args[1]);
      theme = { wallpaper: { type: 'stock', id: `wallpaper_${name}_001` } };
      label = name;
    } else if (!indexOverride && (sub === 'anim' || sub === 'animated')) {
      const id = pick(ANIMATED, args[1]);
      theme = { wallpaper: { type: 'animated', id } };
      label = id;
    }

    const idx = parseInt(indexOverride || args[0], 10);
    const preset = theme === null ? WALLPAPER_PRESETS[idx - 1] : null;
    const quoted = theme === null && !preset ? await extractQuotedImageBuffer(msg) : null;
    if (theme === null && !preset && !quoted) return say(helpText());

    const denied = await refusal(sock, chat, msg);
    if (denied) return say(`⛔ ${denied}${SIGN}`);

    if (preset) {
      const response = await fetch(`${preset.url}&fm=jpg`);
      if (!response.ok) throw new Error(`Failed to fetch wallpaper image (HTTP ${response.status})`);
      theme = { wallpaper: { type: 'custom', image: Buffer.from(await response.arrayBuffer()) } };
      label = preset.name;
    } else if (quoted) {
      theme = { wallpaper: { type: 'custom', image: quoted } };
      label = 'your photo';
    }

    await setChatTheme(sock, chat, theme);

    return say(theme === false
      ? `🖼️ *Chat Theme Removed*${SIGN}`
      : `🖼️ *Chat Theme Sent*\n\n• ${label}\n\n_Phones without shared themes yet, and WhatsApp Web, keep the old look._${SIGN}`);
  } catch (e) {
    console.error('[wpCommand] error:', e.message);
    await say(`❌ *Theme Error:* ${e.message}${SIGN}`);
  }
}

// ─────────────────────────────────────────────
// Chat Profile Picture / DP Handler
// ─────────────────────────────────────────────
export async function dpCommand(sock, chat, msg, args = []) {
  try {
    const imageBuffer = await extractQuotedImageBuffer(msg);
    if (!imageBuffer) {
      return sendWithCta(sock, chat, `🖼️ *Usage:* Reply to an image with \`.dp\` to set it as profile photo.\n\nProvided by 𝐀𝐥-𝐉𝐢𝐧`, { quoted: msg });
    }

    const targetJid = chat.endsWith('@g.us') ? chat : (sock.user?.id ? sock.user.id.split(':')[0] + '@s.whatsapp.net' : chat);
    await sock.updateProfilePicture(targetJid, imageBuffer);

    return sock.sendMessage(chat, {
      image: imageBuffer,
      caption: `🖼️ *Profile Picture Updated*\n\nSuccessfully updated photo.\n\nProvided by 𝐀𝐥-𝐉𝐢𝐧`
    }, { quoted: msg });
  } catch (e) {
    console.error('[dpCommand] error:', e.message);
    return sendWithCta(sock, chat, `❌ *Profile Photo Error:* ${e.message}\n\nProvided by 𝐀𝐥-𝐉𝐢𝐧`, { quoted: msg });
  }
}
