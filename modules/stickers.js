// ─────────────────────────────────────────────
// Al-Jin · modules/stickers.js
//   .sticker (.s)  image / video / GIF  →  WhatsApp sticker (static or animated WebP)
//                  a video WITH sound sends the sticker + its sound right after it (reliable).
//                  `native` (or WA_SOUND_STICKER=1) tries one native sound sticker (experimental), `mute` drops the audio
//   .toimg         sticker              →  image (JPEG; first frame if animated)
//   .tovid         sticker              →  video (MP4; animated stickers keep their animation)
//
// Animated WebP cannot be decoded by FFmpeg, so .toimg/.tovid use lib/webp-anim.js
// (pure JS container parser + compositor, no extra dependency).
// Every command is wrapped so a failure is reported in chat and never crashes the bot.
// ─────────────────────────────────────────────
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { pipeline } from 'node:stream/promises';
import PQueue from 'p-queue';
import { downloadContentFromMessage } from '@whiskeysockets/baileys';
import { ffmpegPath } from '../lib/ffmpeg-resolver.js';
import { getTmpDir, cleanFile } from '../lib/ytdlp.js';
import { inspectWebp, webpToMp4, webpToJpg } from '../lib/webp-anim.js';
import { soundStickersEnabled, sendSoundSticker } from '../lib/sound-sticker.js';

const BRAND = 'Provided by 𝐀𝐥-𝐉𝐢𝐧';
const MAX_INPUT_BYTES = 25 * 1024 * 1024;       // stickers never need more (rule: stay far below 100 MB)
const STATIC_LIMIT = 95 * 1024;                 // WhatsApp: static sticker ≤ 100 KB
const ANIMATED_LIMIT = 480 * 1024;              // WhatsApp: animated sticker ≤ 500 KB

// At most 2 conversions at once → bounded CPU / RAM on small servers.
const queue = new PQueue({ concurrency: 2 });

// ── helpers ──────────────────────────────────────────────────────────────
const uid = () => `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

function fail(message, userMessage) {
  const e = new Error(message);
  e.userMessage = userMessage;
  return e;
}

/** Runs ffmpeg with a hard timeout; the error carries a short, safe reason for the chat. */
function runFfmpeg(args, timeoutMs = 60000) {
  return new Promise((resolve, reject) => {
    const child = spawn(ffmpegPath, args, { stdio: ['ignore', 'ignore', 'pipe'] });
    let err = '';
    const timer = setTimeout(() => {
      try { child.kill('SIGKILL'); } catch {}
      reject(fail('ffmpeg timed out', 'the conversion took too long'));
    }, timeoutMs);
    child.stderr.on('data', (d) => { err = (err + d.toString()).slice(-600); });
    child.on('error', (e) => { clearTimeout(timer); reject(fail(e.message, 'FFmpeg is not available on this server')); });
    child.on('close', (code) => {
      clearTimeout(timer);
      if (code === 0) return resolve();
      const why = /Unknown encoder|Encoder .* not found/i.test(err)
        ? 'this server\'s FFmpeg has no WebP encoder'
        : 'the media is unsupported or corrupt';
      reject(fail(`ffmpeg exited ${code}: ${err.trim().split('\n').pop()}`, why));
    });
  });
}

/**
 * { audio, duration } for a media file. `audio` is true when ffmpeg can really decode an audio track
 * (a second probe maps the track, so it does not depend on parsing ffmpeg's banner text);
 * `duration` is in seconds (or null). Never throws.
 */
function probeMedia(inputPath) {
  const run = (args, keepErr) => new Promise((resolve) => {
    let err = '';
    let child;
    try { child = spawn(ffmpegPath, args, { stdio: ['ignore', 'ignore', 'pipe'] }); }
    catch { return resolve({ code: -1, err: '' }); }
    const timer = setTimeout(() => { try { child.kill('SIGKILL'); } catch {} resolve({ code: -1, err }); }, 15000);
    child.stderr.on('data', (d) => { if (keepErr) err = (err + d.toString()).slice(-20000); });
    child.on('error', () => { clearTimeout(timer); resolve({ code: -1, err }); });
    child.on('close', (code) => { clearTimeout(timer); resolve({ code, err }); });
  });
  return (async () => {
    const info = await run(['-hide_banner', '-i', inputPath], true);
    const dur = /Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/.exec(info.err);
    const duration = dur ? Number(dur[1]) * 3600 + Number(dur[2]) * 60 + Number(dur[3]) : null;
    let audio = /Stream #\d+:\d+.*: Audio:/.test(info.err);
    if (!audio) audio = (await run(['-v', 'error', '-i', inputPath, '-map', '0:a:0', '-t', '0.3', '-f', 'null', '-'], false)).code === 0;
    return { audio, duration };
  })();
}

/** Extracts the soundtrack (AAC / .m4a), cut to the same length as the sticker so they match. */
async function extractOpus(inputPath, outputPath, seconds) {
  await runFfmpeg(['-y', '-v', 'error', ...(seconds ? ['-t', String(seconds)] : []), '-i', inputPath,
    '-vn', '-c:a', 'libopus', '-b:a', '64k', '-ac', '1', '-avoid_negative_ts', 'make_zero', outputPath], 60000);
}

async function extractAudio(inputPath, outputPath, seconds) {
  await runFfmpeg(['-y', '-v', 'error', ...(seconds ? ['-t', String(seconds)] : []), '-i', inputPath,
    '-vn', '-c:a', 'aac', '-b:a', '96k', '-ac', '2', outputPath], 60000);
}

function unwrap(x) {
  return x?.audioStickerMessage?.message || x?.ephemeralMessage?.message?.audioStickerMessage?.message
    || x?.ephemeralMessage?.message || x?.viewOnceMessage?.message || x?.viewOnceMessageV2?.message
    || x?.documentWithCaptionMessage?.message || x;
}

function classify(x) {
  if (!x) return null;
  if (x.imageMessage) {
    const n = x.imageMessage;
    return { node: n, kind: 'image', animated: /gif/i.test(n.mimetype || '') };
  }
  if (x.videoMessage) return { node: x.videoMessage, kind: 'video', animated: true };      // includes WhatsApp "GIFs"
  if (x.documentMessage) {
    const n = x.documentMessage;
    const mime = n.mimetype || '';
    if (mime.startsWith('video/') || /gif/i.test(mime)) return { node: n, kind: 'document', animated: true };
    if (mime.startsWith('image/')) return { node: n, kind: 'document', animated: false };
  }
  return null;
}

function contextOf(m) {
  return m?.extendedTextMessage?.contextInfo || m?.imageMessage?.contextInfo || m?.videoMessage?.contextInfo
    || m?.documentMessage?.contextInfo || m?.documentWithCaptionMessage?.message?.documentMessage?.contextInfo
    || m?.stickerMessage?.contextInfo;
}

async function downloadToFile(node, kind, filePath) {
  const stream = await downloadContentFromMessage(node, kind);
  await pipeline(stream, fs.createWriteStream(filePath));
}

async function downloadToBuffer(node, kind) {
  const stream = await downloadContentFromMessage(node, kind);
  const chunks = [];
  for await (const c of stream) chunks.push(c);
  return Buffer.concat(chunks);
}

function findQuotedOrOwnSticker(msg) {
  const m = unwrap(msg.message) || {};
  const quoted = unwrap(contextOf(m)?.quotedMessage);
  return quoted?.stickerMessage || m.stickerMessage || null;
}

const sizeOf = (p) => { try { return fs.statSync(p).size; } catch { return 0; } };

// ── .sticker ─────────────────────────────────────────────────────────────
// WhatsApp sticker canvas: 512x512, transparent padding (or `crop` to fill the square).
function stickerFilter(crop) {
  return crop
    ? 'scale=512:512:force_original_aspect_ratio=increase,crop=512:512,format=rgba'
    : 'scale=512:512:force_original_aspect_ratio=decrease,format=rgba,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=0x00000000';
}

const STATIC_TRIES = [80, 60, 40, 25];
const ANIMATED_TRIES = [
  { fps: 12, quality: 50, seconds: 8 },
  { fps: 10, quality: 35, seconds: 7 },
  { fps: 8,  quality: 25, seconds: 6 },
  { fps: 8,  quality: 15, seconds: 5 },
];

async function encodeSticker(inputPath, outputPath, { animated, crop }) {
  const vf = stickerFilter(crop);
  if (!animated) {
    for (const q of STATIC_TRIES) {
      await runFfmpeg(['-y', '-v', 'error', '-i', inputPath, '-vf', vf,
        '-c:v', 'libwebp', '-quality', String(q), '-frames:v', '1', '-an', outputPath]);
      if (sizeOf(outputPath) <= STATIC_LIMIT) return null;
    }
    throw fail('static sticker still too large', 'the result is too large for a sticker');
  }
  for (const t of ANIMATED_TRIES) {
    await runFfmpeg(['-y', '-v', 'error', '-t', String(t.seconds), '-i', inputPath,
      '-vf', `fps=${t.fps},${vf}`,
      '-c:v', 'libwebp', '-loop', '0', '-preset', 'default', '-compression_level', '4',
      '-quality', String(t.quality), '-an', outputPath], 90000);
    if (sizeOf(outputPath) <= ANIMATED_LIMIT) return t.seconds;   // length the sticker was cut to
  }
  throw fail('animated sticker still too large', 'the animation is too large for a sticker — try a shorter clip');
}

export async function stickerCommand(sock, chat, msg, args = []) {
  const reply = (text) => sock.sendMessage(chat, { text }, { quoted: msg }).catch(() => {});
  const files = [];
  try {
    const m = unwrap(msg.message) || {};
    const quoted = unwrap(contextOf(m)?.quotedMessage);
    const media = classify(quoted) || classify(m);

    if (!media) {
      return await reply('🎨 *sticker*\n\nSend or reply to an image, video or GIF with `.sticker` (or `.s`).\nAdd `crop` to fill the whole square: `.sticker crop`\nVideos with sound send the sticker followed by its sound. `.sticker mute` drops the audio, `.sticker native` tries the native WhatsApp sound-sticker format (experimental).');
    }
    const declared = Number(media.node.fileLength || 0);
    if (declared > MAX_INPUT_BYTES) {
      return await reply('⚠️ That file is too large for a sticker (max 25 MB).');
    }
    const crop = args.some((a) => /^(crop|fill|full)$/i.test(a));
    const mute = args.some((a) => /^(mute|muted|noaudio|nosound|silent)$/i.test(a));

    await queue.add(async () => {
      const id = uid();
      const inputPath = path.join(getTmpDir(), `stk_in_${id}.bin`);
      const outputPath = path.join(getTmpDir(), `stk_out_${id}.webp`);
      files.push(inputPath, outputPath);

      await downloadToFile(media.node, media.kind, inputPath);
      const seconds = await encodeSticker(inputPath, outputPath, { animated: media.animated, crop });

      const sendPlain = () => sock.sendMessage(chat, {
        sticker: { url: outputPath },
        ...(media.animated ? { isAnimated: true } : {}),
      }, { quoted: msg });

      // The sticker is cut to `seconds`; the audio must be exactly as long (and never longer than the video).
      let withAudio = false;
      let audioSeconds = seconds;
      if (media.animated && !mute) {
        const info = await probeMedia(inputPath);
        withAudio = info.audio;
        if (info.duration) audioSeconds = Math.max(1, Math.min(seconds || Infinity, Math.ceil(info.duration)));
        console.log('[sticker] audio track:', withAudio ? `yes (${info.duration ? info.duration.toFixed(1) + 's' : 'length unknown'})` : 'no');
      }
      if (!withAudio) { await sendPlain(); return; }

      // 1) OPT-IN: one native sound sticker (experimental — WhatsApp may show it as a plain sticker).
      //    `.sticker native` or WA_SOUND_STICKER=1. Default is the reliable way below.
      const wantNative = args.some((a) => /^native$/i.test(a)) || process.env.WA_SOUND_STICKER === '1';
      if (wantNative && !args.some((a) => /^split$/i.test(a)) && soundStickersEnabled()) {
        const opusPath = path.join(getTmpDir(), `stk_aud_${id}.ogg`);
        files.push(opusPath);
        try {
          await extractOpus(inputPath, opusPath, audioSeconds);
          await sendSoundSticker(sock, chat, { stickerPath: outputPath, audioPath: opusPath, seconds: audioSeconds, isAnimated: true }, { quoted: msg });
          return;
        } catch (e) { console.error('[sticker:sound]', e?.userMessage || e?.message || e); }
      }

      // 2) default: the sticker, then its sound right after it as an audio message.
      //    A sound problem never fails the sticker, and it is always reported in the chat.
      await sendPlain();
      const audioPath = path.join(getTmpDir(), `stk_aud_${id}.m4a`);
      files.push(audioPath);
      try {
        await extractAudio(inputPath, audioPath, audioSeconds);
        if (sizeOf(audioPath) <= 0) throw fail('empty audio file', 'no sound could be extracted');
        await sock.sendMessage(chat, { audio: { url: audioPath }, mimetype: 'audio/mp4', ptt: false, ...(audioSeconds ? { seconds: audioSeconds } : {}) }, { quoted: msg });
      } catch (e) {
        console.error('[sticker:audio]', e?.userMessage || e?.message || e);
        await reply(`⚠️ The sticker was sent, but its sound could not be attached: ${e?.userMessage || 'audio conversion failed'}.`);
      }
    });
  } catch (e) {
    console.error('[sticker]', e?.message || e);
    await reply(`⚠️ Sticker creation failed: ${e?.userMessage || 'the media could not be converted'}.`);
  } finally {
    for (const f of files) cleanFile(f);
  }
}

// ── .toimg / .tovid ──────────────────────────────────────────────────────
async function convertSticker(sock, chat, msg, args, wantVideo) {
  const reply = (text) => sock.sendMessage(chat, { text }, { quoted: msg }).catch(() => {});
  const files = [];
  const cmd = wantVideo ? 'tovid' : 'toimg';
  try {
    const node = findQuotedOrOwnSticker(msg);
    if (!node) {
      return await reply(`🖼️ *${cmd}*\n\nReply to a sticker with \`.${cmd}\`.${wantVideo ? '\nAnimated stickers become a video; add `black` for a black background (default white).' : '\nAnimated stickers give their first frame — use `.tovid` for the full video.'}`);
    }
    if (Number(node.fileLength || 0) > MAX_INPUT_BYTES) {
      return await reply('⚠️ That sticker is too large to convert.');
    }
    const background = args.some((a) => /^black$/i.test(a)) ? 'black' : 'white';

    await queue.add(async () => {
      const webp = await downloadToBuffer(node, 'sticker');
      const id = uid();
      const outputPath = path.join(getTmpDir(), `stk_out_${id}.${wantVideo ? 'mp4' : 'jpg'}`);
      files.push(outputPath);

      try { inspectWebp(webp); } catch (e) { throw fail(e.message, 'this is not a valid WebP sticker'); }

      if (wantVideo) {
        await webpToMp4(webp, outputPath, ffmpegPath, { background });
        await sock.sendMessage(chat, { video: { url: outputPath }, mimetype: 'video/mp4', caption: BRAND }, { quoted: msg });
      } else {
        await webpToJpg(webp, outputPath, ffmpegPath, { background });
        await sock.sendMessage(chat, { image: { url: outputPath }, caption: BRAND }, { quoted: msg });
      }
    });
  } catch (e) {
    console.error(`[${cmd}]`, e?.message || e);
    await reply(`⚠️ Conversion failed: ${e?.userMessage || 'the sticker could not be converted'}.`);
  } finally {
    for (const f of files) cleanFile(f);
  }
}

export const toimgCommand = (sock, chat, msg, args = []) => convertSticker(sock, chat, msg, args, false);
export const tovidCommand = (sock, chat, msg, args = []) => convertSticker(sock, chat, msg, args, true);
