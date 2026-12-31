// ─────────────────────────────────────────────
// Al-Jin · modules/x-forensic.js
// .forensic [json|full] — reply to a file/photo/video/audio. Owner only (reports can contain GPS).
// ─────────────────────────────────────────────
import fs from 'node:fs';
import path from 'node:path';
import { Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { downloadContentFromMessage } from '@whiskeysockets/baileys';
import { resolveMedia } from './media-tools.js';
import { analyzeFile } from '../lib/forensic.js';
import { crossCheck, preview, aiAnalysis, markdown, originality, location } from '../lib/forensic-report.js';
import { smartChat } from '../lib/llm.js';
import { aiKey } from '../lib/ai.js';
import { ffmpegPath, ffprobePath } from '../lib/ffmpeg-resolver.js';
import { tryLoadPackage, pickDefault } from '../lib/optional-pkgs.js';
import { reply, prefix, bytesToSize, safe, contextOf } from '../lib/x.js';

const MAX_BYTES = (Number(process.env.FORENSIC_MAX_MB) || 100) * 1024 * 1024;
let busy = false;   // one analysis at a time, to keep server load flat

function format(r, deepOn) {
  const m = r.meta;
  const lines = [
    '🔬 *Forensic report*', '',
    `*File:* ${r.fileName || '(no name)'}`,
    `*Real type:* ${r.type} · ${bytesToSize(r.size)}`,
    `*Sent as:* ${r.sentAs}`,
    `*SHA-256:* ${r.hashes.sha256}`,
    `*SHA-1:* ${r.hashes.sha1}`,
    `*MD5:* ${r.hashes.md5}`,
    `*Matches WhatsApp hash:* ${r.hashMatch === null ? 'not available' : r.hashMatch ? 'yes' : 'NO'}`,
  ];
  const rows = [
    ['Camera', [m.Make, m.Model].filter(Boolean).join(' ')], ['Lens', m.LensModel], ['Serial', m.BodySerialNumber],
    ['Taken', m.DateTimeOriginal && `${m.DateTimeOriginal} ${m.OffsetTimeOriginal || ''}`.trim()],
    ['Modified', m.ModifyDate], ['Created', m.CreateDate], ['Software', m.Software], ['Author', m.Artist],
    ['GPS', m.gps && `${m.gps.lat}, ${m.gps.lon}\nhttps://maps.google.com/?q=${m.gps.lat},${m.gps.lon}`],
    ['Brand', m.brand], ['Atoms', m.boxes], ['Blocks', r.markers.join(', ')],
  ].filter(([, v]) => v);
  if (rows.length) lines.push('', ...rows.map(([k, v]) => `*${k}:* ${v}`));
  for (const [k, v] of Object.entries(m).filter(([k]) => k.startsWith('png:')).slice(0, 5)) lines.push(`*${k}:* ${v}`);
  if (r.stream) {
    lines.push('', `*Container:* ${r.stream.format}${r.stream.duration ? ` · ${r.stream.duration.toFixed(1)}s` : ''}`);
    for (const s of r.stream.streams) lines.push(`• ${s.type}: ${s.codec}${s.width ? ` ${s.width}×${s.height}` : ''}${s.sampleRate ? ` ${s.sampleRate} Hz` : ''}`);
  }
  if (r.flags.length) lines.push('', '*⚠️ Indicators*', ...r.flags.map((f) => `• ${f}`));
  if (r.notes.length) lines.push('', '*Notes*', ...r.notes.map((f) => `• ${f}`));
  if (r.deep) lines.push('', `_Deep scan: ${Object.keys(r.deep).length} tags — use ${prefix()}forensic json for all of them._`);
  else if (!deepOn && r.kind === 'image') lines.push('', `_For XMP, IPTC and maker tags: ${prefix()}install forensic_`);
  lines.push('', '_Indicators are clues, not proof of tampering._');
  return lines.join('\n');
}

export const forensic = safe('forensic', async (sock, chat, msg, args) => {
  const media = resolveMedia(msg);
  if (!media) return reply(sock, chat, msg, `Reply to a photo, video, audio or document with *${prefix()}forensic*.\nSend it *as a document* to keep its original metadata.`);
  if (media.size > MAX_BYTES) return reply(sock, chat, msg, `❌ File is too large (limit ${bytesToSize(MAX_BYTES)}).`);
  if (busy) return reply(sock, chat, msg, '⏳ Another file is being analysed. Try again in a moment.');
  busy = true;
  const dir = path.resolve(process.env.WRAITH_DATA_DIR || process.cwd(), 'data', 'tmp');   // real disk, not a RAM-backed /tmp
  const file = path.join(dir, `forensic_${Date.now()}`);
  try {
    fs.mkdirSync(dir, { recursive: true });
    let got = 0;
    const cap = new Transform({
      transform(chunk, _e, done) { got += chunk.length; done(got > MAX_BYTES ? new Error('file is too large') : null, chunk); },
    });
    await pipeline(await downloadContentFromMessage(media.node, media.downloadKind), cap, fs.createWriteStream(file));

    const mod = await tryLoadPackage('exifreader');
    const r = await analyzeFile(file, {
      fileName: media.node.fileName || '', ffprobe: ffprobePath, ExifReader: mod ? pickDefault(mod) : null,
    });
    r.sentAs = media.isDocument ? 'document (original file)' : `${media.downloadKind} (WhatsApp may re-encode it and strip metadata)`;
    r.claimedMime = media.mimetype;
    const sent = media.node.fileSha256;
    r.hashMatch = sent?.length ? Buffer.from(sent).toString('base64') === r.hashes.sha256b64 : null;
    r.analysedAt = new Date().toISOString();
    // time of the message that carried the file, when it is the command's own message
    if (!contextOf(msg)?.quotedMessage && msg.messageTimestamp) r.messageTime = new Date(Number(msg.messageTimestamp) * 1000).toISOString();

    const mode = String(args[0] || '').toLowerCase();
    if (mode === 'full') {
      await reply(sock, chat, msg, '⏳ Building the full report. A small copy of the picture and its metadata will be sent to the AI service.');
      const small = r.kind === 'image' || r.kind === 'video' ? await preview(ffmpegPath, file, `${file}.jpg`) : null;
      const ai = await aiAnalysis(r, small, { geminiKey: aiKey('GEMINI_API_KEY'), model: aiKey('GEMINI_MODEL'), smartChat });
      const verdict = originality(r);
      return sock.sendMessage(chat, {
        document: Buffer.from(markdown(r, crossCheck(r), ai, verdict, await location(r))), mimetype: 'text/markdown',
        fileName: `forensic_${r.hashes.sha256.slice(0, 12)}.md`, caption: `🔬 Originality: ${verdict.verdict}\n📍 Location: ${r.meta.gps ? `${r.meta.gps.lat}, ${r.meta.gps.lon}` : 'not in file'}\nAI: ${ai.by}`,
      }, { quoted: msg });
    }
    if (mode === 'json') {
      return sock.sendMessage(chat, {
        document: Buffer.from(JSON.stringify(r, null, 2)), mimetype: 'application/json',
        fileName: `forensic_${r.hashes.sha256.slice(0, 12)}.json`,
      }, { quoted: msg });
    }
    return reply(sock, chat, msg, format(r, !!mod));
  } finally {
    busy = false;
    fs.rmSync(file, { force: true });
    fs.rmSync(`${file}.jpg`, { force: true });
  }
});
