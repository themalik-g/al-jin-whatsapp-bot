// ─────────────────────────────────────────────
// Al-Jin · modules/stickers.js
//   .sticker (.s)  image / video / GIF  →  WhatsApp sticker (static or animated WebP)
//                  a video WITH sound becomes ONE native sound sticker (lib/sound-sticker.js); if that fails, or with
//                  `split`, it is the sticker + its audio. `mute` drops the audio. Replying to a sound sticker re-sends it.
//   .sticker       reply to an ALBUM    →  every photo/video of the album becomes a sticker, sent as ONE real
//                  sticker pack (Baileys 7.2.4+, up to 60). `.sticker My Pack | Me` names it, `single` skips this.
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
import crypto from 'node:crypto';
import { findAlbum } from '../lib/baileys-extras.js';
import { sendStickerPack, MAX_PACK } from '../lib/sticker-pack.js';
import { withStickerExif } from '../lib/webp-exif.js';
import { soundStickersEnabled, sendSoundSticker, resendSoundSticker, findSoundSticker } from '../lib/sound-sticker.js';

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

/**
 * Soundtrack as Ogg/Opus for a native sound sticker. Two passes (stereo 64k, then mono 32k @ 48 kHz):
 * a single direct pass can give "Couldn't play sticker sound" on phones.
 */
async function extractOpus(inputPath, outputPath, seconds) {
  const mid = `${outputPath}.p1.ogg`;
  try {
    await runFfmpeg(['-y', '-v', 'error', ...(seconds ? ['-t', String(seconds)] : []), '-i', inputPath,
      '-vn', '-c:a', 'libopus', '-b:a', '64k', '-ar', '48000', '-ac', '2', '-f', 'ogg', mid], 60000);
    await runFfmpeg(['-y', '-v', 'error', '-i', mid,
      '-c:a', 'libopus', '-b:a', '32k', '-ar', '48000', '-ac', '1', '-f', 'ogg', outputPath], 60000);
  } finally { cleanFile(mid); }
}

/** 96×96 PNG of the first frame — WhatsApp paints the sound-sticker bubble with it. */
async function makeThumb(inputPath, outputPath) {
  await runFfmpeg(['-y', '-v', 'error', '-i', inputPath, '-frames:v', '1',
    '-vf', 'scale=96:96:force_original_aspect_ratio=increase,crop=96:96', '-c:v', 'png', '-f', 'image2', outputPath], 30000);
  return fs.readFileSync(outputPath);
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
// WhatsApp sticker canvas: square WebP; `size` defaults to 512×512 (the standard).
function stickerFilter(crop, size = 512) {
  return crop
    ? `scale=${size}:${size}:force_original_aspect_ratio=increase,crop=${size}:${size},format=rgba`
    : `scale=${size}:${size}:force_original_aspect_ratio=decrease,format=rgba,pad=${size}:${size}:(ow-iw)/2:(oh-ih)/2:color=0x00000000`;
}

const STATIC_TRIES = [80, 60, 40, 25];

// Try FULL input duration (up to 30s) first at descending quality; if 512×512 still exceeds
// ANIMATED_LIMIT, drop the canvas size (384 → 320 → 256) so long clips fit; if even 256×256 is
// too big, fall back to lower fps at 512×512 (crisp image, slideshow motion) and finally to
// shorter durations. This is what lifts the sticker past the old 5-second ceiling.
const ANIMATED_TRIES = [
  // ── 512×512, full length, quality/fps descent ──
  { fps: 12, quality: 50, seconds: 30, size: 512 },
  { fps: 10, quality: 35, seconds: 30, size: 512 },
  { fps: 8,  quality: 25, seconds: 30, size: 512 },
  { fps: 6,  quality: 15, seconds: 30, size: 512 },
  { fps: 5,  quality: 12, seconds: 30, size: 512 },
  // ── 384×384, full length ──
  { fps: 8,  quality: 25, seconds: 30, size: 384 },
  { fps: 6,  quality: 15, seconds: 30, size: 384 },
  // ── 320×320, full length ──
  { fps: 6,  quality: 20, seconds: 30, size: 320 },
  { fps: 5,  quality: 15, seconds: 30, size: 320 },
  // ── 256×256, full length (pixelated but motion preserved) ──
  { fps: 6,  quality: 20, seconds: 30, size: 256 },
  { fps: 5,  quality: 15, seconds: 30, size: 256 },
  { fps: 4,  quality: 12, seconds: 30, size: 256 },
  // ── 512×512, very low fps (crisp image, slideshow) ──
  { fps: 4,  quality: 25, seconds: 30, size: 512 },
  { fps: 3,  quality: 25, seconds: 30, size: 512 },
  { fps: 2,  quality: 25, seconds: 30, size: 512 },
  // ── Last resorts — shorter durations ──
  { fps: 8,  quality: 20, seconds: 15, size: 512 },
  { fps: 8,  quality: 15, seconds: 10, size: 512 },
  { fps: 8,  quality: 15, seconds: 5,  size: 512 },
];

/**
 * Returns { seconds, width, height } for animated stickers (seconds = the REAL encoded length, not
 * the tier cap — so an 18.8s input returns 19s, not 30s), or null for static stickers.
 */
async function encodeSticker(inputPath, outputPath, { animated, crop, duration = null }) {
  if (!animated) {
    const vf = stickerFilter(crop, 512);
    for (const q of STATIC_TRIES) {
      await runFfmpeg(['-y', '-v', 'error', '-i', inputPath, '-vf', vf,
        '-c:v', 'libwebp', '-quality', String(q), '-frames:v', '1', '-an', outputPath]);
      if (sizeOf(outputPath) <= STATIC_LIMIT) return null;
    }
    throw fail('static sticker still too large', 'the result is too large for a sticker');
  }
  for (const t of ANIMATED_TRIES) {
    const size = t.size || 512;
    const vf = stickerFilter(crop, size);
    await runFfmpeg(['-y', '-v', 'error', '-t', String(t.seconds), '-i', inputPath,
      '-vf', `fps=${t.fps},${vf}`,
      '-c:v', 'libwebp', '-loop', '0', '-preset', 'default', '-compression_level', '6',
      '-quality', String(t.quality), '-an', outputPath], 120000);
    if (sizeOf(outputPath) <= ANIMATED_LIMIT) {
      const seconds = duration ? Math.min(t.seconds, Math.ceil(duration)) : t.seconds;
      return { seconds, width: size, height: size };
    }
  }
  throw fail('animated sticker still too large', 'the animation is too large for a sticker — try a shorter clip');
}


// ── album → sticker pack ─────────────────────────────────────────────────
const MAX_PACK_ANIMATED = 20;                       // animated stickers are heavy: keep RAM bounded
const PACK_WORDS = /^(crop|fill|full|fit|pad|mute|muted|noaudio|nosound|silent|split|single|one|solo|pack)$/i;

/** One album item → sticker WebP (with pack metadata) as a Buffer. Temp files are always removed. */
async function albumItemToSticker(item, { crop, packName, author, packId }) {
  const id = uid();
  const inputPath = path.join(getTmpDir(), `pk_in_${id}.bin`);
  const outputPath = path.join(getTmpDir(), `pk_out_${id}.webp`);
  try {
    if (Number(item.node.fileLength || 0) > MAX_INPUT_BYTES) throw fail('too large', 'file too large');
    await downloadToFile(item.node, item.kind, inputPath);
    const animated = item.kind === 'video';
    await encodeSticker(inputPath, outputPath, { animated, crop });
    const webp = withStickerExif(fs.readFileSync(outputPath), { packName, author, packId, emojis: ['✨'] });
    return { webp, animated, emojis: ['✨'] };
  } finally { cleanFile(inputPath); cleanFile(outputPath); }
}

async function albumToPack(sock, chat, msg, album, args, reply) {
  const words = args.filter((a) => !PACK_WORDS.test(a)).join(' ').split('|');
  const packName = (words[0] || '').trim() || 'Al-Jin Pack';
  const author = (words[1] || '').trim() || 'Al-Jin';
  const crop = args.some((a) => /^(crop|fill|full)$/i.test(a));
  const packId = crypto.randomUUID();

  let items = album.items.slice(0, MAX_PACK);
  let animatedLeft = MAX_PACK_ANIMATED;
  items = items.filter((i) => i.kind !== 'video' || animatedLeft-- > 0);

  await reply(`📦 Building a sticker pack from ${items.length} album item${items.length === 1 ? '' : 's'}${album.expected && album.expected > album.items.length ? ` (the bot saw ${album.items.length} of ${album.expected})` : ''}…`);
  const stickers = [];
  let failed = 0;
  await queue.add(async () => {
    for (const item of items) {
      try { stickers.push(await albumItemToSticker(item, { crop, packName, author, packId })); }
      catch (e) { failed++; console.error('[sticker:pack-item]', e?.userMessage || e?.message || e); }
    }
  });
  if (!stickers.length) return reply('⚠️ None of the album items could be converted into stickers.');

  const mode = await sendStickerPack(sock, chat, msg, { name: packName, publisher: author, stickers });
  const notes = [];
  if (failed) notes.push(`${failed} item${failed === 1 ? '' : 's'} could not be converted`);
  if (mode === 'individual') notes.push('sent one by one (this WhatsApp/Baileys build could not send a native pack)');
  if (notes.length) await reply(`ℹ️ ${notes.join(' · ')}.`);
}

export async function stickerCommand(sock, chat, msg, args = []) {
  const reply = (text) => sock.sendMessage(chat, { text }, { quoted: msg }).catch(() => {});
  const files = [];
  try {
    const m = unwrap(msg.message) || {};

    // Replying to a sound sticker someone sent → send it back (same WebP + Opus binaries).
    const rawQuoted = contextOf(m)?.quotedMessage;
    if (findSoundSticker(rawQuoted)) {
      try { await resendSoundSticker(sock, chat, rawQuoted); }
      catch (e) { console.error('[sticker:resend]', e?.message || e); await reply('⚠️ That sound sticker could not be sent again.'); }
      return;
    }

    const quoted = unwrap(rawQuoted);

    // Replying to an album → one sticker pack with every item (skip with `.sticker single`).
    if (rawQuoted && !args.some((a) => /^(single|one|solo)$/i.test(a))) {
      const unwrapped = unwrap(rawQuoted) || {};
      const album = findAlbum(sock, contextOf(m)?.stanzaId);
      if (album && album.items.length >= 2) return await albumToPack(sock, chat, msg, album, args, reply);
      if (unwrapped.albumMessage && !album) {
        return await reply('📦 I can only turn albums into packs when they arrived while I was online. Send the album again (or reply to one photo) and retry — or use `.sticker single` on one photo.');
      }
    }
    const media = classify(quoted) || classify(m);

    if (!media) {
      return await reply('🎨 *sticker*\n\nSend or reply to an image, video or GIF with `.sticker` (or `.s`).\nAdd `crop` to fill the whole square: `.sticker crop`\nVideos with sound become ONE sticker that plays the sound. `.sticker split` sends sticker and audio separately, `.sticker mute` drops the audio. Reply `.sticker` to a sound sticker to send it again.\n📦 Reply `.sticker` to an *album* to get all of it as ONE sticker pack (`.sticker My Pack | Author` to name it, `single` for one sticker only).');
    }
    const declared = Number(media.node.fileLength || 0);
    if (declared > MAX_INPUT_BYTES) {
      return await reply('⚠️ That file is too large for a sticker (max 25 MB).');
    }
    const userCrop = args.some((a) => /^(crop|fill|full)$/i.test(a));
    const fit = args.some((a) => /^(fit|pad)$/i.test(a));
    const mute = args.some((a) => /^(mute|muted|noaudio|nosound|silent)$/i.test(a));
    const split = args.some((a) => /^split$/i.test(a));

    await queue.add(async () => {
      const id = uid();
      const inputPath = path.join(getTmpDir(), `stk_in_${id}.bin`);
      const outputPath = path.join(getTmpDir(), `stk_out_${id}.webp`);
      files.push(inputPath, outputPath);

      await downloadToFile(media.node, media.kind, inputPath);

      // Sound first: a sound sticker must fill the square (padded ones show small, with borders).
      let info = { audio: false, duration: null };
      if (media.animated && !mute) info = await probeMedia(inputPath);
      const withAudio = info.audio;
      console.log('[sticker] audio track:', withAudio ? `yes (${info.duration ? info.duration.toFixed(1) + 's' : 'length unknown'})` : 'no');
      const crop = userCrop || (withAudio && !fit && !split);

      // encodeSticker now returns { seconds, width, height } (or null for static)
      const enc = await encodeSticker(inputPath, outputPath, { animated: media.animated, crop, duration: info.duration });
      const seconds = enc?.seconds ?? null;
      const width = enc?.width ?? 512;
      const height = enc?.height ?? 512;
      if (enc) console.log(`[sticker] encoded at ${width}×${height}, ${seconds}s`);

      const sendPlain = () => sock.sendMessage(chat, {
        sticker: { url: outputPath },
        ...(media.animated ? { isAnimated: true } : {}),
      }, { quoted: msg });
      if (!withAudio) { await sendPlain(); return; }

      // the audio must be exactly as long as the sticker (and never longer than the video)
      const audioSeconds = info.duration ? Math.max(1, Math.min(seconds || Infinity, Math.ceil(info.duration))) : seconds;
      console.log('[sticker] durations → sticker:', seconds, 's · audio:', audioSeconds, 's');

      // 1) ONE native sound sticker
      if (!split && soundStickersEnabled()) {
        const opusPath = path.join(getTmpDir(), `stk_aud_${id}.ogg`);
        const thumbPath = path.join(getTmpDir(), `stk_th_${id}.png`);
        files.push(opusPath, thumbPath);
        try {
          await extractOpus(inputPath, opusPath, audioSeconds);
          let thumbnail; try { thumbnail = await makeThumb(inputPath, thumbPath); } catch (e) { console.error('[sticker:thumb]', e?.message || e); }
          await sendSoundSticker(sock, chat, { stickerPath: outputPath, audioPath: opusPath, seconds: audioSeconds, isAnimated: true, thumbnail, width, height });
          console.log('[sticker] sound sticker sent');
          return;
        } catch (e) {
          console.error('[sticker:sound]', e?.userMessage || e?.message || e);
          await reply(`⚠️ Native sound sticker failed (${e?.userMessage || e?.message || 'unknown reason'}) — sending the sticker and its audio separately.`);
        }
      }

      // 2) fallback / `split`: the sticker, then its sound as an audio message (always reported if it fails)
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
