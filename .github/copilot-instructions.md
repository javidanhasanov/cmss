# GitHub Copilot Instructions for CarboxMol Scientific Society (CMSS)

**READ FIRST:** See [`AGENTS.md`](../AGENTS.md), [`archive/README_AI_HANDOFF.md`](../archive/README_AI_HANDOFF.md), and [`archive/REGISTRY_INDEX.json`](../archive/REGISTRY_INDEX.json) for full institutional memory, active partnerships, official protocols (`CMSS-PR-01..06`), and Azerbaijan state recognition documents.

## Mandatory Mandates
1. **Zero-Emoji / Zero-Symbol Rule (`Protokol № 06`):** NEVER use Unicode emojis, pictographs, stars, checkmarks, flags, or decorative symbols anywhere in code, UI, docs, or messages. Use only FontAwesome vector icons in web UI.
2. **Collective Coordinators Governance & Founder Title (`Protokol № 06`):** NEVER call Süleyman Hacızadə "Sədr" or "President". His official title is **Təsisçi (Yaradıcı), Koordinator və Sistem İdarəçisi**. Decisions are adopted collectively by the **3 Coordinators** (Süleyman Hacızadə, Fatimə Piriyeva, Məsumə Dumanlı) via discussion, evaluation, and consensus.
3. **Zero-Plaintext Encryption (`Protokol № 06`):** NEVER store plaintext passwords in public code or data; use `CMSSCryptoVault` (Salted SHA-256 + RSA-OAEP-2048 + AES-256-GCM Admin Vault).
4. **Co-Branding Rule (`Protokol № 04`):** External partner documents MUST carry ONLY `assets/images/cmss_logo.png` (left) + that specific partner's official logo (right). NEVER place WCU or any third-party university logo on another partner's document.
5. **Archive Isolation (`Protokol № 05`):** NEVER publish `archive/`, `AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, `.cursorrules`, or `.github/` to public `cmss-org.github.io` (deploy strictly via `scripts/publish_live_pages.sh`).
6. **Universal Responsiveness, PWA & Bilingual Sync:** Zero horizontal overflow on any viewport; maintain PWA, dark/light theme, AZ/EN parity in `js/i18n.js`, and SEO sync via `SeoResponsiveEngine`.
7. **5-Portal Segregation & Voluntary Rules:** Keep Members, Teachers, Coordinators, Chairs, and Exclusive Admin portals strictly separated; reflect CMSS's 100% voluntary, no-absence (`qayıbsız`) policy and inclusive scientific thinking mission.
