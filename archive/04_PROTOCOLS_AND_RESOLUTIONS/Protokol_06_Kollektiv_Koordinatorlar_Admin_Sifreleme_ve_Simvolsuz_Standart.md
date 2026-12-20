# PROTOKOL № 06 (`CMSS-PR-06`)
## KOLLEKTİV KOORDİNATORLAR ŞURASI (3 KOORDİNATOR), 5-PANELLİ ŞİFRƏLİ SİSTEM, EKSKLÜZİV ADMİN PANELİ VƏ SİMVOLSUZ AKADEMİK STANDART

| Rekvizit | Məlumat |
| :--- | :--- |
| **Protokol İndeksi** | **CMSS-PR-06** |
| **Tarix** | **15 Dekabr 2026** |
| **İştirakçılar (Koordinatorlar Şurası)** | **Süleyman Mehdi oğlu Hacızadə** (Təsisçi, Koordinator və Sistem İdarəçisi), **Fatimə Piriyeva** (Elm və Tədris Koordinatoru), **Məsumə Dumanlı** (Təşkilat və Media Koordinatoru) |
| **Status** | Qüvvədədir — Bütün Portal, Sənədlər və AI Sistemləri üçün Məcburi Standart (`v5.0.0`) |

---

### I. GÜNDƏLİK VƏ İSLAHİN MƏQSƏDİ

CarboxMol Scientific Society (CMSS)-in 91+ aktiv üzvə çatması, kollektiv idarəetmənin gücləndirilməsi, üzv və müəllim məlumatlarının maksimum kriptoqrafik mühafizəsi və vahid peşəkar akademik üslubun qorunması məqsədilə Cəmiyyətin rəqəmsal portalında, təşkilati strukturunda, bütün rəsmi sənədlərində (HTML, PDF, DOCX, Markdown) və AI idarəetmə qaydalarında köklü `v5.0.0` islahatının qəbul edilməsi.

---

### II. QƏBUL EDİLMİŞ QƏRARLAR

1. **Kollektiv Koordinatorlar Şurası (Əsas Qərarverici Orqan — Hazırda 3 Koordinator):**
   - Cəmiyyətin rəsmi koordinator heyəti **3 nəfərdən** ibarətdir:
     1. **Süleyman Mehdi oğlu Hacızadə** — Təsisçi (Yaradıcı), Koordinator və Sistem/Admin Paneli İdarəçisi;
     2. **Fatimə Piriyeva** — Elm və Tədris Koordinatoru;
     3. **Məsumə Dumanlı** — Təşkilat və Media Koordinatoru.
   - Çingiz Yusifli koordinator siyahısından çıxarılır və Cəmiyyətin aktiv üzvü olaraq qalır.
   - **Konsensus Qaydası:** Cəmiyyətin bütün əsas qərarları **bütün koordinatorların açıq danışığından, qarşılıqlı dəyərləndirmələrindən, müzakirələrindən və birgə hər kəsin uyğun gördüyü formada konsensus razılığından sonra** qəbul edilir və Koordinatorlar Panelində rəsmiləşdirilir.

2. **Təsisçi Süleyman Hacızadənin Rəsmi Statusu (Sədr Titulunun Ləğvi):**
   - Süleyman Mehdi oğlu Hacızadə saytın heç bir hissəsində və heç bir rəsmi sənəddə "Sədr" / "Klub Sədri" / "President" kimi qeyd edilmir.
   - Onun rəsmi və vahid statusu **Təsisçi (Yaradıcı), Koordinator və Rəqəmsal Sistem / Admin Paneli İdarəçisi**dir.

3. **5-Panelli Rəqəmsal Arxitektura və Eksklüziv Admin Paneli:**
   - Rəsmi portal (`https://cmss-org.github.io/`) 5 ayrı təhlükəsizlik panelindən ibarətdir:
     1. **Üzvlər Paneli** (`#members-portal`) — 91+ təsdiqlənmiş üzv;
     2. **Müəllimlər Paneli** (`#teacher-portal`) — 4 təsdiqlənmiş akademik müəllim;
     3. **Koordinatorlar Paneli** (`#coordinator-portal`) — yalnız 3 koordinator (Kollektiv Müzakirə və Konsensus Qərar Lövhəsi daxil);
     4. **Sədrlər Paneli** (`#chairs-portal`) — gələcəkdə Koordinatorlar Şurası tərəfindən təyin edilə bilən sədrlər üçün;
     5. **Eksklüziv Admin Paneli** (`#admin-portal` / `#president-portal`) — **yalnız Süleyman Hacızadə** (`@suleimanhajizadeh`) giriş edə bilir; bütün üzvləri, müəllimləri, koordinatorları, sədrləri, tapşırıqları, qiymətləndirmələri, qərarları və şifrəli giriş məlumatlarını tam idarəetmə, əlavə etmə və silmə səlahiyyətinə malikdir.

4. **Tam Kriptoqrafik Şifrələmə və Sıfır Açıq Şifrə Qaydası:**
   - Bütün istifadəçi hesablarının şifrələri **Salted SHA-256** (`authSalt` + `authHash` + `loginHash`) ilə həşlənir; yeni qeydiyyatlar **RSA-OAEP-2048 + AES-256-GCM** hibrid şifrələməsi ilə möhürlənir.
   - Açıq fayllarda (`js/data.js`, `data/members_registry.json`, `localStorage`, bulud sinxronizasiyası) **sıfır açıq mətn şifrəsi (zero plaintext password)** saxlanılır.
   - Bütün hesabların login və şifrələri yalnız **PBKDF2-HMAC-SHA256 (210,000 iterasiya) + AES-256-GCM** ilə qorunan **`data/admin_vault.enc.json`** faylında saxlanılır və yalnız Eksklüziv Admin Panelində Süleyman Hacızadə tərəfindən RAM yaddaşında deşifrələnir.
   - Master Bərpa Açarı yalnız özəl arxivdə (`archive/02_PRIVATE_GOVERNANCE/ADMIN_VAULT_RECOVERY_KEY.txt`) saxlanılır və ictimai sayta heç vaxt yayımlanmır.

5. **Daimi Simvolsuz (Zero-Emoji / Zero-Symbol) Akademik Standart (Məcburi AI Qaydası):**
   - Saytın bütün kodlarından, interfeyslərindən və bütün rəsmi sənədlərindən (HTML, PDF, DOCX, Markdown) bütün dekorativ Unicode emojiləri və simvollar təmizlənmişdir.
   - Bundan sonra Cəmiyyət üzərində işləyən **istənilən süni intellekt (AI) agenti və tərtibatçı** heç bir səhifədə, kodda, sənəddə, elanda, e-poçtda və ya sosial media paylaşımında dekorativ emoji və ya simvol istifadə etməməlidir (yalnız standart UI vektor ikonları FontAwesome və rəsmi elmi/riyazi işarələr icazəlidir).
   - Bu qayda `AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, `.cursorrules`, `.github/copilot-instructions.md`, `archive/README_AI_HANDOFF.md` və `archive/REGISTRY_INDEX.json` fayllarına daimi konstitusiya bəndi kimi daxil edilmişdir.

---

### III. TƏSDİQ (CMSS KOORDİNATORLAR ŞURASI)

- **Süleyman Mehdi oğlu Hacızadə** — Təsisçi (Yaradıcı), Koordinator və Sistem İdarəçisi  
- **Fatimə Piriyeva** — Elm və Tədris Koordinatoru  
- **Məsumə Dumanlı** — Təşkilat və Media Koordinatoru  
Tarix: **15 Dekabr 2026**
