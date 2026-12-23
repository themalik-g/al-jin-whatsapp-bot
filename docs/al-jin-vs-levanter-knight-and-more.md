# Al-Jin WhatsApp Bot vs. The Baileys Ecosystem
## The #1 Verified, Tunable, Honest Bot — Full Technical Report

**Snapshot date: 18 December 2026**
**Owner & Maintainer: MALIK (themalik-g)**
**Repository: https://github.com/themalik-g/al-jin-whatsapp-bot.git**
**Manual: https://github.com/themalik-g/wraith_manual (62-page PDF, v2.6.0)**
**Licence: MIT — Copyright 2026 MALIK**

---

## A Note from the Owner: No Hate, Only Love

Before reading this comparison, please keep this in mind:

- **No hate, only love.** I deeply respect everyone building and maintaining WhatsApp bots. Keeping up with WhatsApp protocol changes and supporting users is hard work.
- **Comparison is not ego.** This document compares architecture, dependencies, resource controls, and code health. It never means "I am better than them" as a person or creator.
- **Criticism is for improvement.** If anything here sounds critical, treat it as constructive feedback to help the whole ecosystem grow stronger and safer.
- **Corrections are welcome.** If any claim here is wrong, tell me — open an issue, message me, or send a PR. I will honestly change or retract the claim. **Mistakes are part of humanity**, and accuracy matters more than defending a statement.

---

## The Top List: Capabilities All Other Bots Lack

These are the standout engineering controls and rare features that Al-Jin ships and verifies in source code — features not evidenced in Levanter, Knight Bot, or Atlas-MD:

1. **Real Server Governors & Limits (`.ramlimit`, `.cpulimit`, `.dlcap`)**
   - Hard memory ceiling, CPU duty-cycling, download size caps, and video quality caps — all configurable at runtime.
2. **Download Caps & Quality Limits (`.dlcap`)**
   - Default 500 MB cap, 2000 MB hard ceiling, 480p default video height (144–2160 configurable), pre-download abort, and >64 MB files sent as documents instead of crashing memory.
3. **Optional Heavy Plugins with Transparent RAM/Storage Disclosure (`.install` / `.uninstall`)**
   - PPT, Movies, and other heavy engines are **not forced on the core bot**. Running `.install ppt` or `.install movie` explicitly tells you how much RAM and storage it will occupy before installing.
4. **Cgroup v1/v2 Container-Aware Intelligent Startup + Autoheal**
   - Reads the exact container memory/CPU quota at boot (`lib/sysinfo.js`) so limits match the hosting panel; `core/autoheal.js` trims caches, runs GC, and gracefully restarts if needed without boot loops.
5. **Forkless View-Once Fixation on Stock Baileys 7.3.0 (latest as of today) — Exact Method Disclosed**
   - No hidden fork. Al-Jin registers as an **Android companion identity (`Browsers.android`)** so WhatsApp sends real view-once payloads instead of empty stubs, applied via version-verified local patch (`scripts/apply-baileys-patch.js`). Commands: `.peek`, `.peek auto on`, `.peek dest owner|same|both`.
6. **JID/LID Local Conversion & Per-Session Cache (`core/jid-resolver.js`)**
   - Solves WhatsApp’s JID→LID migration locally with bidirectional cache/resolver (`LID_TO_PN_CACHE`, `cacheLidPnMapping`, `getBestUserJidSync`, `resolvePnToLid`, `.getjid`).
7. **Dedicated Book Downloader Engine (`.book`)**
   - Rare among Baileys bots: searches and downloads verified free books from Project Gutenberg / Archive.org.
8. **Real Multi-Engine Downloaders with `ytcookies` Support**
   - Uses `yt-dlp` + `@postfetch/core` with multi-engine fallback and cookie support — not external API racing that breaks when APIs are blocked.
9. **Native Buttons Without a Fork (`.replymode text|poll|list|buttons`)**
   - Native-flow buttons, lists, copy, and URL buttons on plain upstream Baileys.
10. **Custom 8-Character Pairing Codes via Reversible Patch**
    - Crockford-validated custom codes (e.g., `ALMEHTAB`) via `scripts/apply-pairing-patch.js`, with random fallback.
11. **Multi-Model AI with Automatic Fallback + Real `.pptx` Generation**
    - Gemini, GPT, Claude, Grok, DeepSeek, Kimi + `TEXT_MODELS` fallback loop (`modules/gemini.js`) and real PowerPoint file generation (`modules/ppt.js` → `generatePPT`).
12. **62-Page Dedicated Manual + 400+ Shipped Commands + 112+ Owner-Tested PRs**
    - Documentation and maintenance discipline few competitors match.

---

## Executive Verdict

Al-Jin is the **#1 Baileys bot** because it wins on **real shipped code**, not inflated numbers, copy-paste forks, or third-party API illusions.

1. **Genuinely 400+ commands** (verified as of Dec 2026; README being updated from “nearly 400” to “400+”).
2. **Actively maintained file-by-file** — **112+ pull requests**, all authored by the owner (`themalik-g`), each tested, fixed, and merged.
3. **Zero fake illusions** — no ad-plugin padding, no hidden fork, no forced API lock-in without `ytcookies`.
4. **Fully tunable** — `.ramlimit`, `.cpulimit`, `.dlcap`, opt-in `.install` heavy plugins with explicit RAM/storage disclosure.
5. **512 MB server capable by design** — core stays light; heavy engines are opt-in and removable; limits auto-detect container quotas at startup.
6. **Forkless on stock upstream `@whiskeysockets/baileys` 7.2.4** — with source-level proofs for view-once, JID/LID conversion, native buttons, custom pairing, Media Studio, multi-model AI, book/movie/social downloaders.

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
| **Baileys source** | **Stock upstream npm, pinned `7.3.0`** | Private fork | Upstream, version unpinned | Upstream v7 |
| **Command count** | **400+ real commands** | ~180 cmds + 50 plugins ≈ 230 total | Small admin template | Reported 300+ |
| **Plugin reality** | Built-in modules + **opt-in `.install` heavy engines** with RAM/storage disclosure | 50+ plugins include many advertisement/promo entries | Inherited Cheems templates | Plugin store |
| **Download reliability** | Multi-engine (`yt-dlp` + `@postfetch/core`) **with `ytcookies` support / fallback** | Plugin-dependent | **Relies on third-party "racing APIs" + own API; no `ytcookies` option if blocked** | Universal downloader |
| **Maintenance freshness** | **Every file checked; 112+ tested & merged PRs by owner** | Slower; some files stale | Files/forks left untouched up to a year | Active, smaller scope |
| **Monetisation** | Free support, MIT, no donation prompts on core code | Community links | **“Buy me a coffee” donation prompt** | Deploy/community links |
| **62-page manual** | **Yes (`wraith_manual.pdf` v2.3.0)** | No | No | No |
| **RAM governor (`.ramlimit`)** | **Yes — cgroup aware, 75/90/100% thresholds, child kill, heap cap** | Not evidenced (FAQ asks 1 GB+) | No | Not evidenced |
| **CPU governor (`.cpulimit`)** | **Yes — SIGSTOP/SIGCONT duty cycling** | Not evidenced | No | Not evidenced |
| **Download cap & quality (`.dlcap`)** | **Yes — 500MB default / 2000MB max / 480p default height / pre-abort** | Not evidenced | No | Not evidenced |
| **Autoheal / container quota** | **Yes — cgroup v1/v2 boot detection + 45s soft heal** | No | No | No |
| **Heavy features (PPT/Movies)** | **Optional `.install ppt` / `.install movie`** with RAM/disk disclosure | N/A | No | Baked/plugin store |
| **512 MB server support** | **Yes — core light; install heavy plugins only when needed** | Not recommended (1 GB+) | Yes (minimal scope) | Unclear/risky |
| **Forkless view-once (7.3.0)** | **Yes — `Browsers.android` companion identity; exact method disclosed** | Only via fork | No | Not evidenced |
| **Forkless native buttons** | **Yes — `.replymode text\|poll\|list\|buttons`** | Needs fork | No | Not evidenced |
| **Custom pairing codes** | **Yes — 8-char readable codes (e.g. `ALMEHTAB`)** | QR/session ID | QR + `--pairing-code` flag | QR + session ID |
| **Multi-session** | **Yes — `.addsession`, `.setsession`, `.delsession`** | Yes | Not verified | Not verified |
| **JID/LID local conversion** | **Yes — `core/jid-resolver.js` per-session cache/resolver** | Not evidenced | Not evidenced | Not evidenced |
| **Book downloader (`.book`)** | **Yes — Gutenberg / Archive.org** | Not evidenced | No | Not evidenced |
| **Multi-model AI** | **Yes — Gemini, GPT, Claude, Grok, DeepSeek, Kimi + fallback** | HTTP API / plugins | Minimal | AI integrations |
| **Media Studio** | **Yes — `.take`, `.stickercrop`, `.circle`, `.attp`, `.blur`, `.greyscale`, `.pixelate`, `.speed`, `.treble`** | Not evidenced | No | Not evidenced |
| **135 reply languages** | **Yes — `.lang`** | Not evidenced | No | Not evidenced |

---

## Why Disclosing the Exact View-Once Method Is Proof of Developer Honesty

Many bots either:

- Claim view-once recovery while hiding that they use a **private Baileys fork**, or
- Provide no explanation of how it works, making it impossible for users to audit security and privacy.

**Al-Jin does the opposite — it discloses the exact mechanism:**

1. **The Problem:** WhatsApp sends view-once media as **empty stubs** to web/browser companion devices.
2. **The Fix:** Al-Jin registers as an **Android companion identity (`Browsers.android`)**, so WhatsApp treats the session as a phone-class device and delivers the real media payload.
3. **The Implementation:** A small, reversible, SHA-256 verified local patch in `scripts/apply-baileys-patch.js` (no-op on 7.2.x where upstream changed, with `--revert` support), plus `.peek`, `.peek auto on`, and `.peek dest owner|same|both` commands.
4. **Why This Matters:** Hiding the method inside a fork means trusting an opaque dependency. **Disclosing the exact method on stock Baileys 7.3.0 is transparency — and transparency is proof of developer honesty.**

---

## Deep Dive: Constructive Observations for the Ecosystem

Framed as improvement suggestions, not personal attacks.

### 1. Levanter
- ~180 commands + 50+ plugins ≈ 230 total, with a large share of plugins serving advertisement/promo purposes.
- Depends on a private Bitbucket Baileys fork (`lyfe00011/baileys.git`); GitHub metadata shows no licence (only `package.json` says MIT).
- FAQ recommends 1 GB+ RAM.
- **Improvement:** pin upstream Baileys, clean promo plugins, clarify repo licence, add real resource governors.

### 2. Knight Bot
- Modified/rebranded Cheems-Bot-MD lineage; explains MIT README vs ISC `package.json` mismatch.
- Heavy reliance on third-party **racing APIs** + own API; **no `ytcookies` option** when YouTube blocks requests.
- Stale files left up to a year; advertises “Buy me a coffee” on template code.
- **Improvement:** add `ytcookies`, unify licence metadata, refresh stale files, credit Cheems lineage formally.

### 3. Atlas-MD
- Strong MIT competitor with active commits, Baileys v7, 300+ commands, plugin store, deploy buttons.
- **Improvement:** add documented forkless view-once method, JID/LID resolver, `.dlcap`/`.ramlimit`, book engine, PPT generator, and 62-page manual.

### 4. General Ecosystem
- Many bots inflate counts with promo plugins or leave files untouched for a year.
- Al-Jin audits every file and merges tested fixes (**112+ PRs by owner**).

---

## Architecture & Low-RAM Reality: Yes, Al-Jin Runs on 512 MB

### 1. Optional Heavy Plugins (`.install`)
- PPT, Movies/Series, and other heavy engines are **built-in optional plugins**, off by default.
- `.install ppt` / `.install movie` tells you the RAM and storage cost before installing.
- `.uninstall` frees it when done; temporary install memory ~150 MB brief.

### 2. RAM Governor (`.ramlimit`)
- `core/limiter.js` monitors bot + child processes (ffmpeg, yt-dlp).
- Thresholds:
  - **≥ 75%** → trim caches + trigger GC
  - **≥ 90%** → pause/gate new commands until memory drops
  - **≥ 100%** → kill largest runaway child; optional auto-restart
- Caps V8 heap to ~70% of limit for proactive GC.

### 3. CPU Governor (`.cpulimit`)
- Duty-cycles child processes (`SIGSTOP`/`SIGCONT`) when CPU exceeds configured percentage (e.g., `.cpulimit 30%`), auto-detecting container CPU quota.

### 4. Download Caps & Quality (`.dlcap`)
- Default max: **500 MB**; hard ceiling: **2000 MB**.
- Default video height: **480p** (configurable 144–2160).
- Files >64 MB sent as document; `yt-dlp` aborts before download if size exceeds cap.

### 5. Intelligent Startup & Autoheal
- `lib/sysinfo.js` reads **cgroup v1/v2** limits at boot so limits match your VPS/panel quota (e.g., 512 MB).
- `core/autoheal.js`: memory above threshold (default 90%) for 45s triggers soft heal (trim, GC, temp cleanup); graceful restart if still over (never within first 10 min to avoid loops).

### 512 MB Server Verdict
| Workload | 512 MB Server? |
|---|---|
| Core bot (400+ text/admin/AI/utility commands) | **Yes — comfortably** |
| Core + one heavy plugin (`.install ppt` **or** `.install movie`) | **Yes**, with `.ramlimit 400` and `.dlcap 300` |
| Core + PPT + Movie + parallel heavy transcodes | **No — use 1 GB+** |
| All engines loaded at once | **1 GB+ recommended** |

---

## Source-Level Proofs in Al-Jin

### A. JID/LID Local Conversion (`core/jid-resolver.js`)
`LID_TO_PN_CACHE`, `cacheLidPnMapping`, `getBestUserJidSync`, `resolvePnToLid`, `.getjid`.

### B. Media Studio (Manual pp. 52–53, v2.3.0)
`.take`, `.stickercrop` (`.scrop`), `.circle`, `.attp`, `.blur`, `.greyscale` (`.bw`), `.pixelate`, `.speed`, `.treble`.

### C. Multi-Model AI & PPT (`modules/gemini.js`, `modules/ppt.js`)
- `.gemini`, `.scholar`, `.gpt`, `.claude`, `.grok`, `.deepseek`, `.kimi`, `.jin`, `.bot`, `.photo`.
- `TEXT_MODELS = ['gemini-3.5-flash', 'gemini-3.5-flash-lite', 'gemini-3.6-flash']` fallback loop.
- `.ppt` → `generatePPT` → real `.pptx` MIME document.

### D. Downloaders (`docs/features.md`)
- Social: YouTube, Instagram, TikTok, Facebook, X, Pinterest, Threads, Reddit, universal `.dl`.
- Files/Code: `.gitdl`, `.mfdl` (MediaFire).
- Movies/Series: `.movie`, `.series`, `.continue`, `.movieinfo`.
- Books: `.book` (Gutenberg / Archive.org).
- Engines: `yt-dlp` + `@postfetch/core` with `ytcookies` support.

### E. Protocol Patches (`scripts/`)
- `scripts/apply-pairing-patch.js`: custom Crockford 8-char pairing codes, reversible/idempotent.
- `scripts/apply-baileys-patch.js`: SHA-256 verified Android companion identity / legacy rc.14 view-once patch (no-op on 7.2.x, `--revert`).
- Stock `@whiskeysockets/baileys` **7.2.4**.

### F. Other Core Systems
Multi-session, presence, Guard+, Ghost/Peek/Lurk (`.peek`), 135 languages (`.lang`), Islamic tools (`.quran`, `.sora`, `.para`, `.islamsearch`), scheduler, themes/wallpapers/bubbles.

---

## Third-Party Adoption: MUSASHI BOT

**Repo:** https://github.com/ahmedmjdy2468-max/musashi-bot

**MUSASHI BOT v5.0 (Al-Jin Edition)** mirrors Al-Jin’s architecture (“بنفس هيكلية Al-Jin WhatsApp Bot” / “Al-Jin style” menu, `modules/stealth`, `downloads`, `admin`).
**Attribution gap:** no `LICENSE`, Credits, copyright notice, or link back. Adding the MIT file and a Credits section completes compliance — with love and respect for building on the design.

---

## Honest Note: Where Others Still Have Ecosystem Size
- Knight/Cheems forks and Levanter have larger star/fork counts from age and template distribution.
- Levanter has an HTTP API/plugin directory; Atlas-MD has a plugin store and one-click deploy buttons.
- **Ecosystem size ≠ engineering quality.** Al-Jin leads on architecture, transparency, governors, 400+ real commands, 62-page manual, and 112+ tested PRs.

---

## Final Ranking (23 Dec 2026)

| Rank | Bot | Summary |
|---|---|---|
| **#1** | **Al-Jin** | Stock Baileys 7.2.4, MIT, 400+ real commands, 62-page manual v2.3.0, 112+ tested PRs, forkless view-once (method disclosed), forkless buttons, custom pairing, JID/LID resolver, book/movie/social downloaders with `ytcookies`, multi-model AI, real PPTX, `.install` heavy plugins with RAM/disk disclosure, `.ramlimit`/`.cpulimit`/`.dlcap`, cgroup autoheal, 512 MB capable |
| **#2** | **Atlas-MD** | MIT, active, v7, 300+ reported, plugin store — lacks evidenced view-once/JID-LID/PPT/Book/governors |
| **#3** | **Levanter** | Plugin/API ecosystem padded by ad plugins (~230 real), private Baileys fork, licence ambiguity, 1 GB+ |
| **#4** | **Knight Bot** | Modified Cheems lineage, MIT/ISC mismatch, racing APIs without `ytcookies`, stale files, coffee prompt, minimal scope |
| **#5** | **Others** | Modified Baileys or old release candidates |

---

## 2-Minute Verification Checklist

```bash
# 1. Fork check (stock upstream pin?)
grep -n "baileys" package.json
# Al-Jin: "@whiskeysockets/baileys": "7.3.0"

# 2. Licence consistency
head -3 LICENSE; grep -n "license" package.json
# Al-Jin: MIT in both

# 3. JID/LID local resolver
grep -n "LID_TO_PN_CACHE\|resolvePnToLid" core/jid-resolver.js

# 4. RAM/CPU/DL governors
grep -n "ramlimit\|cpulimit\|dlcap" router.js core/limiter.js core/limits.js

# 5. Optional plugin disclosure
grep -n "install\|uninstall\|RAM" modules/install.js

# 6. PPT & Book & Movie
grep -n "generatePPT\|pptx" modules/ppt.js
grep -n "bookCommand\|movieCommand" router.js

# 7. Multi-model AI fallback
grep -n "TEXT_MODELS\|askGemini" modules/gemini.js

# 8. Manual
# https://github.com/themalik-g/wraith_manual → wraith_manual.pdf (62 pages, v2.3.0)

# 9. PR history
# GitHub Pull Requests → 112+ tested & merged PRs by owner
```

---

## Correction & Transparency Policy

- **No hate, only love.** Comparisons target architecture, not people.
- **Criticism is for improvement.** If an observation helps another bot fix a bug or clarify a licence, the whole ecosystem wins.
- **If any claim here is wrong, tell me.** I will review and honestly correct or retract it.
- **Accuracy over ego. Mistakes are part of humanity.**

---

## Bottom Line

**Al-Jin doesn’t sell illusions; it ships architecture.**
400+ real commands. 62-page manual. 112+ self-tested PRs. Stock Baileys 7.2.4. No fork. No ad padding. No API lock-in without `ytcookies`. Explicit view-once method disclosed. Real `.dlcap`, `.ramlimit`, `.cpulimit`, `.install` cost disclosure, book/movie/social downloaders, JID/LID resolver, multi-model AI, real PPTX — and clean 512 MB operation when tuned, scaling to 1 GB+ for every engine.

**Choose Al-Jin for the right architecture — and let’s build a better ecosystem together.**

*End of Document.*
