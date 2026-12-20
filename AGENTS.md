# AGENTS.md — CarboxMol Scientific Society (CMSS) Master AI Operating Constitution

> **READ FIRST — MANDATORY FOR EVERY AI AGENT (Antigravity, Claude, Codex, Gemini, Cursor, Copilot, etc.):**  
> Before taking ANY action on CMSS documents, partnerships, emails, protocols, governance, or the website, read:
> 1. [`archive/README_AI_HANDOFF.md`](archive/README_AI_HANDOFF.md) — Complete institutional memory, collective governance, partnerships, standing rules, and state recognition roadmap.
> 2. [`archive/REGISTRY_INDEX.json`](archive/REGISTRY_INDEX.json) — Machine-readable inventory of all archived public/private documents, protocols (`CMSS-PR-01..06`), partner contacts, pending Gmail drafts, and state filing targets.

---

## 1. Hard Institutional Rules (Never Violate)

1. **PERMANENT ZERO-EMOJI / ZERO-SYMBOL MANDATE (`Protokol № 06` — ABSOLUTE):**
   - **NEVER** use ANY Unicode emojis, pictographs, decorative stars, checkmarks, flags, colored circles, arrows-as-icons, or ornamental symbols anywhere in CMSS code (`HTML`, `JS`, `CSS`, `JSON`, `SW`), UI copy, toast alerts, official documents (`PDF`, `DOCX`, `HTML`, `MD`), emails, or social media posts.
   - For UI icons on the website, use ONLY clean vector icons (`<i class="fa-solid ...">`). For prose and documents, use ONLY clean formal Azerbaijani/English text and standard legal/scientific notation (`©`, `№`, standard math/chemistry units).
   - Every future AI assistant continuing development on CMSS MUST strictly enforce this zero-symbol standard across all new edits.

2. **Collective Coordinators Governance & Founder Title Rule (`Protokol № 06`):**
   - **Süleyman Mehdi oğlu Hacızadə** MUST **NEVER** be labeled `"Sədr"`, `"Klub Sədri"`, `"Cəmiyyətin Sədri"`, `"President"`, or `"Chair"`. His official title everywhere is: **Təsisçi (Yaradıcı), Koordinator və Sistem İdarəçisi** (EN: **Founder, Coordinator & System Administrator**).
   - **Primary Decision-Making Body:** The **Collective Coordinators Council (`Koordinatorlar Şurası`)**, currently **EXACTLY 3 Coordinators**:
     1. **Süleyman Hacızadə** — Təsisçi (Yaradıcı), Koordinator və Sistem/Admin Paneli İdarəçisi
     2. **Fatimə Piriyeva** — Elm və Tədris Koordinatoru
     3. **Məsumə Dumanlı** — Təşkilat və Media Koordinatoru
   - **Consensus Rule:** Every major CMSS decision is taken collectively after open discussion, evaluation, consultation, and consensus agreement among all Coordinators.
   - **5-Portal Segregation:** `Üzvlər Paneli` (`#members-portal`), `Müəllimlər Paneli` (`#teacher-portal`), `Koordinatorlar Paneli` (`#coordinator-portal`), `Sədrlər Paneli` (`#chairs-portal` for future appointed chairs), and the **Exclusive Admin Panel** (`#admin-portal` / `#president-portal`, accessible ONLY by Süleyman Hacızadə with full CRUD over all entities, tasks, grades, and encrypted vault).

3. **Zero-Plaintext Encryption & Admin Credential Vault (`Protokol № 06`):**
   - **NEVER** store plaintext passwords in `js/data.js`, `data/members_registry.json`, `localStorage`, FormSubmit emails, or cloud sync events.
   - All logins/passwords use **Salted SHA-256** (`authSalt` + `authHash` + `loginHash`) + **RSA-OAEP-2048** hybrid sealing (`encVault`).
   - All decrypted credentials are protected inside **`data/admin_vault.enc.json`** (PBKDF2-HMAC-SHA256 210,000 iterations + AES-256-GCM) and decrypted ONLY in RAM inside Süleyman Hacızadə's Exclusive Admin Panel.
   - The Master Recovery Key lives **EXCLUSIVELY** in private **`archive/02_PRIVATE_GOVERNANCE/ADMIN_VAULT_RECOVERY_KEY.txt`** — NEVER commit or publish it to `cmss-org.github.io` or expose it in public JS.

4. **Co-Branding & Logo Rule (`Protokol № 04`):**
   - External partner documents MUST display **ONLY** `assets/images/cmss_logo.png` (left) + **that specific target partner's own official logo** (right).
   - Standalone CMSS, internal, archival, and government documents MUST display **ONLY** `assets/images/cmss_logo.png`.
   - **NEVER** place Western Caspian University's (WCU) logo — or any unrelated third-party university's logo — on another partner's document or on general CMSS society-wide documents.
   - Official CMSS web crest & favicons: exclusively use `assets/images/cmss_logo.png` and its derived favicons (`favicon-32x32.png`, `favicon-16x16.png`, `favicon.ico`, `apple-touch-icon.png`, `assets/icons/icon-192.png`, `assets/icons/icon-512.png`). NEVER reference retired `favicon.svg` or `carboxmol_logo.png`.

5. **Private Archive Isolation (`Protokol № 05`):**
   - `archive/`, `AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, `.cursorrules`, and `.github/` MUST **NEVER** be deployed to the public website (`https://cmss-org.github.io/`, `_deploy` branch).
   - Deployment to production is performed exclusively via `scripts/publish_live_pages.sh` which explicitly excludes all private/archival/AI files.

6. **Core Mission, Voluntary Participation & Inclusivity (`Protokol № 03`):**
   - CMSS is 100% free and voluntary: **zero attendance penalties, zero absences (`qayıb`), zero mandatory presence**.
   - Ultimate mission: beyond practical skills, guide participants to **read scientific papers**, **write/publish original scientific papers**, and develop **scientific thinking (`elmi düşüncə`)**.
   - Inclusive national support: open to students & graduates across universities and colleges, **high school students (`orta məktəb şagirdləri`)**, AND knowledgeable self-learners with **no university/college degree**.
   - **University Bioinformatics Clubs:** Promote standalone Bioinformatics Clubs inside Azerbaijani universities operating both inside their host university and registered under CMSS.

7. **Outgoing Communications & Anti-Fabrication:**
   - **NEVER send emails automatically.** Always create/update a **Gmail Draft**, present recipient list + attachments + Draft ID, and wait for explicit approval.
   - **NEVER fabricate dates, signatures, FİN codes, or legal addresses.** Use `"Tezliklə"` / `"Coming Soon"` for unconfirmed dates and blank lines / `[ ... ]` for signatures and legal templates.

8. **Mandatory Archival Update SOP (`Protokol № 05`):**
   - Whenever you create or receive a new official CMSS document, partnership letter/reply, syllabus, protocol, or state filing:
     1. Archive it in the appropriate `archive/01..06` subfolder (with a `.md` text mirror for binary PDFs/DOCX).
     2. Record major decisions as the next sequential `Protokol_NN_*.md` in `archive/04_PROTOCOLS_AND_RESOLUTIONS/`.
     3. Update `archive/REGISTRY_INDEX.json` and `archive/README_AI_HANDOFF.md`.

---

## 2. Web Portal Engineering Standards (`https://cmss-org.github.io/`)

- **100% Responsiveness & PWA Preservation:** Zero horizontal overflow from 320px to 4K+ (verify 1280px MacBook Air header/Portal Capsule/Exit button geometry); never break PWA service worker (`sw.js`), `manifest.webmanifest`, or dark/light themes.
- **Strict Bilingual Parity (AZ / EN):** Synchronize every new UI string in `js/i18n.js` without breaking layout geometry and without any emojis or symbols.
- **Automated SEO & Routing:** Keep canonical tags, OpenGraph, hreflang, and JSON-LD synchronized via `js/seo-responsive-engine.js`. Root `/` MUST show the landing portal choice screen with CMSS logo (do not force-redirect `/` away from the gateway choice view).
- **Portal Segregation:** Keep student/member, teacher/faculty, coordinator, chair, and exclusive admin databases & sessions strictly segregated; keep graduate (`məzun`) options available for Bakalavr/Magistr without bulk-modifying existing members' profiles.
- **PDF Font Rule (macOS ReportLab):** Register `/System/Library/Fonts/Supplemental/Arial*.ttf` (`AzArial`) for full Azerbaijani UTF-8 support; NEVER use unsupported glyphs or Unicode symbols/emojis.
