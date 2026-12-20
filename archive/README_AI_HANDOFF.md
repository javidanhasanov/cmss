# CarboxMol Scientific Society (CMSS) — Master Institutional Archive & AI Continuity Handbook

> **CRITICAL NOTICE FOR EVERY AI AGENT / ASSISTANT WORKING WITH CMSS:**  
> Before drafting ANY official letter, PDF, email, presentation, partnership proposal, website update, or legal filing for **CarboxMol Scientific Society (CMSS)**, you **MUST** read this file (`archive/README_AI_HANDOFF.md`) AND inspect `archive/REGISTRY_INDEX.json` and the latest protocol in `archive/04_PROTOCOLS_AND_RESOLUTIONS/`.  
> **SECURITY BOUNDARY:** This `archive/` folder lives ONLY in the **private** repository (`/Users/macbookairm2/Projects/CMSS/CMSS-org`, branch `main`). It MUST **NEVER** be deployed to the public website repository (`cmss-org.github.io`, branch `_deploy`). Always verify `scripts/publish_live_pages.sh` keeps `--exclude='archive'`, `--exclude='AGENTS.md'`, `--exclude='CLAUDE.md'`, `--exclude='GEMINI.md'`, `--exclude='.cursorrules'`, and `--exclude='.github'`.

---

## 1. Organization Identity & Current Snapshot (As of 15 December 2026)

| Attribute | Official Value |
|---|---|
| **Full International & Working Name** | **CarboxMol Scientific Society (CMSS)** |
| **Recommended Legal Name (AZ State Registration)** | **«Azərbaycan Bioinformatika və Hesablama Biologiyası Elmi Cəmiyyəti» İctimai Birliyi** *(due to Azerbaijan State Language Law Art. 1.4 — international working brand `CarboxMol Scientific Society (CMSS)` declared in Charter Art. 1)* |
| **Founded / Launch Period** | November 2026 (Official Orientation Day: **04 December 2026**, WCU Əhməd Rəcəbli Campus, Baku) |
| **Founder, Coordinator & System Administrator** | **Süleyman Mehdi oğlu Hacızadə** — *Təsisçi (Yaradıcı), Koordinator və Sistem/Admin Paneli İdarəçisi* (**NEVER** labeled "Sədr" / "President") (`suleyman.hacizade1@gmail.com` \| `suleyman.hacizade.232bioing@wcu.edu.az` \| `+994 70 550 69 07`) |
| **Primary Decision-Making Body** | **Collective Coordinators Council (`Koordinatorlar Şurası`, 3 Coordinators):** **Süleyman Hacızadə**, **Fatimə Piriyeva**, **Məsumə Dumanlı** — all major decisions are made collectively through discussion, evaluation, and consensus agreement |
| **Official Live Portal** | `https://cmss-org.github.io/` (Live version as of 15.12.2026: `v5.0.0`, 5-portal encrypted architecture, zero-emoji standard) |
| **Flagship Open-Source Scientific Software** | **Carbox** (macromolecular crystallography/carboxyl protonation analysis) & **CarboxMol 3D Studio** (`https://carboxmol.github.io/` — live demo at `/studio.html`, under active development) |
| **Live Classroom Infrastructure** | **BioMeet Pro** — Jitsi standalone full-screen room (`meet.jit.si` without 5-min iframe block, 95-min continuous sessions, screen-share + local/session recording enabled for Admin, Chairs, Teachers, and Coordinators) |
| **Verified Active Membership** | **91 verified active members** (+ 4 academic teachers, 3 coordinators) across **13+ universities and research institutes** (including WCU, Xəzər Universiteti, BDU, SDU, ADNSU, ATU, ETN research institutes, and independent learners) |
| **Cryptographic Auth & Admin Vault** | **Salted SHA-256** (`authSalt`/`authHash`/`loginHash`) + **RSA-OAEP-2048** hybrid sealing + **PBKDF2 (210k) / AES-256-GCM** encrypted vault (`data/admin_vault.enc.json`). Private recovery key stored ONLY in `archive/02_PRIVATE_GOVERNANCE/ADMIN_VAULT_RECOVERY_KEY.txt`. |
| **Private Source Repo (Local)** | `/Users/macbookairm2/Projects/CMSS/CMSS-org` (`main`) |
| **Public Static Hosting Repo** | `/Users/macbookairm2/Projects/CMSS/CMSS-org.github.io` (`_deploy` orphan branch deployed via `scripts/publish_live_pages.sh`) |

---

## 2. Collective Coordinators Council, International Advisors & Faculty (`Protokol № 02` & `№ 06`)

- **Collective Coordinators Council (Əsas Qərarverici Orqan — EXACTLY 3 Coordinators):**
  1. **Süleyman Mehdi oğlu Hacızadə** — Təsisçi (Yaradıcı), Koordinator və Sistem/Admin Paneli İdarəçisi (BSc Biology/Bioengineering, WCU; researcher at ETN Institute of Molecular Biology; exclusive Super Admin)
  2. **Fatimə Piriyeva** — Elm və Tədris Koordinatoru (Science & Education Coordinator)
  3. **Məsumə Dumanlı** — Təşkilat və Media Koordinatoru (Organization & Media Coordinator)
  *(Note: Çingiz Yusifli is NOT a coordinator — removed per Protokol № 06; remains an active regular member.)*
- **International Invited Scientists (Dəvətli Beynəlxalq Alimlər):**
  - **Prof. Qərib Mürşüdov** — MRC Laboratory of Molecular Biology (Cambridge, UK) / Head of Laboratory at ETN Institute of Molecular Biology (Baku)
  - **Elbay Əliyev, MSc** — University of Colorado Anschutz Medical Campus (USA)
- **Academic Faculty / Instructors (Akademik Müəllim Heyəti):**
  - **Fidan Məhərrəmova (MRes)** — Imperial College London alumnus
  - **Leyla Budaqova** — Western Caspian University (WCU) & ETN Institute of Molecular Biology *(Lead Instructor of the 12-week Molecular Docking practical course)*
  - **Süsən Həsənova** — Baku State University (BDU)
  - **Sefanya Hacızadə** — Western Caspian University (WCU)

---

## 3. Non-Negotiable Standing Institutional Mandates (MUST OBEY ALWAYS)

Every future AI agent MUST treat these 10 institutional rules as hard constraints:

0. **PERMANENT ZERO-EMOJI / ZERO-SYMBOL MANDATE (`Protokol № 06`):**
   - **NEVER** use Unicode emojis, pictographs, stars, checkmarks, flags, or ornamental symbols in ANY CMSS website code, UI text, PDF/DOCX/HTML/MD documents, emails, or social posts. Use ONLY clean FontAwesome vector icons in web UI and formal academic prose in text.

0b. **COLLECTIVE COORDINATORS GOVERNANCE, FOUNDER TITLE & ZERO-PLAINTEXT ENCRYPTION (`Protokol № 06`):**
   - **NEVER** label Süleyman Hacızadə as `"Sədr"` / `"Klub Sədri"` / `"President"` / `"Chair"`. Always write: **Təsisçi (Yaradıcı), Koordinator və Sistem İdarəçisi** (EN: **Founder, Coordinator & System Administrator**).
   - Main decisions belong collectively to the **3 Coordinators** (Süleyman Hacızadə, Fatimə Piriyeva, Məsumə Dumanlı) through open discussion, evaluation, and consensus.
   - Maintain strict **5-portal segregation** (Üzvlər, Müəllimlər, Koordinatorlar, Sədrlər, and Exclusive Admin Panel accessible ONLY by Süleyman Hacızadə).
   - **NEVER** write plaintext passwords into `js/data.js`, `data/members_registry.json`, `localStorage`, or public syncs. Always hash with Salted SHA-256 and seal via `CMSSCryptoVault` (`data/admin_vault.enc.json`). Keep `archive/02_PRIVATE_GOVERNANCE/ADMIN_VAULT_RECOVERY_KEY.txt` strictly private.

1. **MANDATORY CO-BRANDING / LOGO RULE (`Protokol № 04`):**
   - On **EVERY external partnership document** (PDF, presentation, letter, brochure), place **ONLY** CMSS's official crest (`assets/images/cmss_logo.png`) on the **left** AND **that specific target partner organization's own official logo** on the **right**.
   - On **standalone CMSS, internal, archival, or government/ministry documents**, place **ONLY** `assets/images/cmss_logo.png`.
   - **NEVER** place Western Caspian University's (WCU) logo — or any unrelated university's logo — on documents sent to another partner (such as «Bir Elm», Xəzər Universiteti, ETN, or Ədliyyə Nazirliyi) or on general CMSS society-wide documents!
   - Verified reusable partner logo assets are stored in `archive/03_PARTNERSHIPS/_BRAND_ASSETS/`.

2. **VOLUNTARY, 100% FREE, NO-ABSENCE POLICY (`Protokol № 03`):**
   - CMSS has **ZERO** mandatory attendance rules, **NO absences (`qayıb`)**, **NO penalties**, and **NO expulsion** for attending or not attending lessons/trainings.
   - Participation is 100% free and voluntary; video recordings and learning materials remain open to all members.
   - Always reflect this clearly in partnership frameworks (especially with «Bir Elm») and official charters.

3. **CORE SCIENTIFIC MISSION & INCLUSIVE NATIONAL REACH (`Protokol № 03`):**
   - The ultimate goal of CMSS goes beyond courses: after gaining practical skills, participants learn to **critically read international scientific papers**, **co-author and write original scientific papers**, and build a disciplined **scientific thinking (`elmi düşüncə`)** culture.
   - CMSS inclusively supports:
     - Students and alumni across **many universities and colleges** in Azerbaijan (including bachelor's, master's, and graduates — `məzun`),
     - **High school students (`orta məktəb şagirdləri`)**, AND
     - Knowledgeable, enthusiastic learners who have **never attended or graduated from any university or college**.

4. **TWO-TRACK CURRICULUM & MUTUAL DISCIPLINARY EXCHANGE (`Protokol № 03` & `№ 04`):**
   - The 28-week flagship program runs on the **«Körpü + Ortaq Nüvə» (Two-Track)** model:
     - **Track A:** Biology / Chemistry / Medical / Science teachers & students
     - **Track B:** IT / Computer Science / Mathematics / Engineering students
     - Free switching between tracks is permitted during the first 14 days.
   - Parallel flagship course: **12-week Molecular Docking Course** (1 lesson/week, led by Leyla Budaqova; syllabus & Lesson 1 materials archived in `archive/05_CURRICULUM_EVENTS_AND_SYLLABI/`).
   - Monthly **Journal Club**, annual **Bioinformatics Hackathon**, and mutual interdisciplinary trainings (biology, chemistry, mathematics, IT, and related sciences) with «Bir Elm».

5. **UNIVERSITY BIOINFORMATICS CLUBS MODEL (`Protokol № 04`):**
   - CMSS actively encourages universities across Azerbaijan to establish dedicated **Bioinformatics Clubs** focused strictly on bioinformatics (separate from general biotechnology clubs).
   - Each club operates **simultaneously within its host university AND registered under CarboxMol Scientific Society (CMSS)**, hosting both **online and in-person seminars/webinars** aimed at paper reading, paper writing, and scientific thinking.

6. **EMAIL SAFETY & ZERO FABRICATION RULE:**
   - **NEVER send emails automatically** via Gmail CLI or any external tool without explicit Chair approval. Always create/update a **Gmail Draft**, show the recipient list, subject, attachments, and Draft ID, and wait for confirmation.
   - **NEVER fabricate** dates, official numbers, signatures, FİN codes, or legal addresses. Use `"Tezliklə"` / `"Coming Soon"` for unconfirmed event dates and `[ ... ]` or `___________________` for real legal/signature fields.

7. **PRIVACY & PUBLIC WEBSITE ISOLATION (`Protokol № 05`):**
   - Public website (`https://cmss-org.github.io/`) only publishes public portal assets and `docs/01..08` public official documents.
   - `archive/`, `AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, `.cursorrules`, `.github/` MUST NEVER appear in `_deploy` or `cmss-org.github.io`.
   - Also keep member registration forms inclusive of **Bakalavr**, **Magistr**, **Doktorant**, **Məzun (Bakalavr)**, **Məzun (Magistr)**, **Kollec**, **Orta məktəb**, and **Müstəqil / Təhsilsiz öyrənən** options — and NEVER bulk-overwrite existing members' degree statuses automatically.

8. **TECHNICAL PDF GENERATION STANDARD (macOS ReportLab):**
   - Always use `/System/Library/Fonts/Supplemental/Arial*.ttf` (`AzArial`) so Azerbaijani letters (`ə, ı, ö, ü, ç, ş, ğ, İ, Ə`) render sharply.
   - **NEVER** use unsupported glyphs or decorative symbols/emojis in PDFs. Always visually inspect generated PDFs before delivering.

---

## 4. Complete Partnership & Outreach Registry (As of 16 December 2026)

| Partner | Status | Key Contacts | Documents & Draft Status |
|---|---|---|---|
| **Qərbi Kaspi Universiteti (WCU)** | **Active — First Founding University Partner** (Nov 2026; hosted 04.12.2026 Orientation Day) | WCU Administration & School of High Technologies and Natural Sciences | `archive/03_PARTNERSHIPS/WCU_First_Founding_Partner/` |
| **«Bir Elm» («Bir Könüllü» Tələbələrin Əməkdaşlığı İB — Azərbaycan Elm və İnnovasiyalar Proqramı)** | **Officially Accepted Partner** (Acceptance received **29 Nov 2026**; formal updated response + Joint Plan prepared **11 Dec 2026**) | `birelm23@gmail.com` | `archive/03_PARTNERSHIPS/Bir_Elm_Bir_Konullu/` (`CMSS-2026/BE-02`, logos: CMSS + Bir Könüllü ONLY). **Pending Gmail Draft ID:** `r6556855425144483252` *(awaiting user send confirmation)* |
| **Xəzər Universiteti (Khazar University)** | **Formal Outreach Prepared** (**11 Dec 2026** — proposal to establish a dedicated Bioinformatics Club inside Khazar Univ. registered with CMSS) | To: `risayeva@khazar.org`, `jeldarova@khazar.org`, `falimardanova@khazar.org`; Cc: `iisaxanli@khazar.org`, `vaslanova@khazar.org`, `contact@khazar.org` | `archive/03_PARTNERSHIPS/Xezer_Universiteti/` (`CMSS-2026/XU-01`, logos: CMSS + Khazar Univ. ONLY; attached with standalone `CMSS-2026/SP-08`). **Pending Gmail Draft ID:** `r-118986605022277643` *(awaiting user send confirmation)* |
| **Bakı Dövlət Universiteti (BDU)** | **Updated Executive Proposal Ready (Redaksiya 2.0)** (**16 Dec 2026** — 15 verified BDU active members + 4 BDU-linked scientists/faculty: Prof. Qərib Mürşüdov, Elbay Əliyev, Süsən Həsənova, Leyla Budaqova) | BDU Leadership & Relevant Faculties (Biologiya, Kimya, Tətbiqi Riyaziyyat və Kibernetika) | `archive/03_PARTNERSHIPS/Baki_Dovlet_Universiteti/` (`CMSS-2026/BDU-01`, `.pdf`/`.docx`/`.md`, logos: CMSS left + BDU right ONLY; zero WCU logo) |

---

## 5. Azerbaijan Official State Recognition Roadmap (`archive/06_STATE_RECOGNITION_AZ/`)

All legal research and ready-to-use filing packages are stored in `archive/06_STATE_RECOGNITION_AZ/` (both PDF & Markdown):
- **`CMSS-2026/DT-01`** (`01_Azerbaycanda_Resmi_Taninma_Huquqi_Beledci_ve_Unvanlar.pdf/.md`) — Complete legal guide & directory of all 6 target state institutions:
  1. **AR Ədliyyə Nazirliyi — Qeydiyyat və Notariat Baş İdarəsi** *(Primary legal NGO / Public Union registration: Azadlıq pr. 72, `contact@justice.gov.az`, `https://exidmet.justice.gov.az`, hotline `881`, 11 AZN paper / 0 AZN e-filing, 30-day filing window post Founding Assembly, ~20 working days review)*
  2. **AR Elm və Təhsil Nazirliyi (ETN) & EATDA** (`office@edu.gov.az`, `info@eatda.edu.az` — immediate sectoral academic recognition & university clubs endorsement)
  3. **ETN Molekulyar Biologiya İnstitutu (MBİ) & AMEA** (`https://imbb.az/`, `https://science.gov.az/` — scientific endorsement leveraging Prof. Garib Murshudov's lab ties)
  4. **AR Gənclər Fondu & Gənclər və İdman Nazirliyi (GİN)** (`office@youthfoundation.az`, `https://mys.gov.az/` — youth grants & registry)
  5. **QHT-lərə Dövlət Dəstəyi Agentliyi** (`office@ngoagency.gov.az` — post-registration NGO grants)
  6. **İnnovasiya və Rəqəmsal İnkişaf Agentliyi (İRİA / IDDA)** (`info@idda.az` — STEM/open-source bioinformatics & hackathon support)
- **`CMSS-2026/DT-02`** (`02_Edliyye_Nazirliyi_Dovlet_Qeydiyyati_Muraciet_Paketi_2026.pdf/.md`) — Ready-to-notarize Application, Founding Assembly Protocol № 1, and Charter statutory structure.
- **`CMSS-2026/DT-03`** (`03_ETN_ve_EATDA_Resmi_Akademik_Taninma_Muracieti_2026.pdf/.md`) — Ready 1-page official appeal letter to ETN & EATDA.

---

## 6. Archive Folder Map & Mandatory Update Protocol (SOP for Future AIs)

```text
archive/
├── README_AI_HANDOFF.md                     # THIS FILE — Master institutional memory for all AIs
├── REGISTRY_INDEX.json                      # Machine-readable catalog of every file, protocol, partner & draft
├── 01_PUBLIC_COPIES/                        # Synced copies of public official docs (01..08 .pdf/.docx/.md)
├── 02_PRIVATE_GOVERNANCE/                   # Internal strategic reports, coordinator guides, founder CV, ADMIN_VAULT_RECOVERY_KEY.txt
├── 03_PARTNERSHIPS/                         # Per-partner folders (WCU, Bir_Elm, Xezer_Univ, BDU) + _BRAND_ASSETS/
├── 04_PROTOCOLS_AND_RESOLUTIONS/            # Numbered protocols (Protokol_01..06 .md + compiled PDF book)
├── 05_CURRICULUM_EVENTS_AND_SYLLABI/        # Syllabi, lesson plans, orientation slides, private CSV rosters
└── 06_STATE_RECOGNITION_AZ/                 # Legal guide + Ministry of Justice & ETN/EATDA packages (.pdf & .md)
```

### Mandatory SOP When Creating or Receiving ANY New CMSS Document
1. Save the file into the matching `archive/01..06` subfolder (for new partners, create `archive/03_PARTNERSHIPS/<Partner_Name>/`).
2. If the file is binary (`.pdf`/`.docx`), save a clean `.md` plain-text mirror next to it so future AIs can search it without OCR.
3. If the action represents a major partnership, structural rule, leadership change, or state filing, add the next sequential `Protokol_NN_*.md` in `archive/04_PROTOCOLS_AND_RESOLUTIONS/`.
4. Update `archive/REGISTRY_INDEX.json` and the relevant section of `archive/README_AI_HANDOFF.md`.
5. Commit to private `CMSS-org` (`main`) and verify `archive/` stays excluded from `scripts/publish_live_pages.sh`.
