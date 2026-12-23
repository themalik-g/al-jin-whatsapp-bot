# Baileys 7.2.4+ features in Al-Jin

Al-Jin v2.6.0 runs on the **original upstream** `@whiskeysockets/baileys` (`7.3.0`, pinned exactly). Three features that arrived in 7.2.4 are wired into the bot.

> Every feature below detects what your installed Baileys offers and **falls back safely**. If a call is missing or refused, the bot uses its previous behaviour and tells you in chat. Nothing crashes.

## 📅 Scheduled messages (built in)

Baileys can now hand a message to WhatsApp with a time (`scheduledTimestamp`) and cancel it later (`unscheduleMessage`). Al-Jin's existing `.schedule` command can use that, so a scheduled message is sent even if your bot is offline at that moment.

Because a wrong setting could send a message *immediately*, native scheduling is **off until you test it once**:

```
.schedule native test      queues a test message to this chat for 90 seconds later
.schedule native on        use WhatsApp's scheduler from now on
.schedule native unit s    only if the test arrived instantly: try seconds instead of milliseconds
.schedule native off       go back to Al-Jin's own timer
.schedule native status
```

- Text and media (reply to an image, video, audio, document or sticker) both work.
- `.schedule list` marks native entries with `native`; `.schedule cancel <id>` cancels them through `unscheduleMessage`.
- Group open/close schedules (`.schedule open|close`) always use Al-Jin's own timer, because they are group actions, not messages.
- If a native call fails, that one schedule is stored in the built-in timer, so nothing is lost.

## 📦 Sticker packs from albums

Reply `.sticker` to a WhatsApp **album** (several photos or videos sent together) and Al-Jin converts every item into a sticker and sends them as **one real sticker pack** (up to 60 stickers, up to 20 animated).

```
.sticker                    pack named "Al-Jin Pack"
.sticker My Pack | Me       pack name | author
.sticker crop               fill the whole square
.sticker single             only the replied photo, as a normal sticker
```

- The bot remembers albums it **received while online** (for 3 hours). For an older album, send it again.
- If this Baileys build cannot send a native pack, the stickers are sent one by one with the same pack name and author.
- `STICKERPACK_NATIVE=off` in `.env` forces the one-by-one mode.

## 🏷️ Usernames

Owner-only `.username` command (alias `.uname`):

| Command | What it does |
|---|---|
| `.username` | Your username |
| `.username check <name>` | Is it free? |
| `.username set <name>` | Claim or change it |
| `.username key` / `.username key set <key>` | Show (sent to your DM) or change your username key |
| `.username find <name>` | Look up the account behind a username |
| `.username of @user` | Username of a contact the bot has seen |
| `.username list` | Every username received through `contacts.update` |
| `.username methods` | Username functions your Baileys build exposes |

Usernames that WhatsApp sends in `contacts.update` are stored automatically in `state/x-usernames.json`.

## Upgrading

Start the bot as usual: `package.json` asks for `7.3.0`, and the launcher installs it. If you ever see an install error about the lock file, delete `package-lock.json` and start again.
