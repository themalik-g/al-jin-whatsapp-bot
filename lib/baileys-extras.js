// ─────────────────────────────────────────────
//  Al-Jin · lib/baileys-extras.js
//  Passive listeners for the Baileys 7.2.4+ features:
//   · album collector   remembers the photos/videos of every album the bot receives, so
//                       replying `.sticker` to an album can turn the whole album into a sticker pack
//   · username tracker  keeps the usernames that arrive in `contacts.update`
//  Light by design: small bounded maps, no media is downloaded here, every handler is wrapped in try/catch.
// ─────────────────────────────────────────────
import { store } from './x.js';

const MAX_ALBUMS = 80;
const MAX_ITEMS = 60;                 // WhatsApp sticker pack limit
const TTL_MS = 3 * 3600 * 1000;       // an album is remembered for 3 hours

const states = new WeakMap();         // sock → { parents: Map, child: Map }
const attached = new WeakSet();

const state = (sock) => {
  let s = states.get(sock);
  if (!s) { s = { parents: new Map(), child: new Map() }; states.set(sock, s); }
  return s;
};

function unwrap(m) {
  for (let i = 0; i < 5 && m; i++) {
    const inner = m.ephemeralMessage?.message || m.viewOnceMessage?.message || m.viewOnceMessageV2?.message
      || m.documentWithCaptionMessage?.message || m.deviceSentMessage?.message;
    if (!inner) break;
    m = inner;
  }
  return m;
}

const isAlbumLink = (a) => a && (a.associationType === 1 || a.associationType === 'MEDIA_ALBUM');

function prune(s) {
  const now = Date.now();
  for (const [id, p] of s.parents) if (now - p.at > TTL_MS) s.parents.delete(id);
  while (s.parents.size > MAX_ALBUMS) s.parents.delete(s.parents.keys().next().value);
  if (s.child.size > MAX_ALBUMS * MAX_ITEMS) s.child.clear();
}

function parentOf(s, id) {
  let p = s.parents.get(id);
  if (!p) { p = { at: Date.now(), expected: 0, items: [] }; s.parents.set(id, p); }
  return p;
}

function noteMessage(sock, msg) {
  const raw = msg?.message;
  if (!raw || !msg.key?.id) return;
  const m = unwrap(raw);
  if (!m) return;
  const s = state(sock);

  if (m.albumMessage) {                       // the album header: tells how many items to expect
    const p = parentOf(s, msg.key.id);
    p.expected = Number(m.albumMessage.expectedImageCount || 0) + Number(m.albumMessage.expectedVideoCount || 0);
    p.at = Date.now();
  }

  const node = m.imageMessage || m.videoMessage;
  if (!node) return;
  const assoc = raw.messageContextInfo?.messageAssociation || m.messageContextInfo?.messageAssociation
    || node.contextInfo?.messageAssociation;
  if (!isAlbumLink(assoc)) return;
  const parentId = assoc.parentMessageKey?.id;
  if (!parentId) return;

  const p = parentOf(s, parentId);
  if (p.items.some((i) => i.id === msg.key.id) || p.items.length >= MAX_ITEMS) return;
  p.items.push({ id: msg.key.id, kind: m.imageMessage ? 'image' : 'video', node, index: Number(assoc.messageIndex ?? p.items.length) });
  p.at = Date.now();
  s.child.set(msg.key.id, parentId);
  prune(s);
}

/**
 * The album a replied message belongs to.
 * @param {string} stanzaId  id of the message that was replied to (album header or one of its photos)
 * @returns {{ id: string, expected: number, items: Array<{id,kind,node,index}> } | null}
 */
export function findAlbum(sock, stanzaId) {
  if (!stanzaId) return null;
  const s = state(sock);
  const id = s.parents.has(stanzaId) ? stanzaId : s.child.get(stanzaId);
  const p = id && s.parents.get(id);
  if (!p) return null;
  return { id, expected: p.expected, items: [...p.items].sort((a, b) => a.index - b.index) };
}

// ── usernames from contacts.update ──────────────────────────
export const usernameStore = () => store('usernames', {});

function noteContacts(updates) {
  const st = usernameStore();
  let changed = false;
  for (const u of updates || []) {
    const name = typeof u?.username === 'string' ? u.username.trim() : '';
    if (!u?.id || !name) continue;
    if (st.data[u.id]?.username === name) continue;
    st.data[u.id] = { username: name, at: Date.now() };
    changed = true;
  }
  if (changed) st.save();
}

/** Called once per socket (from modules/spy.js → startSpy). */
export function attachExtras(sock) {
  if (!sock?.ev || attached.has(sock)) return;
  attached.add(sock);
  sock.ev.on('messages.upsert', ({ messages }) => {
    for (const m of messages || []) { try { noteMessage(sock, m); } catch {} }
  });
  sock.ev.on('contacts.update', (u) => { try { noteContacts(u); } catch {} });
}
