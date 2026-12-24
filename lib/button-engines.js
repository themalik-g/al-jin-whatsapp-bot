// lib/button-engines.js — turns a command's buttons into a message WhatsApp will actually show,
// then sends it with the chosen engine: 'baileys' (Baileys 7.3+ built-in) or 'builtin' (lib/native-buttons.js).
import { sendNativeButtons, sendNativeList } from './native-buttons.js';
import { translateContent } from './i18n.js';
import { getButtonEngine } from '../core/settings.js';

const clip = (s, n) => { s = String(s ?? ''); return s.length > n ? `${s.slice(0, n - 1)}…` : s; };
const parse = (b) => { try { return JSON.parse(b.buttonParamsJson || '{}'); } catch { return {}; } };
const CTA = ['cta_url', 'cta_copy', 'cta_call'];

// WhatsApp rules: quick replies (max 10) OR link/copy/call buttons (max 3), never mixed
// (WhatsApp Web drops mixed sets). Menus go out as list messages. Whatever cannot be a button
// is written into the body so it is never lost.
export function planMessage({ body = '', buttons = [] }, { asList = false, generic = new Set() } = {}) {
  const quick = [];
  const ctas = [];
  const sections = [];
  const notes = [];
  let listTitle = '';
  for (const b of buttons) {
    const p = parse(b);
    if (b.name === 'quick_reply' && p.display_text) quick.push(b);
    else if (b.name === 'single_select') {
      listTitle ||= p.title;
      for (const s of p.sections || []) {
        const rows = (s.rows || []).filter((r) => r?.title).map((r) => ({
          id: r.id || r.title, title: clip(r.title, 24), description: clip(r.description, 72),
        }));
        if (rows.length) sections.push({ title: clip(s.title || 'Options', 24), rows });
      }
    } else if (CTA.includes(b.name)) ctas.push(b);
    else if (b.name === 'open_webview' && p.link) ctas.push({ name: 'cta_url', buttonParamsJson: JSON.stringify({ display_text: p.title, url: p.link }) });
    else if (b.name === 'send_location') notes.push('📍 Share your location: tap 📎 Attach → Location.');
  }

  const useList = sections.length > 0 || quick.length > 10 || (asList && quick.length > 0);
  if (useList && quick.length) {
    const rows = quick.map((b) => { const p = parse(b); return { id: p.id || p.display_text, title: clip(p.display_text, 24), description: '' }; });
    sections.unshift({ title: 'Options', rows });
  }

  const native = useList ? [] : quick.length ? quick : ctas.slice(0, 3);
  for (const b of ctas) {
    if (native.includes(b) || generic.has(b.buttonParamsJson)) continue;
    const p = parse(b);
    const value = p.url || p.copy_code || p.phone_number;
    if (value && !String(body).includes(value)) notes.push(`${p.display_text || 'Link'}: ${value}`);
  }
  const text = [body, notes.join('\n')].filter(Boolean).join('\n\n') || ' ';

  if (useList) return { type: 'list', body: text, buttonText: clip(listTitle || 'Select option', 20), sections };
  if (native.length) return { type: 'flow', body: text, buttons: native };
  return null;
}

const mediaOf = ({ image, video, document }) => (image ? { image } : video ? { video } : document
  ? { document, mimetype: document.mimetype || 'application/octet-stream', fileName: document.fileName || 'file' }
  : null);

async function viaBaileys(sock, jid, plan, o, quoted) {
  const mentions = o.mentions?.length ? { mentions: o.mentions } : {};
  const options = { quoted, channelCtx: false };
  if (plan.type === 'list') {
    return sock.sendMessage(jid, { list: {
      title: o.header || '', body: plan.body, footer: o.footer || '', buttonText: plan.buttonText, sections: plan.sections,
    }, ...mentions }, options);
  }
  const header = mediaOf(o) || (o.header ? { title: o.header } : null);
  return sock.sendMessage(jid, { interactive: {
    ...(header ? { header } : {}),
    body: plan.body,
    ...(o.footer ? { footer: o.footer } : {}),
    nativeFlow: { buttons: plan.buttons },
  }, ...mentions }, options);
}

async function viaBuiltin(sock, jid, plan, o, quoted) {
  if (plan.type === 'list') {
    return sendNativeList(sock, jid, {
      title: o.header, body: plan.body, footer: o.footer, buttonText: plan.buttonText,
      sections: plan.sections, mentions: o.mentions,
    }, { quoted });
  }
  return sendNativeButtons(sock, jid, {
    body: plan.body, footer: o.footer, header: o.header, buttons: plan.buttons,
    image: o.image, video: o.video, document: o.document,
    contextInfo: o.mentions?.length ? { mentionedJid: o.mentions } : {},
  }, { quoted });
}

export async function sendButtonMessage(sock, jid, message, { quoted, asList = false, generic } = {}) {
  if (String(jid).endsWith('@newsletter')) throw new Error('channels do not support buttons');
  const o = await translateContent(message, quoted);
  const plan = planMessage(o, { asList, generic });
  if (!plan) throw new Error('nothing to show as buttons');

  // A list message has no media header → send the picture first, with the text as its caption.
  const media = plan.type === 'list' ? mediaOf(o) : null;
  if (media) {
    const fits = plan.body.length <= 1000;
    await sock.sendMessage(jid, { ...media, ...(fits ? { caption: plan.body, mentions: o.mentions || [] } : {}) }, { quoted });
    if (fits) plan.body = '👇 Choose an option';
  }

  if (getButtonEngine() === 'baileys') {
    try { return await viaBaileys(sock, jid, plan, o, quoted); }
    catch (e) { console.warn('[buttons] Baileys engine failed, trying built-in:', e?.message || e); }
  }
  return viaBuiltin(sock, jid, plan, o, quoted);
}
