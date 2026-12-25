// ─────────────────────────────────────────────
// Al-Jin · modules/theme.js
// Chat Wallpapers & Profile Picture (DP) commands
// ─────────────────────────────────────────────
import { downloadContentFromMessage } from '@whiskeysockets/baileys';
import { sendWithCta } from '../lib/buttons.js';
import { setChatTheme } from '../lib/chat-theme.js';
import { isSenderAdmin, isBotAdmin } from '../lib/x.js';
import { isOwner } from '../core/identity.js';
import { WALLPAPER_PRESETS, COLORS, STOCK, ANIMATED } from '../lib/theme-commands.js';

export { WALLPAPER_PRESETS };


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
    throw new Error(`Could not download the replied image: ${e.message}`);
  }
}

// ─────────────────────────────────────────────
// Wallpaper / theme handler — changes the theme everyone in the chat sees
// ─────────────────────────────────────────────
const SIGN = `\n\nProvided by 𝐀𝐥-𝐉𝐢𝐧`;

// 'Royal Blue', 'royal-blue' and 'royal_blue' all match the same name
const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9#@]/g, '');
const find = (list, value) => list.find((x) => norm(x) === norm(value));
const pick = (list, value) => {
  const found = find(list, value);
  if (!found) throw new Error(`"${value}" is not available. Choose one of: ${list.join(', ')}`);
  return found;
};

/**
 * Turns what was typed after .wp into { preset } | { theme, label } | null (nothing typed).
 * Accepts the keyword form (color / solid / stock / anim) or just a name.
 */
export function parseWp(args = []) {
  const words = args.filter(Boolean);
  if (!words.length) return null;
  const sub = words[0].toLowerCase();
  const rest = words.slice(1).join(' ');
  const color = (name) => ({ theme: { colorScheme: name }, label: `Colors: ${name}` });
  const stock = (name) => ({ theme: { wallpaper: { type: 'stock', id: `wallpaper_${name}_001` } }, label: `WhatsApp wallpaper: ${name}` });
  const anim = (id) => ({ theme: { wallpaper: { type: 'animated', id } }, label: `Animated wallpaper: ${id}` });

  if (sub === 'color' || sub === 'colour') return color(pick(COLORS, rest));
  if (sub === 'stock') return stock(pick(STOCK, rest));
  if (sub === 'anim' || sub === 'animated') return anim(pick(ANIMATED, rest));
  if (sub === 'solid') {
    return { theme: { wallpaper: { type: 'solid', light: words[1], dark: words[2] } }, label: `One color: ${words.slice(1, 3).join(' / ')}` };
  }

  // no keyword: match the whole text as a preset, color, stock or animated name
  const all = words.join(' ');
  const preset = WALLPAPER_PRESETS.find((w) => String(w.id) === all || norm(w.name) === norm(all));
  if (preset) return { preset };
  if (find(COLORS, all)) return color(find(COLORS, all));
  if (find(STOCK, all)) return stock(find(STOCK, all));
  if (find(ANIMATED, all)) return anim(find(ANIMATED, all));
  throw new Error(`I don't know "${all}". Send .wp to see every option.`);
}

// The theme changes for everyone, so: group admins (or the owner) in groups, only the owner in private chats
async function refusal(sock, chat, msg) {
  const owner = msg.key.fromMe || isOwner(msg.key.participant || msg.key.remoteJid);
  if (!chat.endsWith('@g.us')) return owner ? null : 'Only the owner can change this chat\'s theme.';
  const meta = await sock.groupMetadata(chat);
  if (!owner && !(await isSenderAdmin(sock, chat, msg))) return 'Only group admins can change the group theme.';
  // if only admins may edit group info, phones silently ignore a theme from a non-admin
  if (meta.restrict && !(await isBotAdmin(sock, chat))) return 'Make me an admin first, or WhatsApp ignores the theme.';
  return null;
}

function helpText() {
  let text = `🖼️ *Chat Theme*\n\n`;
  text += `• \`.wp1\` to \`.wp10\`, or a preset name: \`.wp deep space\`\n`;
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
  const typed = msg.message?.conversation || msg.message?.extendedTextMessage?.text
    || msg.message?.imageMessage?.caption || '.wp';
  let step = 'reading the command';
  try {
    const isReset = indexOverride === 'reset' || String(args[0] || '').toLowerCase() === 'reset';
    let parsed = null;
    if (!isReset) parsed = parseWp(indexOverride ? [String(indexOverride)] : args);

    let theme = isReset ? false : parsed?.theme ?? null;
    let label = parsed?.label || '';
    const preset = parsed?.preset || null;
    step = 'downloading the replied image';
    const quoted = !isReset && !parsed ? await extractQuotedImageBuffer(msg) : null;
    if (theme === null && !preset && !quoted) return say(helpText());

    step = 'checking admin permissions';
    const denied = await refusal(sock, chat, msg);
    if (denied) return say(`⛔ ${denied}${SIGN}`);

    if (preset) {
      step = 'downloading the preset picture';
      const response = await fetch(`${preset.url}&fm=jpg`);
      if (!response.ok) throw new Error(`Failed to fetch wallpaper image (HTTP ${response.status})`);
      theme = { wallpaper: { type: 'custom', image: Buffer.from(await response.arrayBuffer()) } };
      label = preset.name;
    } else if (quoted) {
      theme = { wallpaper: { type: 'custom', image: quoted } };
      label = 'your photo';
    }

    step = theme?.wallpaper?.type === 'custom' ? 'uploading the wallpaper / sending the theme' : 'sending the theme';
    await setChatTheme(sock, chat, theme);

    return say(theme === false
      ? `🖼️ *Chat Theme Removed*${SIGN}`
      : `🖼️ *Chat Theme Sent*\n\n• ${label}\n\n_Phones without shared themes yet, and WhatsApp Web, keep the old look._${SIGN}`);
  } catch (e) {
    console.error('[wpCommand] error:', step, e);
    const code = e?.output?.statusCode || e?.code;
    const cause = e?.cause?.message;
    await say(`❌ *Command failed*\n\n• *Command:* ${typed}\n• *Step:* ${step}\n• *Error:* ${e?.message || e}`
      + `${code ? `\n• *Code:* ${code}` : ''}${cause ? `\n• *Cause:* ${cause}` : ''}${SIGN}`);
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
