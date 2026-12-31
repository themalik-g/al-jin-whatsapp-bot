// ─────────────────────────────────────────────
// Al-Jin · lib/forensic.js
// Low-RAM file forensics. No dependencies: files are read in small pieces, never loaded whole.
//  · hashes (one streaming pass)  · real type from magic bytes  · JPEG EXIF / PNG / MP4 structure
//  · ffprobe for audio/video (optional path)  · exifreader for deep metadata (optional object)
// ─────────────────────────────────────────────
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFile } from 'node:child_process';

const DEEP_BYTES = 8 * 1024 * 1024;   // most the deep reader ever gets
const BOX_BYTES = 4 * 1024 * 1024;    // largest moov / segment read into memory

async function hashes(file) {
  const h = ['sha256', 'sha1', 'md5'].map((a) => crypto.createHash(a));
  for await (const chunk of fs.createReadStream(file)) for (const x of h) x.update(chunk);
  const [sha256, sha1, md5] = h.map((x) => x.digest());
  return { sha256: sha256.toString('hex'), sha256b64: sha256.toString('base64'), sha1: sha1.toString('hex'), md5: md5.toString('hex') };
}

async function readAt(fh, pos, len) {
  const b = Buffer.alloc(Math.max(0, len));
  const { bytesRead } = await fh.read(b, 0, b.length, pos);
  return b.subarray(0, bytesRead);
}

export function sniff(b) {
  const s = (a, z) => b.toString('latin1', a, z);
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return ['jpeg', 'image', ['.jpg', '.jpeg']];
  if (s(1, 4) === 'PNG') return ['png', 'image', ['.png']];
  if (s(0, 4) === 'GIF8') return ['gif', 'image', ['.gif']];
  if (s(0, 4) === 'RIFF' && s(8, 12) === 'WEBP') return ['webp', 'image', ['.webp']];
  if (s(0, 4) === 'RIFF' && s(8, 12) === 'WAVE') return ['wav', 'audio', ['.wav']];
  if (s(4, 8) === 'ftyp') {
    const brand = s(8, 12);
    if (/^(hei|mif1|msf1|avi[fs])/.test(brand)) return [brand.startsWith('av') ? 'avif' : 'heic', 'image', ['.heic', '.heif', '.avif']];
    if (brand.startsWith('M4A')) return ['m4a', 'audio', ['.m4a', '.mp4']];
    return ['mp4/mov', 'video', ['.mp4', '.mov', '.m4v', '.m4a', '.3gp']];
  }
  if (b.readUInt32BE(0) === 0x1a45dfa3) return ['mkv/webm', 'video', ['.mkv', '.webm']];
  if (s(0, 4) === 'OggS') return ['ogg', 'audio', ['.ogg', '.opus', '.oga']];
  if (s(0, 3) === 'ID3' || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0)) return ['mp3/aac', 'audio', ['.mp3', '.aac']];
  if (s(0, 4) === 'fLaC') return ['flac', 'audio', ['.flac']];
  if (s(0, 4) === '%PDF') return ['pdf', 'document', ['.pdf']];
  if (s(0, 2) === 'PK') return ['zip-based', 'archive', ['.zip', '.docx', '.xlsx', '.pptx', '.apk', '.jar', '.epub', '.odt']];
  if (s(0, 2) === 'MZ') return ['windows executable', 'program', ['.exe', '.dll']];
  if (s(1, 4) === 'ELF') return ['linux executable', 'program', ['.so', '.bin', '.elf']];
  return ['unknown', 'other', []];
}

// ── TIFF / EXIF ──────────────────────────────
const TAGS = { 0x010f: 'Make', 0x0110: 'Model', 0x0131: 'Software', 0x0132: 'ModifyDate', 0x013b: 'Artist', 0x9003: 'DateTimeOriginal', 0x9011: 'OffsetTimeOriginal', 0xa434: 'LensModel', 0xa431: 'BodySerialNumber' };

export function parseTiff(t) {
  const out = {};
  if (t.length < 8) return out;
  const le = t.toString('latin1', 0, 2) === 'II';
  const u16 = (o) => (o + 2 <= t.length ? (le ? t.readUInt16LE(o) : t.readUInt16BE(o)) : 0);
  const u32 = (o) => (o + 4 <= t.length ? (le ? t.readUInt32LE(o) : t.readUInt32BE(o)) : 0);
  const ascii = (e) => {
    const n = Math.min(u32(e + 4), 256);
    const o = n <= 4 ? e + 8 : u32(e + 8);
    return t.toString('utf8', o, o + n).replace(/\0.*$/s, '').trim();
  };
  const dms = (e) => {
    const o = u32(e + 8);
    const r = [0, 1, 2].map((i) => u32(o + i * 8) / (u32(o + i * 8 + 4) || 1));
    return r[0] + r[1] / 60 + r[2] / 3600;
  };
  const gps = {};
  const seen = new Set();
  const walk = (off, isGps) => {
    if (!off || seen.has(off) || seen.size > 6) return;
    seen.add(off);
    const count = Math.min(u16(off), 200);
    for (let i = 0; i < count; i++) {
      const e = off + 2 + i * 12;
      if (e + 12 > t.length) return;
      const tag = u16(e);
      if (isGps) {
        if (tag === 1 || tag === 3) gps[tag] = String.fromCharCode(t[e + 8]);
        if (tag === 2 || tag === 4) gps[tag] = dms(e);
      } else if (tag === 0x8769) walk(u32(e + 8), false);
      else if (tag === 0x8825) walk(u32(e + 8), true);
      else if (TAGS[tag]) { const v = ascii(e); if (v) out[TAGS[tag]] = v; }
    }
  };
  walk(u32(4), false);
  if (gps[2] !== undefined && gps[4] !== undefined && (gps[2] || gps[4])) {
    out.gps = { lat: +(gps[2] * (gps[1] === 'S' ? -1 : 1)).toFixed(6), lon: +(gps[4] * (gps[3] === 'W' ? -1 : 1)).toFixed(6) };
  }
  return out;
}

// Standard libjpeg luminance table (values sorted, so zig-zag order does not matter)
const STD = [16,11,10,16,24,40,51,61,12,12,14,19,26,58,60,55,14,13,16,24,40,57,69,56,14,17,22,29,51,87,80,62,18,22,37,56,68,109,103,77,24,35,55,64,81,104,113,92,49,64,78,87,103,121,120,101,72,92,95,98,112,100,103,99];
export function standardQuality(table) {
  const have = [...table].sort((a, b) => a - b).join();
  for (let q = 1; q <= 100; q++) {
    const s = q < 50 ? Math.floor(5000 / q) : 200 - 2 * q;
    if (STD.map((v) => Math.min(255, Math.max(1, Math.floor((v * s + 50) / 100)))).sort((a, b) => a - b).join() === have) return q;
  }
  return null;
}

// ── containers ───────────────────────────────
async function jpeg(fh, size, r) {
  let pos = 2;
  for (let i = 0; i < 100 && pos + 4 <= size; i++) {
    const h = await readAt(fh, pos, 4);
    if (h[0] !== 0xff || h[1] === 0xda || h[1] === 0xd9) break;
    const len = h.readUInt16BE(2);
    if (h[1] === 0xdb) {
      const d = await readAt(fh, pos + 4, len - 2);
      for (let p = 0; p + 65 <= d.length; p += (d[p] >> 4 ? 129 : 65)) {
        if (d[p] === 0) r.meta.encoder = standardQuality(d.subarray(p + 1, p + 65)) ? `standard software tables, quality ${standardQuality(d.subarray(p + 1, p + 65))}` : 'custom tables';
      }
    }
    if (h[1] === 0xe1) {
      const d = await readAt(fh, pos + 4, len - 2);
      if (d.toString('latin1', 0, 4) === 'Exif') Object.assign(r.meta, parseTiff(d.subarray(6)));
      else if (d.includes('ns.adobe.com/xap')) r.markers.add('XMP');
    }
    if (h[1] === 0xed) r.markers.add('Photoshop/IPTC');
    if (h[1] === 0xeb) r.markers.add('JUMBF (possible C2PA content credentials)');
    pos += 2 + len;
  }
  const tail = await readAt(fh, Math.max(0, size - 2), 2);
  if (tail[0] !== 0xff || tail[1] !== 0xd9) r.flags.push('File does not end at the JPEG end marker: appended data, a motion photo, or truncation');
}

async function png(fh, size, r) {
  let pos = 8;
  for (let i = 0; i < 2000 && pos + 8 <= size; i++) {
    const h = await readAt(fh, pos, 8);
    const len = h.readUInt32BE(0);
    const type = h.toString('latin1', 4, 8);
    if (type === 'eXIf' && len < BOX_BYTES) Object.assign(r.meta, parseTiff(await readAt(fh, pos + 8, len)));
    if (type === 'tEXt' || type === 'iTXt') {
      const [k, ...v] = (await readAt(fh, pos + 8, Math.min(len, 300))).toString('utf8').split('\0');
      if (k) { r.meta[`png:${k.slice(0, 40)}`] = v.join(' ').trim().slice(0, 150); r.markers.add('PNG text'); }
    }
    pos += 12 + len;
    if (type === 'IEND') { if (pos < size) r.flags.push(`${size - pos} bytes hidden after the end of the PNG`); return; }
  }
  r.flags.push('PNG end chunk not found: damaged or truncated');
}

const mp4Date = (secs) => (secs > 2082844800 ? new Date((secs - 2082844800) * 1000).toISOString() : null);

function moov(buf, r, depth = 0) {
  for (let p = 0; p + 8 <= buf.length && depth < 5;) {
    const len = buf.readUInt32BE(p);
    if (len < 8) return;
    const type = buf.toString('latin1', p + 4, p + 8);
    const body = buf.subarray(p + 8, p + len);
    if (type === 'udta' || type === 'trak' || type === 'mdia') moov(body, r, depth + 1);
    if (type === 'mvhd' && body.length >= 20) {
      const v1 = body[0] === 1;
      const c = mp4Date(v1 ? Number(body.readBigUInt64BE(4)) : body.readUInt32BE(4));
      if (c) r.meta.CreateDate = c;
    }
    if (type === '©xyz') {
      const m = body.toString('latin1', 4).match(/([+-]\d+(?:\.\d+)?)([+-]\d+(?:\.\d+)?)/);
      if (m) r.meta.gps = { lat: +m[1], lon: +m[2] };
    }
    p += len;
  }
}

async function mp4(fh, size, r) {
  let pos = 0, found = false;
  const boxes = [];
  for (let i = 0; i < 100 && pos + 8 <= size; i++) {
    const h = await readAt(fh, pos, 16);
    let len = h.readUInt32BE(0), head = 8;
    const type = h.toString('latin1', 4, 8);
    if (len === 1 && h.length >= 16) { len = Number(h.readBigUInt64BE(8)); head = 16; }
    if (len === 0) len = size - pos;
    if (len < head || pos + len > size) { r.flags.push('Broken or truncated MP4 box structure'); break; }
    boxes.push(type.replace(/[^\x20-\x7e©]/g, '?'));
    if (type === 'ftyp') r.meta.brand = (await readAt(fh, pos + 8, 4)).toString('latin1').trim();
    if (type === 'uuid') r.markers.add('uuid box (XMP / C2PA / vendor data)');
    if (type === 'moov') { found = true; if (len <= BOX_BYTES) moov(await readAt(fh, pos + head, len - head), r); }
    pos += len;
  }
  r.meta.boxes = boxes.slice(0, 12).join(' ');
  if (!found) r.flags.push('No moov box: incomplete or damaged video');
}

function probe(bin, file) {
  return new Promise((resolve) => {
    execFile(bin, ['-v', 'error', '-protocol_whitelist', 'file', '-print_format', 'json', '-show_format', '-show_streams', file],
      { timeout: 20000, maxBuffer: 1024 * 1024 }, (err, out) => {
        if (err) return resolve(null);
        try {
          const j = JSON.parse(out);
          resolve({
            format: j.format?.format_name, duration: Number(j.format?.duration) || null, bitrate: Number(j.format?.bit_rate) || null,
            tags: j.format?.tags || {},
            streams: (j.streams || []).slice(0, 8).map((s) => ({ type: s.codec_type, codec: s.codec_name, width: s.width, height: s.height, fps: s.avg_frame_rate, channels: s.channels, sampleRate: s.sample_rate })),
          });
        } catch { resolve(null); }
      });
  });
}

// ── deep metadata (optional package) ─────────
async function deepRead(ExifReader, fh, size, r) {
  try {
    const tags = await ExifReader.load(await readAt(fh, 0, Math.min(size, DEEP_BYTES)), { expanded: true });
    const out = {};
    for (const [group, values] of Object.entries(tags)) {
      if (group === 'Thumbnail') continue;
      for (const [name, tag] of Object.entries(values || {})) {
        const v = typeof tag === 'object' && tag ? (tag.description ?? tag.value) : tag;
        if (v !== undefined && typeof v !== 'object') out[`${group}.${name}`] = String(v).slice(0, 200);
        if (Object.keys(out).length >= 300) break;
      }
    }
    r.deep = out;
    if (size > DEEP_BYTES) r.notes.push('Deep scan covered only the first 8 MB');
  } catch (e) { r.notes.push(`Deep reader: ${String(e?.message || e).slice(0, 100)}`); }
}

/**
 * Analyses one file on disk. `ffprobe` (binary path) and `ExifReader` are optional.
 * Note: filesystem timestamps are deliberately ignored — for a downloaded copy they only show the download time.
 */
export async function analyzeFile(file, { fileName = '', ffprobe = null, ExifReader = null } = {}) {
  const { size } = await fs.promises.stat(file);
  const r = { fileName, size, meta: {}, markers: new Set(), flags: [], notes: [] };
  r.hashes = await hashes(file);
  const fh = await fs.promises.open(file, 'r');
  try {
    const head = Buffer.concat([await readAt(fh, 0, 16), Buffer.alloc(16)]);
    const [type, kind, exts] = sniff(head);
    Object.assign(r, { type, kind });
    const ext = path.extname(fileName).toLowerCase();
    if (ext && exts.length && !exts.includes(ext)) r.flags.push(`Extension ${ext} does not match the real content (${type})`);
    // a parser error on a crafted file is itself a finding, not a crash
    try {
      if (type === 'jpeg') await jpeg(fh, size, r);
      else if (type === 'png') await png(fh, size, r);
      else if (head.toString('latin1', 4, 8) === 'ftyp') { if (kind !== 'image') await mp4(fh, size, r); }
    } catch { r.flags.push('Malformed file structure'); }
    if (ExifReader && kind === 'image') await deepRead(ExifReader, fh, size, r);
  } finally { await fh.close(); }
  if (ffprobe && (r.kind === 'video' || r.kind === 'audio')) {
    r.stream = await probe(ffprobe, file);
    if (!r.stream) r.notes.push('ffprobe could not read the streams');
    const loc = String(r.stream?.tags?.location || '').match(/([+-]\d+(?:\.\d+)?)([+-]\d+(?:\.\d+)?)/);
    if (loc && !r.meta.gps) r.meta.gps = { lat: +loc[1], lon: +loc[2] };
  }
  const editor = `${r.meta.Software || ''} ${r.deep?.['xmp.CreatorTool'] || ''} ${r.stream?.tags?.encoder || ''}`
    .match(/photoshop|lightroom|gimp|snapseed|picsart|canva|capcut|premiere|after effects|lavf/i);
  if (editor) r.flags.push(`Processed with software: ${editor[0]}`);
  if ((r.type === 'jpeg' || r.type === 'png' || r.deep) && r.kind === 'image' && !r.meta.Make && !r.meta.DateTimeOriginal && !r.deep?.['exif.Make']) r.notes.push('No camera metadata (stripped, screenshot, or never present)');
  r.markers = [...r.markers];
  return r;
}
