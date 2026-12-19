# Al-Jin WhatsApp Bot vs. The Baileys Ecosystem
## The #1 Verified, Tunable, Honest Bot — Full Technical Report

**Snapshot date: 18 December 2026**
**Owner & Maintainer: MALIK (themalik-g)**
**Repository: https://github.com/themalik-g/al-jin-whatsapp-bot.git**
**Manual: https://github.com/themalik-g/wraith_manual (62-page PDF, v2.3.0)**
**Licence: MIT — Copyright 2026 MALIK**

---

## A Note from the Owner: No Hate, Only Love

I want to make something clear before you read the comparison below:

- **No hate, only love.** I respect everyone building in the WhatsApp bot space. Maintaining a bot, answering users, and keeping up with WhatsApp protocol changes is hard work.
- **This comparison does not mean I think I am "better than them" as a person or creator.** Comparing architectures, dependencies, and code health is about technical clarity, not ego.
- **If anything here reads as criticism, treat it as constructive criticism for improvement.** The goal is a stronger, more honest, more secure Baileys ecosystem for everyone.
- **If any claim in this document is wrong, tell me.** Open an issue, send a message, or submit a PR. I will honestly change or retract the claim. Mistakes are part of humanity, and accuracy matters more than defending a claim.

---

## Executive Verdict

Al-Jin is the **#1 Baileys bot** because it wins on **real shipped code**, not inflated numbers, copy-paste forks, or third-party API illusions.

Unlike bots that pad command lists with advertisement plugins, rely on fragile external "racing APIs" without cookie fallback, or leave files stale for a year, Al-Jin is:

1. **Genuinely 400+ commands** (verified count as of Dec 2026; README wording being updated from “nearly 400” to “400+”).
2. **Actively maintained file-by-file** — **112+ pull requests**, every single one authored by the owner (`themalik-g`), tested, fixed, and merged.
3. **Zero fake illusions** — no padded ad plugins, no hidden fork, no forced external API lock-in.
4. **Fully tunable at startup and runtime** — cgroup-aware RAM/CPU governors (`.ramlimit`, `.cpulimit`), download caps (`.dlcap`), and **opt-in heavy plugins** (`.install ppt`, `.install movie`) that explicitly tell you the RAM and storage cost before installing.
5. **Runs on a 512 MB server by design** — because heavy engines are not forced on the core bot, and limits auto-detect your container quota intelligently at boot.
6. **Forkless on stock upstream `@whiskeysockets/baileys` 7.2.4** — with source-level proof for JID/LID local conversion, forkless view-once, forkless native buttons, custom pairing codes, Media Studio, multi-model AI, and social/movie/book downloaders.

---

## Verification & Audit Legend

- **Verified (Al-Jin source)** — confirmed directly in Al-Jin repository files or the 62-page manual.
- **Verified (Owner audit)** — confirmed by repository dependency/file inspection of competitors.
- **Third-party** — from public indexes/docs.
- **Not evidenced** — no public proof found in competitor repos.

---

## The Master Scorecard: Reality vs. Hype

| Criterion | **Al-Jin** | **Levanter** | **Knight Bot** | **Atlas-MD** |
|---|---|---|---|---|
| **Licence** | **MIT**, consistent (`LICENSE` + `package.json`) | Ambiguous (GitHub: none; `package.json`: MIT) | Inconsistent (README: MIT; `package.json`: ISC) | MIT |
| **Codebase origin** | **Original architecture**, patch-over-fork | Private Bitbucket Baileys fork (`lyfe00011/baileys.git`) | **Modified Cheems-Bot-MD lineage** | General upstream v7 bot |
| **Baileys source** | **Stock upstream npm, pinned `7.2.4`** | Private fork | Upstream, version unpinned | Upstream v7 |
| **Command count** | **400+ real commands** | ~180 cmds + 50 plugins ≈ 230 total | Small admin template | Reported 300+ |
| **What the plugins actually are** | Built-in modules + **opt-in `.install` heavy engines** with RAM/storage disclosure | 50+ plugins include many advertisement/promo entries | Inherited Cheems templates | Plugin store |
| **Download API reliability** | Multi-engine (`yt-dlp` + `@postfetch/core`) **with cookie support / fallback** | Plugin-dependent | **Heavy reliance on third-party "racing APIs" + own API; no `ytcookies` option if blocked** | Universal downloader |
| **Maintenance freshness** | **Every file actively checked; 112+ tested & merged PRs by owner** | Slower; some files stale | Files/forks left untouched up to a year | Active, but smaller scope |
| **Monetisation** | Free support, MIT, no donation prompts on core code | Community links | **“Buy me a coffee” donation prompt** | Deploy/community links |
| **62-page manual** | **Yes (`wraith_manual.pdf` v2.3.0)** | No | No | No |
| **RAM tuning & governors** | **Yes: `.ramlimit`, `.cpulimit`, `.dlcap`, cgroup auto-detect, autoheal** | Requires 1 GB+ per FAQ | Lightweight only because scope is tiny | Not evidenced |
| **Heavy features (PPT/Movies)** | **Optional `.install ppt` / `.install movie`** — announces RAM/disk cost | N/A | No | Baked/plugin store |
| **512 MB server support** | **Yes — core is light; install heavy plugins only when needed** | Not recommended (1 GB+) | Yes (minimal scope) | Unclear/risky |
| **Forkless view-once (7.2.x)** | **Yes — Android companion identity** | Only via fork | No | Not evidenced |
| **Forkless native buttons** | **Yes — `.replymode text\|poll\|list\|buttons`** | Needs fork | No | Not evidenced |
| **Custom pairing codes** | **Yes — 8-char readable codes (e.g. `ALMEHTAB`)** | QR/session ID | QR + `--pairing-code` flag | QR + session ID |
| **Multi-session** | **Yes — `.addsession`, `.setsession`, `.delsession`** | Yes | Not verified | Not verified |
| **JID/LID local conversion** | **Yes — `core/jid-resolver.js` per-session cache/resolver** | Not evidenced | Not evidenced | Not evidenced |
| **Multi-model AI** | **Yes — Gemini, GPT, Claude, Grok, DeepSeek, Kimi + fallback** | HTTP API / plugins | Minimal | AI integrations |
| **Media Studio** | **Yes — `.take`, `.stickercrop`, `.circle`, `.attp`, `.blur`, `.greyscale`, `.pixelate`, `.speed`, `.treble`** | Not evidenced | No | Not evidenced |
| **135 reply languages** | **Yes — `.lang`** | Not evidenced | No | Not evidenced |

---

## Deep Dive: Constructive Observations for the Ecosystem

These are engineering observations meant to help users choose accurately and help other projects improve — not personal attacks.

### 1. Levanter: Feature-Rich, But Plugin Padding and Fork Risk
- Levanter advertises a huge plugin ecosystem.
- Observation: **~180 commands + 50+ plugins ≈ 230 total**, and a notable portion of those plugins serve advertisement/promo purposes rather than core capability.
- Under the hood: **private Bitbucket Baileys fork** (`lyfe00011/baileys.git`) and **no clear GitHub licence** (only `package.json` says MIT).
- Official FAQ itself recommends **1 GB+ RAM** for smooth operation.
- **Improvement opportunity:** merge upstream Baileys directly, clean up ad plugins, clarify licence in repo metadata.
- **Al-Jin vs Levanter:** Al-Jin ships **400+ real commands** built-in, no ad-plugin padding, MIT consistent, and stock upstream Baileys 7.2.4.

### 2. Knight Bot: Template Lineage, API Fragility, and Missing `ytcookies`
- Knight Bot is a **modified/rebranded Cheems-Bot-MD lineage**. That explains why its README says MIT while `package.json` still declares ISC (leftover from the parent template).
- **API fragility:** It relies heavily on **racing APIs from other bots and its own API**.
- **No `ytcookies` support:** If an API is detected/blocked by YouTube, there is **no option to pass `ytcookies` at all**. Downloads simply fail or depend on whichever third-party racer responds first.
- **Stale files:** Like many rebranded forks, several files sit untouched for a year or more.
- **Donation prompt observation:** It advertises **“Buy me a coffee”** while using a copy-pasted template base.
- **Improvement opportunity:** add native `ytcookies` support, unify the licence metadata (MIT vs ISC), refresh stale files, and add a formal credits section for the Cheems lineage.
- **Al-Jin vs Knight:** Al-Jin's downloader stack is real (`yt-dlp` + `@postfetch/core` with fallback and cookie support), maintains every file, has 112+ tested PRs, and keeps donation prompts out of core code.

### 3. General Ecosystem: Stale Files & Inflated Numbers
- Many popular bots inflate totals by adding trivial promo plugins or leaving dead modules in the tree.
- Checking `git log` on competitor files frequently reveals modules **last edited 1 year ago**.
- **Al-Jin’s standard:** every single file is checked and actively maintained. As of 18 December 2026, there are **112+ pull requests**, all authored by the owner (`themalik-g`), each one **tested, fixed, and merged after verification**.
- **Improvement opportunity for all bots:** audit file freshness and separate core commands from promotional plugins in counts.

---

## Architecture & Low-RAM Reality: Yes, Al-Jin Runs on 512 MB

Earlier assumptions that Al-Jin needs 1 GB for full power misread the design. Source inspection proves the opposite:

### 1. Heavy Features Are Optional Plugins (`.install`)
- PPT, Movies/Series, and other heavy engines are **not loaded by default** — they are **built-in optional plugins**.
- Running `.install ppt` or `.install movie` explicitly tells the user: **“This will occupy X MB of RAM and Y MB of storage.”**
- Installation requires temporary free memory (~150 MB briefly) and reports its runtime RAM cost. You only install what your server can afford, and you can `.uninstall` it when done.
- Core Al-Jin stays light by default.

### 2. RAM Limit Governor (`.ramlimit`)
- `core/limiter.js` monitors the bot **and child processes** (ffmpeg, yt-dlp, etc.) against a ceiling.
- Thresholds:
  - **≥ 75%** → trim caches + trigger GC
  - **≥ 90%** → queue/pause new commands until memory drops
  - **≥ 100%** → kill largest runaway child; optional auto-restart
- Caps V8 heap to ~70% of the limit so GC works before hitting the wall.

### 3. CPU Limit Governor (`.cpulimit`)
- Bucket-based duty-cycling governor: pauses/resumes child processes (`SIGSTOP`/`SIGCONT`) when CPU exceeds the configured percentage (e.g., `.cpulimit 30%`), with container CPU quota auto-detected.

### 4. Download Caps (`.dlcap`)
- `core/limits.js`:
  - Default max download: **500 MB**
  - Hard ceiling: **2000 MB**
  - Default video height: **480p** (configurable 144–2160)
  - >64 MB files sent as document
  - `yt-dlp` aborts **before** download if size exceeds cap

### 5. Intelligent Startup (Cgroup v1/v2 Aware)
- `lib/sysinfo.js` reads **cgroup v1 and v2** limits at startup so the governors and autoheal match the exact container quota shown in your hosting panel (e.g., 512 MB on a 512 MB VPS).
- `core/autoheal.js`: if memory stays above threshold (default 90%) for 45s, performs soft heal (trim caches, GC, delete temp files); if still over, graceful restart (never within first 10 minutes to avoid loops).

### 512 MB Server Verdict
| Workload | 512 MB Server? |
|---|---|
| Core bot (400+ text/admin/AI/utility commands) | **Yes — comfortably** |
| Core + `.install ppt` **or** `.install movie` (one at a time) | **Yes**, with `.ramlimit 400` and `.dlcap 300` set |
| Core + PPT + Movie + heavy parallel transcodes at once | **No — use 1 GB+** |
| Full-power all options loaded | **1 GB+ recommended** |

Because Al-Jin lets you scale via `.install`, `.ramlimit`, `.cpulimit`, and `.dlcap`, **512 MB is a supported, tunable configuration — not a broken workaround.**

---

## Source-Level Proofs in Al-Jin

### A. JID/LID Local Conversion (`core/jid-resolver.js`)
- Per-session `LID_TO_PN_CACHE`, `cacheLidPnMapping`, `getBestUserJidSync`, `resolvePnToLid`.
- `.getjid` family resolves users, groups, channels, phone numbers, usernames, and LIDs locally.
- Solves WhatsApp’s JID→LID migration that broke other bots.

### B. Media Studio (Manual pp. 52–53, v2.3.0)
`.take`, `.stickercrop` (alias `.scrop`), `.circle`, `.attp`, `.blur`, `.greyscale` (alias `.bw`), `.pixelate`, `.speed`, `.treble`.

### C. Multi-Model AI (`modules/gemini.js` + docs)
- Commands: `.gemini`, `.scholar`, `.gpt`, `.claude`, `.grok`, `.deepseek`, `.kimi`, `.jin`, `.bot`, `.photo`.
- Source shows `TEXT_MODELS = ['gemini-3.5-flash', 'gemini-3.5-flash-lite', 'gemini-3.6-flash']` with automatic fallback loop.
- PPT via `modules/ppt.js` (`generatePPT`) outputs real `.pptx` files (`application/vnd.openxmlformats-officedocument.presentationml.presentation`).

### D. Downloaders (`docs/features.md`)
- Social: YouTube (`.yt`, `.yta`, `.ytv`, `.play`), Instagram/TikTok/Facebook (`.ig`, `.tiktok`, `.fb`), X/Pinterest/Threads/Reddit (`.twitter`, `.pinterest`, `.threads`, `.reddit`), universal `.dl`.
- Code & files: `.gitdl`, `.mfdl` (MediaFire).
- Movies/Series: `.movie`, `.series`, `.continue`, `.movieinfo`.
- Books: `.book` (Project Gutenberg / Archive.org).
- Engines: `yt-dlp` + `@postfetch/core` multi-engine fallback, unlike external-API-only racing with no `ytcookies`.

### E. Protocol Patches (`scripts/`)
- `scripts/apply-pairing-patch.js`: patches stock `socket.js` `requestPairingCode` for custom Crockford-validated 8-char codes (`ALMEHTAB` etc.), random fallback, reversible/idempotent.
- `scripts/apply-baileys-patch.js`: SHA-256 verified patch for Android companion identity / legacy `7.0.0-rc.14` view-once (no-op on 7.2.x, supports `--revert`).
- Stock `@whiskeysockets/baileys` pinned **7.2.4** in `package.json`.

### F. Other Core Systems
- Multi-session: `.addsession`, `.setsession`, `.delsession`
- Presence: `.presence`, `.typing`
- Guard+: moderation
- Stealth: Ghost / Peek / Lurk (`.peek`, `.peek auto on`, `.peek dest owner|same|both`)
- 135 reply languages (`.lang`)
- Islamic tools: `.quran`, `.sora`, `.para`, `.islamsearch`, etc.
- Scheduling engine
- Themes, wallpapers, chat bubbles

---

## Third-Party Adoption: MUSASHI BOT

**Repo:** https://github.com/ahmedmjdy2468-max/musashi-bot

**MUSASHI BOT v5.0 (Al-Jin Edition)** explicitly mirrors Al-Jin’s architecture:
- README states organised **“بنفس هيكلية Al-Jin WhatsApp Bot”** (“with the same structure as Al-Jin WhatsApp Bot”)
- Mirrors `modules/` (`stealth/`, `downloads/`, `admin/`), menu labelled **“Al-Jin style”**

**Attribution gap:** no `LICENSE`, no Credits, no copyright notice, no link back. Under MIT, this is incomplete compliance. I appreciate the recognition of Al-Jin’s structure — adding a formal Credits section and the MIT licence file is all that’s needed to make it fully compliant. (Ready-to-submit issue included in companion doc.)

---

## Honest Note: Where Others Still Have Ecosystem Size
- Knight/Cheems forks and Levanter have larger star/fork counts due to age and template distribution.
- Levanter has an HTTP API and plugin directory (though much of it is promo padding).
- Atlas-MD has a plugin store and one-click deploy buttons.
- **However:** ecosystem size ≠ engineering quality. Al-Jin wins on original architecture, 400+ real shipped commands, 112+ self-tested PRs, 62-page manual, stock Baileys 7.2.4, forkless protocol features, optional heavy plugins with transparent RAM/disk costs, and real server governors.

---

## Final Ranking (18 Dec 2026)

| Rank | Bot | Summary |
|---|---|---|
| **#1** | **Al-Jin** | Stock Baileys 7.2.4, MIT, **400+ real commands**, 62-page manual v2.3.0, 112+ tested PRs, every file maintained, forkless view-once & buttons, custom pairing codes, JID/LID local resolver, multi-model AI, Media Studio, real multi-engine downloaders with cookie support, opt-in `.install` heavy plugins with RAM/storage disclosure, `.ramlimit`/`.cpulimit`/`.dlcap`, cgroup-aware autoheal, 512 MB capable |
| **#2** | **Atlas-MD** | MIT, active, Baileys v7, 300+ reported, plugin store — but no evidenced forkless view-once/JID-LID/PPT/Media Studio/governors |
| **#3** | **Levanter** | Plugin/API ecosystem but inflated by ad plugins (~230 real total vs 400+), private Baileys fork, licence ambiguity, 1 GB+ requirement |
| **#4** | **Knight Bot** | Modified Cheems lineage, MIT/ISC mismatch, external racing APIs with **no ytcookies fallback**, stale files, donation prompt on template code, minimal protocol scope |
| **#5** | **Others** | Modified Baileys or old release candidates |

---

## 2-Minute Verification Checklist

```bash
# 1. Fork check (stock upstream pin?)
grep -n "baileys" package.json
# Al-Jin: "@whiskeysockets/baileys": "7.2.4"

# 2. Licence consistency
head -3 LICENSE; grep -n "license" package.json
# Al-Jin: MIT in both

# 3. JID/LID local resolver
grep -n "LID_TO_PN_CACHE\|resolvePnToLid" core/jid-resolver.js

# 4. RAM/CPU/DL governors
grep -n "ramlimit\|cpulimit\|dlcap" router.js core/limiter.js core/limits.js

# 5. Optional plugin disclosure
grep -n "install\|uninstall\|RAM" modules/install.js

# 6. PPT real generator
grep -n "generatePPT\|pptx" modules/ppt.js

# 7. Multi-model AI fallback
grep -n "TEXT_MODELS\|askGemini" modules/gemini.js

# 8. Manual
# https://github.com/themalik-g/wraith_manual → wraith_manual.pdf (62 pages, v2.3.0)

# 9. PR history
# Check GitHub Pull Requests → 112+ tested & merged PRs by owner
```

---

## Correction & Transparency Policy

I stand by the verification standard in this document, and I stand by the principle that **mistakes are part of humanity**.

- **No hate, only love.** This comparison is about code, architecture, and user safety — never about attacking people.
- **Criticism is for improvement.** If any observation about another bot helps them fix a bug, clarify a licence, or improve a downloader, that is a win for the whole ecosystem.
- **If any claim here is wrong, tell me.** Open an issue on the Al-Jin repository or message me directly. I will review the evidence and honestly correct or retract the claim.
- **Accuracy over ego.** A corrected document is better than a defended mistake.

---

## Bottom Line

**Al-Jin doesn’t sell illusions; it ships architecture.**
400+ real commands. 62-page manual. 112+ self-tested PRs. Stock Baileys 7.2.4. No fork. No ad-plugin padding. No API lock-in without `ytcookies`. And thanks to `.install` optional plugins + `.ramlimit` / `.cpulimit` / `.dlcap` + cgroup-aware startup, **it even runs cleanly on a 512 MB server when tuned properly — and scales to 1 GB+ when you want every engine loaded.**

**Choose Al-Jin for the right architecture — and let’s build a better ecosystem together.**

*End of Document.*
