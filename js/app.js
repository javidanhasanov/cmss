// CarboxMol Scientific Society (CMSS) - Əsas İdarəetmə və Naviqasiya Mühərriki

// ==========================================
// 1. EKSKLÜZİV ADMİN PANELİ (YALNIZ SÜLEYMAN HACIZADƏ) VƏ SƏDRLƏR PANELİ AUTENTİFİKASİYASI
// ==========================================

function isAdminLoggedIn() {
  const isFlag =
    localStorage.getItem("cmss_admin_logged_in") === "true" ||
    localStorage.getItem("wcu_president_logged_in") === "true";
  if (!isFlag) return false;
  if (window.ClubSecurity && typeof window.ClubSecurity.verifySessionToken === "function") {
    const verified =
      window.ClubSecurity.verifySessionToken("admin") ||
      window.ClubSecurity.verifySessionToken("president");
    if (!verified) {
      localStorage.removeItem("cmss_admin_logged_in");
      localStorage.removeItem("cmss_admin_username");
      localStorage.removeItem("wcu_president_logged_in");
      localStorage.removeItem("wcu_president_username");
      return false;
    }
  }
  return true;
}
window.isAdminLoggedIn = isAdminLoggedIn;
window.isPresidentLoggedIn = isAdminLoggedIn; // Geriyə uyğunluq (BioMeet / modullar)

function _isRealEngine(obj) {
  return Boolean(obj && !obj.__cmssLazyProxy);
}

function openAdminLoginModal() {
  if (typeof guardSinglePortalSession === "function" && !guardSinglePortalSession("admin")) return;
  if (window.CMSS && window.CMSS.loader) {
    window.CMSS.loader.prefetch("president");
  }
  const modal = document.getElementById("presidentLoginModal");
  if (modal) {
    const userInput = document.getElementById("presidentLoginUsername") || document.getElementById("presidentLoginEmail");
    const passInput = document.getElementById("presidentLoginPassword");
    if (userInput) userInput.value = "";
    if (passInput) passInput.value = "";
    modal.classList.remove("hidden");
  }
}
window.openAdminLoginModal = openAdminLoginModal;
window.openPresidentLoginModal = openAdminLoginModal;

function closeAdminLoginModal() {
  const modal = document.getElementById("presidentLoginModal");
  if (modal) modal.classList.add("hidden");
}
window.closeAdminLoginModal = closeAdminLoginModal;
window.closePresidentLoginModal = closeAdminLoginModal;

// Baş Administrator (Yalnız Süleyman Hacızadə) şifrəsi açıq mətn kimi saxlanılmır — yalnız SHA-256 həşi müqayisə edilir.
const ADMIN_USERNAME = "suleimanhajizadeh";
const ADMIN_PASS_SHA256 = "a1fe8b3b43087f00365cd4d7fd164125ab4e309ea973b14316ac81049bca3da6";

async function sha256Hex(text) {
  if (window.CMSSCryptoVault && typeof window.CMSSCryptoVault.sha256Hex === "function") {
    return window.CMSSCryptoVault.sha256Hex(text);
  }
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, "0")).join("");
}

async function handleAdminLogin(e) {
  if (e) e.preventDefault();
  if (typeof guardSinglePortalSession === "function" && !guardSinglePortalSession("admin")) return;
  const userInput = document.getElementById("presidentLoginUsername") || document.getElementById("presidentLoginEmail");
  const passInput = document.getElementById("presidentLoginPassword");
  const username = (userInput ? userInput.value : "").trim().replace(/^@/, "");
  const pass = (passInput ? passInput.value : "").trim();

  if (window.ClubSecurity && typeof window.ClubSecurity.checkRateLimit === "function") {
    const rateCheck = window.ClubSecurity.checkRateLimit("admin_login", {
      maxAttempts: 5,
      windowMs: 60000,
      lockoutMs: 180000
    });
    if (!rateCheck.allowed) {
      showToast(rateCheck.reason || "Həddən artıq uğursuz cəhd. Zəhmət olmasa bir qədər gözləyin.", "error");
      if (window.ClubSecurity.log) {
        window.ClubSecurity.log("ADMIN_LOGIN_LOCKED", { username }, "WARNING");
      }
      return;
    }
  }

  let passHash = "";
  try {
    passHash = await sha256Hex(pass);
  } catch (err) {
    showToast("Təhlükəsiz giriş yalnız HTTPS bağlantısında mümkündür.", "error");
    return;
  }

  if (username.toLowerCase() === ADMIN_USERNAME && passHash === ADMIN_PASS_SHA256) {
    if (window.ClubSecurity) {
      if (typeof window.ClubSecurity.recordAttempt === "function") {
        window.ClubSecurity.recordAttempt("admin_login", true);
      }
      if (typeof window.ClubSecurity.createSessionToken === "function") {
        window.ClubSecurity.createSessionToken("admin", "SuleimanHajizadeh");
      }
      if (typeof window.ClubSecurity.log === "function") {
        window.ClubSecurity.log("ADMIN_LOGIN_SUCCESS", { username: "SuleimanHajizadeh" }, "INFO");
      }
    }
    localStorage.setItem("cmss_admin_logged_in", "true");
    localStorage.setItem("cmss_admin_username", "SuleimanHajizadeh");
    localStorage.setItem("wcu_president_logged_in", "true");
    localStorage.setItem("wcu_president_username", "SuleimanHajizadeh");
    updateAuthUI();
    closeAdminLoginModal();
    showToast("Xoş gəldiniz, Süleyman Hacızadə! Eksklüziv Admin Paneli aktivləşdirildi.", "success");
    navigateTo("president-portal");
  } else {
    if (window.ClubSecurity) {
      if (typeof window.ClubSecurity.recordAttempt === "function") {
        window.ClubSecurity.recordAttempt("admin_login", false);
      }
      if (typeof window.ClubSecurity.log === "function") {
        window.ClubSecurity.log("ADMIN_LOGIN_FAIL", { username }, "WARNING");
      }
    }
    showToast("Giriş rədd edildi! Admin Paneli yalnız Süleyman Hacızadə (Sistem İdarəçisi) üçündür.", "error");
  }
}
window.handleAdminLogin = handleAdminLogin;
window.handlePresidentLogin = handleAdminLogin;

function logoutAdmin() {
  localStorage.removeItem("cmss_admin_logged_in");
  localStorage.removeItem("cmss_admin_username");
  localStorage.removeItem("wcu_president_logged_in");
  localStorage.removeItem("wcu_president_username");
  if (window.CMSSCryptoVault && typeof window.CMSSCryptoVault.lock === "function") {
    window.CMSSCryptoVault.lock();
  }
  if (window.ClubSecurity && typeof window.ClubSecurity.clearSession === "function") {
    window.ClubSecurity.clearSession("admin");
  }
  if (window.ClubSecurity && typeof window.ClubSecurity.log === "function") {
    window.ClubSecurity.log("ADMIN_LOGOUT", {}, "INFO");
  }
  updateAuthUI();
  showToast("Admin Panelindən təhlükəsiz çıxış edildi və şifrəli seyf kilidləndi.", "info");
  window.location.hash = "home";
  navigateTo("home");
}
window.logoutAdmin = logoutAdmin;
window.logoutPresident = logoutAdmin;

// ==========================================
// 1B. SƏDRLƏR PANELİ (CHAIRS COUNCIL) AUTENTİFİKASİYASI
// ==========================================
function getActiveChair() {
  const id = localStorage.getItem("cmss_active_chair_id");
  if (!id) return null;
  if (window.ClubSecurity && typeof window.ClubSecurity.verifySessionToken === "function") {
    if (!window.ClubSecurity.verifySessionToken("chair")) {
      localStorage.removeItem("cmss_active_chair_id");
      localStorage.removeItem("cmss_active_chair");
      return null;
    }
  }
  const data = typeof getClubData === "function" ? getClubData() : null;
  const chairs = (data && Array.isArray(data.chairs)) ? data.chairs : [];
  const found = chairs.find(c => c && (c.id === id || c.username === id) && c.status !== "Deaktiv");
  if (!found) {
    localStorage.removeItem("cmss_active_chair_id");
    localStorage.removeItem("cmss_active_chair");
    return null;
  }
  return found;
}
window.getActiveChair = getActiveChair;

function isChairLoggedIn() {
  return Boolean(getActiveChair());
}
window.isChairLoggedIn = isChairLoggedIn;

function openChairLoginModal() {
  if (typeof guardSinglePortalSession === "function" && !guardSinglePortalSession("chair")) return;
  if (isChairLoggedIn()) {
    navigateTo("chairs-portal");
    return;
  }
  const modal = document.getElementById("chairLoginModal");
  if (modal) {
    const u = document.getElementById("chairLoginUsername");
    const p = document.getElementById("chairLoginPassword");
    if (u) u.value = "";
    if (p) p.value = "";
    modal.classList.remove("hidden");
  } else {
    navigateTo("chairs-portal");
  }
}
window.openChairLoginModal = openChairLoginModal;

function closeChairLoginModal() {
  const modal = document.getElementById("chairLoginModal");
  if (modal) modal.classList.add("hidden");
}
window.closeChairLoginModal = closeChairLoginModal;

async function handleChairLogin(e) {
  if (e) e.preventDefault();
  if (typeof guardSinglePortalSession === "function" && !guardSinglePortalSession("chair")) return;
  const rawUser = (document.getElementById("chairLoginUsername")?.value || "").trim().toLowerCase().replace(/^@/, "");
  const rawPass = (document.getElementById("chairLoginPassword")?.value || "").trim();
  if (!rawUser || !rawPass) {
    showToast("Sədrlər Panelinə giriş üçün istifadəçi adı və şifrənizi daxil edin.", "warning");
    return;
  }
  const data = getClubData();
  const chairs = Array.isArray(data.chairs) ? data.chairs : [];
  if (chairs.length === 0) {
    showToast("Hazırda Sədrlər Panelinə təyin edilmiş hesab yoxdur. Təyinatlar Koordinatorlar Şurasının konsensus qərarı ilə Admin Paneldən əlavə edilir.", "info");
    return;
  }
  const chairRec = chairs.find(c =>
    c && c.status !== "Deaktiv" && (
      String(c.username || "").toLowerCase().replace(/^@/, "").trim() === rawUser ||
      String(c.email || "").toLowerCase().trim() === rawUser
    )
  );
  const passOk = chairRec && window.CMSSCryptoVault
    ? await window.CMSSCryptoVault.verifyRecordPassword(rawPass, chairRec)
    : false;
  if (!chairRec || !passOk) {
    showToast("Sədr hesabı tapılmadı və ya şifrə yanlışdır.", "error");
    return;
  }
  if (window.ClubSecurity && typeof window.ClubSecurity.createSessionToken === "function") {
    window.ClubSecurity.createSessionToken("chair", chairRec.id);
  }
  localStorage.setItem("cmss_active_chair_id", chairRec.id);
  localStorage.setItem("cmss_active_chair", JSON.stringify({ id: chairRec.id, fullName: chairRec.fullName, username: chairRec.username, title: chairRec.title || "Sədr" }));
  closeChairLoginModal();
  updateAuthUI();
  showToast(`Xoş gəldiniz, ${chairRec.fullName}! Sədrlər Paneli aktivləşdirildi.`, "success");
  navigateTo("chairs-portal");
}
window.handleChairLogin = handleChairLogin;

function logoutChair() {
  localStorage.removeItem("cmss_active_chair_id");
  localStorage.removeItem("cmss_active_chair");
  if (window.ClubSecurity && typeof window.ClubSecurity.clearSession === "function") {
    window.ClubSecurity.clearSession("chair");
  }
  updateAuthUI();
  showToast("Sədrlər Panelindən çıxış edildi.", "info");
  window.location.hash = "home";
  navigateTo("home");
}
window.logoutChair = logoutChair;

// ==========================================
// 2. ÜZV (MEMBER) AUTENTİFİKASİYASI
// ==========================================

function getActiveMemberId() {
  const id = localStorage.getItem("wcu_active_member_id") || null;
  if (!id) return null;
  if (window.ClubSecurity && typeof window.ClubSecurity.verifySessionToken === "function") {
    const verified = window.ClubSecurity.verifySessionToken("member");
    if (!verified) {
      localStorage.removeItem("wcu_active_member_id");
      localStorage.removeItem("wcu_active_member");
      return null;
    }
  }
  return id;
}
window.getActiveMemberId = getActiveMemberId;

function getActiveMember() {
  const id = getActiveMemberId();
  if (!id) return null;
  const _wipeRemovedSession = () => {
    localStorage.removeItem("wcu_active_member_id");
    localStorage.removeItem("wcu_active_member");
    if (window.ClubSecurity && typeof window.ClubSecurity.clearSession === "function") {
      window.ClubSecurity.clearSession("member");
    }
  };
  if (typeof isRemovedFormerMember === "function" && isRemovedFormerMember(id)) {
    _wipeRemovedSession();
    return null;
  }
  const cleanId = String(id).toLowerCase().replace(/^@/, "");
  const data = getClubData();
  data.members = data.members || [];
  let found = data.members.find(m => 
    m.id === id || 
    (m.username && m.username.toLowerCase().replace(/^@/, "") === cleanId)
  ) || null;

  if (found && typeof isRemovedFormerMember === "function" && isRemovedFormerMember(found)) {
    _wipeRemovedSession();
    return null;
  }

  if (!found) {
    const raw = localStorage.getItem("wcu_active_member");
    if (raw) {
      try {
        const cached = JSON.parse(raw);
        if (cached && typeof isRemovedFormerMember === "function" && isRemovedFormerMember(cached)) {
          _wipeRemovedSession();
          return null;
        }
        found = cached;
        if (found && !data.members.some(m => m.id === found.id)) {
          data.members.unshift(found);
          saveClubData(data);
        }
      } catch (e) {}
    }
  }
  return found;
}
window.getActiveMember = getActiveMember;

function isMemberLoggedIn() {
  return !!getActiveMember();
}
window.isMemberLoggedIn = isMemberLoggedIn;

function openMemberLoginModal() {
  if (typeof guardSinglePortalSession === "function" && !guardSinglePortalSession("member")) return;
  if (window.CMSS && window.CMSS.loader) {
    window.CMSS.loader.prefetch("members");
  }
  const modal = document.getElementById("memberLoginModal");
  if (modal) {
    const u = document.getElementById("memberLoginUsername");
    const p = document.getElementById("memberLoginPassword");
    if (u) u.value = "";
    if (p) p.value = "";
    modal.classList.remove("hidden");
  }
}
window.openMemberLoginModal = openMemberLoginModal;

function closeMemberLoginModal() {
  const modal = document.getElementById("memberLoginModal");
  if (modal) modal.classList.add("hidden");
}
window.closeMemberLoginModal = closeMemberLoginModal;

// Canlı Bulud Şini (ntfy.sh) vasitəsilə təsdiqlənmiş üzvləri, müraciət qərarlarını və dossye yeniliklərini dərhal sinxronlaşdır
let _inFlightCloudSyncPromise = null;

function _normalizePhoneKey(val) {
  const digits = String(val || "").replace(/\D/g, "");
  if (digits.length < 9) return "";
  if (digits.startsWith("994") && digits.length >= 12) return digits.slice(3);
  if (digits.startsWith("0") && digits.length === 10) return digits.slice(1);
  return digits.slice(-9);
}

let _inFlightRegistryPromise = null;
let _lastRegistryHydratedAt = 0;

function paintCanonicalCounterBadges() {
  if (typeof document === "undefined") return;
  const canon = (window.CMSS && window.CMSS.store && typeof window.CMSS.store.getCanonicalCollections === "function")
    ? window.CMSS.store.getCanonicalCollections()
    : null;
  if (!canon) return;

  const c = canon.counts;
  const canonicalApproved = Math.max(c.studentsApproved, c.activeMembersCount);
  const setText = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.innerText = String(val);
  };

  setText("metricTotalApps", c.studentsTotal);
  setText("metricPendingApps", c.studentsPending);
  setText("metricApprovedMembers", canonicalApproved);
  setText("metricTotalTeachers", c.teachersTotal);
  setText("metricPendingTeachers", c.teachersPending);
  setText("supervisionStatMembers", canonicalApproved);
  setText("supervisionStatTeachers", c.teachersTotal);

  setText("presidentMembersAccordionCount", `${canonicalApproved} Üzv`);
  setText("presidentTeachersAccordionCount", `${Math.max(c.teachersTotal, c.teachersApproved)} Müəllim`);
  const teachPendingBadge = document.getElementById("presidentTeachersPendingBadge");
  if (teachPendingBadge) {
    teachPendingBadge.innerText = `${c.teachersPending} Gözləyir`;
    teachPendingBadge.classList.toggle("hidden", c.teachersPending === 0);
  }
  const appsPendingBadge = document.getElementById("presidentAppsAccordionPendingBadge");
  if (appsPendingBadge) {
    appsPendingBadge.innerText = c.studentsPending > 0 ? `${c.studentsPending} Gözləyir` : `${c.studentsTotal} Müraciət`;
  }

  setText("tabAppCountStudents", c.studentsTotal);
  setText("tabAppCountTeachers", c.teachersTotal);
  setText("tabAppCountAll", c.allTotal);
  setText("tabAppCountPending", c.studentsPending);
  setText("tabAppCountApproved", c.studentsApproved);
  setText("tabAppCountRejected", c.studentsRejected);

  const appFilterSelect = document.getElementById("appFilterStatus");
  if (appFilterSelect) {
    const allOpt = appFilterSelect.querySelector('option[value="all"]');
    if (allOpt) allOpt.textContent = `Bütün Müraciətlər (Cəmi ${c.allTotal})`;
  }

  setText("membersDirectoryCount", `${canonicalApproved} Üzv`);
  document.querySelectorAll("[data-cmss-active-count]").forEach((el) => {
    el.innerText = String(canonicalApproved);
  });
}
window.paintCanonicalCounterBadges = paintCanonicalCounterBadges;

function reconcileOfficialRegistryData(data, regData) {
  let updated = false;
  if (!regData || typeof regData !== "object") return false;

  // 0. Rəsmi reyestrdən gələn sıfır-PII qalıcı təcrid heşlərini dərhal qeydiyyata al və bütün lokal siyahılardan təmizlə
  if (Array.isArray(regData.removedMemberHashes) && typeof window.registerRemovedMemberHashes === "function") {
    window.registerRemovedMemberHashes(regData.removedMemberHashes);
  }
  const isRemoved = typeof window.isRemovedFormerMember === "function" ? window.isRemovedFormerMember : () => false;
  const prunedIds = [];
  const beforeRemMem = (data.members || []).length;
  const beforeRemApp = (data.applications || []).length;
  data.members = (data.members || []).filter((m) => {
    if (!m || isRemoved(m)) {
      if (m && m.id) prunedIds.push(m.id);
      return false;
    }
    return true;
  });
  data.applications = (data.applications || []).filter((a) => {
    if (!a || isRemoved(a)) {
      if (a && a.id) prunedIds.push(a.id);
      return false;
    }
    return true;
  });
  if (Array.isArray(data.teachers)) {
    const bt = data.teachers.length;
    data.teachers = data.teachers.filter((t) => t && !isRemoved(t));
    if (data.teachers.length !== bt) updated = true;
  }
  if (Array.isArray(data.profileChangeLog)) {
    const bl = data.profileChangeLog.length;
    data.profileChangeLog = data.profileChangeLog.filter((c) => c && !isRemoved(c));
    if (data.profileChangeLog.length !== bl) updated = true;
  }
  if (Array.isArray(data.approvedAppIds)) {
    data.approvedAppIds = data.approvedAppIds.filter((x) => !isRemoved(x));
  }
  if (Array.isArray(data.approvedUsers)) {
    data.approvedUsers = data.approvedUsers.filter((x) => !isRemoved(x));
  }
  if (data.members.length !== beforeRemMem || data.applications.length !== beforeRemApp) {
    updated = true;
  }

  const isNewerEdit = (incomingTs, localTs) => {
    if (!incomingTs) return false;
    if (!localTs) return true;
    return Date.parse(incomingTs) > Date.parse(localTs);
  };

  // O(1) lookup index maps eliminate O(N^2) filter scans across 80+ records (aligned by id + username + email)
  const memberByIdMap = new Map();
  const memberByUserMap = new Map();
  const memberByEmailMap = new Map();
  for (let i = 0; i < data.members.length; i++) {
    const m = data.members[i];
    if (!m) continue;
    if (m.id) {
      const mid = String(m.id).toLowerCase().trim();
      let idBucket = memberByIdMap.get(mid);
      if (!idBucket) { idBucket = []; memberByIdMap.set(mid, idBucket); }
      idBucket.push(m);
    }
    if (m.username) {
      const mu = m.username.toLowerCase().replace(/^@/, "").trim();
      let bucket = memberByUserMap.get(mu);
      if (!bucket) { bucket = []; memberByUserMap.set(mu, bucket); }
      bucket.push(m);
    }
    if (m.email && String(m.email).includes("@")) {
      const me = String(m.email).toLowerCase().trim();
      let eBucket = memberByEmailMap.get(me);
      if (!eBucket) { eBucket = []; memberByEmailMap.set(me, eBucket); }
      eBucket.push(m);
    }
  }
  const appByUserMap = new Map();
  const appByEmailMap = new Map();
  for (let i = 0; i < data.applications.length; i++) {
    const a = data.applications[i];
    if (!a) continue;
    if (a.username) {
      const au = a.username.toLowerCase().replace(/^@/, "").trim();
      let bucket = appByUserMap.get(au);
      if (!bucket) { bucket = []; appByUserMap.set(au, bucket); }
      bucket.push(a);
    }
    if (a.email) {
      const ae = String(a.email).toLowerCase().trim();
      let eBucket = appByEmailMap.get(ae);
      if (!eBucket) { eBucket = []; appByEmailMap.set(ae, eBucket); }
      eBucket.push(a);
    }
  }

  if (Array.isArray(regData.members)) {
    const delMemSet = new Set(data.deletedMemberIds || []);
    regData.members.forEach(regMem => {
      if (!regMem || !regMem.username) return;
      if (typeof window.isRemovedFormerMember === "function" && window.isRemovedFormerMember(regMem)) return;
      if (regMem.id && delMemSet.has(regMem.id)) return;
      const mid = String(regMem.id || "").toLowerCase().trim();
      const u = regMem.username.toLowerCase().replace(/^@/, "").trim();
      const em = String(regMem.email || "").toLowerCase().trim();
      if (data.pendingOverrideIds.includes(u) || data.rejectedAppIds.includes(u) || (regMem.id && (data.pendingOverrideIds.includes(regMem.id) || data.rejectedAppIds.includes(regMem.id)))) return;
      const userTargets = memberByUserMap.get(u) || [];
      const emailTargets = (em && em.includes("@")) ? (memberByEmailMap.get(em) || []) : [];
      const idTargets = mid ? (memberByIdMap.get(mid) || []) : [];
      const targets = userTargets.length > 0 ? userTargets : (emailTargets.length > 0 ? emailTargets : idTargets);
      if (targets.length > 0) {
        targets.forEach(target => {
          if (target.status !== "Aktiv") { target.status = "Aktiv"; updated = true; }
          const newer = isNewerEdit(regMem.lastProfileEditedAt, target.lastProfileEditedAt);
          if (regMem.authSalt && regMem.authHash && (newer || !target.authHash || target.password)) {
            target.authSalt = regMem.authSalt;
            target.authHash = regMem.authHash;
            target.loginHash = regMem.loginHash || "";
            target.password = "";
            updated = true;
          }
          if (regMem.encVault && !target.encVault) { target.encVault = regMem.encVault; updated = true; }
          if ((newer || !target.role) && regMem.role) { target.role = regMem.role; updated = true; }
          if ((newer || !target.fullName) && regMem.fullName) { target.fullName = regMem.fullName; updated = true; }
          if ((newer || !target.phone) && regMem.phone) { target.phone = regMem.phone; updated = true; }
          if ((newer || !target.photo) && regMem.photo) { target.photo = regMem.photo; updated = true; }
          if (newer) {
            ["faculty", "major", "course", "gpa", "profileUrl", "motivation", "yearGoal", "tools", "bioTools", "researchTracks", "skills", "track", "trackAssignedAt", "trackUpdatedAt", "diagnosticResult", "lastProfileEditedAt"].forEach(k => {
              if (regMem[k] !== undefined && regMem[k] !== "") target[k] = regMem[k];
            });
            updated = true;
          } else if (regMem.track && !target.track) {
            target.track = regMem.track;
            if (regMem.trackAssignedAt) target.trackAssignedAt = regMem.trackAssignedAt;
            if (regMem.diagnosticResult) target.diagnosticResult = regMem.diagnosticResult;
            updated = true;
          }
        });
      } else {
        const inserted = Object.assign({}, regMem, { status: "Aktiv" });
        data.members.unshift(inserted);
        memberByUserMap.set(u, [inserted]);
        if (em && em.includes("@")) memberByEmailMap.set(em, [inserted]);
        if (mid) memberByIdMap.set(mid, [inserted]);
        updated = true;
      }
    });
  }

  if (Array.isArray(regData.applications)) {
    regData.applications.forEach(regApp => {
      if (!regApp || !regApp.username) return;
      if (typeof window.isRemovedFormerMember === "function" && window.isRemovedFormerMember(regApp)) return;
      const u = regApp.username.toLowerCase().replace(/^@/, "").trim();
      const em = String(regApp.email || "").toLowerCase().trim();
      if (data.pendingOverrideIds.includes(regApp.id) || data.pendingOverrideIds.includes(u) || data.rejectedAppIds.includes(regApp.id)) return;
      const userTargets = appByUserMap.get(u) || [];
      const targets = userTargets.length > 0 ? userTargets : (em ? (appByEmailMap.get(em) || []) : []);
      if (targets.length > 0) {
        targets.forEach(target => {
          if (target.status !== "Təsdiqləndi") { target.status = "Təsdiqləndi"; updated = true; }
          const newer = isNewerEdit(regApp.lastProfileEditedAt, target.lastProfileEditedAt);
          if (regApp.authSalt && regApp.authHash && (newer || !target.authHash || target.password)) {
            target.authSalt = regApp.authSalt;
            target.authHash = regApp.authHash;
            target.loginHash = regApp.loginHash || "";
            target.password = "";
            updated = true;
          }
          if (regApp.encVault && !target.encVault) { target.encVault = regApp.encVault; updated = true; }
          if ((newer || !target.phone) && regApp.phone) { target.phone = regApp.phone; updated = true; }
          if ((newer || !target.photo) && regApp.photo) { target.photo = regApp.photo; updated = true; }
          if (regApp.approvedAt && !target.approvedAt) target.approvedAt = regApp.approvedAt;
          if (regApp.approvedBy && !target.approvedBy) target.approvedBy = regApp.approvedBy;
          if (newer) {
            ["fullName", "faculty", "major", "course", "gpa", "profileUrl", "motivation", "yearGoal", "tools", "bioTools", "researchTracks", "track", "trackAssignedAt", "trackUpdatedAt", "diagnosticResult", "lastProfileEditedAt"].forEach(k => {
              if (regApp[k] !== undefined && regApp[k] !== "") target[k] = regApp[k];
            });
            updated = true;
          } else if (regApp.track && !target.track) {
            target.track = regApp.track;
            if (regApp.trackAssignedAt) target.trackAssignedAt = regApp.trackAssignedAt;
            if (regApp.diagnosticResult) target.diagnosticResult = regApp.diagnosticResult;
            updated = true;
          }
        });
      } else {
        const inserted = Object.assign({}, regApp, { status: "Təsdiqləndi" });
        data.applications.unshift(inserted);
        appByUserMap.set(u, [inserted]);
        updated = true;
      }
      if (regApp.id && !data.approvedAppIds.includes(regApp.id)) {
        data.approvedAppIds.push(regApp.id);
      }
      if (u && !data.approvedUsers.includes(u)) {
        data.approvedUsers.push(u);
      }
    });
  }

  if (Array.isArray(regData.pendingApplications)) {
    regData.pendingApplications.forEach(pApp => {
      if (!pApp || (!pApp.username && !pApp.email)) return;
      const u = (pApp.username || "").toLowerCase().replace(/^@/, "").trim();
      const em = (pApp.email || "").toLowerCase().trim();
      if ((data.deletedAppIds || []).includes(pApp.id)) return;
      const exists = data.applications.some(a =>
        a && (a.id === pApp.id || (u && a.username && a.username.toLowerCase().replace(/^@/, "").trim() === u) || (em && a.email && a.email.toLowerCase().trim() === em))
      );
      if (!exists) {
        const alreadyApproved = data.approvedAppIds.includes(pApp.id) || (u && data.approvedUsers.includes(u));
        const copy = Object.assign({}, pApp, { status: alreadyApproved ? "Təsdiqləndi" : "Gözləyir", isTeacher: false, regRoleType: "student" });
        data.applications.unshift(copy);
        updated = true;
      }
    });
  }

  if (Array.isArray(regData.teachers)) {
    data.teachers = data.teachers || [];
    regData.teachers.forEach(rt => {
      if (!rt || !rt.username) return;
      const u = rt.username.toLowerCase().replace(/^@/, "").trim();
      const tIdx = data.teachers.findIndex(t => t && (t.id === rt.id || (t.username && t.username.toLowerCase().replace(/^@/, "").trim() === u)));
      if (tIdx !== -1 && isNewerEdit(rt.lastProfileEditedAt, data.teachers[tIdx].lastProfileEditedAt)) {
        ["title", "university", "specialties", "bio", "orcid", "lastProfileEditedAt"].forEach(k => {
          if (rt[k] !== undefined) data.teachers[tIdx][k] = rt[k];
        });
        updated = true;
      }
    });
  }

  if (Array.isArray(regData.profileChangeLog) && typeof window.recordProfileChangeLog === "function") {
    for (let i = regData.profileChangeLog.length - 1; i >= 0; i--) {
      if (window.recordProfileChangeLog(data, regData.profileChangeLog[i])) {
        updated = true;
      }
    }
  }

  // Daimi Tapşırıqlar, Tələbə Həlləri və Müəllim Qiymətləndirmələrinin sinxronizasiyası
  if (Array.isArray(regData.deletedTaskIds)) {
    data.deletedTaskIds = Array.from(new Set([...(data.deletedTaskIds || []), ...regData.deletedTaskIds]));
  }
  if (Array.isArray(regData.tasks)) {
    data.tasks = Array.isArray(data.tasks) ? data.tasks : [];
    const delTaskSet = new Set(data.deletedTaskIds || []);
    regData.tasks.forEach(rt => {
      if (!rt || !rt.id || delTaskSet.has(rt.id)) return;
      if (mergeCanonicalTask(data, rt)) updated = true;
    });
  }

  // SK-08 Koordinator 48s Ötürmələri, Aylıq Journal Club və Tərəfdaş CRM sinxronizasiyası
  ["coordinatorHandoffs", "journalClubSessions", "partnerPipeline"].forEach((colKey) => {
    if (!Array.isArray(regData[colKey])) return;
    data[colKey] = Array.isArray(data[colKey]) ? data[colKey] : [];
    regData[colKey].forEach((item) => {
      if (!item || !item.id) return;
      const idx = data[colKey].findIndex((x) => x && x.id === item.id);
      if (idx === -1) {
        data[colKey].push(item);
        updated = true;
      } else if (isNewerEdit(item.updatedAt || item.createdAt, data[colKey][idx].updatedAt || data[colKey][idx].createdAt)) {
        data[colKey][idx] = Object.assign({}, data[colKey][idx], item);
        updated = true;
      }
    });
  });

  // Authoritative Registry Pruning: rəsmi reyestrdən silinmiş köhnə keş üzvlərini bütün cihazlardan (LocalStorage + IndexedDB) avtomatik təmizlə.
  // Yalnız regData.lastUpdated tarixindən SONRA yeni təsdiqlənmiş və ya outbox-da gözləyən lokal təsdiqlər toxunulmaz saxlanılır!
  if (Array.isArray(regData.members) && regData.members.length >= 20) {
    const regLastUpdatedMs = Date.parse(regData.lastUpdated || "") || 0;
    const regMemIds = new Set();
    const regMemUsers = new Set();
    const regMemEmails = new Set();
    regData.members.forEach((rm) => {
      if (!rm || isRemoved(rm)) return;
      if (rm.id) regMemIds.add(String(rm.id).toLowerCase());
      if (rm.username) regMemUsers.add(String(rm.username).toLowerCase().replace(/^@/, "").trim());
      if (rm.email) regMemEmails.add(String(rm.email).toLowerCase().trim());
    });
    const regPendingUsers = new Set();
    const regPendingIds = new Set();
    (Array.isArray(regData.pendingApplications) ? regData.pendingApplications : []).forEach((pa) => {
      if (!pa || isRemoved(pa)) return;
      if (pa.id) regPendingIds.add(String(pa.id).toLowerCase());
      if (pa.memberId) regPendingIds.add(String(pa.memberId).toLowerCase());
      if (pa.username) regPendingUsers.add(String(pa.username).toLowerCase().replace(/^@/, "").trim());
    });
    const outboxKeys = new Set();
    if (window.CMSS && window.CMSS.sync && typeof window.CMSS.sync.getPendingOutbox === "function") {
      (window.CMSS.sync.getPendingOutbox() || []).forEach((ev) => {
        if (!ev) return;
        [ev.appId, ev.memberId, ev.username, ev.email, ev.member && ev.member.id, ev.member && ev.member.username, ev.application && ev.application.id, ev.application && ev.application.username].forEach((k) => {
          if (k) outboxKeys.add(String(k).toLowerCase().replace(/^@/, "").trim());
        });
      });
    }
    const isPresentInRegistryOrFresh = (rec) => {
      if (!rec || isRemoved(rec)) return false;
      const rid = String(rec.id || "").toLowerCase();
      const mid = String(rec.memberId || "").toLowerCase();
      const ru = String(rec.username || "").toLowerCase().replace(/^@/, "").trim();
      const re = String(rec.email || "").toLowerCase().trim();
      if (
        (rid && (regMemIds.has(rid) || regPendingIds.has(rid) || outboxKeys.has(rid))) ||
        (mid && (regMemIds.has(mid) || regPendingIds.has(mid) || outboxKeys.has(mid))) ||
        (ru && (regMemUsers.has(ru) || regPendingUsers.has(ru) || outboxKeys.has(ru))) ||
        (re && (regMemEmails.has(re) || outboxKeys.has(re)))
      ) {
        return true;
      }
      // Hələ bulud reyestrinə yazılmamış yeni (regLastUpdatedMs-dən sonrakı) təsdiq və ya müraciətləri qoru
      if (rec.approvedAtTs && Number(rec.approvedAtTs) > regLastUpdatedMs) return true;
      if (rec.status === "Gözləyir" || rec.status === "Rədd edildi") return true;
      return false;
    };

    const prevMLen = data.members.length;
    const prevALen = data.applications.length;
    data.members = data.members.filter((m) => {
      if (isPresentInRegistryOrFresh(m)) return true;
      if (m && m.id) prunedIds.push(m.id);
      return false;
    });
    data.applications = data.applications.filter((a) => {
      if (isPresentInRegistryOrFresh(a)) return true;
      if (a && a.id) prunedIds.push(a.id);
      return false;
    });
    if (data.members.length !== prevMLen || data.applications.length !== prevALen) {
      updated = true;
    }
  }

  if (window.ClubDatabase && typeof window.ClubDatabase.purgeRemovedRecords === "function" && (prunedIds.length > 0 || (Array.isArray(regData.removedMemberHashes) && regData.removedMemberHashes.length > 0))) {
    window.ClubDatabase.purgeRemovedRecords(prunedIds);
  }

  return updated;
}

function mergeCanonicalTask(data, incomingTask) {
  if (!incomingTask || !incomingTask.id) return false;
  data.tasks = Array.isArray(data.tasks) ? data.tasks : [];
  data.deletedTaskIds = Array.isArray(data.deletedTaskIds) ? data.deletedTaskIds : [];
  if (data.deletedTaskIds.includes(incomingTask.id)) return false;

  const idx = data.tasks.findIndex(t => t && t.id === incomingTask.id);
  if (idx === -1) {
    data.tasks.unshift(Object.assign({ submissions: [] }, incomingTask));
    return true;
  }

  const localTask = data.tasks[idx];
  const mergedSubs = Array.isArray(localTask.submissions) ? [...localTask.submissions] : [];
  let changed = false;

  // Merge submissions monotonically (keep grades/feedback from whichever side has them)
  (Array.isArray(incomingTask.submissions) ? incomingTask.submissions : []).forEach(incSub => {
    if (!incSub || !incSub.id) return;
    const sIdx = mergedSubs.findIndex(s => s && (s.id === incSub.id || (incSub.studentUsername && s.studentUsername && s.studentUsername.toLowerCase() === incSub.studentUsername.toLowerCase())));
    if (sIdx === -1) {
      mergedSubs.unshift(Object.assign({}, incSub));
      changed = true;
    } else {
      const cur = mergedSubs[sIdx];
      const incGraded = incSub.status === "Qiymətləndirildi" || (incSub.grade !== undefined && incSub.grade !== "");
      const curGraded = cur.status === "Qiymətləndirildi" || (cur.grade !== undefined && cur.grade !== "");
      const incNewerReview = incSub.reviewedAt && (!cur.reviewedAt || Date.parse(incSub.reviewedAt) > Date.parse(cur.reviewedAt));
      if ((incGraded && !curGraded) || incNewerReview) {
        mergedSubs[sIdx] = Object.assign({}, cur, incSub);
        changed = true;
      } else if (!cur.solutionUrl && incSub.solutionUrl) {
        mergedSubs[sIdx] = Object.assign({}, incSub, cur);
        changed = true;
      }
    }
  });

  const incUpdated = incomingTask.updatedAt ? Date.parse(incomingTask.updatedAt) : 0;
  const locUpdated = localTask.updatedAt ? Date.parse(localTask.updatedAt) : 0;
  if (incUpdated > locUpdated || (!localTask.assignedBy && incomingTask.assignedBy)) {
    data.tasks[idx] = Object.assign({}, localTask, incomingTask, { submissions: mergedSubs });
    changed = true;
  } else if (changed) {
    localTask.submissions = mergedSubs;
  }
  return changed;
}

function applyTaskCloudEvent(data, payload) {
  if (!payload || !payload.action) return false;
  data.tasks = Array.isArray(data.tasks) ? data.tasks : [];
  data.deletedTaskIds = Array.isArray(data.deletedTaskIds) ? data.deletedTaskIds : [];

  if (payload.action === "TASK_CREATED" || payload.action === "TASK_UPDATED") {
    if (!payload.task || !payload.task.id) return false;
    data.deletedTaskIds = data.deletedTaskIds.filter(id => id !== payload.task.id);
    return mergeCanonicalTask(data, payload.task);
  }

  if (payload.action === "TASK_DELETED" && payload.taskId) {
    const before = data.tasks.length;
    data.tasks = data.tasks.filter(t => t && t.id !== payload.taskId);
    if (!data.deletedTaskIds.includes(payload.taskId)) data.deletedTaskIds.push(payload.taskId);
    return data.tasks.length !== before;
  }

  if (payload.action === "TASK_SUBMISSION_ADDED" && payload.taskId && payload.submission) {
    const t = data.tasks.find(x => x && x.id === payload.taskId);
    if (!t) return false;
    t.submissions = Array.isArray(t.submissions) ? t.submissions : [];
    const sub = payload.submission;
    const sIdx = t.submissions.findIndex(s =>
      s && (
        s.id === sub.id ||
        (sub.studentUsername && s.studentUsername && s.studentUsername.toLowerCase() === sub.studentUsername.toLowerCase()) ||
        (sub.studentEmail && s.studentEmail && s.studentEmail.toLowerCase() === sub.studentEmail.toLowerCase())
      )
    );
    if (sIdx === -1) {
      t.submissions.unshift(Object.assign({}, sub));
      return true;
    }
    const existing = t.submissions[sIdx];
    const preservedGrade = existing.status === "Qiymətləndirildi" && (!sub.status || sub.status === "Gözləyir")
      ? { grade: existing.grade, feedback: existing.feedback, reviewedBy: existing.reviewedBy, reviewedAt: existing.reviewedAt, status: existing.status }
      : {};
    t.submissions[sIdx] = Object.assign({}, existing, sub, preservedGrade);
    return true;
  }

  if ((payload.action === "SUBMISSION_GRADED" || payload.action === "PRESIDENT_SUBMISSION_REVIEWED") && payload.taskId) {
    const subId = payload.submissionId || (payload.submission && payload.submission.id);
    if (!subId) return false;
    const t = data.tasks.find(x => x && x.id === payload.taskId);
    if (!t) return false;
    t.submissions = Array.isArray(t.submissions) ? t.submissions : [];
    let s = t.submissions.find(sub => sub && sub.id === subId);
    if (!s && payload.submission) {
      s = Object.assign({}, payload.submission);
      t.submissions.unshift(s);
    }
    if (!s) return false;
    if (payload.grade !== undefined && payload.grade !== null) s.grade = payload.grade;
    if (payload.feedback !== undefined) s.feedback = payload.feedback;
    if (payload.teacherName) s.reviewedBy = payload.teacherName;
    if (payload.reviewedAt || (payload.submission && payload.submission.reviewedAt)) {
      s.reviewedAt = payload.reviewedAt || payload.submission.reviewedAt;
    }
    if (payload.presidentFeedback !== undefined) s.presidentFeedback = payload.presidentFeedback;
    s.status = payload.status || (payload.action === "SUBMISSION_GRADED" ? "Qiymətləndirildi" : (s.status || "Qiymətləndirildi"));
    return true;
  }

  return false;
}
window.applyTaskCloudEvent = applyTaskCloudEvent;

function refreshActivePortalsAfterSync() {
  paintCanonicalCounterBadges();
  if (_isRealEngine(window.PresidentPortal)) {
    PresidentPortal.renderMetrics();
    PresidentPortal.renderApplicationsTable();
    if (PresidentPortal.renderMembersAccountsTable) PresidentPortal.renderMembersAccountsTable();
    if (PresidentPortal.renderTeachersAccountsTable) PresidentPortal.renderTeachersAccountsTable();
    if (PresidentPortal.renderProfileChangeLog) PresidentPortal.renderProfileChangeLog();
  }
  if (_isRealEngine(window.CoordinatorPortal)) {
    if (typeof CoordinatorPortal.renderDashboard === "function") CoordinatorPortal.renderDashboard();
  }
  if (_isRealEngine(window.MembersPortal)) {
    if (typeof MembersPortal.renderMemberDashboard === "function") MembersPortal.renderMemberDashboard();
    if (typeof MembersPortal.renderTasks === "function") MembersPortal.renderTasks();
    if (typeof MembersPortal.renderMembersDirectory === "function") MembersPortal.renderMembersDirectory();
    if (typeof MembersPortal.renderTeachersDirectory === "function") MembersPortal.renderTeachersDirectory();
  }
  if (_isRealEngine(window.TeacherPortal)) {
    if (typeof TeacherPortal.renderTeacherDashboard === "function") TeacherPortal.renderTeacherDashboard();
  }
  if (_isRealEngine(window.BioMeetEngine)) {
    if (typeof BioMeetEngine.renderMeetings === "function") BioMeetEngine.renderMeetings();
    if (typeof BioMeetEngine.renderAllPortalMeetingRequests === "function") BioMeetEngine.renderAllPortalMeetingRequests();
  }
  if (typeof initEventsView === "function") {
    try { initEventsView(); } catch (e) {}
  }
  if (typeof updateAuthUI === "function") updateAuthUI();
}

/**
 * Phase-1 Ultra-Fast Registry Hydration (~30-60ms):
 * Consumes the t=0ms <head> early fetch (or performs a fresh root fetch), commits immediately
 * to local state and repaints counters WITHOUT waiting for ntfy.sh latency.
 */
async function hydrateOfficialRegistryFast(options = {}) {
  const force = Boolean(options && options.force);
  if (typeof fetch !== "function" || (typeof navigator !== "undefined" && !navigator.onLine)) {
    paintCanonicalCounterBadges();
    return false;
  }
  if (_inFlightRegistryPromise) return _inFlightRegistryPromise;
  if (!force && _lastRegistryHydratedAt > 0 && (Date.now() - _lastRegistryHydratedAt) < 4000) {
    paintCanonicalCounterBadges();
    return false;
  }

  _inFlightRegistryPromise = (async () => {
    try {
      let regData = null;
      if (!force && window.__cmssEarlyRegistryPromise) {
        const early = window.__cmssEarlyRegistryPromise;
        window.__cmssEarlyRegistryPromise = null;
        regData = await early.catch(() => null);
      }
      if (!regData) {
        const regUrl = (window.CMSS && window.CMSS.sync && typeof window.CMSS.sync.getRegistryUrl === "function")
          ? window.CMSS.sync.getRegistryUrl()
          : "./data/members_registry.json?t=" + Date.now();
        const regRes = await fetch(regUrl, { cache: "no-store" }).catch(() => null);
        if (regRes && regRes.ok) {
          regData = await regRes.json().catch(() => null);
        }
      }
      if (!regData) {
        paintCanonicalCounterBadges();
        return false;
      }

      const data = getClubData();
      data.members = data.members || [];
      data.applications = data.applications || [];
      data.approvedAppIds = data.approvedAppIds || [];
      data.approvedUsers = data.approvedUsers || [];
      data.rejectedAppIds = data.rejectedAppIds || [];
      data.pendingOverrideIds = data.pendingOverrideIds || [];

      const updated = reconcileOfficialRegistryData(data, regData);
      _lastRegistryHydratedAt = Date.now();

      if (updated) {
        saveClubData(data);
        try {
          localStorage.setItem("carboxmol_approved_app_ids", JSON.stringify(data.approvedAppIds));
          localStorage.setItem("carboxmol_approved_users", JSON.stringify(data.approvedUsers));
          localStorage.setItem("carboxmol_rejected_app_ids", JSON.stringify(data.rejectedAppIds));
          localStorage.setItem("carboxmol_pending_override_ids", JSON.stringify(data.pendingOverrideIds));
        } catch (e) {}
        refreshActivePortalsAfterSync();
        if (window.CMSS && window.CMSS.bus) {
          window.CMSS.bus.emit("state:cloud-reconciled", { phase: "registry", timestamp: Date.now() });
        }
        return true;
      }
      paintCanonicalCounterBadges();
      return false;
    } catch (errReg) {
      console.warn("[CloudSync] Fast registry hydration notice:", errReg);
      paintCanonicalCounterBadges();
      return false;
    }
  })().finally(() => {
    _inFlightRegistryPromise = null;
  });

  return _inFlightRegistryPromise;
}
window.hydrateOfficialRegistryFast = hydrateOfficialRegistryFast;

async function syncCloudApprovals(targetUser, options = {}) {
  if (typeof fetch !== "function" || (typeof navigator !== "undefined" && !navigator.onLine)) return false;
  if (_inFlightCloudSyncPromise) {
    return _inFlightCloudSyncPromise;
  }

  const timeoutMs = (options && options.timeoutMs) || 5500;

  _inFlightCloudSyncPromise = (async () => {
    // 1. Qlobal Rəsmi Daimi Reyestr — dərhal commit & paint (ntfy.sh gecikməsini gözləmədən!)
    const regUpdated = await hydrateOfficialRegistryFast({ force: Boolean(options && options.forceRegistry) }).catch(() => false);

    let updated = false;
    const data = getClubData();
    data.members = data.members || [];
    data.applications = data.applications || [];
    data.approvedAppIds = data.approvedAppIds || [];
    data.approvedUsers = data.approvedUsers || [];
    data.rejectedAppIds = data.rejectedAppIds || [];
    data.pendingOverrideIds = data.pendingOverrideIds || [];

    // 2. Canlı ntfy Bulud Şini (v4.3.0: İki-kanallı — yüngül Auth/Təsdiq v2 + legacy v1, 429 Circuit Breaker və Fetch-Once Attachment keşi)
    const fastAuthOnly = Boolean(options && options.fastAuthOnly);
    const forceNtfy = Boolean(options && (options.forceNtfy || options.fastAuthOnly || targetUser));
    window._lastCloudSyncStatus = { ntfyOk: false, rateLimited: false, retryAfterSec: 0, regUpdated: Boolean(regUpdated), timestamp: Date.now() };
    try {
      const payloads = [];
      if (window.CMSS && window.CMSS.sync && typeof window.CMSS.sync.fetchTopicEvents === "function") {
        const v2Res = await window.CMSS.sync.fetchTopicEvents(window.CMSS.sync.AUTH_TOPIC, {
          fastAuthOnly: true,
          force: forceNtfy,
          timeoutMs
        });
        if (v2Res && v2Res.ok && Array.isArray(v2Res.payloads)) {
          payloads.push(...v2Res.payloads);
          window._lastCloudSyncStatus.ntfyOk = true;
        } else if (v2Res && v2Res.rateLimited) {
          window._lastCloudSyncStatus.rateLimited = true;
          window._lastCloudSyncStatus.retryAfterSec = v2Res.retryAfterSec || 60;
        }
        // Only query legacy v1 if ntfy circuit isn't already tripped
        if (!window.CMSS.sync.isNtfyCircuitOpen()) {
          const v1Res = await window.CMSS.sync.fetchTopicEvents(window.CMSS.sync.LEGACY_TOPIC, {
            fastAuthOnly,
            force: forceNtfy,
            timeoutMs
          });
          if (v1Res && v1Res.ok && Array.isArray(v1Res.payloads)) {
            payloads.push(...v1Res.payloads);
            window._lastCloudSyncStatus.ntfyOk = true;
          } else if (v1Res && v1Res.rateLimited) {
            window._lastCloudSyncStatus.rateLimited = true;
            window._lastCloudSyncStatus.retryAfterSec = Math.max(window._lastCloudSyncStatus.retryAfterSec, v1Res.retryAfterSec || 60);
          }
        }
      }

      // Deduplicate combined v2+v1 events chronologically
      const seenBatchEvents = new Set();
      payloads.sort((a, b) => (Number(a && a.timestamp) || 0) - (Number(b && b.timestamp) || 0));

      for (const payload of payloads) {
        try {
          if (!payload || typeof payload !== "object") continue;
          if (payload.eventId) {
            if (seenBatchEvents.has(payload.eventId)) continue;
            seenBatchEvents.add(payload.eventId);
          }
          if (typeof window.isRemovedFormerMember === "function" && (window.isRemovedFormerMember(payload) || window.isRemovedFormerMember(payload.application) || window.isRemovedFormerMember(payload.member))) continue;

            if (payload.action === "UPDATE_STATUS" && (payload.appId || (payload.application && payload.application.id) || payload.username) && payload.status) {
              const incomingApp = payload.application;
              const incomingMem = payload.member;
              const targetStatus = payload.status;
              const normUser = ((payload.username || (incomingApp && incomingApp.username) || (incomingMem && incomingMem.username) || "")).toLowerCase().replace(/^@/, "").trim();
              const normEmail = ((payload.email || (incomingApp && incomingApp.email) || (incomingMem && incomingMem.email) || "")).toLowerCase().trim();

              const matchedApps = data.applications.filter(a => {
                if (!a) return false;
                const aUser = (a.username || "").toLowerCase().replace(/^@/, "").trim();
                return (
                  (payload.appId && a.id === payload.appId) ||
                  (incomingApp && a.id && a.id === incomingApp.id) ||
                  (normUser && aUser === normUser) ||
                  ((!aUser || !normUser || aUser === normUser) && normEmail && a.email && a.email.toLowerCase().trim() === normEmail)
                );
              });

              let targetApp = matchedApps[0] || null;
              if (matchedApps.length > 0) {
                matchedApps.forEach(a => {
                  if (a.status !== targetStatus) {
                    a.status = targetStatus;
                    if (targetStatus === "Təsdiqləndi") {
                      a.approvedAt = (incomingApp && incomingApp.approvedAt) || new Date().toISOString().slice(0, 10);
                      a.approvedAtTs = payload.timestamp || Date.now();
                      a.approvedBy = (incomingApp && incomingApp.approvedBy) || "Süleyman Hacızadə (Təsisçi və Sistem İdarəçisi)";
                    }
                    updated = true;
                  }
                  if (incomingApp && incomingApp.password && !a.password) { a.password = incomingApp.password; updated = true; }
                  if (incomingApp && incomingApp.phone && !a.phone) { a.phone = incomingApp.phone; updated = true; }
                });
              } else if (incomingApp && incomingApp.username) {
                const copyApp = Object.assign({}, incomingApp, { status: targetStatus });
                data.applications.unshift(copyApp);
                targetApp = copyApp;
                updated = true;
              }

              const appIdToTrack = (targetApp && targetApp.id) || payload.appId;
              if (targetStatus === "Təsdiqləndi") {
                if (appIdToTrack && !data.approvedAppIds.includes(appIdToTrack)) data.approvedAppIds.push(appIdToTrack);
                if (payload.appId && !data.approvedAppIds.includes(payload.appId)) data.approvedAppIds.push(payload.appId);
                if (normUser && !data.approvedUsers.includes(normUser)) data.approvedUsers.push(normUser);
                data.rejectedAppIds = data.rejectedAppIds.filter(x => x !== appIdToTrack && x !== payload.appId && x !== normUser);
                data.pendingOverrideIds = data.pendingOverrideIds.filter(x => x !== appIdToTrack && x !== payload.appId && x !== normUser);
              } else if (targetStatus === "Rədd edildi") {
                if (appIdToTrack && !data.rejectedAppIds.includes(appIdToTrack)) data.rejectedAppIds.push(appIdToTrack);
                if (normUser && !data.rejectedAppIds.includes(normUser)) data.rejectedAppIds.push(normUser);
                data.approvedAppIds = data.approvedAppIds.filter(x => x !== appIdToTrack && x !== payload.appId);
                data.approvedUsers = data.approvedUsers.filter(x => x !== normUser);
                data.pendingOverrideIds = data.pendingOverrideIds.filter(x => x !== appIdToTrack && x !== payload.appId && x !== normUser);
              } else if (targetStatus === "Gözləyir") {
                if (appIdToTrack && !data.pendingOverrideIds.includes(appIdToTrack)) data.pendingOverrideIds.push(appIdToTrack);
                if (normUser && !data.pendingOverrideIds.includes(normUser)) data.pendingOverrideIds.push(normUser);
                data.approvedAppIds = data.approvedAppIds.filter(x => x !== appIdToTrack && x !== payload.appId);
                data.approvedUsers = data.approvedUsers.filter(x => x !== normUser);
                data.rejectedAppIds = data.rejectedAppIds.filter(x => x !== appIdToTrack && x !== payload.appId && x !== normUser);
              }

              const matchedMems = data.members.filter(m => {
                if (!m) return false;
                const mUser = (m.username || "").toLowerCase().replace(/^@/, "").trim();
                return (
                  (payload.appId && m.id === payload.appId) ||
                  (incomingMem && incomingMem.id && m.id === incomingMem.id) ||
                  (targetApp && targetApp.memberId && m.id === targetApp.memberId) ||
                  (normUser && mUser === normUser) ||
                  ((!mUser || !normUser || mUser === normUser) && normEmail && m.email && m.email.toLowerCase().trim() === normEmail)
                );
              });

              const newMemStatus = (targetStatus === "Təsdiqləndi") ? "Aktiv" : targetStatus;
              if (matchedMems.length > 0) {
                matchedMems.forEach(m => {
                  if (m.status !== newMemStatus) {
                    m.status = newMemStatus;
                    if (newMemStatus === "Aktiv") m.approvedAtTs = payload.timestamp || Date.now();
                    updated = true;
                  }
                  if (incomingMem && incomingMem.password && !m.password) { m.password = incomingMem.password; updated = true; }
                  if (incomingMem && incomingMem.phone && !m.phone) { m.phone = incomingMem.phone; updated = true; }
                });
              } else if (incomingMem && incomingMem.username) {
                data.members.unshift(Object.assign({}, incomingMem, { status: newMemStatus, approvedAtTs: newMemStatus === "Aktiv" ? (payload.timestamp || Date.now()) : undefined }));
                updated = true;
              }
            } else if (payload.action === "UPDATE_MEMBER_DOSSIER" || payload.action === "MEMBER_PROFILE_UPDATED") {
              const updatedMem = payload.member;
              const updatedApp = payload.application;
              const normUser = ((payload.username || (updatedMem && updatedMem.username) || (updatedApp && updatedApp.username) || "")).toLowerCase().replace(/^@/, "").trim();
              const normEmail = (((updatedMem && updatedMem.email) || (updatedApp && updatedApp.email) || "")).toLowerCase().trim();

              if (updatedMem && updatedMem.username) {
                const mMatches = data.members.filter(m => {
                  if (!m) return false;
                  const mUser = (m.username || "").toLowerCase().replace(/^@/, "").trim();
                  return (updatedMem.id && m.id === updatedMem.id) || (normUser && mUser === normUser);
                });
                if (mMatches.length > 0) {
                  mMatches.forEach(m => {
                    const preservedPhoto = updatedMem.photo || m.photo || "";
                    Object.assign(m, updatedMem, { id: m.id, photo: preservedPhoto });
                    updated = true;
                  });
                } else {
                  data.members.unshift(Object.assign({}, updatedMem));
                  updated = true;
                }
                if (updatedMem.status === "Aktiv" && normUser) {
                  if (!data.approvedUsers.includes(normUser)) data.approvedUsers.push(normUser);
                  data.pendingOverrideIds = data.pendingOverrideIds.filter(x => x !== normUser);
                  data.rejectedAppIds = data.rejectedAppIds.filter(x => x !== normUser);
                }
              }

              if (updatedApp && (updatedApp.id || updatedApp.username)) {
                const aMatches = data.applications.filter(a => {
                  if (!a) return false;
                  const aUser = (a.username || "").toLowerCase().replace(/^@/, "").trim();
                  return (
                    (updatedApp.id && a.id === updatedApp.id) ||
                    (normUser && aUser === normUser) ||
                    ((!aUser || !normUser || aUser === normUser) && normEmail && a.email && a.email.toLowerCase().trim() === normEmail)
                  );
                });
                if (aMatches.length > 0) {
                  aMatches.forEach(a => {
                    const preservedPhoto = updatedApp.photo || a.photo || "";
                    Object.assign(a, updatedApp, { id: a.id, photo: preservedPhoto });
                    updated = true;
                  });
                } else {
                  data.applications.unshift(Object.assign({}, updatedApp));
                  updated = true;
                }
                const trackId = (aMatches[0] && aMatches[0].id) || updatedApp.id;
                if (updatedApp.status === "Təsdiqləndi") {
                  if (trackId && !data.approvedAppIds.includes(trackId)) data.approvedAppIds.push(trackId);
                  if (normUser && !data.approvedUsers.includes(normUser)) data.approvedUsers.push(normUser);
                  data.pendingOverrideIds = data.pendingOverrideIds.filter(x => x !== trackId && x !== normUser);
                  data.rejectedAppIds = data.rejectedAppIds.filter(x => x !== trackId && x !== normUser);
                } else if (updatedApp.status === "Rədd edildi") {
                  if (trackId && !data.rejectedAppIds.includes(trackId)) data.rejectedAppIds.push(trackId);
                  if (normUser && !data.rejectedAppIds.includes(normUser)) data.rejectedAppIds.push(normUser);
                  data.approvedAppIds = data.approvedAppIds.filter(x => x !== trackId);
                  data.approvedUsers = data.approvedUsers.filter(x => x !== normUser);
                }
              }
              if (payload.actorRole && typeof window.recordProfileChangeLog === "function") {
                if (window.recordProfileChangeLog(data, {
                  eventId: payload.eventId || ("evt-sync-mem-" + (payload.timestamp || Date.now()) + "-" + normUser),
                  timestamp: payload.timestamp || Date.now(),
                  actorRole: payload.actorRole || "member",
                  actorName: payload.actorName || (updatedMem && updatedMem.fullName) || normUser,
                  actorUsername: payload.actorUsername || normUser,
                  actionLabel: payload.actionLabel || "Üzv profil məlumatlarını yenilədi",
                  changedFields: payload.changedFields || []
                })) updated = true;
              }
            } else if (payload.action === "TEACHER_PROFILE_UPDATED" && payload.teacher) {
              const ut = payload.teacher;
              const tUser = (ut.username || payload.username || "").toLowerCase().replace(/^@/, "").trim();
              data.teachers = data.teachers || [];
              const tIdx = data.teachers.findIndex(t => t.id === ut.id || (tUser && t.username && t.username.toLowerCase().replace(/^@/, "").trim() === tUser));
              if (tIdx !== -1) {
                const keepPhoto = ut.photo || data.teachers[tIdx].photo || "";
                data.teachers[tIdx] = { ...data.teachers[tIdx], ...ut, id: data.teachers[tIdx].id, photo: keepPhoto };
                updated = true;
              }
              data.teacherApplications = data.teacherApplications || [];
              const taIdx = data.teacherApplications.findIndex(a => a.teacherId === ut.id || a.id === ut.id || (tUser && a.username && a.username.toLowerCase().replace(/^@/, "").trim() === tUser));
              if (taIdx !== -1) {
                data.teacherApplications[taIdx] = { ...data.teacherApplications[taIdx], title: ut.title, university: ut.university, specialties: ut.specialties, bio: ut.bio, orcid: ut.orcid };
                updated = true;
              }
              if (typeof window.recordProfileChangeLog === "function") {
                if (window.recordProfileChangeLog(data, {
                  eventId: payload.eventId || ("evt-sync-teach-" + (payload.timestamp || Date.now()) + "-" + tUser),
                  timestamp: payload.timestamp || Date.now(),
                  actorRole: "teacher",
                  actorName: payload.actorName || ut.fullName || tUser,
                  actorUsername: payload.actorUsername || tUser,
                  actionLabel: payload.actionLabel || "Müəllim profil məlumatlarını yenilədi",
                  changedFields: payload.changedFields || []
                })) updated = true;
              }
            } else if (payload.action === "MEMBER_PASSWORD_CHANGED" && (payload.memberId || payload.username) && (payload.authHash || payload.newPassword)) {
              const pUser = (payload.username || "").toLowerCase().replace(/^@/, "").trim();
              const applyCred = (rec) => {
                if (!rec) return false;
                if (payload.authSalt && payload.authHash && rec.authHash !== payload.authHash) {
                  rec.authSalt = payload.authSalt;
                  rec.authHash = payload.authHash;
                  if (payload.loginHash) rec.loginHash = payload.loginHash;
                  if (payload.encVault) rec.encVault = payload.encVault;
                  rec.password = "";
                  return true;
                }
                return false;
              };
              const m = (data.members || []).find(x => (payload.memberId && x.id === payload.memberId) || (pUser && x.username && x.username.toLowerCase().replace(/^@/, "").trim() === pUser));
              if (applyCred(m)) updated = true;
              const a = (data.applications || []).find(x => (payload.memberId && x.memberId === payload.memberId) || (pUser && x.username && x.username.toLowerCase().replace(/^@/, "").trim() === pUser));
              if (applyCred(a)) updated = true;
              if (typeof window.recordProfileChangeLog === "function") {
                if (window.recordProfileChangeLog(data, {
                  eventId: payload.eventId || ("evt-sync-pass-" + (payload.timestamp || Date.now()) + "-" + pUser),
                  timestamp: payload.timestamp || Date.now(),
                  actorRole: "member",
                  actorName: payload.actorName || (m && m.fullName) || pUser,
                  actorUsername: pUser,
                  actionLabel: "Giriş şifrəsini yenilədi",
                  changedFields: ["Giriş şifrəsi"]
                })) updated = true;
              }
            } else if (payload.action === "MEMBER_PHOTO_UPDATED" && (payload.memberId || payload.username)) {
              const pUser = (payload.username || "").toLowerCase().replace(/^@/, "").trim();
              const m = (data.members || []).find(x => (payload.memberId && x.id === payload.memberId) || (pUser && x.username && x.username.toLowerCase().replace(/^@/, "").trim() === pUser));
              if (m) { m.photo = payload.photo || ""; updated = true; }
              const a = (data.applications || []).find(x => (payload.memberId && x.memberId === payload.memberId) || (pUser && x.username && x.username.toLowerCase().replace(/^@/, "").trim() === pUser));
              if (a) { a.photo = payload.photo || ""; updated = true; }
            } else if (payload.action === "MEMBER_TRACK_UPDATED" && payload.track) {
              const pUser = (payload.username || "").toLowerCase().replace(/^@/, "").trim();
              const m = (data.members || []).find(x => (payload.memberId && x.id === payload.memberId) || (pUser && x.username && x.username.toLowerCase().replace(/^@/, "").trim() === pUser));
              if (m) {
                m.track = payload.track;
                if (payload.trackAssignedAt) m.trackAssignedAt = payload.trackAssignedAt;
                if (payload.trackUpdatedAt) m.trackUpdatedAt = payload.trackUpdatedAt;
                if (payload.diagnosticResult) m.diagnosticResult = payload.diagnosticResult;
                updated = true;
              }
              const a = (data.applications || []).find(x => (payload.memberId && x.memberId === payload.memberId) || (pUser && x.username && x.username.toLowerCase().replace(/^@/, "").trim() === pUser));
              if (a) {
                a.track = payload.track;
                if (payload.trackAssignedAt) a.trackAssignedAt = payload.trackAssignedAt;
                if (payload.trackUpdatedAt) a.trackUpdatedAt = payload.trackUpdatedAt;
                if (payload.diagnosticResult) a.diagnosticResult = payload.diagnosticResult;
                updated = true;
              }
            } else if (payload.action === "COORD_HANDOFF_UPDATED" && payload.handoff && payload.handoff.id) {
              data.coordinatorHandoffs = Array.isArray(data.coordinatorHandoffs) ? data.coordinatorHandoffs : [];
              const idx = data.coordinatorHandoffs.findIndex(x => x && x.id === payload.handoff.id);
              if (idx === -1) data.coordinatorHandoffs.unshift(payload.handoff);
              else data.coordinatorHandoffs[idx] = { ...data.coordinatorHandoffs[idx], ...payload.handoff };
              updated = true;
            } else if (payload.action === "JOURNAL_CLUB_UPDATED" && payload.session && payload.session.id) {
              data.journalClubSessions = Array.isArray(data.journalClubSessions) ? data.journalClubSessions : [];
              const idx = data.journalClubSessions.findIndex(x => x && x.id === payload.session.id);
              if (idx === -1) data.journalClubSessions.unshift(payload.session);
              else data.journalClubSessions[idx] = { ...data.journalClubSessions[idx], ...payload.session };
              updated = true;
            } else if (payload.action === "PARTNER_CRM_UPDATED" && payload.partner && payload.partner.id) {
              data.partnerPipeline = Array.isArray(data.partnerPipeline) ? data.partnerPipeline : [];
              const idx = data.partnerPipeline.findIndex(x => x && x.id === payload.partner.id);
              if (idx === -1) data.partnerPipeline.unshift(payload.partner);
              else data.partnerPipeline[idx] = { ...data.partnerPipeline[idx], ...payload.partner };
              updated = true;
            } else if ((payload.action === "REGISTER_STUDENT" || payload.action === "REGISTER_MEMBER") && payload.application) {
              // QAYDA: Yeni qeydiyyat HEÇ VAXT avtomatik təsdiqlənmir — yalnız Sədrin əllə təsdiq etdikləri "Təsdiqləndi" olur!
              const app = Object.assign({}, payload.application);
              const normUser = (app.username || "").toLowerCase().replace(/^@/, "").trim();
              const normEmail = (app.email || "").toLowerCase().trim();
              const exists = data.applications.some(a =>
                a.id === app.id ||
                (normUser && a.username && a.username.toLowerCase().replace(/^@/, "").trim() === normUser) ||
                ((!a.username || !normUser) && normEmail && a.email && a.email.toLowerCase().trim() === normEmail)
              );
              if (!exists && !(data.deletedAppIds || []).includes(app.id)) {
                const alreadyApproved = data.approvedAppIds.includes(app.id) || (normUser && data.approvedUsers.includes(normUser));
                app.status = alreadyApproved ? "Təsdiqləndi" : "Gözləyir";
                data.applications.unshift(app);
                const memObj = payload.member ? Object.assign({}, payload.member) : {
                  id: app.memberId || ("mem-" + Date.now()),
                  fullName: app.fullName,
                  username: app.username,
                  email: app.email,
                  phone: app.phone || "",
                  photo: app.photo || "",
                  password: app.password || "",
                  role: "Klub Üzvü",
                  faculty: app.faculty || "",
                  major: app.major || "",
                  course: app.course || "",
                  registeredAt: app.dateApplied || new Date().toISOString().slice(0, 10),
                  status: alreadyApproved ? "Aktiv" : "Gözləyir",
                  customTasks: [],
                  notes: []
                };
                memObj.status = alreadyApproved ? "Aktiv" : "Gözləyir";
                const memExists = data.members.some(m =>
                  m.id === memObj.id ||
                  (normUser && m.username && m.username.toLowerCase().replace(/^@/, "").trim() === normUser)
                );
                if (!memExists) {
                  data.members.unshift(memObj);
                }
                updated = true;
              }
            } else if (payload.action === "DELETE_APPLICATION" || payload.action === "APPLICATION_DELETED" || payload.action === "DELETE_MEMBER" || payload.action === "MEMBER_DELETED") {
              data.deletedAppIds = Array.isArray(data.deletedAppIds) ? data.deletedAppIds : [];
              data.deletedMemberIds = Array.isArray(data.deletedMemberIds) ? data.deletedMemberIds : [];
              if (payload.appId) {
                if (!data.deletedAppIds.includes(payload.appId)) data.deletedAppIds.push(payload.appId);
                const prevA = data.applications.length;
                data.applications = data.applications.filter(a => a && a.id !== payload.appId);
                if (data.applications.length !== prevA) updated = true;
              }
              if (payload.memberId) {
                if (!data.deletedMemberIds.includes(payload.memberId)) data.deletedMemberIds.push(payload.memberId);
                const prevM = data.members.length;
                data.members = data.members.filter(m => m && m.id !== payload.memberId);
                if (data.members.length !== prevM) updated = true;
              }
            } else if (
              payload.action === "TASK_CREATED" ||
              payload.action === "TASK_UPDATED" ||
              payload.action === "TASK_DELETED" ||
              payload.action === "TASK_SUBMISSION_ADDED" ||
              payload.action === "SUBMISSION_GRADED" ||
              payload.action === "PRESIDENT_SUBMISSION_REVIEWED"
            ) {
              if (applyTaskCloudEvent(data, payload)) {
                updated = true;
              }
            } else if (payload.action === "MEETING_PERMISSION_REQUESTED" && payload.request && payload.request.id) {
              data.meetingRequests = Array.isArray(data.meetingRequests) ? data.meetingRequests : [];
              if (!data.meetingRequests.some(r => r && r.id === payload.request.id)) {
                data.meetingRequests.unshift(payload.request);
                updated = true;
              }
            } else if (payload.action === "MEETING_PERMISSION_DECIDED" && payload.requestId) {
              data.meetingRequests = Array.isArray(data.meetingRequests) ? data.meetingRequests : [];
              const req = data.meetingRequests.find(r => r && r.id === payload.requestId);
              if (req && req.status !== payload.status) {
                req.status = payload.status || req.status;
                req.decidedBy = payload.decidedBy || req.decidedBy;
                req.decidedAt = payload.decidedAt || new Date().toISOString();
                if (payload.note) req.decisionNote = payload.note;
                const resolvedMeetingId = payload.meetingId || payload.approvedMeetingId || (payload.meeting && payload.meeting.id);
                if (resolvedMeetingId) req.meetingId = resolvedMeetingId;
                updated = true;
              }
              if (payload.meeting && payload.meeting.id) {
                data.meetings = Array.isArray(data.meetings) ? data.meetings : [];
                if (!data.meetings.some(m => m && m.id === payload.meeting.id)) {
                  data.meetings.unshift(payload.meeting);
                  updated = true;
                }
              }
            } else if (payload.action === "COORDINATOR_EVENT_CREATED") {
              if (payload.event && payload.event.id) {
                data.events = Array.isArray(data.events) ? data.events : [];
                if (!data.events.some(ev => ev && ev.id === payload.event.id)) {
                  data.events.unshift(payload.event);
                  updated = true;
                }
              }
              if (payload.announcement && payload.announcement.id) {
                data.teacherAnnouncements = Array.isArray(data.teacherAnnouncements) ? data.teacherAnnouncements : [];
                if (!data.teacherAnnouncements.some(an => an && an.id === payload.announcement.id)) {
                  data.teacherAnnouncements.unshift(payload.announcement);
                  updated = true;
                }
              }
              if (payload.meeting && payload.meeting.id) {
                data.meetings = Array.isArray(data.meetings) ? data.meetings : [];
                if (!data.meetings.some(m => m && m.id === payload.meeting.id)) {
                  data.meetings.unshift(payload.meeting);
                  updated = true;
                }
              }
            }
          } catch (errLine) {}
        }
    } catch (errSync) {
      console.warn("[CloudSync] Background sync notice:", errSync);
    }

    if (updated) {
      saveClubData(data);
      try {
        localStorage.setItem("carboxmol_approved_app_ids", JSON.stringify(data.approvedAppIds));
        localStorage.setItem("carboxmol_approved_users", JSON.stringify(data.approvedUsers));
        localStorage.setItem("carboxmol_rejected_app_ids", JSON.stringify(data.rejectedAppIds));
        localStorage.setItem("carboxmol_pending_override_ids", JSON.stringify(data.pendingOverrideIds));
      } catch (e) {}
      if (window.ClubDatabase) {
        data.members.forEach(m => window.ClubDatabase.provisionMember(m));
        data.applications.forEach(a => window.ClubDatabase.saveApplication(a));
      }
      refreshActivePortalsAfterSync();
      if (window.CMSS && window.CMSS.bus) {
        window.CMSS.bus.emit("state:cloud-reconciled", { phase: "ntfy", timestamp: Date.now() });
      }
      return true;
    }
    return Boolean(regUpdated);
  })().finally(() => {
    _inFlightCloudSyncPromise = null;
  });

  return _inFlightCloudSyncPromise;
}
window.syncCloudApprovals = syncCloudApprovals;

// ==========================================
// VAHİD REAL-TIME BULUD SİNXRONİZASİYA VƏ DƏYİŞİKLİK JURNALI MÜHƏRRİKİ
// Üzvlər və Müəllimlər öz panellərində istənilən məlumatı dəyişdikdə
// dərhal Sədrin cihazına canlı bildiriş və yenilənmə göndərilir.
// ==========================================
window._localPublishedEventIds = window._localPublishedEventIds || new Set();

function recordProfileChangeLog(data, entry) {
  if (!data || !entry) return false;
  data.profileChangeLog = Array.isArray(data.profileChangeLog) ? data.profileChangeLog : [];
  const eid = entry.eventId || entry.id || ("evt-" + (entry.timestamp || Date.now()) + "-" + (entry.actorUsername || "u"));
  if (data.profileChangeLog.some(item => item && item.id === eid)) return false;

  data.profileChangeLog.unshift({
    id: eid,
    timestamp: entry.timestamp || Date.now(),
    actorRole: entry.actorRole || "member",
    actorName: entry.actorName || "İstifadəçi",
    actorUsername: (entry.actorUsername || "").replace(/^@/, ""),
    actionLabel: entry.actionLabel || "Profil məlumatlarını yenilədi",
    changedFields: Array.isArray(entry.changedFields) ? entry.changedFields : []
  });
  if (data.profileChangeLog.length > 80) {
    data.profileChangeLog = data.profileChangeLog.slice(0, 80);
  }
  return true;
}
window.recordProfileChangeLog = recordProfileChangeLog;

async function publishCloudSyncEventAsync(payload) {
  if (!payload || !payload.action) return { delivered: false, channels: [], rateLimited: false, retryAfterSec: 0 };
  const eventId = payload.eventId || ("evt-" + Date.now() + "-" + Math.random().toString(36).slice(2, 7));
  const fullPayload = {
    ...payload,
    eventId,
    timestamp: payload.timestamp || Date.now()
  };

  try {
    window._localPublishedEventIds.add(eventId);
    if (window._localPublishedEventIds.size > 120) {
      const first = window._localPublishedEventIds.values().next().value;
      window._localPublishedEventIds.delete(first);
    }
  } catch (e) {}

  if (window.SyncEngine && typeof window.SyncEngine.broadcast === "function") {
    try {
      window.SyncEngine.broadcast(fullPayload.action, fullPayload);
    } catch (e) {}
  }

  if (window.CMSS && window.CMSS.sync && typeof window.CMSS.sync.publishEvent === "function") {
    const res = await window.CMSS.sync.publishEvent(fullPayload);
    if (window.PresidentPortal && typeof window.PresidentPortal.renderCloudOutboxBanner === "function") {
      try { window.PresidentPortal.renderCloudOutboxBanner(); } catch (e) {}
    }
    return res;
  }

  return { delivered: false, channels: [], rateLimited: false, retryAfterSec: 0, eventId };
}
window.publishCloudSyncEventAsync = publishCloudSyncEventAsync;

function publishCloudSyncEvent(payload) {
  if (!payload || !payload.action) return null;
  const eventId = payload.eventId || ("evt-" + Date.now() + "-" + Math.random().toString(36).slice(2, 7));
  const fullPayload = {
    ...payload,
    eventId,
    timestamp: payload.timestamp || Date.now()
  };
  publishCloudSyncEventAsync(fullPayload).catch(() => {});
  return fullPayload;
}
window.publishCloudSyncEvent = publishCloudSyncEvent;

// Oflayn və ya 429 limiti səbəbilə göndərilməmiş hadisələri ardıcıl (burst olmadan!) göndər
async function flushPendingCloudOutbox() {
  if (typeof fetch !== "function" || (typeof navigator !== "undefined" && !navigator.onLine)) return;
  if (!window.CMSS || !window.CMSS.sync) return;
  if (window.CMSS.sync.isNtfyCircuitOpen() && !window.CMSS.sync.hasGitHubSyncToken()) return;
  try {
    const box = window.CMSS.sync.getPendingOutbox();
    if (!Array.isArray(box) || box.length === 0) return;
    for (const item of box.slice(0, 6)) {
      if (!item || !item.action) continue;
      const res = await window.CMSS.sync.publishEvent(item);
      if (res && res.rateLimited && !window.CMSS.sync.hasGitHubSyncToken()) break;
      await new Promise(r => setTimeout(r, 600));
    }
  } catch (e) {}
}

// Kriptoqrafik imzalı Ani Aktivasiya Linkini (#activate=...) yoxla və tələbənin cihazında hesabını dərhal aktivləşdir
function consumeSignedApprovalPassFromHash() {
  try {
    const rawHash = String(window.location.hash || "");
    if (!rawHash.startsWith("#activate=")) return false;
    const token = decodeURIComponent(rawHash.slice("#activate=".length).trim());
    if (!token || !window.CMSS || !window.CMSS.sync || typeof window.CMSS.sync.verifyApprovalPassToken !== "function") {
      return false;
    }
    const pass = window.CMSS.sync.verifyApprovalPassToken(token);
    if (!pass) {
      if (typeof showToast === "function") showToast("Aktivasiya linki etibarsızdır və ya zədələnib.", "error");
      return false;
    }

    const data = getClubData();
    data.applications = Array.isArray(data.applications) ? data.applications : [];
    data.members = Array.isArray(data.members) ? data.members : [];
    data.approvedAppIds = Array.isArray(data.approvedAppIds) ? data.approvedAppIds : [];
    data.approvedUsers = Array.isArray(data.approvedUsers) ? data.approvedUsers : [];
    data.pendingOverrideIds = Array.isArray(data.pendingOverrideIds) ? data.pendingOverrideIds : [];
    data.rejectedAppIds = Array.isArray(data.rejectedAppIds) ? data.rejectedAppIds : [];

    const normU = (pass.u || "").toLowerCase().replace(/^@/, "").trim();
    const normE = (pass.e || "").toLowerCase().trim();

    let matchedApp = data.applications.find(a => a && (
      (pass.aid && a.id === pass.aid) ||
      (normU && a.username && a.username.toLowerCase().replace(/^@/, "").trim() === normU) ||
      (normE && a.email && a.email.toLowerCase().trim() === normE)
    ));
    if (matchedApp) {
      matchedApp.status = "Təsdiqləndi";
      matchedApp.approvedAt = pass.at || new Date().toISOString().slice(0, 10);
      matchedApp.approvedBy = "Süleyman Hacızadə (Təsisçi və Sistem İdarəçisi)";
    } else if (normU || normE) {
      matchedApp = {
        id: pass.aid || ("app-" + Date.now()),
        memberId: pass.mid || ("mem-" + Date.now()),
        fullName: pass.fn || normU,
        username: normU,
        email: normE,
        status: "Təsdiqləndi",
        approvedAt: pass.at || new Date().toISOString().slice(0, 10),
        approvedBy: "Süleyman Hacızadə (Təsisçi və Sistem İdarəçisi)",
        dateApplied: pass.at || new Date().toISOString().slice(0, 10)
      };
      data.applications.unshift(matchedApp);
    }

    let matchedMem = data.members.find(m => m && (
      (pass.mid && m.id === pass.mid) ||
      (normU && m.username && m.username.toLowerCase().replace(/^@/, "").trim() === normU) ||
      (normE && m.email && m.email.toLowerCase().trim() === normE)
    ));
    if (matchedMem) {
      matchedMem.status = "Aktiv";
    } else if (matchedApp) {
      matchedMem = {
        id: matchedApp.memberId || pass.mid || ("mem-" + Date.now()),
        fullName: matchedApp.fullName || pass.fn || normU,
        username: matchedApp.username || normU,
        email: matchedApp.email || normE,
        phone: matchedApp.phone || "",
        password: matchedApp.password || "",
        role: "Klub Üzvü",
        faculty: matchedApp.faculty || "",
        major: matchedApp.major || "",
        course: matchedApp.course || "",
        status: "Aktiv",
        customTasks: [],
        notes: []
      };
      data.members.unshift(matchedMem);
    }

    if (pass.aid && !data.approvedAppIds.includes(pass.aid)) data.approvedAppIds.push(pass.aid);
    if (normU && !data.approvedUsers.includes(normU)) data.approvedUsers.push(normU);
    data.pendingOverrideIds = data.pendingOverrideIds.filter(x => x !== pass.aid && x !== normU);
    data.rejectedAppIds = data.rejectedAppIds.filter(x => x !== pass.aid && x !== normU);

    saveClubData(data);
    try {
      localStorage.setItem("carboxmol_approved_app_ids", JSON.stringify(data.approvedAppIds));
      localStorage.setItem("carboxmol_approved_users", JSON.stringify(data.approvedUsers));
      localStorage.setItem("carboxmol_pending_override_ids", JSON.stringify(data.pendingOverrideIds));
      localStorage.setItem("carboxmol_rejected_app_ids", JSON.stringify(data.rejectedAppIds));
    } catch (e) {}
    if (window.ClubDatabase) {
      if (matchedMem) window.ClubDatabase.provisionMember(matchedMem);
      if (matchedApp && typeof window.ClubDatabase.saveApplication === "function") window.ClubDatabase.saveApplication(matchedApp);
    }

    // URL hash-i təmizlə və login modalını login adı hazır aç
    try { history.replaceState(null, "", window.location.pathname + "#members-portal"); } catch (e) { window.location.hash = "members-portal"; }
    if (typeof openMemberLoginModal === "function") {
      openMemberLoginModal();
      const uEl = document.getElementById("memberLoginUsername");
      if (uEl && (pass.u || pass.e)) uEl.value = pass.u || pass.e;
    }
    if (typeof showToast === "function") {
      showToast(`Hörmətli ${pass.fn || normU}, Rəsmi qeydiyyat təsdiqiniz cihazınızda aktivləşdirildi! İndi şifrənizlə rahat daxil ola bilərsiniz.`, "success");
    }
    return true;
  } catch (e) {
    return false;
  }
}
window.consumeSignedApprovalPassFromHash = consumeSignedApprovalPassFromHash;
if (typeof window !== "undefined") {
  window.addEventListener("hashchange", consumeSignedApprovalPassFromHash);
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => setTimeout(consumeSignedApprovalPassFromHash, 150));
  } else {
    setTimeout(consumeSignedApprovalPassFromHash, 150);
  }
}
if (typeof window !== "undefined") {
  window.flushPendingCloudOutbox = flushPendingCloudOutbox;
  window.addEventListener("online", () => setTimeout(flushPendingCloudOutbox, 1200));
  setTimeout(flushPendingCloudOutbox, 3500);
}

async function handleMemberLogin(e) {
  if (e) e.preventDefault();
  if (typeof guardSinglePortalSession === "function" && !guardSinglePortalSession("member")) return;

  const submittedForm = e && e.target && typeof e.target.querySelector === "function" ? e.target : null;
  const formUserInput = submittedForm ? submittedForm.querySelector('input[type="text"], input[id*="Username"]') : null;
  const formPassInput = submittedForm ? submittedForm.querySelector('input[type="password"], input[id*="Password"]') : null;

  const userInput = document.getElementById("memberLoginUsername");
  const passInput = document.getElementById("memberLoginPassword");
  const gwUserInput = document.getElementById("memberLoginUsernameGateway");
  const gwPassInput = document.getElementById("memberLoginPasswordGateway");

  let rawUser = ((formUserInput && formUserInput.value) || (userInput && userInput.value) || (gwUserInput && gwUserInput.value) || "").trim();
  let rawPass = ((formPassInput && formPassInput.value) || (passInput && passInput.value) || (gwPassInput && gwPassInput.value) || "").trim();

  const username = rawUser.toLowerCase().replace(/^@/, "");
  const password = rawPass;

  if (!username || !password) {
    showToast("İstifadəçi adı və şifrənizi daxil edin.", "warning");
    return;
  }

  // Təhlükəsizlik və Anti-Brute-Force Dərəcə Məhdudlaşdırılması (Rate Limiting)
  if (window.ClubSecurity) {
    const rateCheck = window.ClubSecurity.checkRateLimit("member_login", {
      maxAttempts: 5,
      windowMs: 60000,
      lockoutMs: 60000
    });
    if (!rateCheck.allowed) {
      showToast(rateCheck.reason, "error");
      return;
    }
  }

  const data = getClubData();
  data.members = data.members || [];
  data.teachers = data.teachers || [];
  data.teacherApplications = data.teacherApplications || [];

  const cleanUser = username.toLowerCase().trim().replace(/^@/, "");
  const normalized = cleanUser
    .replace(/[\s_.-]/g, "")
    .replace(/ü/g, "u")
    .replace(/ə/g, "e")
    .replace(/ı/g, "i")
    .replace(/ç/g, "c")
    .replace(/ş/g, "s")
    .replace(/ğ/g, "g");

  const matchTeacher = (t) => {
    if (!t) return false;
    const tUser = (t.username || "").toLowerCase().replace(/^@/, "").trim();
    const tNormUser = tUser.replace(/[\s_.-]/g, "").replace(/ü/g, "u").replace(/ə/g, "e").replace(/ı/g, "i").replace(/ç/g, "c").replace(/ş/g, "s").replace(/ğ/g, "g");
    const tEmail = (t.email || "").toLowerCase().trim();
    const tName = (t.fullName || "").toLowerCase().trim();
    const tNormName = tName.replace(/[\s_.-]/g, "").replace(/ü/g, "u").replace(/ə/g, "e").replace(/ı/g, "i").replace(/ç/g, "c").replace(/ş/g, "s").replace(/ğ/g, "g");
    const tPhone = (t.phone || "").replace(/[\s\-\(\)\+]/g, "");
    const inPhone = cleanUser.replace(/[\s\-\(\)\+]/g, "");

    return (tUser && tUser === cleanUser) ||
           (tNormUser && tNormUser === normalized) ||
           (tEmail && tEmail === cleanUser) ||
           (tName && tName === cleanUser) ||
           (tNormName && tNormName === normalized) ||
           (inPhone.length >= 7 && tPhone && tPhone === inPhone);
  };

  // QEYD: Üzv girişində əvvəlcə Tələbə/Üzv bazası (members & applications) yoxlanılır;
  // yalnız üzv kimi tapılmadıqda müəllim bazasına fallback edilir ki, heç bir tələbə səhvən müəllim mesajı almasın!

  // Axtarış: username (@, nöqtə, tire, boşluq, altxətt və Azərbaycan hərfləri toleransı ilə), email və ya telefon nömrəsi üzrə
  const normalizeLoginSlug = (s) => String(s || "").toLowerCase().replace(/^@/, "").replace(/[\s_.-]/g, "")
    .replace(/ü/g, "u").replace(/ə/g, "e").replace(/ı/g, "i").replace(/ç/g, "c").replace(/ş/g, "s").replace(/ğ/g, "g").replace(/ö/g, "o");
  const cleanInputUser = normalizeLoginSlug(username);
  const inputPhoneKey = _normalizePhoneKey(username);
  const rawInputDigits = username.replace(/[\s\-\(\)\+]/g, "");

  const matchesIdentifier = (item) => {
    if (!item) return false;
    const u = (item.username || "").toLowerCase().replace(/^@/, "").trim();
    const eMail = (item.email || "").toLowerCase().trim();
    const pDigits = (item.phone || "").replace(/[\s\-\(\)\+]/g, "");
    const pKey = _normalizePhoneKey(item.phone);
    return (
      (u && u === username) ||
      (u && normalizeLoginSlug(u) === cleanInputUser) ||
      (eMail && eMail === username) ||
      (pDigits && rawInputDigits.length >= 7 && pDigits === rawInputDigits) ||
      (pKey && inputPhoneKey && pKey === inputPhoneKey)
    );
  };

  const findBestRecord = (list, preferredStatus) => {
    const matches = (list || []).filter(matchesIdentifier);
    if (matches.length === 0) return null;
    return matches.find(x => x.status === preferredStatus) || matches[0];
  };

  let didCloudSync = false;
  const runCloudSyncOnce = async () => {
    if (didCloudSync) return;
    didCloudSync = true;
    await syncCloudApprovals(username, { timeoutMs: 6500, fastAuthOnly: true, forceRegistry: true, forceNtfy: true }).catch(() => {});
    const freshData = getClubData();
    data.members = freshData.members || [];
    data.applications = freshData.applications || [];
    data.approvedAppIds = freshData.approvedAppIds || [];
    data.approvedUsers = freshData.approvedUsers || [];
    data.rejectedAppIds = freshData.rejectedAppIds || [];
  };

  let member = findBestRecord(data.members, "Aktiv");

  // Əgər LocalStorage-da tapılmadısa, IndexedDB persistent bazadan bərpa cəhdi
  if (!member && window.ClubDatabase) {
    member = await window.ClubDatabase.getMember(username);
    if (member && !String(member.id || "").startsWith("app-")) {
      const exists = data.members.some(m => m.id === member.id || m.username === member.username);
      if (!exists) {
        data.members.unshift(member);
        saveClubData(data);
      }
    } else if (member && String(member.id || "").startsWith("app-")) {
      member = null;
    }
  }

  // Əgər aktiv üzv kimi tapılmadısa, müraciətlər siyahısından (applications) yoxla
  if (!member) {
    let app = findBestRecord(data.applications, "Təsdiqləndi");

    // Əgər lokalda Gözləyir statusundadırsa və ya tapılmadısa, Sədrin yeni təsdiqini buluddan canlı yoxla
    if (!app || app.status === "Gözləyir") {
      await runCloudSyncOnce();
      member = findBestRecord(data.members, "Aktiv");
      app = findBestRecord(data.applications, "Təsdiqləndi");
    }

    if (!member && app) {
      let appPassOk = window.CMSSCryptoVault
        ? await window.CMSSCryptoVault.verifyRecordPassword(password, app)
        : (app.password === password);
      if (!appPassOk) {
        await runCloudSyncOnce();
        app = findBestRecord(data.applications, "Təsdiqləndi") || app;
        appPassOk = window.CMSSCryptoVault
          ? await window.CMSSCryptoVault.verifyRecordPassword(password, app)
          : (app.password === password);
      }
      if (!appPassOk) {
        if (window.ClubSecurity) {
          window.ClubSecurity.recordAttempt("member_login", false);
          window.ClubSecurity.log("LOGIN_FAIL_WRONG_PASSWORD", { username }, "WARNING");
        }
        showToast("Giriş şifrəsi yanlışdır!", "error");
        return;
      }
      if (app.status === "Rədd edildi" || (data.rejectedAppIds && data.rejectedAppIds.includes(app.id))) {
        showToast(`Hörmətli ${app.fullName}, müraciətiniz təsdiqlənməyib. Ətraflı məlumat üçün Koordinatorlar Şurası ilə əlaqə saxlayın.`, "error");
        return;
      }
      // YALNIZ Koordinatorlar Şurası / Admin tərəfindən təsdiqlənmiş üzvlər daxil ola bilər
      if (app.status !== "Təsdiqləndi" && app.status !== "Qəbul Edildi") {
        const cloudRL = window._lastCloudSyncStatus && window._lastCloudSyncStatus.rateLimited;
        if (cloudRL) {
          showToast(`Hörmətli ${app.fullName}, bulud yoxlama kanalı müvəqqəti yüklənib (HTTP 429). Zəhmət olmasa səhifəni yeniləyib bir neçə saniyə sonra yenidən cəhd edin.`, "warning");
        } else {
          showToast(`Hörmətli ${app.fullName}, qeydiyyatınız qəbul edilib və hazırda Koordinatorlar Şurasının / Sistem İdarəçisinin təsdiqini gözləyir.`, "warning");
        }
        return;
      }

      member = {
        id: app.memberId || ("mem-" + Date.now()),
        fullName: app.fullName,
        username: app.username || (app.email ? app.email.split("@")[0] : "user"),
        email: app.email,
        phone: app.phone || "",
        photo: app.photo || "",
        password: "",
        authSalt: app.authSalt || "",
        authHash: app.authHash || "",
        loginHash: app.loginHash || "",
        encVault: app.encVault || null,
        role: "Klub Üzvü",
        faculty: app.faculty,
        major: app.major,
        course: app.course,
        joinDate: new Date().toLocaleDateString('az-AZ'),
        registeredAt: app.dateApplied || new Date().toISOString().slice(0, 10),
        status: "Aktiv",
        skills: app.tools || ["Python", "Bioinformatika"],
        customTasks: [],
        notes: []
      };
      data.members.unshift(member);
      saveClubData(data);
      if (window.ClubDatabase) window.ClubDatabase.provisionMember(member);
    }
  }

  if (!member) {
    // Əgər üzv kimi tapılmadısa, müəllim və mentor bazasından dəqiq uyğunluqla yoxla
    const teacherFallback = (data.teachers || []).find(matchTeacher) || (data.teacherApplications || []).find(matchTeacher);

    if (teacherFallback) {
      const tfPassOk = window.CMSSCryptoVault
        ? await window.CMSSCryptoVault.verifyRecordPassword(password, teacherFallback)
        : (teacherFallback.password === password);
      if (!tfPassOk) {
        if (window.ClubSecurity) {
          window.ClubSecurity.recordAttempt("member_login", false);
          window.ClubSecurity.log("LOGIN_FAIL_WRONG_PASSWORD", { username }, "WARNING");
        }
        showToast("Müəllim hesabı aşkarlandı, lakin şifrə yanlışdır!", "error");
        return;
      }
      if (teacherFallback.status === "Gözləyir") {
        showToast(`Hörmətli ${teacherFallback.fullName}, müəllim qeydiyyatınız hələ Koordinatorlar Şurasının / Admin təsdiqini gözləyir.`, "warning");
        return;
      }
      // Avtomatik Müəllim Panelinə daxil et və yönləndir
      localStorage.setItem("wcu_active_teacher_id", teacherFallback.id || teacherFallback.teacherId || "teacher-sefanya");
      if (window.ClubSecurity && typeof window.ClubSecurity.createSessionToken === "function") {
        window.ClubSecurity.createSessionToken("teacher", teacherFallback.id || teacherFallback.teacherId || "teacher-sefanya");
      }
      if (typeof closeMemberLoginModal === "function") closeMemberLoginModal();
      showToast(`Xoş gəldiniz, ${teacherFallback.fullName}! Akademik Mentor Panelinə daxil oldunuz.`, "success");
      navigateTo("teacher-portal");
      return;
    }

    if (window.ClubSecurity) {
      window.ClubSecurity.recordAttempt("member_login", false);
      window.ClubSecurity.log("LOGIN_FAIL_USER_NOT_FOUND", { username }, "WARNING");
    }
    showToast("Bu istifadəçi adı ilə qeydiyyatdan keçmiş üzv və ya müəllim tapılmadı. Zəhmət olmasa qeydiyyat formasından müraciət edin.", "error");
    return;
  }

  // Şifrəli həş yoxlanışı (PBKDF2 / salted SHA-256)
  let memPassOk = window.CMSSCryptoVault
    ? await window.CMSSCryptoVault.verifyRecordPassword(password, member)
    : (member.password === password);
  if (!memPassOk) {
    await runCloudSyncOnce();
    const refreshed = findBestRecord(data.members, "Aktiv");
    if (refreshed) member = refreshed;
    memPassOk = window.CMSSCryptoVault
      ? await window.CMSSCryptoVault.verifyRecordPassword(password, member)
      : (member.password === password);
  }

  if (!memPassOk) {
    if (window.ClubSecurity) {
      window.ClubSecurity.recordAttempt("member_login", false);
      window.ClubSecurity.log("LOGIN_FAIL_WRONG_PASSWORD", { username }, "WARNING");
    }
    showToast("Giriş şifrəsi yanlışdır!", "error");
    return;
  }

  if (member.status === "Rədd edildi" || (data.rejectedAppIds && data.rejectedAppIds.includes(member.id))) {
    showToast(`Hörmətli ${member.fullName}, müraciətiniz təsdiqlənməyib. Ətraflı məlumat üçün klub rəhbərliyi ilə əlaqə saxlayın.`, "error");
    return;
  }

  // Əgər lokalda "Gözləyir" statusundadırsa, Sədrin yeni təsdiqini buluddan canlı yoxla — avtomatik təsdiq ETMƏ!
  if (member.status === "Gözləyir") {
    await runCloudSyncOnce();
    const refreshedMem = findBestRecord(data.members, "Aktiv");
    if (refreshedMem) member = refreshedMem;
    const matchedApp = findBestRecord(data.applications, "Təsdiqləndi");
    if (member.status === "Gözləyir" && matchedApp && (matchedApp.status === "Təsdiqləndi" || matchedApp.status === "Qəbul Edildi")) {
      member.status = "Aktiv";
      saveClubData(data);
    }
    if (member.status === "Gözləyir") {
      const cloudRL = window._lastCloudSyncStatus && window._lastCloudSyncStatus.rateLimited;
      if (cloudRL) {
        showToast(`Hörmətli ${member.fullName}, bulud yoxlama kanalı müvəqqəti yüklənib (HTTP 429). Zəhmət olmasa səhifəni yeniləyib bir neçə saniyə sonra yenidən cəhd edin və ya Sistem İdarəçisindən Ani Giriş Linkini istəyin.`, "warning");
      } else {
        showToast(`Hörmətli ${member.fullName}, qeydiyyatınız qəbul edilib və hazırda Koordinatorlar Şurası və Sistem İdarəçisinin təsdiqini gözləyir. Təsdiqdən sonra panelə rahat daxil ola bilərsiniz.`, "warning");
      }
      return;
    }
  }

  // Uğurlu giriş - Brute force sayğacını sıfırla və bazanı təmin et
  // Əgər istifadəçinin üzv profilində rolu Müəllim / Akademik Mentor kimi qeyd edilibsə, onu Müəllim Panelinə yönləndir
  if (member.role === "Akademik Mentor / Müəllim" || (member.role && (member.role.includes("Müəllim") || member.role.includes("Mentor")))) {
    if (window.ClubSecurity) {
      window.ClubSecurity.recordAttempt("member_login", true);
      if (typeof window.ClubSecurity.createSessionToken === "function") {
        window.ClubSecurity.createSessionToken("teacher", member.id);
      }
      window.ClubSecurity.log("TEACHER_LOGIN_SUCCESS", { username, teacherId: member.id }, "INFO");
    }
    localStorage.setItem("wcu_active_teacher_id", member.id);
    closeMemberLoginModal();
    updateAuthUI();
    showToast(`Xoş gəldiniz, ${member.fullName}! Akademik Mentor Panelinə daxil oldunuz.`, "success");
    navigateTo("teacher-portal");
    return;
  }

  if (window.ClubSecurity) {
    window.ClubSecurity.recordAttempt("member_login", true);
    if (typeof window.ClubSecurity.createSessionToken === "function") {
      window.ClubSecurity.createSessionToken("member", member.id);
    }
    window.ClubSecurity.log("LOGIN_SUCCESS", { username, memberId: member.id }, "INFO");
  }

  // Tələbənin daimi yaddaşda itməməsi üçün aktiv üzv kimi saxla
  localStorage.setItem("wcu_active_member_id", member.id);
  localStorage.setItem("wcu_active_member", JSON.stringify(member));

  // IndexedDB daimi verilənlər bazasını avtomatik təmin et və yenilə
  if (window.ClubDatabase) {
    window.ClubDatabase.provisionMember(member);
  }

  closeMemberLoginModal();
  updateAuthUI();
  showToast(`Xoş gəldiniz, ${member.fullName}! Üzv paneliniz aktivləşdirildi.`, "success");
  navigateTo("members-portal");
}
window.handleMemberLogin = handleMemberLogin;

function logoutMember() {
  localStorage.removeItem("wcu_active_member_id");
  localStorage.removeItem("wcu_active_member");
  if (window.ClubSecurity && typeof window.ClubSecurity.clearSession === "function") {
    window.ClubSecurity.clearSession("member");
  }
  if (window.ClubSecurity && typeof window.ClubSecurity.log === "function") {
    window.ClubSecurity.log("MEMBER_LOGOUT", {}, "INFO");
  }
  updateAuthUI();
  showToast("Üzv hesabından çıxış edildi.", "info");
  navigateTo("members-portal");
}
window.logoutMember = logoutMember;

// ==========================================
// 2B. MÜƏLLİM / MENTOR GİRİŞ SİSTEMİ
// ==========================================

function getActiveTeacher() {
  const id = localStorage.getItem("wcu_active_teacher_id");
  if (!id) return null;
  if (window.ClubSecurity && typeof window.ClubSecurity.verifySessionToken === "function") {
    const verified = window.ClubSecurity.verifySessionToken("teacher");
    if (!verified) {
      localStorage.removeItem("wcu_active_teacher_id");
      return null;
    }
  }
  const data = typeof getClubData === "function" ? getClubData() : null;
  if (!data || !Array.isArray(data.teachers)) return null;
  return data.teachers.find(t => t.id === id || t.username === id) || null;
}
window.getActiveTeacher = getActiveTeacher;

function isTeacherLoggedIn() {
  const t = getActiveTeacher();
  return !!(t && (t.status === "Aktiv" || t.status === "Təsdiqləndi"));
}
window.isTeacherLoggedIn = isTeacherLoggedIn;

function openTeacherLoginModal() {
  if (typeof guardSinglePortalSession === "function" && !guardSinglePortalSession("teacher")) return;
  const modal = document.getElementById("teacherLoginModal");
  if (window.CMSS && window.CMSS.loader) {
    window.CMSS.loader.prefetch("teacher");
  }
  if (modal) {
    const u = document.getElementById("teacherLoginUsername");
    const p = document.getElementById("teacherLoginPassword");
    if (u) u.value = "";
    if (p) p.value = "";
    modal.classList.remove("hidden");
    if (window.ClubSecurity) {
      window.ClubSecurity.registerFormRender("teacher_login_form");
    }
  }
}
window.openTeacherLoginModal = openTeacherLoginModal;

function closeTeacherLoginModal() {
  const modal = document.getElementById("teacherLoginModal");
  if (modal) modal.classList.add("hidden");
}
window.closeTeacherLoginModal = closeTeacherLoginModal;

async function handleTeacherLogin(e) {
  if (e) e.preventDefault();
  if (typeof guardSinglePortalSession === "function" && !guardSinglePortalSession("teacher")) return;

  const rawUser = (
    document.getElementById("teacherLoginUsername")?.value || 
    document.getElementById("teacherLoginUsernameGateway")?.value || 
    ""
  ).trim();
  const rawPass = (
    document.getElementById("teacherLoginPassword")?.value || 
    document.getElementById("teacherLoginPasswordGateway")?.value || 
    ""
  ).trim();
  const username = rawUser.toLowerCase().replace(/^@/, "");
  const password = rawPass;

  // Sync inputs across gateway and modal
  const u1 = document.getElementById("teacherLoginUsername");
  const u2 = document.getElementById("teacherLoginUsernameGateway");
  const p1 = document.getElementById("teacherLoginPassword");
  const p2 = document.getElementById("teacherLoginPasswordGateway");
  if (u1 && !u1.value) u1.value = rawUser;
  if (u2 && !u2.value) u2.value = rawUser;
  if (p1 && !p1.value) p1.value = rawPass;
  if (p2 && !p2.value) p2.value = rawPass;

  if (!username || !password) {
    showToast("İstifadəçi adı və şifrənizi daxil edin.", "warning");
    return;
  }

  // Anti-Bot: Honeypot yoxlanışı
  if (window.ClubSecurity) {
    const honeypot = document.getElementById("teacherLoginHoneypot")?.value || "";
    const botCheck = window.ClubSecurity.verifyFormSubmission("teacher_login_form", honeypot);
    if (!botCheck.isHuman) {
      showToast(botCheck.reason, "error");
      return;
    }
  }

  // Anti-Brute-Force Rate Limiting
  if (window.ClubSecurity) {
    const rateCheck = window.ClubSecurity.checkRateLimit("teacher_login", {
      maxAttempts: 5,
      windowMs: 60000,
      lockoutMs: 120000
    });
    if (!rateCheck.allowed) {
      showToast(rateCheck.reason, "error");
      return;
    }
  }

  const data = getClubData();
  data.teachers = data.teachers || [];
  data.teacherApplications = data.teacherApplications || [];

  const cleanUser = username.toLowerCase().trim().replace(/^@/, "");
  const normalized = cleanUser
    .replace(/[\s_.-]/g, "")
    .replace(/ü/g, "u")
    .replace(/ə/g, "e")
    .replace(/ı/g, "i")
    .replace(/ç/g, "c")
    .replace(/ş/g, "s")
    .replace(/ğ/g, "g");

  const matchTeacher = (t) => {
    if (!t) return false;
    const tUser = (t.username || "").toLowerCase().replace(/^@/, "").trim();
    const tNormUser = tUser.replace(/[\s_.-]/g, "").replace(/ü/g, "u").replace(/ə/g, "e").replace(/ı/g, "i").replace(/ç/g, "c").replace(/ş/g, "s").replace(/ğ/g, "g");
    const tEmail = (t.email || "").toLowerCase().trim();
    const tName = (t.fullName || "").toLowerCase().trim();
    const tNormName = tName.replace(/[\s_.-]/g, "").replace(/ü/g, "u").replace(/ə/g, "e").replace(/ı/g, "i").replace(/ç/g, "c").replace(/ş/g, "s").replace(/ğ/g, "g");
    const tPhone = (t.phone || "").replace(/[\s\-\(\)\+]/g, "");
    const inPhone = cleanUser.replace(/[\s\-\(\)\+]/g, "");

    return (tUser && tUser === cleanUser) ||
           (tNormUser && tNormUser === normalized) ||
           (tEmail && tEmail === cleanUser) ||
           (tName && tName === cleanUser) ||
           (tNormName && tNormName === normalized) ||
           (inPhone.length >= 7 && tPhone && tPhone === inPhone);
  };

  let teacher = data.teachers.find(matchTeacher);

  // Əgər teachers-dən tapılmadısa, teacherApplications-dən yoxla
  if (!teacher) {
    const app = data.teacherApplications.find(matchTeacher);
    if (app) {
      const appPassOk = window.CMSSCryptoVault
        ? await window.CMSSCryptoVault.verifyRecordPassword(password, app)
        : (app.password === password);
      if (!appPassOk) {
        if (window.ClubSecurity) {
          window.ClubSecurity.recordAttempt("teacher_login", false);
          window.ClubSecurity.log("TEACHER_LOGIN_FAIL_WRONG_PASSWORD", { username }, "WARNING");
        }
        showToast("Giriş şifrəsi yanlışdır!", "error");
        return;
      }
      if (app.status === "Gözləyir") {
        showToast(`Hörmətli ${app.fullName}, müəllim qeydiyyat müraciətiniz qəbul edilib və hazırda Koordinatorlar Şurasının / Admin təsdiqini gözləyir.`, "warning");
        return;
      }
      if (app.status === "Rədd edildi") {
        showToast(`Hörmətli ${app.fullName}, müraciətiniz cəmiyyət rəhbərliyi tərəfindən təsdiqlənməyib.`, "error");
        return;
      }
      // Find the matching teacher object or synthesize from app
      teacher = data.teachers.find(t => t.id === app.teacherId || matchTeacher(t)) || {
        ...app,
        id: app.teacherId || "teacher-sefanya",
        status: "Aktiv"
      };
    }
  }

  if (!teacher) {
    const matchStudentAccount = (m) => {
      if (!m) return false;
      const mUser = (m.username || "").toLowerCase().replace(/^@/, "").trim();
      const mNorm = mUser.replace(/[\s_.-]/g, "").replace(/ü/g, "u").replace(/ə/g, "e").replace(/ı/g, "i").replace(/ç/g, "c").replace(/ş/g, "s").replace(/ğ/g, "g");
      const mEmail = (m.email || "").toLowerCase().trim();
      const mName = (m.fullName || "").toLowerCase().trim();
      const mNormName = mName.replace(/[\s_.-]/g, "").replace(/ü/g, "u").replace(/ə/g, "e").replace(/ı/g, "i").replace(/ç/g, "c").replace(/ş/g, "s").replace(/ğ/g, "g");
      return (mUser && mUser === cleanUser) || (mNorm && mNorm === normalized) || (mEmail && mEmail === cleanUser) || (mName && mName === cleanUser) || (mNormName && mNormName === normalized);
    };
    const memberMatch = (data.members || []).find(matchStudentAccount) || (data.applications || []).find(matchStudentAccount);

    if (memberMatch) {
      showToast(`Hörmətli ${memberMatch.fullName}, siz Tələbə/Klub Üzvü olaraq qeydiyyatdan keçmisiniz (Müəllim deyilsiniz). Zəhmət olmasa "Tələbə Üzv Girişi" bölməsindən daxil olun.`, "info");
      return;
    }
  }

  if (!teacher) {
    if (window.ClubSecurity) {
      window.ClubSecurity.recordAttempt("teacher_login", false);
      window.ClubSecurity.log("TEACHER_LOGIN_FAIL_NOT_FOUND", { username }, "WARNING");
    }
    showToast("Bu istifadəçi adı ilə qeydiyyatdan keçmiş müəllim/mentor tapılmadı.", "error");
    return;
  }

  const teacherPassOk = window.CMSSCryptoVault
    ? await window.CMSSCryptoVault.verifyRecordPassword(password, teacher)
    : (teacher.password === password);
  if (!teacherPassOk) {
    if (window.ClubSecurity) {
      window.ClubSecurity.recordAttempt("teacher_login", false);
      window.ClubSecurity.log("TEACHER_LOGIN_FAIL_WRONG_PASSWORD", { username }, "WARNING");
    }
    showToast("Giriş şifrəsi yanlışdır!", "error");
    return;
  }

  if (teacher.status === "Gözləyir") {
    showToast(`Hörmətli ${teacher.fullName}, hesabınız hələ Koordinatorlar Şurası / Admin tərəfindən təsdiqlənməyib. Təsdiq gözlənilir.`, "warning");
    return;
  }

  if (teacher.status === "Rədd edildi") {
    showToast(`Hörmətli ${teacher.fullName}, hesabınız klub rəhbərliyi tərəfindən deaktiv edilmişdir.`, "error");
    return;
  }

  // Uğurlu giriş
  if (window.ClubSecurity) {
    window.ClubSecurity.recordAttempt("teacher_login", true);
    if (typeof window.ClubSecurity.createSessionToken === "function") {
      window.ClubSecurity.createSessionToken("teacher", teacher.id);
    }
    window.ClubSecurity.log("TEACHER_LOGIN_SUCCESS", { username, teacherId: teacher.id }, "INFO");
  }

  localStorage.setItem("wcu_active_teacher_id", teacher.id);
  closeTeacherLoginModal();
  updateAuthUI();
  showToast(`Xoş gəldiniz, ${teacher.fullName}! Müəllim Paneliniz aktivləşdirildi.`, "success");
  navigateTo("teacher-portal");
}
window.handleTeacherLogin = handleTeacherLogin;

function logoutTeacher() {
  localStorage.removeItem("wcu_active_teacher_id");
  if (window.ClubSecurity && typeof window.ClubSecurity.clearSession === "function") {
    window.ClubSecurity.clearSession("teacher");
  }
  if (window.ClubSecurity && typeof window.ClubSecurity.log === "function") {
    window.ClubSecurity.log("TEACHER_LOGOUT", {}, "INFO");
  }
  updateAuthUI();
  showToast("Müəllim hesabından çıxış edildi.", "info");
  navigateTo("home");
}
window.logoutTeacher = logoutTeacher;

// ==========================================
// 2C. KOORDİNATORLAR (MEDIA & ELM) GİRİŞ SİSTEMİ + TƏK-PANEL SESSİYA QORUMASI
// ==========================================

const DEFAULT_COORDINATOR_ROSTER = Object.freeze([
  {
    id: "coord-founder-suleiman",
    memberId: "admin-suleiman",
    username: "suleimanhajizadeh",
    email: "suleyman.hacizade1@gmail.com",
    fullName: "Süleyman Hacızadə",
    track: "operations",
    roleLabel: "Təsisçi (Yaradıcı), Koordinator və Sistem İdarəçisi",
    trackTitle: "Koordinatorlar Şurası Paneli",
    affiliation: "Qərbi Kaspi Universiteti (WCU) / ETN MBİ",
    isAdminAuth: true
  },
  {
    id: "coord-science-fatima",
    memberId: "mem-fatima-01",
    username: "fatimapirieva",
    email: "fatimapirieva700@gmail.com",
    fullName: "Fatimə Piriyeva",
    track: "science",
    roleLabel: "Elm və Tədris Koordinatoru",
    trackTitle: "Elm Koordinatoru Paneli",
    affiliation: "Xəzər Universiteti"
  },
  {
    id: "coord-media-mesume",
    memberId: "mem-fs-mesume2008",
    username: "mesume2008",
    email: "msmdumanli17@gmail.com",
    fullName: "Məsumə Dumanlı (Qahir)",
    track: "media",
    roleLabel: "Media və Kommunikasiya Koordinatoru",
    trackTitle: "Media Koordinatoru Paneli",
    affiliation: "Qərbi Kaspi Universiteti (WCU)"
  }
]);

function getCoordinatorRoster() {
  const data = typeof getClubData === "function" ? getClubData() : null;
  if (data && Array.isArray(data.coordinators) && data.coordinators.length > 0) {
    return data.coordinators.filter(c => c && c.status !== "Deaktiv" && c.status !== "Silindi");
  }
  return Array.from(DEFAULT_COORDINATOR_ROSTER);
}
window.getCoordinatorRoster = getCoordinatorRoster;
window.CMSS_COORDINATOR_ROSTER = DEFAULT_COORDINATOR_ROSTER;

function getActiveCoordinator() {
  const id = localStorage.getItem("cmss_active_coordinator_id");
  if (!id) return null;
  if (window.ClubSecurity && typeof window.ClubSecurity.verifySessionToken === "function") {
    const verified = window.ClubSecurity.verifySessionToken("coordinator");
    if (!verified) {
      localStorage.removeItem("cmss_active_coordinator_id");
      localStorage.removeItem("cmss_active_coordinator");
      return null;
    }
  }
  const roster = getCoordinatorRoster();
  const rosterEntry = roster.find(c => c.id === id || c.memberId === id || c.username === id);
  if (!rosterEntry) {
    localStorage.removeItem("cmss_active_coordinator_id");
    localStorage.removeItem("cmss_active_coordinator");
    return null;
  }
  const data = typeof getClubData === "function" ? getClubData() : null;
  const liveMember = data && Array.isArray(data.members)
    ? data.members.find(m => m && (m.id === rosterEntry.memberId || (m.username && m.username.toLowerCase().replace(/^@/, "").trim() === String(rosterEntry.username || "").toLowerCase())))
    : null;
  return Object.assign({}, rosterEntry, {
    photo: rosterEntry.photo || (liveMember && liveMember.photo) || (rosterEntry.isAdminAuth ? "assets/images/suleyman.jpg" : ""),
    email: (liveMember && liveMember.email) || rosterEntry.email,
    phone: (liveMember && liveMember.phone) || rosterEntry.phone || "",
    faculty: (liveMember && liveMember.faculty) || rosterEntry.affiliation,
    major: (liveMember && liveMember.major) || ""
  });
}
window.getActiveCoordinator = getActiveCoordinator;

function isCoordinatorLoggedIn() {
  return Boolean(getActiveCoordinator());
}
window.isCoordinatorLoggedIn = isCoordinatorLoggedIn;

function getActivePortalSession() {
  if (isAdminLoggedIn()) {
    return { role: "admin", label: "Admin Paneli", fullName: "Süleyman Hacızadə", sectionId: "president-portal", logoutFn: "logoutAdmin" };
  }
  const chair = getActiveChair();
  if (chair) {
    return { role: "chair", label: "Sədrlər Paneli", fullName: chair.fullName || chair.username || "Sədr", sectionId: "chairs-portal", logoutFn: "logoutChair" };
  }
  const coord = getActiveCoordinator();
  if (coord) {
    return { role: "coordinator", track: coord.track, label: coord.trackTitle || "Koordinatorlar Paneli", fullName: coord.fullName, sectionId: "coordinator-portal", logoutFn: "logoutCoordinator" };
  }
  if (isTeacherLoggedIn()) {
    const t = getActiveTeacher();
    return { role: "teacher", label: "Müəllim Paneli", fullName: (t && t.fullName) || "Müəllim", sectionId: "teacher-portal", logoutFn: "logoutTeacher" };
  }
  const m = getActiveMember();
  if (m) {
    return { role: "member", label: "Tələbə Üzv Kabineti", fullName: m.fullName || m.username || "Üzv", sectionId: "members-portal", logoutFn: "logoutMember" };
  }
  return null;
}
window.getActivePortalSession = getActivePortalSession;

function guardSinglePortalSession(targetRole) {
  const active = getActivePortalSession();
  const normTarget = targetRole === "president" ? "admin" : targetRole;
  if (!active || active.role === normTarget) return true;
  if (typeof showToast === "function") {
    showToast(`Siz hazırda "${active.label}" (${active.fullName}) panelində daxil olmusunuz. Başqa panelə keçmək üçün əvvəlcə cari paneldən "Çıxış" edin.`, "warning");
  }
  return false;
}
window.guardSinglePortalSession = guardSinglePortalSession;

function enforceSingleSessionOnBoot() {
  const activeRoles = [];
  if (isAdminLoggedIn()) activeRoles.push("admin");
  if (isChairLoggedIn()) activeRoles.push("chair");
  if (isCoordinatorLoggedIn()) activeRoles.push("coordinator");
  if (isTeacherLoggedIn()) activeRoles.push("teacher");
  if (isMemberLoggedIn()) activeRoles.push("member");
  if (activeRoles.length <= 1) return;

  const keepRole = activeRoles[0];
  activeRoles.slice(1).forEach((role) => {
    if (window.ClubSecurity && typeof window.ClubSecurity.clearSession === "function") {
      window.ClubSecurity.clearSession(role);
    }
  });
  console.log(`[AuthGuard] Tək-panel qaydası tətbiq edildi: yalnız "${keepRole}" sessiyası aktiv saxlanıldı.`);
}
window.enforceSingleSessionOnBoot = enforceSingleSessionOnBoot;

function logoutCurrentActiveSession() {
  const active = getActivePortalSession();
  if (!active) return;
  if (active.role === "admin" || active.role === "president") logoutAdmin();
  else if (active.role === "chair") logoutChair();
  else if (active.role === "coordinator") logoutCoordinator();
  else if (active.role === "teacher") logoutTeacher();
  else if (active.role === "member") logoutMember();
}
window.logoutCurrentActiveSession = logoutCurrentActiveSession;

let _selectedCoordinatorTrack = "science";

function selectCoordinatorLoginTrack(track) {
  _selectedCoordinatorTrack = (track === "media" || track === "operations") ? track : "science";
  const tabSci = document.getElementById("coordLoginTabScience");
  const tabMed = document.getElementById("coordLoginTabMedia");
  const tabOps = document.getElementById("coordLoginTabOps");
  const trackInput = document.getElementById("coordLoginTrackInput");
  const hintEl = document.getElementById("coordLoginTrackHint");

  if (trackInput) trackInput.value = _selectedCoordinatorTrack;
  const inactiveCls = "py-2 px-2 rounded-xl bg-slate-950 text-slate-400 hover:text-white border border-slate-800 font-bold text-[11px] flex items-center justify-center gap-1 transition";
  if (tabSci) {
    tabSci.className = _selectedCoordinatorTrack === "science"
      ? "py-2 px-2 rounded-xl bg-gradient-to-r from-teal-500 to-emerald-500 text-slate-950 font-extrabold text-[11px] flex items-center justify-center gap-1 shadow-md transition"
      : inactiveCls;
  }
  if (tabMed) {
    tabMed.className = _selectedCoordinatorTrack === "media"
      ? "py-2 px-2 rounded-xl bg-gradient-to-r from-purple-500 to-fuchsia-500 text-white font-extrabold text-[11px] flex items-center justify-center gap-1 shadow-md transition"
      : inactiveCls;
  }
  if (tabOps) {
    tabOps.className = _selectedCoordinatorTrack === "operations"
      ? "py-2 px-2 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-500 text-slate-950 font-extrabold text-[11px] flex items-center justify-center gap-1 shadow-md transition"
      : inactiveCls;
  }
  if (hintEl) {
    if (_selectedCoordinatorTrack === "media") {
      hintEl.innerHTML = `<i class="fa-solid fa-bullhorn text-purple-400 mr-1.5"></i> <strong>Media və Təşkilat Koordinatoru (Məsumə Dumanlı):</strong> Təlim, elan, media və kollektiv Koordinatorlar Şurası müzakirələri üçün şifrəli hesabınızla daxil olun.`;
    } else if (_selectedCoordinatorTrack === "operations") {
      hintEl.innerHTML = `<i class="fa-solid fa-diagram-project text-cyan-400 mr-1.5"></i> <strong>Təsisçi və Sistem Koordinatoru (Süleyman Hacızadə):</strong> Kollektiv Koordinatorlar Şurası müzakirə, səsvermə və əməliyyat paneli üçün giriş edin.`;
    } else {
      hintEl.innerHTML = `<i class="fa-solid fa-microscope text-teal-400 mr-1.5"></i> <strong>Elm və Tədris Koordinatoru (Fatimə Piriyeva):</strong> Elmi təlim, sillabus, seminar və kollektiv Koordinatorlar Şurası müzakirələri üçün şifrəli hesabınızla daxil olun.`;
    }
  }
}
window.selectCoordinatorLoginTrack = selectCoordinatorLoginTrack;

function openCoordinatorLoginModal(defaultTrack = "science") {
  const requestedTrack = defaultTrack === "media" ? "media" : "science";
  if (!guardSinglePortalSession("coordinator")) return;
  const activeCoord = getActiveCoordinator();
  if (activeCoord) {
    if (activeCoord.track === requestedTrack) {
      navigateTo("coordinator-portal");
      return;
    }
    showToast(`Siz hazırda "${activeCoord.trackTitle}" (${activeCoord.fullName}) panelində daxil olmusunuz. Digər koordinator panelinə keçmək üçün əvvəlcə cari paneldən "Çıxış" edin!`, "warning");
    return;
  }
  if (window.CMSS && window.CMSS.loader) {
    window.CMSS.loader.prefetch("coordinator-portal");
  }
  selectCoordinatorLoginTrack(requestedTrack);
  const modal = document.getElementById("coordinatorLoginModal");
  if (modal) {
    const u = document.getElementById("coordLoginUsername");
    const p = document.getElementById("coordLoginPassword");
    if (u) u.value = "";
    if (p) p.value = "";
    modal.classList.remove("hidden");
    if (window.ClubSecurity) {
      window.ClubSecurity.registerFormRender("coordinator_login_form");
    }
  }
}
window.openCoordinatorLoginModal = openCoordinatorLoginModal;

function closeCoordinatorLoginModal() {
  const modal = document.getElementById("coordinatorLoginModal");
  if (modal) modal.classList.add("hidden");
}
window.closeCoordinatorLoginModal = closeCoordinatorLoginModal;

async function handleCoordinatorLogin(e) {
  if (e) e.preventDefault();
  if (!guardSinglePortalSession("coordinator")) return;
  const alreadyCoord = getActiveCoordinator();
  if (alreadyCoord) {
    showToast(`Siz hazırda "${alreadyCoord.trackTitle}" (${alreadyCoord.fullName}) panelində daxil olmusunuz. Başqa hesabla giriş üçün əvvəlcə "Çıxış" edin!`, "warning");
    return;
  }

  const rawUser = (document.getElementById("coordLoginUsername")?.value || "").trim();
  const rawPass = (document.getElementById("coordLoginPassword")?.value || "").trim();
  const selectedTrack = (document.getElementById("coordLoginTrackInput")?.value || _selectedCoordinatorTrack || "science").trim();
  const cleanUser = rawUser.toLowerCase().replace(/^@/, "").trim();

  if (!cleanUser || !rawPass) {
    showToast("Zəhmət olmasa üzvlük istifadəçi adınızı və şifrənizi daxil edin.", "warning");
    return;
  }

  if (window.ClubSecurity) {
    const rateCheck = window.ClubSecurity.checkRateLimit("coordinator_login", {
      maxAttempts: 6,
      windowMs: 60000,
      lockoutMs: 120000
    });
    if (!rateCheck.allowed) {
      showToast(rateCheck.reason || "Həddən artıq uğursuz cəhd. Bir qədər sonra yenidən cəhd edin.", "error");
      return;
    }
  }

  // Canlı reyestrdən ən son şifrəli həşləri təmin et
  await hydrateOfficialRegistryFast({ force: false }).catch(() => false);
  let data = getClubData();
  let members = Array.isArray(data.members) ? data.members : [];
  const roster = getCoordinatorRoster();

  const rosterMatch = roster.find((c) => {
    const cu = String(c.username || "").toLowerCase().replace(/^@/, "").trim();
    const ce = String(c.email || "").toLowerCase().trim();
    const cn = String(c.fullName || "").toLowerCase().trim();
    return cleanUser === cu || cleanUser === ce || cleanUser === cn;
  });

  if (!rosterMatch) {
    if (window.ClubSecurity) window.ClubSecurity.recordAttempt("coordinator_login", false);
    showToast("Bu istifadəçi adı rəsmi Koordinatorlar Şurası siyahısında tapılmadı (hazırda 3 koordinator: Süleyman Hacızadə, Fatimə Piriyeva, Məsumə Dumanlı).", "error");
    return;
  }

  let coordPassOk = false;
  if (rosterMatch.isAdminAuth || String(rosterMatch.username || "").toLowerCase() === ADMIN_USERNAME) {
    const ph = await sha256Hex(rawPass);
    coordPassOk = (ph === ADMIN_PASS_SHA256);
  } else if (rosterMatch.authSalt && rosterMatch.authHash && window.CMSSCryptoVault) {
    coordPassOk = await window.CMSSCryptoVault.verifyRecordPassword(rawPass, rosterMatch);
  } else {
    const findCoordinatorMember = (list) => (list || []).find((m) =>
      m && (
        m.id === rosterMatch.memberId ||
        (m.username && m.username.toLowerCase().replace(/^@/, "").trim() === String(rosterMatch.username || "").toLowerCase()) ||
        (m.email && m.email.toLowerCase().trim() === String(rosterMatch.email || "").toLowerCase())
      )
    );
    let memberRec = findCoordinatorMember(members);
    coordPassOk = memberRec && window.CMSSCryptoVault
      ? await window.CMSSCryptoVault.verifyRecordPassword(rawPass, memberRec)
      : false;
    if (!coordPassOk) {
      await syncCloudApprovals(rosterMatch.username, { timeoutMs: 4500, fastAuthOnly: true, forceRegistry: true, forceNtfy: true }).catch(() => false);
      data = getClubData();
      members = Array.isArray(data.members) ? data.members : [];
      memberRec = findCoordinatorMember(members);
      coordPassOk = memberRec && window.CMSSCryptoVault
        ? await window.CMSSCryptoVault.verifyRecordPassword(rawPass, memberRec)
        : false;
    }
  }

  if (!coordPassOk) {
    if (window.ClubSecurity) {
      window.ClubSecurity.recordAttempt("coordinator_login", false);
      window.ClubSecurity.log("COORDINATOR_LOGIN_FAIL", { username: cleanUser, track: selectedTrack }, "WARNING");
    }
    showToast("Şifrə yanlışdır! Zəhmət olmasa şifrənizi düzgün daxil edin.", "error");
    return;
  }

  if (window.ClubSecurity) {
    window.ClubSecurity.recordAttempt("coordinator_login", true);
    if (typeof window.ClubSecurity.createSessionToken === "function") {
      window.ClubSecurity.createSessionToken("coordinator", rosterMatch.id);
    }
    window.ClubSecurity.log("COORDINATOR_LOGIN_SUCCESS", { id: rosterMatch.id, track: rosterMatch.track }, "INFO");
  }

  localStorage.setItem("cmss_active_coordinator_id", rosterMatch.id);
  localStorage.setItem("cmss_active_coordinator", JSON.stringify(rosterMatch));
  closeCoordinatorLoginModal();
  updateAuthUI();
  showToast(`Xoş gəldiniz, ${rosterMatch.fullName}! ${rosterMatch.trackTitle} aktivləşdirildi.`, "success");
  navigateTo("coordinator-portal");
}
window.handleCoordinatorLogin = handleCoordinatorLogin;

function logoutCoordinator() {
  localStorage.removeItem("cmss_active_coordinator_id");
  localStorage.removeItem("cmss_active_coordinator");
  if (window.ClubSecurity && typeof window.ClubSecurity.clearSession === "function") {
    window.ClubSecurity.clearSession("coordinator");
  }
  if (window.ClubSecurity && typeof window.ClubSecurity.log === "function") {
    window.ClubSecurity.log("COORDINATOR_LOGOUT", {}, "INFO");
  }
  updateAuthUI();
  showToast("Koordinator hesabından çıxış edildi.", "info");
  window.location.hash = "home";
  navigateTo("home");
}
window.logoutCoordinator = logoutCoordinator;

function openTeacherRegisterModal() {
  const modal = document.getElementById("teacherRegisterModal");
  if (modal) {
    const f = document.getElementById("teacherRegisterForm");
    if (f) f.reset();
    modal.classList.remove("hidden");
    if (window.ClubSecurity) {
      window.ClubSecurity.registerFormRender("teacher_reg_form");
    }
  }
}
window.openTeacherRegisterModal = openTeacherRegisterModal;

function closeTeacherRegisterModal() {
  const modal = document.getElementById("teacherRegisterModal");
  if (modal) modal.classList.add("hidden");
}
window.closeTeacherRegisterModal = closeTeacherRegisterModal;

async function handleTeacherRegistration(e) {
  if (e) e.preventDefault();

  const form = document.getElementById("teacherRegisterForm");
  const submitBtn = document.getElementById("tRegSubmitBtn") || (form ? form.querySelector("button[type='submit']") : null);
  const originalBtnText = submitBtn ? submitBtn.innerHTML : "";

  const fullName = (document.getElementById("tRegFullName")?.value || "").trim();
  const title = (document.getElementById("tRegTitle")?.value || "").trim();
  let university = (document.getElementById("tRegUniversity")?.value || "").trim();
  if (university === "Digər" || !university) {
    const customUni = (document.getElementById("tRegUniversityCustom")?.value || "").trim();
    if (customUni) university = customUni;
  }
  if (!university) university = "Qərbi Kaspi Universiteti (WCU)";
  const department = (document.getElementById("tRegDepartment")?.value || "").trim();
  const email = (document.getElementById("tRegEmail")?.value || "").trim().toLowerCase();
  const phone = (document.getElementById("tRegPhone")?.value || "").trim();
  const specialties = (document.getElementById("tRegSpecialties")?.value || "").trim();
  const orcid = (document.getElementById("tRegOrcid")?.value || "").trim();
  const bio = (document.getElementById("tRegBio")?.value || "").trim();
  const rawUsername = (document.getElementById("tRegUsername")?.value || "").trim().toLowerCase();
  const password = (document.getElementById("tRegPassword")?.value || "").trim();

  if (!fullName || !email || !department || !specialties || !rawUsername || !password) {
    showToast("Zəhmət olmasa tələb olunan bütün əsas xanaları (ad, universitet, ixtisas/sahə, e-poçt, login, şifrə) doldurun.", "warning");
    return;
  }

  // Anti-Bot: Honeypot & Dwell-Time yoxlanışı
  if (window.ClubSecurity) {
    const honeypot = document.getElementById("tRegHoneypot")?.value || "";
    const botCheck = window.ClubSecurity.verifyFormSubmission("teacher_reg_form", honeypot);
    if (!botCheck.isHuman) {
      showToast(botCheck.reason, "error");
      return;
    }
  }

  // Anti-Brute-Force Rate Limiting
  if (window.ClubSecurity) {
    const rateCheck = window.ClubSecurity.checkRateLimit("teacher_reg", {
      maxAttempts: 3,
      windowMs: 60000,
      lockoutMs: 180000
    });
    if (!rateCheck.allowed) {
      showToast(rateCheck.reason, "error");
      return;
    }
  }

  const cleanUsername = window.ClubSecurity && window.ClubSecurity.sanitizeUsername
    ? window.ClubSecurity.sanitizeUsername(rawUsername)
    : rawUsername.replace(/^@/, "").replace(/[^a-z0-9_.-]/g, "");

  if (cleanUsername.length < 3) {
    showToast("İstifadəçi adı ən azı 3 simvol olmalıdır.", "warning");
    return;
  }
  if (password.length < 4) {
    showToast("Şifrə ən azı 4 simvol olmalıdır.", "warning");
    return;
  }

  const data = getClubData();
  data.teachers = data.teachers || [];
  data.teacherApplications = data.teacherApplications || [];

  const isUserTaken = data.teachers.some(t => (t.username || "").toLowerCase() === cleanUsername) ||
    data.teacherApplications.some(a => (a.username || "").toLowerCase() === cleanUsername);
  if (isUserTaken) {
    showToast(`"@${cleanUsername}" istifadəçi adı artıq qeydiyyatdadır. Zəhmət olmasa başqa login seçin.`, "warning");
    return;
  }

  const isEmailTaken = data.teachers.some(t => (t.email || "").toLowerCase() === email) ||
    data.teacherApplications.some(a => (a.email || "").toLowerCase() === email);
  if (isEmailTaken) {
    showToast(`Bu e-poçt ünvanı ilə artıq müəllim qeydiyyatı mövcuddur.`, "warning");
    return;
  }

  const sanitizedFullName = window.ClubSecurity ? window.ClubSecurity.sanitizeText(fullName) : fullName;
  const sanitizedTitle = window.ClubSecurity ? window.ClubSecurity.sanitizeText(title) : title;
  const sanitizedBio = window.ClubSecurity ? window.ClubSecurity.sanitizeText(bio) : bio;

  const specArray = specialties
    ? specialties.split(",").map(s => s.trim()).filter(Boolean)
    : ["Bioinformatika", "Genom Analizi"];

  const teacherId = "teacher-" + Date.now();
  const appId = "teach-app-" + Date.now();
  const todayStr = new Date().toISOString().split("T")[0];

  const tAuth = window.CMSSCryptoVault
    ? await window.CMSSCryptoVault.hashPasswordWithSalt(password)
    : { authSalt: "", authHash: "" };
  const tLoginHash = window.CMSSCryptoVault
    ? await window.CMSSCryptoVault.hashLoginIdentifier(cleanUsername)
    : "";
  const tEncVault = window.CMSSCryptoVault
    ? await window.CMSSCryptoVault.sealForAdmin({ id: teacherId, roleType: "teacher", fullName: sanitizedFullName, username: cleanUsername, password, email, phone })
    : null;

  const newTeacher = {
    id: teacherId,
    fullName: sanitizedFullName,
    title: sanitizedTitle || "Akademik Mentor",
    academicDegree: sanitizedTitle || "Müəllim",
    university: university,
    department: department,
    email: email,
    phone: phone,
    username: cleanUsername,
    password: "",
    authSalt: tAuth.authSalt,
    authHash: tAuth.authHash,
    loginHash: tLoginHash,
    encVault: tEncVault,
    photo: "",
    specialties: specArray,
    orcid: orcid,
    officeLocation: "",
    consultationHours: "",
    bio: sanitizedBio || "CarboxMol Scientific Society (CMSS) akademik mentoru.",
    status: "Gözləyir", // TƏHLÜKƏSİZLİK: Yalnız Koordinatorlar Şurası / Admin təsdiq etdikdən sonra 'Aktiv' olur
    registeredAt: todayStr
  };

  const newApp = {
    id: appId,
    teacherId: teacherId,
    fullName: sanitizedFullName,
    title: sanitizedTitle || "Akademik Mentor",
    academicDegree: sanitizedTitle || "Müəllim",
    university: university,
    department: department,
    email: email,
    phone: phone,
    username: cleanUsername,
    password: "",
    authSalt: tAuth.authSalt,
    authHash: tAuth.authHash,
    loginHash: tLoginHash,
    encVault: tEncVault,
    specialties: specArray,
    orcid: orcid,
    officeLocation: "",
    consultationHours: "",
    bio: newTeacher.bio,
    status: "Gözləyir",
    dateApplied: todayStr,
    adminNotes: "Sayt üzərindən onlayn müəllim müraciəti edilmişdir."
  };

  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Göndərilir...';
  }

  data.teachers.unshift(newTeacher);
  data.teacherApplications.unshift(newApp);
  saveClubData(data);

  if (window.ClubSecurity) {
    window.ClubSecurity.log("TEACHER_REGISTER_REQUEST", { username: cleanUsername, fullName: sanitizedFullName }, "INFO");
  }

  // Cloud Sync
  try {
    fetch("/api/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "REGISTER_TEACHER",
        teacher: newTeacher,
        teacherApplication: newApp
      })
    }).catch(() => {});
  } catch (err) {}

  // Canlı bulud şininə etibarlı göndəriş (CORS preflight-sız text/plain, 3 təkrar cəhd + oflayn outbox)
  try {
    const teacherCloudPayload = {
      eventId: "evt-treg-" + Date.now() + "-" + Math.random().toString(36).slice(2, 6),
      action: "REGISTER_TEACHER",
      teacherId: teacherId,
      username: cleanUsername,
      teacher: { ...newTeacher },
      teacherApplication: { ...newApp },
      timestamp: Date.now()
    };
    if (typeof window.publishCloudSyncEvent === "function") {
      window.publishCloudSyncEvent(teacherCloudPayload);
    } else {
      fetch("https://ntfy.sh/cmss_org_cloud_sync_v1_secure", {
        method: "POST",
        headers: { "Content-Type": "text/plain; charset=utf-8" },
        body: JSON.stringify(teacherCloudPayload),
        keepalive: true
      }).catch(() => {});
    }
  } catch (e) {}

  // Send real-time notification to Suleyman Hajizadeh via FormSubmit API (Primary + CC)
  const emailPayload = {
    "Təşkilat / Platforma": "CarboxMol Scientific Society (CMSS) — https://cmss-org.github.io/",
    "Müraciət Növü": "Müəllim / Akademik Mentor Qeydiyyatı",
    "Ad, Soyad və Elmi Titul": `${sanitizedFullName} (${sanitizedTitle || "Müəllim / Mentor"})`,
    "Universitet / Təşkilat": university,
    "Fakültə və ya Kafedra": department,
    "Rəsmi E-poçt Ünvanı": email,
    "Əlaqə Nömrəsi (WhatsApp)": phone || "Qeyd edilməyib",
    "Təyin Edilmiş Login (@username)": "@" + cleanUsername,
    "Şifrə Təhlükəsizlik Statusu": "RSA-OAEP-2048 + SHA-256 Şifrələnib (Yalnız Admin Panel Seyfində açılır)",
    "İxtisası və Tədqiqat Sahəsi": specArray.length ? specArray.join(", ") : "Bioinformatika",
    "ORCID ID / Elmi Link": orcid || "Qeyd edilməyib",
    "Qısa Bioqrafiya və Dəstək Planı": sanitizedBio || "Qeyd edilməyib",
    "Status": "Gözləyir (Koordinatorlar Şurası / Admin Təsdiqi Tələb Olunur)",
    "Müraciət Tarixi": new Date().toLocaleString("az-AZ"),
    "_subject": `CarboxMol Scientific Society (CMSS) — Yeni Müəllim/Mentor Müraciəti: ${sanitizedFullName} (@${cleanUsername})`,
    "_template": "table",
    "_captcha": "false",
    "_replyto": email,
    "_cc": "suleyman.hacizade.232bioing@wcu.edu.az",
    "_autoresponse": `Hörmətli ${sanitizedFullName},\n\nCarboxMol Scientific Society (CMSS)-ə müəllim/akademik mentor qeydiyyat müraciətiniz uğurla qeydə alındı.\n\nTəhlükəsizlik və əsasnamə qaydalarına əsasən, hesabınız CMSS Koordinatorlar Şurasının dəyərləndirməsi və Sistem İdarəçisi tərəfindən təsdiqləndikdən sonra Müəllim Kabinetiniz aktivləşəcəkdir.\n\nİstifadəçi adınız: @${cleanUsername}\nPortal: https://cmss-org.github.io/\n\nElmi cəmiyyətimizə göstərdiyiniz maraq və dəstək üçün təşəkkür edirik.\n\nHörmətlə,\nCarboxMol Scientific Society (CMSS) Koordinatorlar Şurası`
  };

  let sentOnline = false;
  let emailRes = null;
  const teacherEmailKey = `teacher_registration::${(email || cleanUsername).toLowerCase().trim()}`;
  if (navigator.onLine) {
    try {
      if (window.CMSS && window.CMSS.email && typeof window.CMSS.email.sendRegistrationNotice === "function") {
        emailRes = await window.CMSS.email.sendRegistrationNotice(emailPayload, {
          eventKind: "teacher_registration",
          idempotencyKey: teacherEmailKey
        });
        sentOnline = Boolean(emailRes && (emailRes.delivered || emailRes.maybeDelivered));
      }
    } catch (err) {
      console.warn("FormSubmit notice (müəllim müraciəti):", err);
    }
  }

  // Yalnız real oflayn/pre-request xəta olduqda növbəyə yaz (timeout / activation xətasında təkrar e-poçt GÖNDƏRMƏ!)
  if (!sentOnline && !(emailRes && (emailRes.maybeDelivered || emailRes.permanentFailure || emailRes.needsActivation))) {
    if (typeof addToOfflineQueue === "function") {
      addToOfflineQueue({ type: "teacher_application", idempotencyKey: teacherEmailKey, data: emailPayload });
    }
    showToast("Müəllim müraciəti yerli bazaya qeyd edildi və Admin panelinə sinxronlaşdırıldı.", "info");
  }

  if (submitBtn) {
    submitBtn.disabled = false;
    submitBtn.innerHTML = originalBtnText;
  }

  // Reset form
  if (form) form.reset();

  // Broadcast across tabs and portals
  if (window.SyncEngine) {
    window.SyncEngine.broadcast("NEW_TEACHER_REGISTERED", { teacherId, username: cleanUsername });
  }

  closeTeacherRegisterModal();

  showToast(`Hörmətli ${sanitizedFullName}, müəllim/mentor qeydiyyat müraciətiniz qəbul edildi! Bildiriş hər iki rəsmi e-poçta göndərildi və hesabınız Koordinatorlar Şurası və Sistem İdarəçisi tərəfindən təsdiqləndikdən sonra aktivləşəcəkdir.`, "success", 7000);
}
window.handleTeacherRegistration = handleTeacherRegistration;

// ==========================================
// 3. UI VƏ İDARƏETMƏ STATUSU
// ==========================================

function updateAuthUI() {
  // Tək-panel sessiya qaydası: eyni anda yalnız 1 rol aktiv ola bilər
  const activeSession = getActivePortalSession();
  const activeRole = activeSession ? activeSession.role : null;

  const isAdmin = activeRole === "admin" || activeRole === "president";
  const chair = activeRole === "chair" ? getActiveChair() : null;
  const isChair = Boolean(chair);
  const coord = activeRole === "coordinator" ? getActiveCoordinator() : null;
  const isCoord = Boolean(coord);
  const teacherLogged = activeRole === "teacher";
  const member = activeRole === "member" ? getActiveMember() : null;
  const isMem = Boolean(member);
  const hasAnySession = Boolean(activeRole);

  // Header separators — yalnız qonaq rejimində (bütün 5 portal düyməsi görünəndə) göstər
  ["navSepMemberCoord", "navSepCoordTeacher", "navSepMemberTeacher", "navSepTeacherChair", "navSepChairAdmin", "navSepTeacherPres"].forEach((sepId) => {
    const sep = document.getElementById(sepId);
    if (sep) {
      sep.classList.toggle("hidden", hasAnySession);
      sep.style.display = hasAnySession ? "none" : "";
    }
  });

  // 1. Exclusive Admin buttons (ONLY Suleiman Hajizadeh)
  const navPresLogin = document.getElementById("navPresidentLoginBtn");
  const navPresPortal = document.getElementById("navPresidentPortalBtn");
  const navPresLogout = document.getElementById("navPresidentLogoutBtn");
  const mobilePresLogin = document.getElementById("mobilePresidentLoginBtn");
  const mobilePresPortal = document.getElementById("mobilePresidentPortalBtn");
  const mobilePresLogout = document.getElementById("mobilePresidentLogoutBtn");

  if (navPresLogin) {
    navPresLogin.classList.toggle("hidden", hasAnySession);
    navPresLogin.style.display = hasAnySession ? "none" : "";
  }
  if (navPresPortal) {
    navPresPortal.classList.toggle("hidden", !isAdmin);
    navPresPortal.style.display = isAdmin ? "inline-flex" : "none";
  }
  if (navPresLogout) {
    navPresLogout.classList.toggle("hidden", !isAdmin);
    navPresLogout.style.display = isAdmin ? "inline-flex" : "none";
  }
  if (mobilePresLogin) mobilePresLogin.classList.toggle("hidden", hasAnySession);
  if (mobilePresPortal) mobilePresPortal.classList.toggle("hidden", !isAdmin);
  if (mobilePresLogout) mobilePresLogout.classList.toggle("hidden", !isAdmin);

  // 1b. Chairs (Sədrlər Paneli) buttons
  const navChairLogin = document.getElementById("navChairLoginBtn");
  const navChairPortal = document.getElementById("navChairPortalBtn");
  const navChairLogout = document.getElementById("navChairLogoutBtn");
  const mobileChairLogin = document.getElementById("mobileChairLoginBtn");
  const mobileChairPortal = document.getElementById("mobileChairPortalBtn");
  const mobileChairLogout = document.getElementById("mobileChairLogoutBtn");

  if (navChairLogin) {
    navChairLogin.classList.toggle("hidden", hasAnySession);
    navChairLogin.style.display = hasAnySession ? "none" : "";
  }
  if (navChairPortal) {
    navChairPortal.classList.toggle("hidden", !isChair);
    navChairPortal.style.display = isChair ? "inline-flex" : "none";
  }
  if (navChairLogout) {
    navChairLogout.classList.toggle("hidden", !isChair);
    navChairLogout.style.display = isChair ? "inline-flex" : "none";
  }
  if (mobileChairLogin) mobileChairLogin.classList.toggle("hidden", hasAnySession);
  if (mobileChairPortal) mobileChairPortal.classList.toggle("hidden", !isChair);
  if (mobileChairLogout) mobileChairLogout.classList.toggle("hidden", !isChair);

  // 2. Coordinator buttons (Media & Science)
  const navCoordLogin = document.getElementById("navCoordinatorLoginBtn");
  const navCoordPortal = document.getElementById("navCoordinatorPortalBtn");
  const navCoordLogout = document.getElementById("navCoordinatorLogoutBtn");
  const mobileCoordLogin = document.getElementById("mobileCoordinatorLoginBtn");
  const mobileCoordPortal = document.getElementById("mobileCoordinatorPortalBtn");
  const mobileCoordLogout = document.getElementById("mobileCoordinatorLogoutBtn");

  if (navCoordLogin) {
    navCoordLogin.classList.toggle("hidden", hasAnySession);
    navCoordLogin.style.display = hasAnySession ? "none" : "";
  }
  if (navCoordPortal) {
    navCoordPortal.classList.toggle("hidden", !isCoord);
    navCoordPortal.style.display = isCoord ? "inline-flex" : "none";
    if (coord) {
      const labelShort = coord.track === "media" ? "Media Koord." : "Elm Koord.";
      const icon = coord.track === "media" ? "fa-bullhorn text-purple-400" : "fa-microscope text-teal-400";
      navCoordPortal.innerHTML = `<i class="fa-solid ${icon} text-[10px]"></i> <span class="hidden xl:inline">${labelShort}</span>`;
    }
  }
  if (navCoordLogout) {
    navCoordLogout.classList.toggle("hidden", !isCoord);
    navCoordLogout.style.display = isCoord ? "inline-flex" : "none";
  }
  if (mobileCoordLogin) mobileCoordLogin.classList.toggle("hidden", hasAnySession);
  if (mobileCoordPortal) {
    mobileCoordPortal.classList.toggle("hidden", !isCoord);
    if (coord) {
      const lbl = mobileCoordPortal.querySelector(".coord-mobile-label");
      if (lbl) lbl.innerText = coord.trackTitle;
    }
  }
  if (mobileCoordLogout) mobileCoordLogout.classList.toggle("hidden", !isCoord);

  // 3. Member buttons
  const navMemberLoginBtn = document.getElementById("navMemberLoginBtn");
  const navMemberBadge = document.getElementById("navMemberBadge");
  const navMemberLogoutBtn = document.getElementById("navMemberLogoutBtn");
  const mobileMemberLoginBtn = document.getElementById("mobileMemberLoginBtn");
  const mobileMemberBadge = document.getElementById("mobileMemberBadge");
  const mobileMemberLogoutBtn = document.getElementById("mobileMemberLogoutBtn");

  if (navMemberLoginBtn) {
    navMemberLoginBtn.classList.toggle("hidden", hasAnySession);
    navMemberLoginBtn.style.display = hasAnySession ? "none" : "";
  }
  if (navMemberLogoutBtn) {
    navMemberLogoutBtn.classList.toggle("hidden", !isMem);
    navMemberLogoutBtn.style.display = isMem ? "inline-flex" : "none";
  }
  if (navMemberBadge) {
    navMemberBadge.classList.toggle("hidden", !isMem);
    navMemberBadge.style.display = isMem ? "inline-flex" : "none";
    if (member) {
      if (member.photo) {
        navMemberBadge.innerHTML = `<img src="${member.photo}" class="w-3.5 h-3.5 rounded-full object-cover inline-block mr-1 border border-teal-400/50"> <span class="hidden xl:inline">@${escapeHtml(member.username || "uzv")}</span>`;
      } else {
        navMemberBadge.innerHTML = `<i class="fa-solid fa-circle-user mr-1 text-teal-400 text-[10px]"></i> <span class="hidden xl:inline">@${escapeHtml(member.username || "uzv")}</span>`;
      }
    }
  }
  if (mobileMemberLoginBtn) mobileMemberLoginBtn.classList.toggle("hidden", hasAnySession);
  if (mobileMemberBadge) {
    mobileMemberBadge.classList.toggle("hidden", !isMem);
    if (member) {
      if (member.photo) {
        mobileMemberBadge.innerHTML = `<img src="${member.photo}" class="w-4 h-4 rounded-full object-cover inline-block mr-1 border border-teal-400/50"> @${escapeHtml(member.username || "uzv")}`;
      } else {
        mobileMemberBadge.innerHTML = `<i class="fa-solid fa-user-check mr-1 text-teal-400"></i> @${escapeHtml(member.username || "uzv")}`;
      }
    }
  }
  if (mobileMemberLogoutBtn) mobileMemberLogoutBtn.classList.toggle("hidden", !isMem);

  // 4. Teacher buttons
  const navTeachLoginBtn = document.getElementById("navTeacherLoginBtn");
  const navTeachPortalBtn = document.getElementById("navTeacherPortalBtn");
  const navTeachLogoutBtn = document.getElementById("navTeacherLogoutBtn");
  const mobileTeachLoginBtn = document.getElementById("mobileTeacherLoginBtn");
  const mobileTeachPortalBtn = document.getElementById("mobileTeacherPortalBtn");
  const mobileTeachLogoutBtn = document.getElementById("mobileTeacherLogoutBtn");

  if (navTeachLoginBtn) {
    navTeachLoginBtn.classList.toggle("hidden", hasAnySession);
    navTeachLoginBtn.style.display = hasAnySession ? "none" : "";
  }
  if (navTeachPortalBtn) {
    navTeachPortalBtn.classList.toggle("hidden", !teacherLogged);
    navTeachPortalBtn.style.display = teacherLogged ? "inline-flex" : "none";
  }
  if (navTeachLogoutBtn) {
    navTeachLogoutBtn.classList.toggle("hidden", !teacherLogged);
    navTeachLogoutBtn.style.display = teacherLogged ? "inline-flex" : "none";
  }
  if (mobileTeachLoginBtn) mobileTeachLoginBtn.classList.toggle("hidden", hasAnySession);
  if (mobileTeachPortalBtn) mobileTeachPortalBtn.classList.toggle("hidden", !teacherLogged);
  if (mobileTeachLogoutBtn) mobileTeachLogoutBtn.classList.toggle("hidden", !teacherLogged);

  // Inline gateway lock banners (başqa paneldə olanda digər panelin giriş formunu kilidlə)
  const syncGatewayLock = (bannerId, formId, targetRole) => {
    const banner = document.getElementById(bannerId);
    const form = document.getElementById(formId);
    const blocked = Boolean(activeSession && activeSession.role !== targetRole);
    if (banner) {
      banner.classList.toggle("hidden", !blocked);
      if (blocked) {
        const lblEl = banner.querySelector(".locked-active-panel-label");
        if (lblEl) lblEl.innerText = `${activeSession.label} (${activeSession.fullName})`;
      }
    }
    if (form) form.classList.toggle("hidden", blocked);
  };
  syncGatewayLock("memberGatewaySessionLockedBanner", "memberLoginGatewayFormWrap", "member");
  syncGatewayLock("teacherGatewaySessionLockedBanner", "teacherLoginGatewayFormWrap", "teacher");

  if (window.CMSS && window.CMSS.bus) {
    window.CMSS.bus.emit("auth:changed", { timestamp: Date.now() });
  }
  if (_isRealEngine(window.BioMeetEngine) && typeof window.BioMeetEngine.onAuthStateChanged === "function") {
    window.BioMeetEngine.onAuthStateChanged();
  }
}
window.updateAuthUI = updateAuthUI;

document.addEventListener("DOMContentLoaded", () => {
  // Prevent any horizontal drift on page load
  window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  document.documentElement.scrollLeft = 0;
  document.body.scrollLeft = 0;

  enforceSingleSessionOnBoot();
  initNavigation();
  updateAuthUI();
  paintCanonicalCounterBadges();
  hydrateOfficialRegistryFast();

  // Dərhal aktiv bölməni aç ki, səhifə yenilənəndə (refresh) ana səhifə görünməsin (dinamik #biomeet?room=... dəvətləri daxil)!
  const initialHash = (window.location.hash || "").replace(/^#/, "").split("?")[0].trim();
  if (initialHash === "president-portal" && !isPresidentLoggedIn()) {
    window.location.hash = "home";
    navigateTo("home");
    setTimeout(() => {
      if (guardSinglePortalSession("president")) {
        showToast("Bu eksklüziv Admin bölməsi yalnız Sistem İdarəçisi (Süleyman Hacızadə) üçün nəzərdə tutulub. Zəhmət olmasa daxil olun.", "warning");
        openPresidentLoginModal();
      }
    }, 250);
  } else if (initialHash === "coordinator-portal" && !isCoordinatorLoggedIn()) {
    window.location.hash = "home";
    navigateTo("home");
    setTimeout(() => {
      if (guardSinglePortalSession("coordinator")) {
        showToast("Bu idarəetmə bölməsi yalnız rəsmi Koordinatorlar üçündür. Zəhmət olmasa daxil olun.", "warning");
        openCoordinatorLoginModal("science");
      }
    }, 250);
  } else if (initialHash) {
    navigateTo(initialHash);
  } else {
    // Bare root URL (https://cmss-org.github.io/ without #hash): keep CMSS Entry Gateway visible
    // so visitors choose their destination section themselves instead of auto-jumping to #home!
    const hasDeepParam = /[?&](room|meeting|activate|section)=/i.test(window.location.search || "");
    if (hasDeepParam) {
      navigateTo("home");
    } else if (typeof window.showEntryGateway === "function") {
      window.showEntryGateway();
    }
  }

  initDocumentsView();
  initCurriculumView();
  initEventsView();
  initApplicationForm();

  // Only initialize heavy feature engines if they were already synchronously loaded;
  // otherwise RouterController hydrates them on-demand when the user navigates or hovers.
  if (_isRealEngine(window.BioconductorEngine)) {
    initBioToolsView();
  }

  if (_isRealEngine(window.CollaboratorsEngine)) {
    CollaboratorsEngine.init();
  }

  if (_isRealEngine(window.BioMeetEngine)) {
    BioMeetEngine.init();
  }

  if (window.RegistrationVideoGuide) {
    RegistrationVideoGuide.init();
  }

  if (_isRealEngine(window.MembersPortal) && typeof MembersPortal.renderMembersDirectory === "function") {
    MembersPortal.renderMembersDirectory();
  }

  // Bind hover/focus prefetching and viewport-driven 3D Mol Studio lazy loader
  if (window.CMSS && window.CMSS.router) {
    window.CMSS.router.bindIntentPrefetch();
    window.CMSS.router.bindLazyMolStudio();
  }

  // Real-time Sinxronizasiya Dinləyicisi (BroadcastChannel & storage)
  if (window.SyncEngine) {
    SyncEngine.listen((msg) => {
      if (_isRealEngine(window.BioMeetEngine) && typeof window.BioMeetEngine.handleLiveSyncEvent === "function") {
        window.BioMeetEngine.handleLiveSyncEvent(msg);
      }
      if (_isRealEngine(window.PresidentPortal)) {
        PresidentPortal.renderMetrics();
        PresidentPortal.renderApplicationsTable();
        if (PresidentPortal.renderTasksList) PresidentPortal.renderTasksList();
        if (PresidentPortal.renderAcademicSupervision) PresidentPortal.renderAcademicSupervision();
        if (PresidentPortal.renderMembersAccountsTable) PresidentPortal.renderMembersAccountsTable();
        if (PresidentPortal.renderTeachersAccountsTable) PresidentPortal.renderTeachersAccountsTable();
        if (PresidentPortal.renderProfileChangeLog) PresidentPortal.renderProfileChangeLog();
        if (PresidentPortal.renderMemberCustomTasks) PresidentPortal.renderMemberCustomTasks();
        if (PresidentPortal.renderMemberNotes) PresidentPortal.renderMemberNotes();
      }
      if (_isRealEngine(window.MembersPortal)) {
        if (typeof MembersPortal.renderMemberDashboard === "function") MembersPortal.renderMemberDashboard();
        if (typeof MembersPortal.renderMembersDirectory === "function") MembersPortal.renderMembersDirectory();
        if (typeof MembersPortal.renderTeachersDirectory === "function") MembersPortal.renderTeachersDirectory();
        if (typeof MembersPortal.renderTasks === "function") MembersPortal.renderTasks();
      }
      if (_isRealEngine(window.TeacherPortal)) {
        if (typeof TeacherPortal.renderTeacherDashboard === "function") TeacherPortal.renderTeacherDashboard();
      }
      if (typeof updateAuthUI === "function") {
        updateAuthUI();
      }
    });
  }

  // 3. Canlı Bulud SSE və Avtomatik Sinxronizasiya Şlüzü (Cross-Device & Cross-OS PWA Self-Healing SSE Sync)
  let _activeCloudSSE = null;
  function initRealtimeCloudSSE(forceReconnect = false) {
    if (typeof EventSource === "undefined" || !navigator.onLine) return;
    if (window.CMSS && window.CMSS.sync && window.CMSS.sync.isNtfyCircuitOpen && window.CMSS.sync.isNtfyCircuitOpen()) return;
    if (_activeCloudSSE) {
      if (!forceReconnect && _activeCloudSSE.readyState !== EventSource.CLOSED) {
        return;
      }
      try { _activeCloudSSE.close(); } catch (e) {}
      _activeCloudSSE = null;
    }
    try {
      const sseTopics = (window.CMSS && window.CMSS.sync)
        ? `${window.CMSS.sync.AUTH_TOPIC},${window.CMSS.sync.LEGACY_TOPIC}`
        : "cmss_org_auth_approvals_v2,cmss_org_cloud_sync_v1_secure";
      const sse = new EventSource(`https://ntfy.sh/${sseTopics}/sse`);
      _activeCloudSSE = sse;
      sse.onmessage = async (event) => {
        try {
          const item = JSON.parse(event.data);
          let payload = null;
          if (item && item.attachment && item.attachment.url) {
            try {
              const attRes = await fetch(item.attachment.url, { cache: "no-store" });
              if (attRes.ok) payload = await attRes.json();
            } catch (eAtt) {}
          }
          if (!payload && item && item.message) {
            payload = typeof item.message === "string" ? JSON.parse(item.message) : item.message;
          }
          if (payload && payload.action) {
            if (typeof window.isRemovedFormerMember === "function" && (window.isRemovedFormerMember(payload) || window.isRemovedFormerMember(payload.application) || window.isRemovedFormerMember(payload.member))) {
              return;
            }
            const isMockOrTest = (record) => {
              if (!record) return true;
              const id = (record.id || "").toLowerCase();
              if (id === "dummy" || id === "prototype-dummy") return true;
              return false;
            };

            const data = getClubData();
            let changed = false;
            let livePresidentAlert = null;
            const isFromSelfTab = payload.eventId && window._localPublishedEventIds && window._localPublishedEventIds.has(payload.eventId);

            if (payload.action && (payload.action.startsWith("LIVE_MEETING_") || payload.action.startsWith("MEETING_"))) {
              if (payload.action === "LIVE_MEETING_STARTED" && payload.meeting && payload.meeting.id) {
                data.meetings = Array.isArray(data.meetings) ? data.meetings : [];
                const incoming = Object.assign({}, payload.meeting, { status: "live" });
                const idx = data.meetings.findIndex(m => m && m.id === incoming.id);
                if (idx === -1) data.meetings.unshift(incoming);
                else data.meetings[idx] = Object.assign({}, data.meetings[idx], incoming);
                changed = true;
                if (window.BioMeetEngine && typeof window.BioMeetEngine.handleLiveSyncEvent === "function") {
                  window.BioMeetEngine.handleLiveSyncEvent(payload);
                }
              } else if (payload.action === "LIVE_MEETING_ENDED" && payload.meetingId) {
                data.meetings = Array.isArray(data.meetings) ? data.meetings : [];
                const target = data.meetings.find(m => m && m.id === payload.meetingId);
                if (target && target.status !== "completed") {
                  target.status = "completed";
                  changed = true;
                }
                if (_isRealEngine(window.BioMeetEngine) && typeof window.BioMeetEngine.handleLiveSyncEvent === "function") {
                  window.BioMeetEngine.handleLiveSyncEvent(payload);
                }
              } else if (payload.action === "MEETING_SCHEDULED" && payload.meeting && payload.meeting.id) {
                data.meetings = Array.isArray(data.meetings) ? data.meetings : [];
                const idx = data.meetings.findIndex(m => m && m.id === payload.meeting.id);
                if (idx === -1) data.meetings.unshift(payload.meeting);
                else data.meetings[idx] = Object.assign({}, data.meetings[idx], payload.meeting);
                changed = true;
                if (_isRealEngine(window.BioMeetEngine) && typeof window.BioMeetEngine.handleLiveSyncEvent === "function") {
                  window.BioMeetEngine.handleLiveSyncEvent(payload);
                }
              } else if (_isRealEngine(window.BioMeetEngine) && typeof window.BioMeetEngine.handleLiveSyncEvent === "function") {
                window.BioMeetEngine.handleLiveSyncEvent(payload);
              }
            }

            if (
              payload.action === "TASK_CREATED" ||
              payload.action === "TASK_UPDATED" ||
              payload.action === "TASK_DELETED" ||
              payload.action === "TASK_SUBMISSION_ADDED" ||
              payload.action === "SUBMISSION_GRADED" ||
              payload.action === "PRESIDENT_SUBMISSION_REVIEWED"
            ) {
              if (applyTaskCloudEvent(data, payload)) {
                changed = true;
              }
              if (!isFromSelfTab) {
                const active = typeof getActiveMember === "function" ? getActiveMember() : null;
                const activeTeacher = typeof getActiveTeacher === "function" ? getActiveTeacher() : null;
                if (active && payload.action === "TASK_CREATED" && payload.task) {
                  const normU = (active.username || "").toLowerCase().replace(/^@/, "").trim();
                  const tTo = String(payload.task.assignedTo || "all").toLowerCase().replace(/^@/, "").trim();
                  const tToU = String(payload.task.assignedToUsername || "").toLowerCase().replace(/^@/, "").trim();
                  const isForMe = !tTo || tTo === "all" || tTo === String(active.id || "").toLowerCase() || (normU && (tTo === normU || tToU === normU));
                  if (isForMe) {
                    const sender = payload.task.assignedBy || "Müəllim / Sədr";
                    showToast(`${sender} sizə yeni tapşırıq təyin etdi: "${payload.task.title}"`, "info");
                  }
                } else if (active && payload.action === "SUBMISSION_GRADED" && payload.submission) {
                  const normU = (active.username || "").toLowerCase().replace(/^@/, "").trim();
                  const sUser = String(payload.submission.studentUsername || "").toLowerCase().replace(/^@/, "").trim();
                  const isMine = (sUser && sUser === normU) || (active.email && payload.submission.studentEmail === active.email) || payload.submission.studentName === active.fullName;
                  if (isMine) {
                    showToast(` Tapşırığınız qiymətləndirildi: ${payload.grade}/100 (${payload.teacherName || "Müəllim"})`, "success");
                  }
                } else if ((activeTeacher || isPresidentLoggedIn()) && payload.action === "TASK_SUBMISSION_ADDED" && payload.submission) {
                  showToast(`Yeni tələbə həlli təhvil verildi: ${payload.studentName || payload.submission.studentName}`, "success");
                }
              }
            } else if (payload.action === "REGISTER_STUDENT" || payload.action === "REGISTER_MEMBER") {
              if (isMockOrTest(payload.application) || isMockOrTest(payload.member)) return;

              data.deletedAppIds = data.deletedAppIds || [];
              data.deletedMemberIds = data.deletedMemberIds || [];
              data.approvedAppIds = data.approvedAppIds || [];
              data.approvedUsers = data.approvedUsers || [];

              if (payload.application && payload.application.id) {
                if (!data.deletedAppIds.includes(payload.application.id)) {
                  data.applications = data.applications || [];
                  const normUser = (payload.application.username || "").toLowerCase().replace(/^@/, "").trim();
                  const exists = data.applications.some(a => a.id === payload.application.id || (a.username && normUser && a.username.toLowerCase().replace(/^@/, "").trim() === normUser));
                  if (!exists) {
                    // QAYDA: Yeni qeydiyyat HEÇ VAXT avtomatik təsdiqlənmir — yalnız Sədr təsdiqlədikdə "Təsdiqləndi" olur!
                    const alreadyApproved = data.approvedAppIds.includes(payload.application.id) || (normUser && data.approvedUsers.includes(normUser));
                    payload.application.status = alreadyApproved ? "Təsdiqləndi" : "Gözləyir";
                    data.applications.unshift(payload.application);
                    changed = true;

                    try {
                      let perm = JSON.parse(localStorage.getItem("carboxmol_permanent_applications") || "[]");
                      if (!perm.some(p => p.id === payload.application.id)) {
                        perm.unshift(payload.application);
                        localStorage.setItem("carboxmol_permanent_applications", JSON.stringify(perm));
                      }
                    } catch (e) {}
                  }
                }
              }
              if (payload.member && payload.member.username) {
                const memId = payload.member.id || payload.memberId;
                const normUser = (payload.member.username || "").toLowerCase().replace(/^@/, "").trim();
                if (!memId || !data.deletedMemberIds.includes(memId)) {
                  data.members = data.members || [];
                  const exists = data.members.some(m => m.id === payload.member.id || (m.username && m.username.toLowerCase().replace(/^@/, "").trim() === normUser));
                  if (!exists) {
                    const alreadyApproved = (payload.application && data.approvedAppIds.includes(payload.application.id)) || (normUser && data.approvedUsers.includes(normUser));
                    payload.member.status = alreadyApproved ? "Aktiv" : "Gözləyir";
                    data.members.unshift(payload.member);
                    changed = true;
                  }
                }
              }
            } else if (payload.action === "UPDATE_STATUS") {
              if ((payload.appId || payload.username || (payload.application && payload.application.username)) && payload.status) {
                const normUser = (payload.username || (payload.application && payload.application.username) || (payload.member && payload.member.username) || "").toLowerCase().replace(/^@/, "").trim();
                const normEmail = (payload.email || (payload.application && payload.application.email) || (payload.member && payload.member.email) || "").toLowerCase().trim();
                data.applications = data.applications || [];
                data.approvedAppIds = data.approvedAppIds || [];
                data.approvedUsers = data.approvedUsers || [];
                data.rejectedAppIds = data.rejectedAppIds || [];
                data.pendingOverrideIds = data.pendingOverrideIds || [];

                const targetApp = data.applications.find(a =>
                  (payload.appId && a.id === payload.appId) ||
                  (normUser && a.username && a.username.toLowerCase().replace(/^@/, "").trim() === normUser) ||
                  (normEmail && a.email && a.email.toLowerCase().trim() === normEmail)
                );
                if (targetApp) {
                  targetApp.status = payload.status;
                  if (payload.status === "Təsdiqləndi") {
                    targetApp.approvedAt = new Date().toISOString().slice(0, 10);
                    targetApp.approvedBy = "Süleyman Hacızadə (Təsisçi və Sistem İdarəçisi)";
                  }
                  changed = true;
                }
                const trackId = (targetApp && targetApp.id) || payload.appId;
                if (payload.status === "Təsdiqləndi") {
                  if (trackId && !data.approvedAppIds.includes(trackId)) data.approvedAppIds.push(trackId);
                  if (normUser && !data.approvedUsers.includes(normUser)) data.approvedUsers.push(normUser);
                  data.rejectedAppIds = data.rejectedAppIds.filter(x => x !== trackId && x !== normUser);
                  data.pendingOverrideIds = data.pendingOverrideIds.filter(x => x !== trackId && x !== normUser);
                } else if (payload.status === "Rədd edildi") {
                  if (trackId && !data.rejectedAppIds.includes(trackId)) data.rejectedAppIds.push(trackId);
                  data.approvedAppIds = data.approvedAppIds.filter(x => x !== trackId);
                  data.approvedUsers = data.approvedUsers.filter(x => x !== normUser);
                  data.pendingOverrideIds = data.pendingOverrideIds.filter(x => x !== trackId && x !== normUser);
                } else if (payload.status === "Gözləyir") {
                  if (trackId && !data.pendingOverrideIds.includes(trackId)) data.pendingOverrideIds.push(trackId);
                  if (normUser && !data.pendingOverrideIds.includes(normUser)) data.pendingOverrideIds.push(normUser);
                  data.approvedAppIds = data.approvedAppIds.filter(x => x !== trackId);
                  data.approvedUsers = data.approvedUsers.filter(x => x !== normUser);
                  data.rejectedAppIds = data.rejectedAppIds.filter(x => x !== trackId && x !== normUser);
                }
                try {
                  localStorage.setItem("carboxmol_approved_app_ids", JSON.stringify(data.approvedAppIds));
                  localStorage.setItem("carboxmol_approved_users", JSON.stringify(data.approvedUsers));
                  localStorage.setItem("carboxmol_rejected_app_ids", JSON.stringify(data.rejectedAppIds));
                  localStorage.setItem("carboxmol_pending_override_ids", JSON.stringify(data.pendingOverrideIds));
                } catch (e) {}

                data.members = data.members || [];
                const targetMem = data.members.find(m =>
                  (payload.appId && m.id === payload.appId) ||
                  (targetApp && targetApp.memberId && m.id === targetApp.memberId) ||
                  (normUser && m.username && m.username.toLowerCase().replace(/^@/, "").trim() === normUser) ||
                  (normEmail && m.email && m.email.toLowerCase().trim() === normEmail)
                );
                if (targetMem) {
                  targetMem.status = (payload.status === "Təsdiqləndi") ? "Aktiv" : payload.status;
                  changed = true;
                }
              }
            } else if (payload.action === "UPDATE_MEMBER_DOSSIER" || payload.action === "MEMBER_PROFILE_UPDATED") {
              data.approvedAppIds = data.approvedAppIds || [];
              data.approvedUsers = data.approvedUsers || [];
              data.rejectedAppIds = data.rejectedAppIds || [];
              data.pendingOverrideIds = data.pendingOverrideIds || [];
              const normUser = ((payload.username || (payload.member && payload.member.username) || (payload.application && payload.application.username) || "")).toLowerCase().replace(/^@/, "").trim();
              if (payload.member && payload.member.username) {
                data.members = data.members || [];
                const mIdx = data.members.findIndex(m => m.id === payload.member.id || (m.username && m.username.toLowerCase().replace(/^@/, "").trim() === normUser));
                if (mIdx !== -1) {
                  const preservedPhoto = payload.member.photo || data.members[mIdx].photo || "";
                  data.members[mIdx] = { ...data.members[mIdx], ...payload.member, id: data.members[mIdx].id, photo: preservedPhoto };
                  changed = true;
                }
                if (payload.member.status === "Aktiv" && normUser) {
                  if (!data.approvedUsers.includes(normUser)) data.approvedUsers.push(normUser);
                  data.pendingOverrideIds = data.pendingOverrideIds.filter(x => x !== normUser);
                  data.rejectedAppIds = data.rejectedAppIds.filter(x => x !== normUser);
                }
              }
              if (payload.application && (payload.application.id || payload.application.username)) {
                data.applications = data.applications || [];
                const aIdx = data.applications.findIndex(a => a.id === payload.application.id || (a.username && normUser && a.username.toLowerCase().replace(/^@/, "").trim() === normUser));
                if (aIdx !== -1) {
                  const preservedPhoto = payload.application.photo || data.applications[aIdx].photo || "";
                  data.applications[aIdx] = { ...data.applications[aIdx], ...payload.application, id: data.applications[aIdx].id, photo: preservedPhoto };
                  changed = true;
                }
                const trackId = (aIdx !== -1 ? data.applications[aIdx].id : payload.application.id);
                if (payload.application.status === "Təsdiqləndi") {
                  if (trackId && !data.approvedAppIds.includes(trackId)) data.approvedAppIds.push(trackId);
                  if (normUser && !data.approvedUsers.includes(normUser)) data.approvedUsers.push(normUser);
                  data.pendingOverrideIds = data.pendingOverrideIds.filter(x => x !== trackId && x !== normUser);
                  data.rejectedAppIds = data.rejectedAppIds.filter(x => x !== trackId && x !== normUser);
                } else if (payload.application.status === "Rədd edildi") {
                  if (trackId && !data.rejectedAppIds.includes(trackId)) data.rejectedAppIds.push(trackId);
                  if (normUser && !data.rejectedAppIds.includes(normUser)) data.rejectedAppIds.push(normUser);
                  data.approvedAppIds = data.approvedAppIds.filter(x => x !== trackId);
                  data.approvedUsers = data.approvedUsers.filter(x => x !== normUser);
                }
              }
              try {
                localStorage.setItem("carboxmol_approved_app_ids", JSON.stringify(data.approvedAppIds));
                localStorage.setItem("carboxmol_approved_users", JSON.stringify(data.approvedUsers));
                localStorage.setItem("carboxmol_rejected_app_ids", JSON.stringify(data.rejectedAppIds));
                localStorage.setItem("carboxmol_pending_override_ids", JSON.stringify(data.pendingOverrideIds));
              } catch (e) {}
              if (payload.actorRole === "member" || payload.changedFields) {
                const actorName = payload.actorName || (payload.member && payload.member.fullName) || (payload.application && payload.application.fullName) || normUser;
                const fields = Array.isArray(payload.changedFields) ? payload.changedFields : [];
                const logged = recordProfileChangeLog(data, {
                  eventId: payload.eventId,
                  timestamp: payload.timestamp,
                  actorRole: "member",
                  actorName,
                  actorUsername: normUser,
                  actionLabel: payload.actionLabel || "Üzv profil məlumatlarını yenilədi",
                  changedFields: fields
                });
                if (logged) {
                  changed = true;
                  if (!isFromSelfTab) {
                    livePresidentAlert = `${actorName} (Üzv) məlumatlarını yenilədi${fields.length ? ": " + fields.slice(0, 4).join(", ") : ""}`;
                  }
                }
              }
            } else if (payload.action === "MEMBER_PHOTO_UPDATED") {
              const normUser = (payload.username || "").toLowerCase().replace(/^@/, "").trim();
              const m = (data.members || []).find(x => (payload.memberId && x.id === payload.memberId) || (normUser && x.username && x.username.toLowerCase().replace(/^@/, "").trim() === normUser));
              if (m) { m.photo = payload.photo || ""; changed = true; }
              const a = (data.applications || []).find(x => (payload.memberId && x.memberId === payload.memberId) || (normUser && x.username && x.username.toLowerCase().replace(/^@/, "").trim() === normUser));
              if (a) { a.photo = payload.photo || ""; changed = true; }
              const actorName = payload.actorName || (m && m.fullName) || normUser;
              const logged = recordProfileChangeLog(data, {
                eventId: payload.eventId,
                timestamp: payload.timestamp,
                actorRole: "member",
                actorName,
                actorUsername: normUser,
                actionLabel: payload.photo ? "Profil şəklini yenilədi" : "Profil şəklini sildi",
                changedFields: ["Profil şəkli"]
              });
              if (logged && !isFromSelfTab) {
                livePresidentAlert = `${actorName} (Üzv) profil şəklini yenilədi`;
              }
            } else if (payload.action === "MEMBER_PASSWORD_CHANGED") {
              const normUser = (payload.username || "").toLowerCase().replace(/^@/, "").trim();
              const applyLiveCred = (rec) => {
                if (!rec) return false;
                if (payload.authSalt && payload.authHash) {
                  rec.authSalt = payload.authSalt;
                  rec.authHash = payload.authHash;
                  if (payload.loginHash) rec.loginHash = payload.loginHash;
                  if (payload.encVault) rec.encVault = payload.encVault;
                  rec.password = "";
                  return true;
                }
                return false;
              };
              const m = (data.members || []).find(x => (payload.memberId && x.id === payload.memberId) || (normUser && x.username && x.username.toLowerCase().replace(/^@/, "").trim() === normUser));
              if (applyLiveCred(m)) changed = true;
              const a = (data.applications || []).find(x => (payload.memberId && x.memberId === payload.memberId) || (normUser && x.username && x.username.toLowerCase().replace(/^@/, "").trim() === normUser));
              if (applyLiveCred(a)) changed = true;
              const actorName = payload.actorName || (m && m.fullName) || normUser;
              const logged = recordProfileChangeLog(data, {
                eventId: payload.eventId,
                timestamp: payload.timestamp,
                actorRole: "member",
                actorName,
                actorUsername: normUser,
                actionLabel: "Giriş şifrəsini dəyişdi",
                changedFields: ["Giriş şifrəsi"]
              });
              if (logged && !isFromSelfTab) {
                livePresidentAlert = `${actorName} (Üzv) giriş şifrəsini yenilədi`;
              }
            } else if (payload.action === "TEACHER_PROFILE_UPDATED" && payload.teacher) {
              const ut = payload.teacher;
              const tUser = (ut.username || payload.username || "").toLowerCase().replace(/^@/, "").trim();
              data.teachers = data.teachers || [];
              const tIdx = data.teachers.findIndex(t => t.id === ut.id || (tUser && t.username && t.username.toLowerCase().replace(/^@/, "").trim() === tUser));
              if (tIdx !== -1) {
                const keepPhoto = ut.photo || data.teachers[tIdx].photo || "";
                data.teachers[tIdx] = { ...data.teachers[tIdx], ...ut, id: data.teachers[tIdx].id, photo: keepPhoto };
                changed = true;
              }
              data.teacherApplications = data.teacherApplications || [];
              const taIdx = data.teacherApplications.findIndex(a => a.teacherId === ut.id || a.id === ut.id || (tUser && a.username && a.username.toLowerCase().replace(/^@/, "").trim() === tUser));
              if (taIdx !== -1) {
                data.teacherApplications[taIdx] = { ...data.teacherApplications[taIdx], title: ut.title, university: ut.university, specialties: ut.specialties, bio: ut.bio, orcid: ut.orcid };
                changed = true;
              }
              const actorName = payload.actorName || ut.fullName || tUser;
              const fields = Array.isArray(payload.changedFields) ? payload.changedFields : [];
              const logged = recordProfileChangeLog(data, {
                eventId: payload.eventId,
                timestamp: payload.timestamp,
                actorRole: "teacher",
                actorName,
                actorUsername: tUser,
                actionLabel: payload.actionLabel || "Müəllim profil məlumatlarını yenilədi",
                changedFields: fields
              });
              if (logged) {
                changed = true;
                if (!isFromSelfTab) {
                  livePresidentAlert = `${actorName} (Müəllim) profil məlumatlarını yenilədi${fields.length ? ": " + fields.slice(0, 4).join(", ") : ""}`;
                }
              }
            } else if (payload.action === "MEMBER_TRACK_UPDATED" && payload.track) {
              const normUser = (payload.username || "").toLowerCase().replace(/^@/, "").trim();
              const m = (data.members || []).find(x => (payload.memberId && x.id === payload.memberId) || (normUser && x.username && x.username.toLowerCase().replace(/^@/, "").trim() === normUser));
              if (m) {
                m.track = payload.track;
                if (payload.trackAssignedAt) m.trackAssignedAt = payload.trackAssignedAt;
                if (payload.trackUpdatedAt) m.trackUpdatedAt = payload.trackUpdatedAt;
                if (payload.diagnosticResult) m.diagnosticResult = payload.diagnosticResult;
                changed = true;
              }
              const a = (data.applications || []).find(x => (payload.memberId && x.memberId === payload.memberId) || (normUser && x.username && x.username.toLowerCase().replace(/^@/, "").trim() === normUser));
              if (a) {
                a.track = payload.track;
                if (payload.trackAssignedAt) a.trackAssignedAt = payload.trackAssignedAt;
                if (payload.trackUpdatedAt) a.trackUpdatedAt = payload.trackUpdatedAt;
                if (payload.diagnosticResult) a.diagnosticResult = payload.diagnosticResult;
                changed = true;
              }
            } else if (payload.action === "COORD_HANDOFF_UPDATED" && payload.handoff && payload.handoff.id) {
              data.coordinatorHandoffs = Array.isArray(data.coordinatorHandoffs) ? data.coordinatorHandoffs : [];
              const idx = data.coordinatorHandoffs.findIndex(x => x && x.id === payload.handoff.id);
              if (idx === -1) data.coordinatorHandoffs.unshift(payload.handoff);
              else data.coordinatorHandoffs[idx] = { ...data.coordinatorHandoffs[idx], ...payload.handoff };
              changed = true;
            } else if (payload.action === "JOURNAL_CLUB_UPDATED" && payload.session && payload.session.id) {
              data.journalClubSessions = Array.isArray(data.journalClubSessions) ? data.journalClubSessions : [];
              const idx = data.journalClubSessions.findIndex(x => x && x.id === payload.session.id);
              if (idx === -1) data.journalClubSessions.unshift(payload.session);
              else data.journalClubSessions[idx] = { ...data.journalClubSessions[idx], ...payload.session };
              changed = true;
            } else if (payload.action === "PARTNER_CRM_UPDATED" && payload.partner && payload.partner.id) {
              data.partnerPipeline = Array.isArray(data.partnerPipeline) ? data.partnerPipeline : [];
              const idx = data.partnerPipeline.findIndex(x => x && x.id === payload.partner.id);
              if (idx === -1) data.partnerPipeline.unshift(payload.partner);
              else data.partnerPipeline[idx] = { ...data.partnerPipeline[idx], ...payload.partner };
              changed = true;
            } else if (payload.action === "CUSTOM_TASK_ADDED" && payload.task) {
              data.memberCustomTasks = data.memberCustomTasks || [];
              if (!data.memberCustomTasks.some(t => t.id === payload.task.id)) {
                data.memberCustomTasks.unshift(payload.task);
                changed = true;
              }
              const logged = recordProfileChangeLog(data, {
                eventId: payload.eventId,
                timestamp: payload.timestamp,
                actorRole: "member",
                actorName: payload.actorName || payload.task.memberName || "Üzv",
                actorUsername: payload.actorUsername || payload.task.username || "",
                actionLabel: `Yeni fərdi tapşırıq əlavə etdi: "${payload.task.title}"`,
                changedFields: ["Fərdi Tapşırıq"]
              });
              if (logged && !isFromSelfTab) {
                livePresidentAlert = `${payload.task.memberName || "Üzv"} yeni fərdi tapşırıq əlavə etdi`;
              }
            } else if (payload.action === "MEMBER_NOTE_ADDED" && payload.note) {
              data.memberNotes = data.memberNotes || [];
              if (!data.memberNotes.some(n => n.id === payload.note.id)) {
                data.memberNotes.unshift(payload.note);
                changed = true;
              }
              const logged = recordProfileChangeLog(data, {
                eventId: payload.eventId,
                timestamp: payload.timestamp,
                actorRole: "member",
                actorName: payload.actorName || payload.note.memberName || "Üzv",
                actorUsername: payload.actorUsername || payload.note.username || "",
                actionLabel: `Yeni laboratoriya qeydi əlavə etdi: "${payload.note.title}"`,
                changedFields: ["Laboratoriya Qeydi"]
              });
              if (logged && !isFromSelfTab) {
                livePresidentAlert = `${payload.note.memberName || "Üzv"} yeni laboratoriya qeydi paylaşdı`;
              }
            } else if (payload.action === "DELETE_APPLICATION" || payload.action === "APPLICATION_DELETED") {
              data.deletedAppIds = data.deletedAppIds || [];
              data.deletedMemberIds = data.deletedMemberIds || [];
              if (payload.appId) {
                if (!data.deletedAppIds.includes(payload.appId)) data.deletedAppIds.push(payload.appId);
                data.applications = (data.applications || []).filter(a => a.id !== payload.appId);
                if (window.ClubDatabase && typeof window.ClubDatabase.deleteApplication === "function") {
                  window.ClubDatabase.deleteApplication(payload.appId).catch(() => {});
                }
                changed = true;
              }
              if (payload.memberId) {
                if (!data.deletedMemberIds.includes(payload.memberId)) data.deletedMemberIds.push(payload.memberId);
                data.members = (data.members || []).filter(m => m.id !== payload.memberId);
                if (window.ClubDatabase && typeof window.ClubDatabase.deleteMember === "function") {
                  window.ClubDatabase.deleteMember(payload.memberId).catch(() => {});
                }
                changed = true;
              }
            } else if (payload.action === "DELETE_MEMBER" || payload.action === "MEMBER_DELETED") {
              data.deletedAppIds = data.deletedAppIds || [];
              data.deletedMemberIds = data.deletedMemberIds || [];
              if (payload.memberId) {
                if (!data.deletedMemberIds.includes(payload.memberId)) data.deletedMemberIds.push(payload.memberId);
                data.members = (data.members || []).filter(m => m.id !== payload.memberId);
                if (window.ClubDatabase && typeof window.ClubDatabase.deleteMember === "function") {
                  window.ClubDatabase.deleteMember(payload.memberId).catch(() => {});
                }
                changed = true;
              }
              if (payload.appId) {
                if (!data.deletedAppIds.includes(payload.appId)) data.deletedAppIds.push(payload.appId);
                data.applications = (data.applications || []).filter(a => a.id !== payload.appId);
                if (window.ClubDatabase && typeof window.ClubDatabase.deleteApplication === "function") {
                  window.ClubDatabase.deleteApplication(payload.appId).catch(() => {});
                }
                changed = true;
              }
            } else if (payload.action === "REGISTER_TEACHER") {
              if (payload.teacher && payload.teacher.id) {
                data.teachers = data.teachers || [];
                const exists = data.teachers.some(t => t.id === payload.teacher.id || (t.username && payload.teacher.username && t.username.toLowerCase() === payload.teacher.username.toLowerCase()));
                if (!exists) {
                  data.teachers.unshift(payload.teacher);
                  changed = true;
                }
              }
              if (payload.teacherApplication && payload.teacherApplication.id) {
                data.teacherApplications = data.teacherApplications || [];
                const exists = data.teacherApplications.some(a => a.id === payload.teacherApplication.id);
                if (!exists) {
                  data.teacherApplications.unshift(payload.teacherApplication);
                  changed = true;
                }
              }
            } else if (payload.action === "UPDATE_TEACHER_STATUS") {
              if (payload.teacherId && payload.status) {
                data.teachers = data.teachers || [];
                const t = data.teachers.find(item => item.id === payload.teacherId);
                if (t) {
                  t.status = payload.status;
                  changed = true;
                }
                data.teacherApplications = data.teacherApplications || [];
                const a = data.teacherApplications.find(item => item.teacherId === payload.teacherId || item.id === payload.applicationId);
                if (a) {
                  a.status = (payload.status === "Aktiv") ? "Təsdiqləndi" : payload.status;
                  changed = true;
                }
              }
            } else if (payload.action === "DELETE_TEACHER") {
              data.deletedTeacherIds = data.deletedTeacherIds || [];
              data.deletedAppIds = data.deletedAppIds || [];
              if (payload.teacherId && !data.deletedTeacherIds.includes(payload.teacherId)) {
                data.deletedTeacherIds.push(payload.teacherId);
              }
              if (payload.applicationId && !data.deletedAppIds.includes(payload.applicationId)) {
                data.deletedAppIds.push(payload.applicationId);
              }
              if (Array.isArray(payload.deletedTeacherIds)) {
                payload.deletedTeacherIds.forEach(id => {
                  if (!data.deletedTeacherIds.includes(id)) data.deletedTeacherIds.push(id);
                });
              }
              const delSet = new Set(data.deletedTeacherIds.map(x => String(x).toLowerCase()));
              data.teachers = (data.teachers || []).filter(item => 
                !delSet.has(String(item.id).toLowerCase()) && 
                !delSet.has(String(item.username || '').toLowerCase()) &&
                !delSet.has(String(item.email || '').toLowerCase())
              );
              data.teacherApplications = (data.teacherApplications || []).filter(item => 
                !delSet.has(String(item.id).toLowerCase()) && 
                !delSet.has(String(item.teacherId || '').toLowerCase()) && 
                !delSet.has(String(item.username || '').toLowerCase()) &&
                !delSet.has(String(item.email || '').toLowerCase()) &&
                !data.deletedAppIds.includes(item.id)
              );
              changed = true;
            } else if (payload.action === "ADD_TEACHER_ANNOUNCEMENT") {
              if (payload.announcement && payload.announcement.id) {
                data.teacherAnnouncements = data.teacherAnnouncements || [];
                const exists = data.teacherAnnouncements.some(a => a.id === payload.announcement.id);
                if (!exists) {
                  data.teacherAnnouncements.unshift(payload.announcement);
                  changed = true;
                }
              }
            } else if (payload.action === "DELETE_TEACHER_ANNOUNCEMENT") {
              if (payload.announcementId) {
                data.teacherAnnouncements = (data.teacherAnnouncements || []).filter(a => a.id !== payload.announcementId);
                changed = true;
              }
            } else if (payload.action === "MEETING_PERMISSION_REQUESTED" && payload.request && payload.request.id) {
              data.meetingRequests = Array.isArray(data.meetingRequests) ? data.meetingRequests : [];
              if (!data.meetingRequests.some(r => r && r.id === payload.request.id)) {
                data.meetingRequests.unshift(payload.request);
                changed = true;
              }
            } else if (payload.action === "MEETING_PERMISSION_DECIDED" && payload.requestId) {
              data.meetingRequests = Array.isArray(data.meetingRequests) ? data.meetingRequests : [];
              const req = data.meetingRequests.find(r => r && r.id === payload.requestId);
              if (req) {
                req.status = payload.status || req.status;
                req.decidedBy = payload.decidedBy || req.decidedBy;
                req.decidedAt = payload.decidedAt || new Date().toISOString();
                if (payload.meetingId) req.meetingId = payload.meetingId;
                changed = true;
              }
              if (payload.meeting && payload.meeting.id) {
                data.meetings = Array.isArray(data.meetings) ? data.meetings : [];
                if (!data.meetings.some(m => m && m.id === payload.meeting.id)) {
                  data.meetings.unshift(payload.meeting);
                  changed = true;
                }
              }
            } else if (payload.action === "COORDINATOR_EVENT_CREATED") {
              if (payload.event && payload.event.id) {
                data.events = Array.isArray(data.events) ? data.events : [];
                if (!data.events.some(ev => ev && ev.id === payload.event.id)) {
                  data.events.unshift(payload.event);
                  changed = true;
                }
              }
              if (payload.announcement && payload.announcement.id) {
                data.teacherAnnouncements = Array.isArray(data.teacherAnnouncements) ? data.teacherAnnouncements : [];
                if (!data.teacherAnnouncements.some(a => a && a.id === payload.announcement.id)) {
                  data.teacherAnnouncements.unshift(payload.announcement);
                  changed = true;
                }
              }
              if (payload.meeting && payload.meeting.id) {
                data.meetings = Array.isArray(data.meetings) ? data.meetings : [];
                if (!data.meetings.some(m => m && m.id === payload.meeting.id)) {
                  data.meetings.unshift(payload.meeting);
                  changed = true;
                }
              }
            }

            if (changed) {
              saveClubData(data);
              if (_isRealEngine(window.PresidentPortal)) {
                PresidentPortal.renderMetrics();
                PresidentPortal.renderApplicationsTable();
                if (PresidentPortal.renderTasksList) PresidentPortal.renderTasksList();
                if (PresidentPortal.renderAcademicSupervision) PresidentPortal.renderAcademicSupervision();
                if (PresidentPortal.renderMembersAccountsTable) PresidentPortal.renderMembersAccountsTable();
                if (PresidentPortal.renderTeachersAccountsTable) PresidentPortal.renderTeachersAccountsTable();
                if (PresidentPortal.renderMemberCustomTasks) PresidentPortal.renderMemberCustomTasks();
                if (PresidentPortal.renderMemberNotes) PresidentPortal.renderMemberNotes();
                if (PresidentPortal.renderProfileChangeLog) PresidentPortal.renderProfileChangeLog();
              }
              if (livePresidentAlert && typeof isPresidentLoggedIn === "function" && isPresidentLoggedIn()) {
                showToast(livePresidentAlert, "info");
              }
              if (_isRealEngine(window.MembersPortal)) {
                if (typeof MembersPortal.renderMemberDashboard === "function") MembersPortal.renderMemberDashboard();
                if (typeof MembersPortal.renderMembersDirectory === "function") MembersPortal.renderMembersDirectory();
                if (typeof MembersPortal.renderTeachersDirectory === "function") MembersPortal.renderTeachersDirectory();
                if (typeof MembersPortal.renderTasks === "function") MembersPortal.renderTasks();
              }
              if (_isRealEngine(window.TeacherPortal)) {
                if (typeof TeacherPortal.renderTeacherDashboard === "function") TeacherPortal.renderTeacherDashboard();
              }
              if (_isRealEngine(window.CoordinatorPortal)) {
                if (typeof CoordinatorPortal.renderDashboard === "function") CoordinatorPortal.renderDashboard();
              }
              if (_isRealEngine(window.BioMeetEngine)) {
                if (typeof BioMeetEngine.renderMeetings === "function") BioMeetEngine.renderMeetings();
                if (typeof BioMeetEngine.renderAllPortalMeetingRequests === "function") BioMeetEngine.renderAllPortalMeetingRequests();
              }
              if (typeof initEventsView === "function") {
                try { initEventsView(); } catch (e) {}
              }
              if (typeof updateAuthUI === "function") updateAuthUI();
            }
          }
        } catch (e) {}
      };
      sse.onerror = () => {
        // SSE reconnects automatically by browser spec
      };
    } catch (e) {}
  }
  // Defer real-time SSE & cloud registry hydration to idle time so LCP/FCP never contend,
  // and bind universal Cross-OS PWA wake/focus/online reconciliation so tablets/phones never drift.
  const runUnifiedCloudSync = (forceRegistry = false) => {
    if (typeof syncCloudApprovals === "function") {
      return syncCloudApprovals(null, { forceRegistry }).then(changed => {
        if (changed && typeof updateAuthUI === "function") updateAuthUI();
        return changed;
      }).catch(() => false);
    }
    return Promise.resolve(false);
  };

  const startBackgroundSync = () => {
    initRealtimeCloudSSE(false);
    runUnifiedCloudSync(false);
    if (window.CMSS && window.CMSS.sync && typeof window.CMSS.sync.bindCrossDeviceLifecycle === "function") {
      window.CMSS.sync.bindCrossDeviceLifecycle({
        cooldownMs: 12000,
        onReconnectSSE: () => initRealtimeCloudSSE(false),
        onSync: () => runUnifiedCloudSync(true)
      });
    }
  };
  if (window.CMSS && window.CMSS.scheduler) {
    window.CMSS.scheduler.whenIdle(startBackgroundSync, 1200);
  } else {
    setTimeout(startBackgroundSync, 400);
  }

  // Background Periodic Sync (15 saniyə) — only when backend /api/sync exists (skipped on static GitHub Pages)
  if (!window.CMSS || !window.CMSS.sync || window.CMSS.sync.hasServerApi()) {
    setInterval(() => {
      if (!document.hidden && navigator.onLine && typeof fetch === "function") {
        fetch("/api/sync?action=GET_ALL", { priority: "low" })
        .then(res => res.json())
        .then(res => {
          if (!res || !res.success) return;
          const data = getClubData();
          let changed = false;

          if (Array.isArray(res.tasks)) {
            data.tasks = data.tasks || [];
            res.tasks.forEach(st => {
              if (!st || !st.id) return;
              const idx = data.tasks.findIndex(t => t.id === st.id);
              if (idx === -1) {
                data.tasks.unshift(st);
                changed = true;
              } else if (JSON.stringify(data.tasks[idx]) !== JSON.stringify(st)) {
                data.tasks[idx] = { ...data.tasks[idx], ...st };
                changed = true;
              }
            });
          }

          if (Array.isArray(res.applications)) {
            data.applications = data.applications || [];
            res.applications.forEach(sa => {
              if (!sa || !sa.id) return;
              const idx = data.applications.findIndex(a => a.id === sa.id);
              if (idx === -1) {
                data.applications.unshift(sa);
                changed = true;
              }
            });
          }

          if (Array.isArray(res.members)) {
            data.members = data.members || [];
            res.members.forEach(sm => {
              if (!sm || !sm.username) return;
              const idx = data.members.findIndex(m => m.id === sm.id || (m.username && m.username.toLowerCase() === sm.username.toLowerCase()));
              if (idx === -1) {
                data.members.unshift(sm);
                changed = true;
              }
            });
          }

          if (Array.isArray(res.teachers)) {
            data.teachers = data.teachers || [];
            data.deletedTeacherIds = data.deletedTeacherIds || [];
            res.teachers.forEach(st => {
              if (!st || !st.id) return;
              if (data.deletedTeacherIds.includes(st.id) || (st.username && data.deletedTeacherIds.includes(st.username.toLowerCase()))) return;
              if (st.id === "teacher-fidan" || (st.username || "").toLowerCase() === "fidan") return;
              const idx = data.teachers.findIndex(t => t.id === st.id || (t.username && st.username && t.username.toLowerCase() === st.username.toLowerCase()));
              if (idx === -1) {
                data.teachers.unshift(st);
                changed = true;
              } else if (JSON.stringify(data.teachers[idx]) !== JSON.stringify(st)) {
                data.teachers[idx] = { ...data.teachers[idx], ...st };
                changed = true;
              }
            });
          }

          if (Array.isArray(res.teacherApplications)) {
            data.teacherApplications = data.teacherApplications || [];
            data.deletedAppIds = data.deletedAppIds || [];
            data.deletedTeacherIds = data.deletedTeacherIds || [];
            res.teacherApplications.forEach(sa => {
              if (!sa || !sa.id) return;
              if (data.deletedAppIds.includes(sa.id) || (sa.teacherId && data.deletedTeacherIds.includes(sa.teacherId))) return;
              if (sa.id === "teach-app-fidan" || sa.teacherId === "teacher-fidan" || (sa.username || "").toLowerCase() === "fidan") return;
              const idx = data.teacherApplications.findIndex(a => a.id === sa.id);
              if (idx === -1) {
                data.teacherApplications.unshift(sa);
                changed = true;
              } else if (JSON.stringify(data.teacherApplications[idx]) !== JSON.stringify(sa)) {
                data.teacherApplications[idx] = { ...data.teacherApplications[idx], ...sa };
                changed = true;
              }
            });
          }

          if (Array.isArray(res.teacherAnnouncements)) {
            data.teacherAnnouncements = data.teacherAnnouncements || [];
            res.teacherAnnouncements.forEach(san => {
              if (!san || !san.id) return;
              const idx = data.teacherAnnouncements.findIndex(an => an.id === san.id);
              if (idx === -1) {
                data.teacherAnnouncements.unshift(san);
                changed = true;
              }
            });
          }

          if (changed) {
            saveClubData(data);
            if (_isRealEngine(window.PresidentPortal)) {
              PresidentPortal.renderMetrics();
              PresidentPortal.renderApplicationsTable();
              if (PresidentPortal.renderTasksList) PresidentPortal.renderTasksList();
              if (PresidentPortal.renderAcademicSupervision) PresidentPortal.renderAcademicSupervision();
              if (PresidentPortal.renderMembersAccountsTable) PresidentPortal.renderMembersAccountsTable();
              if (PresidentPortal.renderTeachersAccountsTable) PresidentPortal.renderTeachersAccountsTable();
            }
            if (_isRealEngine(window.MembersPortal)) {
              if (typeof MembersPortal.renderMemberDashboard === "function") MembersPortal.renderMemberDashboard();
              if (typeof MembersPortal.renderMembersDirectory === "function") MembersPortal.renderMembersDirectory();
              if (typeof MembersPortal.renderTasks === "function") MembersPortal.renderTasks();
            }
            if (_isRealEngine(window.TeacherPortal)) {
              if (typeof TeacherPortal.renderTeacherDashboard === "function") TeacherPortal.renderTeacherDashboard();
            }
            if (typeof updateAuthUI === "function") updateAuthUI();
          }
        })
        .catch(() => {});
      }
    }, 15000);
  }
});

// Dinamik Hash dəyişməsinə nəzarət (URL-ə birbaşa #president-portal və ya #biomeet?room=...&session=... yazılarsa)
window.addEventListener("hashchange", () => {
  const rawHash = (window.location.hash || "").replace(/^#/, "").split("?")[0].trim();
  if (!rawHash) {
    if (typeof window.showEntryGateway === "function") window.showEntryGateway();
    return;
  }
  const hash = rawHash;
  if (hash === "president-portal" && !isPresidentLoggedIn()) {
    window.location.hash = "home";
    navigateTo("home");
    showToast("Bu eksklüziv Admin bölməsi yalnız Sistem İdarəçisi (Süleyman Hacızadə) üçün nəzərdə tutulub. Zəhmət olmasa daxil olun.", "warning");
    openPresidentLoginModal();
    return;
  }
  navigateTo(hash);
});

// Lightweight Horizontal Scroll Guard (avoids layout-thrashing scrollLeft reads on every frame)
let _scrollClampQueued = false;
window.addEventListener("scroll", () => {
  if (window.scrollX !== 0 && !_scrollClampQueued) {
    _scrollClampQueued = true;
    requestAnimationFrame(() => {
      _scrollClampQueued = false;
      if (window.scrollX !== 0) {
        window.scrollTo(0, window.scrollY);
      }
    });
  }
}, { passive: true });

// Toast System
function showToast(message, type = "info", onClick = null) {
  const container = document.getElementById("toastContainer");
  if (!container) return;

  const toast = document.createElement("div");
  let bg = "bg-slate-900 border-slate-700 text-white";
  let icon = "fa-circle-info text-cyan-400";

  if (type === "success") {
    bg = "bg-emerald-950 border-emerald-700/80 text-emerald-100";
    icon = "fa-circle-check text-emerald-400";
  } else if (type === "warning") {
    bg = "bg-amber-950 border-amber-700/80 text-amber-100";
    icon = "fa-triangle-exclamation text-amber-400";
  } else if (type === "error") {
    bg = "bg-rose-950 border-rose-700/80 text-rose-100";
    icon = "fa-circle-xmark text-rose-400";
  }

  const cursorClass = typeof onClick === "function" ? "cursor-pointer hover:scale-102 hover:border-teal-400" : "";
  toast.className = `flex items-center gap-3 px-4 py-3 rounded-xl border shadow-2xl transition-all duration-300 transform translate-y-2 opacity-0 text-sm font-medium ${cursorClass} ${bg}`;
  toast.innerHTML = `<i class="fa-solid ${icon} text-base shrink-0"></i> <span class="flex-1">${message}</span>`;

  if (typeof onClick === "function") {
    toast.addEventListener("click", () => {
      try { onClick(); } catch (e) {}
      toast.remove();
    });
  }

  container.appendChild(toast);

  requestAnimationFrame(() => {
    toast.classList.remove("translate-y-2", "opacity-0");
  });

  setTimeout(() => {
    toast.classList.add("opacity-0", "translate-y-2");
    setTimeout(() => toast.remove(), 300);
  }, 4500);
}
window.showToast = showToast;

// Navigation and Tab Switching
function navigateTo(sectionId) {
  sectionId = String(sectionId || "home").split("?")[0].trim() || "home";
  // Close entrance gateway whenever explicit navigation runs
  if (typeof window.dismissEntryGateway === "function") {
    window.dismissEntryGateway();
  }
  // Strict single-panel guards for role-protected portals
  if (sectionId === "admin-portal") sectionId = "president-portal";
  if (sectionId === "president-portal" && !isAdminLoggedIn()) {
    if (!guardSinglePortalSession("admin")) return;
    showToast("Bu eksklüziv Admin Paneli yalnız Süleyman Hacızadə (Sistem İdarəçisi) üçün nəzərdə tutulub.", "warning");
    window.location.hash = "home";
    openAdminLoginModal();
    return;
  }

  if (sectionId === "chairs-portal" && !isChairLoggedIn() && !isAdminLoggedIn()) {
    if (!guardSinglePortalSession("chair")) return;
    showToast("Sədrlər Panelinə giriş üçün təyin edilmiş hesabla daxil olun.", "info");
    openChairLoginModal();
    return;
  }

  if (sectionId === "coordinator-portal" && !isCoordinatorLoggedIn() && !isAdminLoggedIn()) {
    if (!guardSinglePortalSession("coordinator")) return;
    showToast("Bu idarəetmə bölməsi rəsmi Koordinatorlar Şurası (3 koordinator) üçündür. Zəhmət olmasa daxil olun.", "warning");
    window.location.hash = "home";
    openCoordinatorLoginModal("science");
    return;
  }

  if (sectionId === "teacher-portal" && !isTeacherLoggedIn()) {
    const active = getActivePortalSession();
    if (active && active.role !== "teacher") {
      guardSinglePortalSession("teacher");
      return;
    }
  }

  // Teacher portal: seamlessly open gateway or dashboard (only when already hydrated)
  if (sectionId === "teacher-portal" && _isRealEngine(window.TeacherPortal)) {
    TeacherPortal.renderTeacherDashboard();
  }

  const sections = document.querySelectorAll(".app-section");
  const navLinks = document.querySelectorAll(".nav-link");

  sections.forEach(s => s.classList.add("hidden"));
  navLinks.forEach(l => l.classList.remove("text-teal-400", "border-b-2", "border-teal-400"));

  // Ensure logo brand or other non-nav items never keep border-b-2 border-teal-400
  document.querySelectorAll(".border-b-2.border-teal-400:not(.nav-link)").forEach(el => {
    el.classList.remove("border-b-2", "border-teal-400");
  });

  const target = document.getElementById(sectionId);
  if (target) {
    target.classList.remove("hidden");
    document.documentElement.removeAttribute("data-initial-section");
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    document.documentElement.scrollLeft = 0;
    document.body.scrollLeft = 0;
  } else {
    document.documentElement.removeAttribute("data-initial-section");
  }

  const activeLink = document.querySelector(`.nav-link[data-target="${sectionId}"]`);
  if (activeLink) {
    activeLink.classList.add("text-teal-400", "border-b-2", "border-teal-400");
  }

  // Mobil alt naviqasiya zolağında aktiv tabı vurğula
  const mobileTabBtns = document.querySelectorAll(".mobile-tab-btn");
  mobileTabBtns.forEach(btn => {
    const isTarget = btn.getAttribute("data-target") === sectionId;
    btn.classList.toggle("text-teal-400", isTarget);
    btn.classList.toggle("text-slate-400", !isTarget);
    btn.classList.toggle("font-bold", isTarget);
  });

  window.location.hash = sectionId;

  // Dynamic SEO and Title synchronization for all URLs and paths
  const seoSectionMeta = {
    home: {
      title: "CarboxMol Scientific Society (CMSS) | Hesablama Biologiyası, Genomika & Süni İntellekt Mərkəzi",
      description: "CarboxMol Scientific Society (CMSS) — Qərbi Kaspi Universiteti və AR ETN MBİ (IMB) əməkdaşlığı ilə hesablama struktur biologiyası, Python, R və süni intellekt tədqiqat mərkəzi.",
      canonical: "https://cmss-org.github.io/#home"
    },
    documents: {
      title: "Rəsmi Sənədlər və Əsasnamə | CarboxMol Scientific Society (CMSS)",
      description: "Qərbi Kaspi Universiteti Bioinformatika Klubunun rəsmi əsasnaməsi, təşkilati strukturu, illik fəaliyyət planı, sillabusu və üzvlük sənədləri toplusu.",
      canonical: "https://cmss-org.github.io/documents/"
    },
    curriculum: {
      title: "28 Həftəlik Akademik Sillabus və Tədris Planı | CarboxMol Scientific Society (CMSS)",
      description: "Python, Biopython, R Bioconductor, DESeq2, Linux/Bash, zülalların 3D vizuallaşdırılması (AlphaFold, PyMOL, ChimeraX, Carbox & CarboxMol) və maşın öyrənməsi üzrə tam illik tədris planı.",
      canonical: "https://cmss-org.github.io/curriculum/"
    },
    biotools: {
      title: "Bioinformatika Alətləri (Carbox, CarboxMol, AlphaFold, PyMOL) | CarboxMol Scientific Society (CMSS)",
      description: "Carbox (həndəsi analiz), CarboxMol (3D vizualizator), AlphaFold, PyMOL, ChimeraX, Coot, GemmiMol, Biopython, DESeq2 və BioMeet alətləri toplusu.",
      canonical: "https://cmss-org.github.io/biotools/"
    },
    resources: {
      title: "Elmi Resurslar və Rəqəmsal Kitabxana | CarboxMol Scientific Society (CMSS)",
      description: "Bioinformatika, Molekulyar Biologiya, Biokimya və Genetika üzrə qlobal və yerli akademik dərsliklər, vəsaitlər və metodik bazası.",
      canonical: "https://cmss-org.github.io/resources/"
    },
    events: {
      title: "Elmi Seminarlar, Vorkşoplar və Hakatonlar | CarboxMol Scientific Society (CMSS)",
      description: "Prof. Qərib Mürşüdov (Cambridge MRC LMB) və beynəlxalq alimlərin iştirakı ilə elmi seminarlar, laboratoriya vorkşopları və tələbə hakatonları.",
      canonical: "https://cmss-org.github.io/events/"
    },
    announcements: {
      title: "Rəsmi Elanlar, Təlimlər və Xəbərlər | CarboxMol Scientific Society (CMSS)",
      description: "CarboxMol Scientific Society (CMSS) rəsmi elanları: Tezliklə beynəlxalq təcrübəli mütəxəssislərlə tam ödənişsiz bioinformatika təlimləri başlayır, elmi seminarlar və laboratoriya xəbərləri.",
      canonical: "https://cmss-org.github.io/announcements/"
    },
    collaborators: {
      title: "Beynəlxalq Alimlər və Tərəfdaş Təşkilatlar | CarboxMol Scientific Society (CMSS)",
      description: "Cambridge Universiteti MRC LMB, Oxford Universiteti, AR ETN Molekulyar Biologiya İnstitutu və Qərbi Kaspi Universiteti alimləri ilə beynəlxalq elmi əlaqələr.",
      canonical: "https://cmss-org.github.io/collaborators/"
    },
    coordinators: {
      title: "Koordinatorlar | CarboxMol Scientific Society (CMSS)",
      description: "CarboxMol Scientific Society (CMSS) elmi və media koordinasiya heyəti, fəaliyyət istiqamətləri və cəmiyyətin akademik təşkilati strukturu.",
      canonical: "https://cmss-org.github.io/#coordinators"
    },
    "coordinator-portal": {
      title: "Koordinator İdarəetmə Paneli (Elm & Media) | CarboxMol Scientific Society (CMSS)",
      description: "CarboxMol Scientific Society (CMSS) Elm və Media koordinatorları üçün manual təlim təşkili, BioMeet dərs açılışı və tələbə dərs icazələrinin idarə edilməsi paneli.",
      canonical: "https://cmss-org.github.io/#coordinator-portal"
    },
    biomeet: {
      title: "BioMeet: Canlı Elmi Otaqlar və Video Konfrans | CarboxMol Scientific Society (CMSS)",
      description: "Bioinformatika dərsləri, laboratoriya tədqiqatları və virtual elmi müzakirələr üçün inteqrasiya olunmuş WebRTC canlı video konfrans mühiti.",
      canonical: "https://cmss-org.github.io/biomeet/"
    },
    "members-portal": {
      title: "Tələbə və Tədqiqatçı Şəxsi Kabineti | CarboxMol Scientific Society (CMSS)",
      description: "Klub üzvləri üçün fərdi laboratoriya tapşırıqları, elmi müzakirələr, irəliləyiş göstəriciləri və nailiyyət sertifikatları portalı.",
      canonical: "https://cmss-org.github.io/#members-portal"
    },
    "teacher-portal": {
      title: "Müəllim və Mentor İdarəetmə Paneli | CarboxMol Scientific Society (CMSS)",
      description: "Akademik mentorlar və müəllimlər üçün tələbə qiymətləndirmə, tapşırıq monitorinqi və laboratoriya idarəetmə paneli.",
      canonical: "https://cmss-org.github.io/#teacher-portal"
    },
    "chairs-portal": {
      title: "Sədrlər Paneli | CarboxMol Scientific Society (CMSS)",
      description: "CMSS Koordinatorlar Şurasının konsensus qərarı ilə təyin edilən Sədrlər üçün idarəetmə və nəzarət paneli.",
      canonical: "https://cmss-org.github.io/#chairs-portal"
    },
    "president-portal": {
      title: "Eksklüziv Admin Paneli (Sistem İdarəçisi) | CarboxMol Scientific Society (CMSS)",
      description: "CarboxMol Scientific Society (CMSS) Yaradıcı və Baş Sistem İdarəçisi Süleyman Hacızadə üçün şifrəli seyf, bütün üzvlər, müəllimlər, koordinatorlar, tapşırıqlar və qiymətlər üzərində tam idarəetmə paneli.",
      canonical: "https://cmss-org.github.io/#admin-portal"
    },
    register: {
      title: "Kluba Qeydiyyat və Üzvlük Forması | CarboxMol Scientific Society (CMSS)",
      description: "Qərbi Kaspi Universiteti və respublikanın bütün universitet tələbələri üçün CarboxMol Scientific Society (CMSS)-ə rəsmi qeydiyyat və üzvlük forması.",
      canonical: "https://cmss-org.github.io/register/"
    }
  };

  const metaInfo = seoSectionMeta[sectionId] || seoSectionMeta.home;
  if (window.SeoResponsiveEngine) {
    window.SeoResponsiveEngine.syncSeo(sectionId);
  } else if (metaInfo) {
    document.title = metaInfo.title;
    const descEl = document.getElementById("seoDescription") || document.querySelector('meta[name="description"]');
    if (descEl) descEl.setAttribute("content", metaInfo.description);
    const ogTitleEl = document.getElementById("ogTitle") || document.querySelector('meta[property="og:title"]');
    if (ogTitleEl) ogTitleEl.setAttribute("content", metaInfo.title);
    const ogDescEl = document.getElementById("ogDescription") || document.querySelector('meta[property="og:description"]');
    if (ogDescEl) ogDescEl.setAttribute("content", metaInfo.description);
    const ogUrlEl = document.getElementById("ogUrl") || document.querySelector('meta[property="og:url"]');
    if (ogUrlEl) ogUrlEl.setAttribute("content", metaInfo.canonical);
    const canonEl = document.getElementById("seoCanonical") || document.querySelector('link[rel="canonical"]');
    if (canonEl) canonEl.setAttribute("href", metaInfo.canonical);
  }

  // Hydrate lazy feature modules on demand and refresh the target section cleanly
  const renderSectionPortals = () => {
    if (sectionId === "president-portal" && _isRealEngine(window.PresidentPortal)) {
      PresidentPortal.renderMetrics();
      PresidentPortal.renderApplicationsTable();
      if (PresidentPortal.renderTasksList) PresidentPortal.renderTasksList();
      if (PresidentPortal.renderAcademicSupervision) PresidentPortal.renderAcademicSupervision();
      if (PresidentPortal.renderMembersAccountsTable) PresidentPortal.renderMembersAccountsTable();
      if (PresidentPortal.renderTeachersAccountsTable) PresidentPortal.renderTeachersAccountsTable();
      if (PresidentPortal.renderProfileChangeLog) PresidentPortal.renderProfileChangeLog();
      if (PresidentPortal.renderMemberCustomTasks) PresidentPortal.renderMemberCustomTasks();
      if (PresidentPortal.renderMemberNotes) PresidentPortal.renderMemberNotes();
      if (PresidentPortal.renderEventsTable) PresidentPortal.renderEventsTable();
      if (window.AdminSuperControl && typeof window.AdminSuperControl.renderAll === "function") {
        window.AdminSuperControl.renderAll();
      }
      if (PresidentPortal.startAutoSync) PresidentPortal.startAutoSync();
      else if (PresidentPortal.syncFromCloud) PresidentPortal.syncFromCloud(true);
      if (typeof PresidentPortal.fetchFromFormSubmitApi === "function") {
        PresidentPortal.fetchFromFormSubmitApi(null, true);
      }
    } else if (_isRealEngine(window.PresidentPortal) && PresidentPortal.stopAutoSync) {
      PresidentPortal.stopAutoSync();
    }
    if (sectionId === "chairs-portal" && window.AdminSuperControl && typeof window.AdminSuperControl.renderChairsPortal === "function") {
      window.AdminSuperControl.renderChairsPortal();
    }
    if (sectionId === "members-portal" && _isRealEngine(window.MembersPortal)) {
      if (MembersPortal.renderMemberDashboard) {
        MembersPortal.renderMemberDashboard();
      } else {
        if (MembersPortal.renderTasks) MembersPortal.renderTasks();
        MembersPortal.renderDiscussions();
        MembersPortal.renderProgressTracker();
      }
      if (typeof MembersPortal.renderMembersDirectory === "function") {
        MembersPortal.renderMembersDirectory();
      }
      if (typeof MembersPortal.renderTeachersDirectory === "function") {
        MembersPortal.renderTeachersDirectory();
      }
    }
    if (sectionId === "teacher-portal" && _isRealEngine(window.TeacherPortal)) {
      TeacherPortal.renderTeacherDashboard();
    }
    if (sectionId === "collaborators" && _isRealEngine(window.CollaboratorsEngine)) {
      CollaboratorsEngine.renderCollaborators();
    }
    if (sectionId === "coordinators" && _isRealEngine(window.CoordinatorsEngine)) {
      CoordinatorsEngine.renderCoordinators();
    }
    if (sectionId === "coordinator-portal" && _isRealEngine(window.CoordinatorPortal)) {
      CoordinatorPortal.renderDashboard();
    }
    if (sectionId === "resources" && _isRealEngine(window.ResourcesEngine)) {
      ResourcesEngine.renderResourcesGrid();
    }
    if (sectionId === "biomeet" && _isRealEngine(window.BioMeetEngine)) {
      if (typeof BioMeetEngine.applyDeepLinkFromHash === "function") BioMeetEngine.applyDeepLinkFromHash(false);
      if (BioMeetEngine.access && typeof BioMeetEngine.access.syncGateUI === "function") BioMeetEngine.access.syncGateUI();
      BioMeetEngine.renderRoomsList();
      BioMeetEngine.renderMeetings();
      BioMeetEngine.renderRecordingsArchive();
      BioMeetEngine.updateLocalParticipantUI();
      BioMeetEngine.announceRoomPresence();
    }
    if (sectionId === "biotools" && _isRealEngine(window.BioconductorEngine)) {
      if (!window.BioconductorEngine._initialized) {
        window.BioconductorEngine._initialized = true;
        window.BioconductorEngine.init();
      }
      if (typeof initBioToolsView === "function" && !window._bioToolsBound) {
        window._bioToolsBound = true;
        initBioToolsView();
      }
    }
    // Bilingual translation re-sync on navigation (only when English active)
    if (window.CarboxMolI18n && window.CarboxMolI18n.getLanguage() === "en") {
      if (window.CMSS && window.CMSS.scheduler) {
        window.CMSS.scheduler.scheduleFrame("i18n-nav-sync", () => window.CarboxMolI18n.setLanguage("en"));
      } else {
        setTimeout(() => window.CarboxMolI18n.setLanguage("en"), 20);
      }
    }
  };

  const needsCanonicalSync = sectionId === "president-portal" || sectionId === "members-portal" || sectionId === "teacher-portal";
  if (needsCanonicalSync) {
    paintCanonicalCounterBadges();
  }

  const waitFastRegistry = () => {
    if (!needsCanonicalSync || typeof hydrateOfficialRegistryFast !== "function") return Promise.resolve();
    return Promise.race([
      hydrateOfficialRegistryFast().catch(() => false),
      new Promise(resolve => setTimeout(resolve, 550))
    ]);
  };

  if (window.CMSS && window.CMSS.router) {
    Promise.all([
      window.CMSS.router.hydrateSection(sectionId),
      waitFastRegistry()
    ]).then(() => {
      paintCanonicalCounterBadges();
      renderSectionPortals();
    }).catch((err) => {
      console.error(`[CMSS:Router] Hydration error for "${sectionId}":`, err);
    });
  } else {
    waitFastRegistry().then(() => {
      paintCanonicalCounterBadges();
      renderSectionPortals();
    });
  }
}
window.navigateTo = navigateTo;
window.showSection = navigateTo;

function initNavigation() {
  document.querySelectorAll("[data-target]").forEach(btn => {
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      const target = btn.getAttribute("data-target");
      navigateTo(target);

      // Close mobile menu if open
      const mobileMenu = document.getElementById("mobileMenu");
      if (mobileMenu && !mobileMenu.classList.contains("hidden")) {
        mobileMenu.classList.add("hidden");
      }
    });
  });

  // Mobile menu toggle
  const mobileToggle = document.getElementById("mobileMenuToggle");
  const mobileMenu = document.getElementById("mobileMenu");
  if (mobileToggle && mobileMenu) {
    mobileToggle.addEventListener("click", () => {
      mobileMenu.classList.toggle("hidden");
    });
  }
}

// Render Documents
function initDocumentsView() {
  const container = document.getElementById("documentsGrid");
  if (!container) return;

  const data = getClubData();
  const docs = data.documents || [];

  container.innerHTML = docs.map(doc => `
    <div class="bg-slate-900/80 border border-slate-800 rounded-2xl p-6 hover:border-teal-500/40 transition duration-300 flex flex-col justify-between group shadow-lg shadow-black/20">
      <div>
        <div class="flex items-center justify-between mb-4">
          <div class="w-12 h-12 rounded-xl bg-teal-950/60 border border-teal-800/40 flex items-center justify-center text-teal-400 text-xl group-hover:scale-110 transition duration-300">
            <i class="fa-solid ${doc.icon}"></i>
          </div>
          <span class="text-xs px-2.5 py-1 rounded-full font-medium bg-slate-800 text-slate-300 border border-slate-700">
            ${doc.category}
          </span>
        </div>
        <h4 class="text-lg font-bold text-white mb-1 group-hover:text-teal-300 transition">${doc.title}</h4>
        <p class="text-xs text-teal-400/80 mb-3 font-medium">${doc.subtitle}</p>
        <p class="text-xs text-slate-400 leading-relaxed mb-6">${doc.description}</p>
      </div>

      <div class="pt-4 border-t border-slate-800/80 flex items-center justify-between gap-2">
        <button onclick="openDocumentPreview('${doc.id}')" class="flex-1 py-2 px-3 rounded-lg bg-teal-600/20 hover:bg-teal-600/30 text-teal-300 border border-teal-500/30 text-xs font-semibold flex items-center justify-center gap-1.5 transition">
          <i class="fa-solid fa-eye"></i> İncələ
        </button>
        <a href="${doc.pdfUrl}" target="_blank" rel="noopener noreferrer" class="p-2 rounded-lg bg-rose-950/60 hover:bg-rose-900 text-rose-300 border border-rose-800/80 text-xs flex items-center gap-1 transition" title="${doc.title} PDF-ni yeni tabda aç">
          <i class="fa-solid fa-arrow-up-right-from-square text-rose-400"></i> <span class="text-[11px] font-semibold">PDF Aç</span>
        </a>
        ${doc.docxUrl ? `<a href="${doc.docxUrl}" download class="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs transition" title="Word (.docx) Yüklə"><i class="fa-solid fa-file-word text-blue-400"></i></a>` : ''}
      </div>
    </div>
  `).join("");
}

// Modal Document Previewer (Uses inAppDocViewer for full Web & PWA back navigation)
async function openDocumentPreview(docId) {
  const data = getClubData();
  const doc = (data.documents || []).find(d => d.id === docId);
  if (!doc) return;

  // Lazy-load 163 KB doc-contents.js ONLY on first document preview click
  if (!window.DOCUMENT_CONTENTS && window.CMSS && window.CMSS.loader) {
    try {
      await window.CMSS.loader.load("doc-contents");
    } catch (e) {}
  }

  const keyMap = {
    "01_erize": "01_Muraciet_Erizesi",
    "02_esasname": "02_Esasname",
    "03_struktur": "03_Teshkilati_Struktur",
    "04_plan": "04_Illik_Fealiyyet_Plani_ve_Sillabus",
    "05_uzvluk": "05_Uzvluk_Formasi",
    "06_elmi_koordinator": "06_Elm_ve_Tedris_Koordinatoru_Vezife_Telimati",
    "07_teshkilat_media_koordinatoru": "07_Teshkilat_ve_Media_Koordinatoru_Vezife_Telimati",
    "08_cari_veziyyet_plan": "08_CMSS_Cari_Veziyyet_Missiya_ve_Inkishaf_Plani_2026",
    "tam_paket": "WCU_Bioinformatika_Klubu_Tam_Paket"
  };
  const docKey = keyMap[docId] || docId;
  const rawText = window.DOCUMENT_CONTENTS && window.DOCUMENT_CONTENTS[docKey] ? window.DOCUMENT_CONTENTS[docKey] : "";

  inAppDocViewer.open({
    title: doc.title,
    type: doc.category || "Sənəd",
    url: doc.pdfUrl || "",
    rawContent: rawText || doc.description
  });
}
window.openDocumentPreview = openDocumentPreview;

// ==========================================
// IN-APP DOCUMENT VIEWER CONTROLLER (WEB & PWA ZERO-DOWNLOAD READER)
// ==========================================
const inAppDocViewer = {
  currentDoc: null,

  openTaskDoc(taskId) {
    const data = getClubData();
    const task = (data.tasks || []).find(t => t.id === taskId);
    if (!task || !task.document) {
      showToast("Bu tapşırıqda əlavə sənəd tapılmadı.", "warning");
      return;
    }
    this.open({
      title: task.document.name || (task.title + " - Sənəd"),
      type: task.document.type || "sənəd",
      size: task.document.size || "",
      url: task.document.url || "",
      rawContent: task.document.rawContent || ""
    });
  },

  open(doc) {
    this.currentDoc = doc;
    const modal = document.getElementById("inAppDocViewerModal");
    const titleEl = document.getElementById("inAppDocViewerTitle");
    const badgeEl = document.getElementById("inAppDocViewerTypeBadge");
    const bodyEl = document.getElementById("inAppDocViewerBody");

    if (!modal || !bodyEl) return;

    if (titleEl) titleEl.innerText = doc.title || "Sənəd";
    if (badgeEl) badgeEl.innerText = (doc.type || "DOC").toUpperCase();

    // Push history state so browser & device back buttons work seamlessly in PWA and Web
    try {
      window.history.pushState({ inAppDocViewer: true }, "");
    } catch (e) {}

    document.body.classList.add("overflow-hidden");
    modal.classList.remove("hidden");

    this.renderContent(doc, bodyEl);
  },

  renderContent(doc, container) {
    const type = (doc.type || "").toLowerCase();
    const url = doc.url || "";
    const raw = doc.rawContent || "";

    // 1. FASTA / PDB / Nucleotide sequence format
    if (type.includes("fasta") || (raw && raw.trim().startsWith(">"))) {
      container.innerHTML = this.renderFastaViewer(doc);
      return;
    }

    // 2. Markdown format
    if (type.includes("markdown") || type.includes("md") || raw.includes("## ") || raw.includes("```")) {
      container.innerHTML = this.renderMarkdownViewer(doc);
      return;
    }

    // 3. CSV format
    if (type.includes("csv") || (raw && raw.includes(",") && raw.split("\n").length > 3)) {
      container.innerHTML = this.renderCsvViewer(doc);
      return;
    }

    // 4. PDF format
    if (type.includes("pdf") || (url && url.toLowerCase().endsWith(".pdf")) || (url && url.startsWith("data:application/pdf"))) {
      if (url) {
        container.innerHTML = `
          <div class="w-full h-full min-h-[82vh] flex flex-col rounded-2xl overflow-hidden bg-slate-900 border border-slate-800 shadow-2xl">
            <iframe src="${url}#toolbar=0" class="w-full flex-1 min-h-[82vh] border-0 bg-slate-900" title="${escapeHtml(doc.title)}"></iframe>
          </div>
        `;
        return;
      }
    }

    // 5. Office Documents (docx, xlsx, pptx) with external URL
    if (url && (url.endsWith(".docx") || url.endsWith(".doc") || url.endsWith(".xlsx") || url.endsWith(".pptx"))) {
      if (url.startsWith("http")) {
        const viewerUrl = `https://docs.google.com/viewer?url=${encodeURIComponent(url)}&embedded=true`;
        container.innerHTML = `
          <div class="w-full h-full min-h-[82vh] flex flex-col rounded-2xl overflow-hidden bg-slate-900 border border-slate-800 shadow-2xl">
            <iframe src="${viewerUrl}" class="w-full flex-1 min-h-[82vh] border-0" title="${escapeHtml(doc.title)}"></iframe>
          </div>
        `;
        return;
      }
    }

    // 6. Generic Text / Code / Fallback viewer
    if (raw) {
      container.innerHTML = `
        <div class="max-w-5xl mx-auto space-y-4">
          <div class="flex items-center justify-between p-3 rounded-xl bg-slate-900 border border-slate-800 text-xs">
            <span class="text-teal-400 font-mono"><i class="fa-solid fa-code mr-1"></i> Format: ${(doc.type || 'Mətn').toUpperCase()}</span>
            <span class="text-slate-400">${raw.length} simvol</span>
          </div>
          <pre class="bg-slate-900/90 border border-slate-800 p-6 rounded-2xl text-xs font-mono text-slate-200 overflow-x-auto whitespace-pre-wrap leading-relaxed shadow-xl"><code>${escapeHtml(raw)}</code></pre>
        </div>
      `;
      return;
    }

    if (url) {
      container.innerHTML = `
        <div class="w-full h-full min-h-[82vh] flex flex-col rounded-2xl overflow-hidden bg-slate-900 border border-slate-800 shadow-2xl">
          <iframe src="${url}" class="w-full flex-1 min-h-[82vh] border-0" title="${escapeHtml(doc.title)}"></iframe>
        </div>
      `;
      return;
    }

    container.innerHTML = `
      <div class="py-20 text-center text-slate-400">
        <i class="fa-solid fa-file-circle-exclamation text-4xl mb-3 text-amber-400 block"></i>
        <h4 class="text-lg font-bold text-white mb-1">${escapeHtml(doc.title)}</h4>
        <p class="text-xs">Bu sənədin saytdaxili mətni hazırlanma mərhələsindədir.</p>
      </div>
    `;
  },

  renderFastaViewer(doc) {
    const raw = doc.rawContent || "";
    const lines = raw.trim().split("\n");
    const header = lines[0].startsWith(">") ? lines[0] : ">Ardıcıllıq";
    const seq = lines.filter(l => !l.startsWith(">")).join("").toUpperCase();

    const len = seq.length;
    const gCount = (seq.match(/G/g) || []).length;
    const cCount = (seq.match(/C/g) || []).length;
    const aCount = (seq.match(/A/g) || []).length;
    const tCount = (seq.match(/T/g) || []).length;
    const gcPct = len > 0 ? ((gCount + cCount) / len * 100).toFixed(2) : 0;

    return `
      <div class="max-w-5xl mx-auto space-y-4">
        <!-- FASTA Header Card -->
        <div class="bg-slate-900/95 border border-teal-500/40 p-4 sm:p-5 rounded-2xl space-y-3">
          <div class="flex items-start justify-between gap-3">
            <div>
              <span class="text-[10px] font-bold uppercase tracking-wider text-teal-400 px-2 py-0.5 rounded bg-teal-950 border border-teal-800 font-mono">FASTA Sekvens Bazası</span>
              <h3 class="text-sm sm:text-base font-bold text-white font-mono mt-1">${escapeHtml(header)}</h3>
            </div>
            <button onclick="inAppDocViewer.copySequence('${seq}')" class="px-3 py-1.5 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 transition shadow">
              <i class="fa-regular fa-copy"></i> Sekvensi Kopyala
            </button>
          </div>

          <!-- Sequence Metrics Grid -->
          <div class="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-2 border-t border-slate-800 text-xs">
            <div class="p-2.5 rounded-xl bg-slate-950 border border-slate-800 text-center">
              <span class="text-[10px] text-slate-400 block">Uzunluq (bp):</span>
              <strong class="text-white font-mono text-sm">${len.toLocaleString()} bp</strong>
            </div>
            <div class="p-2.5 rounded-xl bg-slate-950 border border-slate-800 text-center">
              <span class="text-[10px] text-slate-400 block">GC Nisbəti:</span>
              <strong class="text-teal-400 font-mono text-sm">${gcPct}%</strong>
            </div>
            <div class="p-2.5 rounded-xl bg-slate-950 border border-slate-800 text-center">
              <span class="text-[10px] text-emerald-400 block">A (Adenin):</span>
              <strong class="text-white font-mono text-xs">${aCount}</strong>
            </div>
            <div class="p-2.5 rounded-xl bg-slate-950 border border-slate-800 text-center">
              <span class="text-[10px] text-rose-400 block">T (Timin):</span>
              <strong class="text-white font-mono text-xs">${tCount}</strong>
            </div>
            <div class="p-2.5 rounded-xl bg-slate-950 border border-slate-800 text-center">
              <span class="text-[10px] text-amber-400 block">G & C:</span>
              <strong class="text-white font-mono text-xs">${gCount + cCount}</strong>
            </div>
          </div>
        </div>

        <!-- Sequence High-Tech Monospace Block -->
        <div class="bg-slate-950 border border-slate-800 rounded-2xl p-4 sm:p-6 overflow-x-auto shadow-2xl">
          <div class="font-mono text-xs text-slate-300 leading-relaxed tracking-wider break-all whitespace-pre-wrap select-all">
            ${escapeHtml(seq)}
          </div>
        </div>
      </div>
    `;
  },

  formatMarkdown(raw) {
    if (!raw) return "";

    // Replace any legacy flowchart/mermaid raw blocks if present
    raw = raw.replace(/```mermaid[\s\S]*?```/g, "");
    raw = raw.replace(/flowchart TD[\s\S]*?(\n\n|$)/g, "");

    const lines = raw.split("\n");
    let html = "";
    let inList = false;
    let listType = "ul";
    let inTable = false;
    let tableRows = [];
    let inCode = false;
    let codeBuffer = [];

    const closeList = () => {
      if (inList) {
        html += listType === "ul" ? "</ul>" : "</ol>";
        inList = false;
      }
    };

    const formatInline = (text) => {
      let t = escapeHtml(text);
      t = t.replace(/\*\*(.+?)\*\*/g, '<strong class="text-white font-semibold">$1</strong>');
      t = t.replace(/\*(.+?)\*/g, '<em class="text-slate-300">$1</em>');
      t = t.replace(/`([^`]+)`/g, '<code class="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800 text-teal-300 font-mono text-[11px]">$1</code>');
      t = t.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer" class="text-teal-400 hover:text-teal-300 underline font-medium">$1</a>');
      return t;
    };

    const flushTable = () => {
      if (!inTable || tableRows.length === 0) return;
      const headerRow = tableRows[0];
      const dataRows = tableRows.slice(1).filter(r => !r.every(c => /^[-:\s]+$/.test(c)));
      
      html += `
        <div class="overflow-x-auto my-6 rounded-2xl border border-slate-800 bg-slate-950/90 shadow-2xl">
          <table class="w-full text-xs text-left text-slate-200">
            <thead class="bg-slate-900/90 text-teal-300 uppercase font-semibold text-[11px] border-b border-slate-800">
              <tr>
                ${headerRow.map(c => `<th class="px-4 py-3 whitespace-nowrap">${formatInline(c.trim())}</th>`).join("")}
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-800/60">
              ${dataRows.map(row => `
                <tr class="hover:bg-slate-900/40 transition">
                  ${row.map(c => `<td class="px-4 py-2.5 leading-relaxed">${formatInline(c.trim())}</td>`).join("")}
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>
      `;
      inTable = false;
      tableRows = [];
    };

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const trimmed = line.trim();

      // Code blocks
      if (trimmed.startsWith("```")) {
        if (inCode) {
          html += `<pre class="my-4 p-4 rounded-xl bg-slate-950 border border-slate-800 font-mono text-xs overflow-x-auto text-emerald-400"><code>${escapeHtml(codeBuffer.join("\n"))}</code></pre>`;
          codeBuffer = [];
          inCode = false;
        } else {
          closeList();
          flushTable();
          inCode = true;
        }
        continue;
      }
      if (inCode) {
        codeBuffer.push(line);
        continue;
      }

      // Detect hierarchy section and render high-tech org chart card
      if (trimmed.includes("Təşkilati İyerarxiya") || (trimmed.includes("Klub Sədri") && trimmed.includes("President") && lines[i + 1] && (lines[i + 1].includes("Klub Üzvləri") || lines[i + 1].includes("└──")))) {
        closeList();
        flushTable();
        html += `
          <div class="my-6 p-6 rounded-2xl bg-gradient-to-b from-slate-900/90 via-slate-900 to-slate-950 border border-teal-500/30 shadow-2xl">
            <div class="text-[11px] font-bold text-teal-400 uppercase tracking-widest text-center mb-4 flex items-center justify-center gap-2">
              <i class="fa-solid fa-sitemap"></i> Təşkilati İdarəetmə Strukturu
            </div>
            <div class="flex flex-col items-center gap-3 max-w-lg mx-auto">
              <div class="w-full p-4 rounded-2xl bg-gradient-to-r from-teal-950/80 via-slate-900 to-teal-950/80 border border-teal-500/40 text-center shadow-lg">
                <span class="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-teal-500/20 text-teal-300 border border-teal-500/30 uppercase tracking-wider mb-1.5">
                  <i class="fa-solid fa-crown text-amber-400 mr-1"></i> Koordinatorlar Şurası (3 Koordinator)
                </span>
                <h5 class="text-base font-extrabold text-white">Süleyman Mehdi oğlu Hacızadə</h5>
                <p class="text-xs text-slate-300 mt-0.5">WCU Biologiya &amp; ETN Molekulyar Biologiya İnstitutu (Böyük Laborant)</p>
              </div>
              <div class="flex flex-col items-center text-teal-400 my-0.5">
                <div class="w-0.5 h-5 bg-gradient-to-b from-teal-400 to-indigo-500"></div>
                <i class="fa-solid fa-chevron-down text-xs text-indigo-400"></i>
              </div>
              <div class="w-full p-4 rounded-2xl bg-gradient-to-r from-indigo-950/70 via-slate-900 to-indigo-950/70 border border-indigo-500/40 text-center shadow-lg">
                <span class="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 uppercase tracking-wider mb-1.5">
                  <i class="fa-solid fa-chalkboard-user text-indigo-400 mr-1"></i> Dəvətli Beynəlxalq Alimlər &amp; Akademik Müəllimlər
                </span>
                <p class="text-[11px] text-cyan-300 font-semibold">Dəvətli Alimlər: Prof. Qərib Mürşüdov (MRC LMB / ETN MBİ) • Elbay Əliyev (Univ. of Colorado Anschutz)</p>
                <p class="text-xs text-slate-200 font-semibold mt-1">Müəllimlər: Fidan Məhərrəmova (ICL) • Leyla Budaqova (WCU / ETN MBİ) • Süsən Həsənova (BDU) • Sefanya Hacızadə (WCU)</p>
              </div>
              <div class="flex flex-col items-center text-teal-400 my-0.5">
                <div class="w-0.5 h-5 bg-gradient-to-b from-indigo-400 to-teal-500"></div>
                <i class="fa-solid fa-chevron-down text-xs"></i>
              </div>
              <div class="w-full p-4 rounded-2xl bg-slate-900/90 border border-slate-700/80 text-center shadow-lg">
                <span class="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-800 text-teal-300 border border-slate-700 uppercase tracking-wider mb-1.5">
                  <i class="fa-solid fa-users text-teal-400 mr-1"></i> Klub Üzvləri (Members)
                </span>
                <p class="text-xs text-slate-200 font-medium">Biologiya, Biotexnologiya və İT Tələbələri</p>
              </div>
            </div>
          </div>
        `;
        if (lines[i + 1] && (lines[i + 1].includes("Klub Üzvləri") || lines[i + 1].includes("└──"))) i++;
        continue;
      }

      // Tree node
      if (trimmed.startsWith("└──")) {
        closeList();
        flushTable();
        html += `<div class="ml-6 my-1.5 pl-3 border-l-2 border-teal-500/40 text-teal-300 text-xs sm:text-sm font-medium flex items-center gap-2">${formatInline(trimmed.replace(/^└──\s*/, ""))}</div>`;
        continue;
      }

      // Tables
      if (trimmed.startsWith("|") && trimmed.endsWith("|")) {
        closeList();
        inTable = true;
        const cells = trimmed.split("|").slice(1, -1);
        tableRows.push(cells);
        continue;
      } else if (inTable) {
        flushTable();
      }

      // Empty line
      if (!trimmed) {
        closeList();
        continue;
      }

      // Horizontal rule
      if (trimmed === "---" || trimmed === "***" || trimmed === "___") {
        closeList();
        html += '<hr class="my-6 border-slate-800" />';
        continue;
      }

      // Headings
      if (trimmed.startsWith("#### ")) {
        closeList();
        html += `<h4 class="text-sm sm:text-base font-semibold text-teal-400 mt-5 mb-2">${formatInline(trimmed.slice(5))}</h4>`;
        continue;
      }
      if (trimmed.startsWith("### ")) {
        closeList();
        html += `<h3 class="text-base sm:text-lg font-bold text-white mt-6 mb-2.5 flex items-center gap-2">${formatInline(trimmed.slice(4))}</h3>`;
        continue;
      }
      if (trimmed.startsWith("## ")) {
        closeList();
        html += `<h2 class="text-lg sm:text-xl font-bold text-teal-300 mt-7 mb-3">${formatInline(trimmed.slice(3))}</h2>`;
        continue;
      }
      if (trimmed.startsWith("# ")) {
        closeList();
        html += `<h1 class="text-xl sm:text-2xl font-black text-white mt-8 mb-4 pb-2 border-b border-slate-800">${formatInline(trimmed.slice(2))}</h1>`;
        continue;
      }

      // Unordered lists
      if (trimmed.startsWith("* ") || trimmed.startsWith("- ") || trimmed.startsWith("+ ")) {
        if (!inList || listType !== "ul") {
          closeList();
          inList = true;
          listType = "ul";
          html += '<ul class="space-y-1.5 my-2">';
        }
        const indentMatch = line.match(/^(\s*)/);
        const indentLevel = indentMatch && indentMatch[1].length >= 2 ? "ml-8" : "ml-4";
        html += `<li class="${indentLevel} list-disc text-slate-300 leading-relaxed text-xs sm:text-sm pl-1">${formatInline(trimmed.slice(2))}</li>`;
        continue;
      }

      // Ordered lists
      const numMatch = trimmed.match(/^(\d+)\.\s+(.*)/);
      if (numMatch) {
        if (!inList || listType !== "ol") {
          closeList();
          inList = true;
          listType = "ol";
          html += '<ol class="space-y-1.5 my-2">';
        }
        html += `<li class="ml-5 list-decimal text-slate-300 leading-relaxed text-xs sm:text-sm pl-1">${formatInline(numMatch[2])}</li>`;
        continue;
      }

      // Normal paragraph
      closeList();
      html += `<p class="my-2.5 text-slate-300 text-xs sm:text-sm leading-relaxed">${formatInline(trimmed)}</p>`;
    }

    closeList();
    flushTable();

    return html;
  },

  renderMarkdownViewer(doc) {
    const raw = doc.rawContent || "";
    const formattedHtml = this.formatMarkdown(raw);
    return `
      <div class="max-w-4xl mx-auto bg-slate-900/90 border border-slate-800 rounded-3xl p-6 sm:p-8 space-y-4 shadow-2xl">
        <div class="flex items-center justify-between pb-3 border-b border-slate-800">
          <div class="flex items-center gap-2">
            <span class="w-2.5 h-2.5 rounded-full bg-teal-400"></span>
            <span class="text-xs font-bold text-white uppercase tracking-wider">${escapeHtml(doc.title)}</span>
          </div>
          <span class="text-[11px] text-teal-400 font-mono">Rəsmi Sənəd</span>
        </div>
        <div class="prose prose-invert max-w-none text-xs sm:text-sm text-slate-200 leading-relaxed font-sans bg-slate-950 p-6 sm:p-8 rounded-2xl border border-slate-800/80">
          ${formattedHtml}
        </div>
      </div>
    `;
  },

  renderCsvViewer(doc) {
    const raw = doc.rawContent || "";
    const lines = raw.trim().split("\n").map(l => l.split(","));
    if (lines.length === 0) return `<div class="text-slate-400 text-center">CSV boşdur</div>`;

    const header = lines[0];
    const rows = lines.slice(1);

    return `
      <div class="max-w-5xl mx-auto space-y-4">
        <div class="flex items-center justify-between p-3 rounded-xl bg-slate-900 border border-slate-800 text-xs">
          <span class="text-teal-400 font-mono"><i class="fa-solid fa-table mr-1"></i> Cədvəl Məlumatları (${rows.length} sətir)</span>
          <span class="text-slate-400">${header.length} sütun</span>
        </div>
        <div class="rounded-2xl border border-slate-800 overflow-x-auto bg-slate-950">
          <table class="w-full text-xs text-left text-slate-300">
            <thead class="bg-slate-900 text-teal-300 uppercase font-mono text-[11px] border-b border-slate-800">
              <tr>${header.map(h => `<th class="px-4 py-3">${escapeHtml(h.trim())}</th>`).join("")}</tr>
            </thead>
            <tbody class="divide-y divide-slate-800/60 font-mono">
              ${rows.map(r => `
                <tr class="hover:bg-slate-900/50 transition">
                  ${r.map(c => `<td class="px-4 py-2.5 whitespace-nowrap">${escapeHtml(c.trim())}</td>`).join("")}
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>
      </div>
    `;
  },

  copyContent() {
    if (!this.currentDoc) return;
    const textToCopy = this.currentDoc.rawContent || this.currentDoc.url || this.currentDoc.title;
    navigator.clipboard.writeText(textToCopy).then(() => {
      showToast("Sənəd məzmunu kopyalandı!", "success");
    }).catch(() => {
      showToast("Kopyalamaq mümkün olmadı", "warning");
    });
  },

  copySequence(seq) {
    navigator.clipboard.writeText(seq).then(() => {
      showToast("Sekvens ardıcıllığı kopyalandı!", "success");
    });
  },

  toggleFullscreen() {
    const modal = document.getElementById("inAppDocViewerModal");
    if (!modal) return;
    if (!document.fullscreenElement) {
      modal.requestFullscreen().catch(() => {});
    } else {
      document.exitFullscreen().catch(() => {});
    }
  },

  close(triggerHistory = true) {
    const modal = document.getElementById("inAppDocViewerModal");
    if (!modal) return;
    modal.classList.add("hidden");
    document.body.classList.remove("overflow-hidden");
    if (triggerHistory && window.history.state && window.history.state.inAppDocViewer) {
      window.history.back();
    }
  }
};
window.inAppDocViewer = inAppDocViewer;

// ==========================================
// REGISTRATION VIDEO GUIDE CONTROLLER (36 SAN SƏSLİ BƏLƏDÇİ)
// ==========================================
const RegistrationVideoGuide = {
  isPlaying: false,
  currentTime: 0,
  duration: 36, // 36 saniyəlik optimal, səliqəli və yığcam izah
  timerInterval: null,
  isMuted: false,
  isExternalMode: false,
  audioCtx: null,
  lastSpokenStep: null,
  currentAudio: null,
  audioCache: {},

  steps: [
    {
      step: 1,
      timeStart: 0,
      timeEnd: 9,
      audioSrc: "assets/audio/guide/step1.mp3",
      badge: "Addım 1: Şəxsi Məlumatlar",
      title: "1. Şəxsi və Əlaqə Məlumatları",
      subtitle: "Ad, Soyad, Universitet E-poçtu (@wcu.edu.az) və aktiv WhatsApp nömrəsi daxil edilir.",
      narration: "Birinci addım: Şəxsi və əlaqə məlumatları. Zəhmət olmasa ad, soyad, universitet elektron poçtu və əlaqə nömrənizi qeyd edin.",
      mockFields: [
        { label: "Ad və Soyad", value: "Ad, Soyad və Ata adı" },
        { label: "Universitet E-poçtu", value: "ad.soyad@wcu.edu.az" },
        { label: "Əlaqə Nömrəsi (WhatsApp)", value: "+994 50 123 45 67" }
      ]
    },
    {
      step: 2,
      timeStart: 9,
      timeEnd: 18,
      audioSrc: "assets/audio/guide/step2.mp3",
      badge: "Addım 2: Fakültə və İxtisas",
      title: "2. Akademik Təhsil və Status",
      subtitle: "Fakültə ((WCU) - Yüksək Texnologiyalar və Təbiət Elmləri), ixtisas (Biologiya / İT) və təhsil kursu seçilir.",
      narration: "İkinci addım: Təhsil məlumatları. Fakültənizi, ixtisasınızı və təhsil aldığınız kursu qeyd edin.",
      mockFields: [
        { label: "Məktəb / Fakültə", value: "(WCU) - Yüksək Texnologiyalar və Təbiət Elmləri" },
        { label: "İxtisas", value: "Biotexnologiya və Gen mühəndisliyi" },
        { label: "Təhsil Səviyyəsi", value: "Bakalavr - II Kurs" }
      ]
    },
    {
      step: 3,
      timeStart: 18,
      timeEnd: 27,
      audioSrc: "assets/audio/guide/step3.mp3",
      badge: "Addım 3: Səriştə Diaqnostikası",
      title: "3. Proqramlaşdırma və Biologiya Səviyyəsi",
      subtitle: "Python/R təcrübənizi və laboratoriya biliklərinizi qeyd edin (Sıfırdan başlayanlar da qəbul olunur!).",
      narration: "Üçüncü addım: Səriştə səviyyəsi. Proqramlaşdırma və biologiya sahəsində cari biliklərinizi göstərin.",
      mockFields: [
        { label: "Python / Kodlaşdırma", value: "Başlanğıc (Öyrənmək istəyirəm)" },
        { label: "Molekulyar Biologiya", value: "Orta (DNT / mRNT / Zülal bünövrəsi)" },
        { label: "Həftəlik Vaxt", value: "Həftədə 4-6 saat aktiv iştirak" }
      ]
    },
    {
      step: 4,
      timeStart: 27,
      timeEnd: 36,
      audioSrc: "assets/audio/guide/step4.mp3",
      badge: "Addım 4: Təsdiq və Göndərmə",
      title: "4. Tədqiqat Maraqları və Müraciətin Tamamlanması",
      subtitle: "Maraq sahələrinizi seçin və 'Rəsmi Müraciəti Tamamla və Göndər' düyməsinə klikləyin!",
      narration: "Dördüncü addım: Təsdiq və göndərmə. Tədqiqat maraqlarınızı seçərək müraciəti tamamlayın və göndərin.",
      mockFields: [
        { label: "Tədqiqat Marağı", value: "AlphaFold ilə Zülal Dizaynı & RNA-Seq" },
        { label: "İllik Hədəf", value: "CMSS Hakaton komandasına qoşulmaq" },
        { label: "Status", value: "Hazırdır: Sədrə yönləndirilir!" }
      ]
    }
  ],

  init() {
    this.renderCurrentFrame();
    this.preloadAudio();
    window.addEventListener("popstate", () => {
      const modal = document.getElementById("inAppDocViewerModal");
      if (modal && !modal.classList.contains("hidden")) {
        inAppDocViewer.close(false);
      }
    });
  },

  preloadAudio() {
    this.audioCache = {};
    this.steps.forEach(s => {
      if (s.audioSrc) {
        try {
          const a = new Audio();
          a.preload = "auto";
          a.src = s.audioSrc;
          this.audioCache[s.step] = a;
        } catch (e) {}
      }
    });
  },

  getCurrentStep() {
    return this.steps.find(s => this.currentTime >= s.timeStart && this.currentTime < s.timeEnd) || this.steps[this.steps.length - 1];
  },

  playChime() {
    if (this.isMuted) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      if (!this.audioCtx) this.audioCtx = new AudioCtx();
      if (this.audioCtx.state === 'suspended') {
        this.audioCtx.resume();
      }
      const now = this.audioCtx.currentTime;
      const osc = this.audioCtx.createOscillator();
      const gain = this.audioCtx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(587.33, now); // D5
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.12); // A5
      gain.gain.setValueAtTime(0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc.connect(gain);
      gain.connect(this.audioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.28);
    } catch (e) {
      // AudioContext unavailable or restricted
    }
  },

  playStepVoice(step) {
    if (this.isMuted || !this.isPlaying) return;

    if (this.currentAudio) {
      try {
        this.currentAudio.pause();
        this.currentAudio.currentTime = 0;
      } catch (e) {}
    }

    if (step && step.audioSrc) {
      try {
        let audio = this.audioCache[step.step];
        if (!audio) {
          audio = new Audio(step.audioSrc);
          this.audioCache[step.step] = audio;
        }
        audio.currentTime = 0;
        audio.volume = 1.0;
        this.currentAudio = audio;
        const playPromise = audio.play();
        if (playPromise !== undefined) {
          playPromise.catch(() => {
            this.speakStepFallback(step);
          });
        }
      } catch (e) {
        this.speakStepFallback(step);
      }
    } else {
      this.speakStepFallback(step);
    }
  },

  speakStepFallback(step) {
    if (this.isMuted || !this.isPlaying || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const text = step.narration || step.subtitle;
      const utterance = new SpeechSynthesisUtterance(text);
      const voices = window.speechSynthesis.getVoices() || [];
      const azVoice = voices.find(v => v.lang && v.lang.toLowerCase().startsWith('az'));
      const trVoice = voices.find(v => v.lang && v.lang.toLowerCase().startsWith('tr') && v.name && v.name.toLowerCase().includes('male'));
      if (azVoice) {
        utterance.voice = azVoice;
      } else if (trVoice) {
        utterance.voice = trVoice;
      }
      utterance.rate = 1.0;
      utterance.pitch = 0.85;
      window.speechSynthesis.speak(utterance);
    } catch (e) {}
  },

  togglePlay() {
    this.isPlaying = !this.isPlaying;
    const icon = document.getElementById("regVideoPlayIcon");
    if (this.isPlaying) {
      if (icon) icon.className = "fa-solid fa-pause";
      const currentStep = this.getCurrentStep();
      this.lastSpokenStep = currentStep.step;
      this.playChime();
      this.playStepVoice(currentStep);

      this.timerInterval = setInterval(() => {
        this.currentTime += 1;
        if (this.currentTime >= this.duration) {
          this.currentTime = 0;
          this.lastSpokenStep = null;
        }
        this.updateScrubber();
        this.renderCurrentFrame();
      }, 1000);
    } else {
      if (icon) icon.className = "fa-solid fa-play";
      clearInterval(this.timerInterval);
      if (this.currentAudio) {
        try { this.currentAudio.pause(); } catch (e) {}
      }
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    }
  },

  reset() {
    this.currentTime = 0;
    this.lastSpokenStep = null;
    if (this.currentAudio) {
      try {
        this.currentAudio.pause();
        this.currentAudio.currentTime = 0;
      } catch (e) {}
    }
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    this.updateScrubber();
    this.renderCurrentFrame();
    if (this.isPlaying) {
      const step = this.getCurrentStep();
      this.lastSpokenStep = step.step;
      this.playChime();
      this.playStepVoice(step);
    }
  },

  seek(val) {
    this.currentTime = parseInt(val, 10);
    this.updateScrubber();
    const step = this.getCurrentStep();
    if (this.lastSpokenStep !== step.step) {
      this.lastSpokenStep = step.step;
      if (this.isPlaying) {
        this.playChime();
        this.playStepVoice(step);
      }
    }
    this.renderCurrentFrame();
  },

  jumpToStep(stepNum) {
    const s = this.steps[stepNum - 1];
    if (s) {
      this.currentTime = s.timeStart;
      this.lastSpokenStep = s.step;
      this.updateScrubber();
      this.renderCurrentFrame();
      if (this.isPlaying) {
        this.playChime();
        this.playStepVoice(s);
      }
    }
  },

  updateScrubber() {
    const scrubber = document.getElementById("regVideoScrubber");
    if (scrubber) scrubber.value = this.currentTime;
    const timer = document.getElementById("regVideoTimerDisplay");
    if (timer) {
      const curM = String(Math.floor(this.currentTime / 60)).padStart(2, "0");
      const curS = String(this.currentTime % 60).padStart(2, "0");
      const totM = String(Math.floor(this.duration / 60)).padStart(2, "0");
      const totS = String(this.duration % 60).padStart(2, "0");
      timer.innerText = `${curM}:${curS} / ${totM}:${totS}`;
    }
  },

  renderCurrentFrame() {
    const step = this.getCurrentStep();
    const badge = document.getElementById("regVideoStepBadge");
    const subtitle = document.getElementById("regVideoSubtitle");
    const content = document.getElementById("regVideoStepContent");

    if (badge) badge.innerText = step.badge;
    if (subtitle) subtitle.innerText = step.subtitle;

    if (this.isPlaying && this.lastSpokenStep !== step.step) {
      this.lastSpokenStep = step.step;
      this.playChime();
      this.playStepVoice(step);
    }

    if (content) {
      content.innerHTML = `
        <div class="max-w-md mx-auto space-y-3 bg-slate-900/90 p-4 sm:p-5 rounded-2xl border border-teal-500/30 text-left shadow-xl">
          <div class="flex items-center justify-between pb-2 border-b border-slate-800">
            <h5 class="text-xs font-bold text-teal-300">${step.title}</h5>
            <span class="text-[10px] text-amber-400 font-mono font-bold">${Math.round(this.currentTime)} san</span>
          </div>
          <div class="space-y-2">
            ${step.mockFields.map(f => `
              <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-1 p-2 rounded-lg bg-slate-950 border border-slate-800/80 text-[11px]">
                <span class="text-slate-400">${f.label}:</span>
                <span class="text-white font-semibold font-mono truncate">${f.value}</span>
              </div>
            `).join("")}
          </div>
        </div>
      `;
    }
  },

  toggleExternalMode() {
    // Rejim dəyişdirilməsi ləğv edildi
  },

  toggleMute() {
    this.isMuted = !this.isMuted;
    const btn = document.getElementById("regVideoMuteBtn");
    if (btn) {
      btn.innerHTML = this.isMuted ? '<i class="fa-solid fa-volume-xmark text-rose-400"></i>' : '<i class="fa-solid fa-volume-high text-teal-400"></i>';
    }
    if (this.isMuted) {
      if (this.currentAudio) {
        try { this.currentAudio.pause(); } catch (e) {}
      }
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    } else if (this.isPlaying) {
      const step = this.getCurrentStep();
      this.playChime();
      this.playStepVoice(step);
    }
    showToast(this.isMuted ? "Səs bağlandı" : "Səs aktivləşdirildi", "info");
  }
};
window.RegistrationVideoGuide = RegistrationVideoGuide;

function escapeHtml(string) {
  return String(string).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// Render Curriculum & Roadmap (delegates to TwoTrackCurriculumEngine when loaded, with seamless fallback)
function initCurriculumView() {
  const container = document.getElementById("curriculumContainer");
  if (!container) return;

  if (window.TwoTrackCurriculumEngine && typeof window.TwoTrackCurriculumEngine.render === "function") {
    window.TwoTrackCurriculumEngine.render();
    return;
  }

  if (window.CMSS && window.CMSS.loader && typeof window.CMSS.loader.load === "function") {
    window.CMSS.loader.load("two-track-curriculum").then(() => {
      if (window.TwoTrackCurriculumEngine && typeof window.TwoTrackCurriculumEngine.render === "function") {
        window.TwoTrackCurriculumEngine.render();
      }
    }).catch(() => {});
  }

  const data = getClubData();
  const modules = data.curriculumModules || [];

  container.innerHTML = modules.map((mod, sIdx) => `
    <div class="bg-slate-900/60 border border-slate-800 rounded-2xl p-6 lg:p-8 space-y-6">
      <div class="flex flex-col md:flex-row md:items-center justify-between pb-4 border-b border-slate-800 gap-2">
        <div>
          <span class="text-xs font-bold uppercase tracking-wider text-teal-400 bg-teal-950/60 px-3 py-1 rounded-full border border-teal-800/50">
            ${mod.semester}
          </span>
          <h3 class="text-xl font-bold text-white mt-2">${mod.phase}</h3>
        </div>
        <span class="text-xs text-slate-400 font-medium flex items-center gap-1.5">
          <i class="fa-regular fa-clock text-teal-400"></i> ${mod.weeks}
        </span>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        ${mod.topics.map((t, idx) => `
          <div class="p-4 rounded-xl bg-slate-950/60 border border-slate-800/80 hover:border-slate-700 transition space-y-2">
            <div class="flex items-center gap-2 text-teal-300 font-semibold text-sm">
              <i class="fa-solid ${t.icon} text-cyan-400"></i>
              <span>${idx + 1}. ${t.title}</span>
            </div>
            <p class="text-xs text-slate-300 leading-relaxed">${t.details}</p>
            <div class="pt-2 text-[11px] text-slate-400 font-mono flex items-center gap-1">
              <span class="text-slate-500">Alətlər:</span> <span class="text-slate-300">${t.tools}</span>
            </div>
          </div>
        `).join('')}
      </div>
    </div>
  `).join("");
}

// Event Photos Data & Lightbox Logic (TechBrains 2026, Prof. Qərib Mürşüdov Seminarı və Klub Tədbirləri)
const EVENT_GALLERIES = {
  garib: [
    {
      src: "assets/images/events/garib_murshudov_seminar_group.jpg",
      title: "Böyük Kollektiv: Qərbi Kaspi Universiteti və Bioinformatika Klubu",
      caption: "Seminar iştirakçıları, professor-müəllim heyəti, tələbələr və CarboxMol Scientific Society (CMSS)-in üzvləri Prof. Qərib Mürşüdov ilə xatirə fotosu."
    },
    {
      src: "assets/images/events/garib_murshudov_seminar_president.jpg",
      title: "Təsisçi və Qonaq Alim",
      caption: "CarboxMol Scientific Society (CMSS)-in Sədri Süleyman Hacızadə və Kembric Universitetinin professoru, MRC LMB Proqram Rəhbəri Prof. Qərib Mürşüdov."
    },
    {
      src: "assets/images/events/garib_murshudov_seminar_member1.jpg",
      title: "Klub Üzvü və Qərib Müəllim",
      caption: "Elmi seminarın sual-cavab sessiyasında fəal iştirak edən klub üzvümüz, Sədr Süleyman Hacızadə və Prof. Qərib Mürşüdov."
    },
    {
      src: "assets/images/events/garib_murshudov_seminar_member2.jpg",
      title: "Klub Üzvü ilə Görüş",
      caption: "Klub üzvümüz, Prof. Qərib Mürşüdov və Təsisçi və Koordinator Süleyman Hacızadə elmi müzakirə sonrası xatirə fotosunda."
    }
  ],
  orientation2026: [
    {
      src: "assets/images/events/orientation_2026_01_group.jpg",
      title: "Rəsmi Qrup Xatirə Fotosu — Orientasiya Günü 2026",
      caption: "«Gələcəyin Elmini Birlikdə Modelləşdirək!» yekun slaydı önündə CMSS üzvləri və Sədr Süleyman Hacızadə (04 Dekabr 2026, WCU)."
    },
    {
      src: "assets/images/events/orientation_2026_02_opening.jpg",
      title: "Açılış Çıxışı — WCU Auditoriyası",
      caption: "Qərbi Kaspi Universitetinin Əhməd Rəcəbli korpusunda CarboxMol Scientific Society (CMSS) Rəsmi Orientasiya Gününün açılışı."
    },
    {
      src: "assets/images/events/orientation_2026_03_syllabus.jpg",
      title: "28 Həftəlik Bioinformatika Proqramı",
      caption: "CMSS üzvlərinə 28 həftəlik praktiki tədris proqramı və qarşıdakı təlim istiqamətlərinin təqdimatı."
    },
    {
      src: "assets/images/events/orientation_2026_04_biomeet.jpg",
      title: "BioMeet Pro & Tələbə Kabineti Təqdimatı",
      caption: "Sədr Süleyman Hacızadə BioMeet Pro canlı dərs zalı və Tələbə Kabinetinin fərdi tapşırıq / qiymətləndirmə sistemini izah edərkən."
    },
    {
      src: "assets/images/events/orientation_2026_05_carbox_demo.jpg",
      title: "Flagman Layihələrimiz: Carbox & CarboxMol",
      caption: "Azərbaycanda hazırlanmış Carbox alqoritmi və CarboxMol WebGL 3D kristalloqrafiya studiyasının ekranda canlı izahı."
    },
    {
      src: "assets/images/events/orientation_2026_06_auditorium_wide.jpg",
      title: "Auditoriyada Canlı Sessiya",
      caption: "Qərbi Kaspi Universiteti Əhməd Rəcəbli korpusunda CMSS üzvləri ilə geniş elmi təqdimat anı."
    },
    {
      src: "assets/images/events/orientation_2026_07_members_focus.jpg",
      title: "İştirakçı Üzvlər — Dərs & Sual-Cavab",
      caption: "Orientasiya Günündə fəal iştirak edən və proqramla bağlı suallar ünvanlayan CMSS üzvləri."
    },
    {
      src: "assets/images/events/orientation_2026_08_carboxmol_3d.jpg",
      title: "CarboxMol v0.4.5 — Canlı 3D Kristalloqrafiya Demosu",
      caption: "Asp A:149 — Glu A:162 (2.512 Å) karboksil cütlüyü və canlı 2mFo-DFc elektron sıxlığı xəritəsinin auditoriyada canlı nümayişi."
    },
    {
      src: "assets/images/events/orientation_2026_09_carboxmol_home.jpg",
      title: "CarboxMol v0.4.5 WebGL İş Mühiti",
      caption: "CarboxMol makromolekulyar kristalloqrafiya studiyasının əsas iş panelinin nümayişi."
    },
    {
      src: "assets/images/events/orientation_2026_10_carboxmol_docs.jpg",
      title: "3 Dilli Read the Docs Elmi Sənədləşmə",
      caption: "Carbox & CarboxMol layihəsinin Azərbaycan, İngilis və İvrit dillərində rəsmi Read the Docs sənədləşmə portalı."
    },
    {
      src: "assets/images/events/orientation_2026_11_presentation_angle.jpg",
      title: "Açıq Mənbəli Elmi Ekosistem",
      caption: "Flagman layihələrimizin elmi metodologiyası və tətbiq imkanlarının müzakirəsi."
    },
    {
      src: "assets/images/events/orientation_2026_12_speaker_slide.jpg",
      title: "Təqdimat Anı — Struktur Biologiyası",
      caption: "Sədr Süleyman Hacızadə yüksək ayırdetməli PDB strukturlarında protonasiya və LBHB analizini şərh edərkən."
    },
    {
      src: "assets/images/events/orientation_2026_13_selfie_president.jpg",
      title: "Xatirə Selfisi (Sədr & Üzvlər)",
      caption: "Orientasiya Gününün yekununda CMSS ailəsi ilə səmimi xatirə fotosu."
    },
    {
      src: "assets/images/events/orientation_2026_14_selfie_members.jpg",
      title: "CMSS Komandası Xatirə Fotosu",
      caption: "Tədbirin sonunda iştirakçı üzvlərin birlikdə çəkdirdiyi xatirə fotosu."
    }
  ],
  techbrains2026: [
    {
      src: "assets/images/events/techbrains_2026_stage_presentation.jpg",
      title: "TechBrains 2026 — Səhnə Çıxışı və Canlı Məruzə",
      caption: "CMSS Təsisçisi, Koordinatoru və ETN Molekulyar Biologiya İnstitutunun böyük laborantı Süleyman Hacızadə TechBrains 2026 səhnəsində «Hesablama Struktur Biologiyası və CarboxMol» məruzəsini təqdim edərkən."
    },
    {
      src: "assets/images/events/techbrains_2026_speaker_badge.jpg",
      title: "Rəsmi Spiker Nişanı (Spiker 51/100)",
      caption: "Süleyman Hacızadə GOUP Baku Tech Community tərəfindən keçirilən TechBrains 2026 konfransının rəsmi Spiker nişanı ilə."
    },
    {
      src: "assets/images/events/techbrains_2026_conference_hall.jpg",
      title: "ADA Universiteti Konfrans Zalı",
      caption: "TechBrains 2026 beynəlxalq texnologiya konfransı zalında rəsmi spiker xatirə fotosu."
    },
    {
      src: "assets/images/events/techbrains_2026_banner_participants.jpg",
      title: "TechBrains 2026 Rəsmi Banneri Önündə",
      caption: "GOUP Baku Tech Community, CNCF Baku, ADA Universiteti və İnnovasiya və Rəqəmsal İnkişaf Agentliyinin (İRİA) tərəfdaşlığı ilə keçirilən konfransın banneri önündə iştirakçılarla."
    },
    {
      src: "assets/images/events/techbrains_2026_group_campus.jpg",
      title: "Kampusda Qrup Xatirə Fotosu",
      caption: "TechBrains 2026 konfrans iştirakçıları və texnologiya icması üzvləri ilə kampusda xatirə fotosu."
    },
    {
      src: "assets/images/events/techbrains_2026_slide_speaker.jpg",
      title: "Təqdimat Slaydı 269 — BIO / LONGEVITY Spiker Profili",
      caption: "Süleyman Hacızadə: ETN Molekulyar Biologiya İnstitutu (IMB), CarboxMol Scientific Society (CMSS), Carbox (PDB Protonasiya Aşkarlama Alqoritmi) və CarboxMol (3D Protein Vizualizatoru)."
    },
    {
      src: "assets/images/events/techbrains_2026_slide_carboxmol.jpg",
      title: "Təqdimat Slaydı 270 — Hesablama Struktur Biologiyası və CarboxMol",
      caption: "Azərbaycanda Hesablama Struktur Biologiyası və Bioinformatika Ekosistemi: 01 · CarboxMol Klubu, 02 · Carbox Alqoritmi (7,230 PDB ≤ 1.20 Å, ASH/GLH, LBHB) və 03 · CarboxMol 3D Studiya."
    }
  ]
};
const EVENT_PHOTOS = EVENT_GALLERIES.garib;

let currentEventGalleryKey = "garib";
let currentEventPhotoIndex = 0;

function getActiveEventPhotos() {
  return EVENT_GALLERIES[currentEventGalleryKey] || EVENT_GALLERIES.garib;
}

function openEventPhotoModal(index, galleryKey = "garib") {
  currentEventGalleryKey = EVENT_GALLERIES[galleryKey] ? galleryKey : "garib";
  const photos = getActiveEventPhotos();
  const safeIndex = (typeof index === "number" && !isNaN(index)) ? index : 0;
  currentEventPhotoIndex = ((safeIndex % photos.length) + photos.length) % photos.length;
  updateEventPhotoLightbox();
  const modal = document.getElementById("eventPhotoLightboxModal");
  if (!modal) return;
  if (typeof modal.showModal === "function") {
    if (!modal.open) modal.showModal();
  } else {
    modal.classList.remove("hidden");
  }
}
window.openEventPhotoModal = openEventPhotoModal;

function closeEventPhotoModal() {
  const modal = document.getElementById("eventPhotoLightboxModal");
  if (!modal) return;
  if (typeof modal.close === "function") {
    if (modal.open) modal.close();
  } else {
    modal.classList.add("hidden");
  }
}
window.closeEventPhotoModal = closeEventPhotoModal;

function navigateEventPhoto(step) {
  const photos = getActiveEventPhotos();
  currentEventPhotoIndex = (currentEventPhotoIndex + step + photos.length) % photos.length;
  updateEventPhotoLightbox();
}
window.navigateEventPhoto = navigateEventPhoto;

function updateEventPhotoLightbox() {
  const photos = getActiveEventPhotos();
  const item = photos[currentEventPhotoIndex];
  if (!item) return;
  const img = document.getElementById("eventPhotoLightboxImg");
  const title = document.getElementById("eventPhotoLightboxTitle");
  const caption = document.getElementById("eventPhotoLightboxCaption");
  const counter = document.getElementById("eventPhotoLightboxCounter");
  if (img) {
    img.src = item.src;
    img.alt = item.title;
  }
  if (title) title.innerText = item.title;
  if (caption) caption.innerText = item.caption;
  if (counter) counter.innerText = `${currentEventPhotoIndex + 1} / ${photos.length}`;
}

// Klaviatura ilə foto qalereyada keçid (ESC bağlanmasını native <dialog> özü idarə edir)
document.addEventListener("keydown", (e) => {
  const modal = document.getElementById("eventPhotoLightboxModal");
  if (!modal || !modal.open) return;
  if (e.key === "ArrowLeft") {
    e.preventDefault();
    navigateEventPhoto(-1);
  } else if (e.key === "ArrowRight") {
    e.preventDefault();
    navigateEventPhoto(1);
  }
});

// Fallback for browsers without native <dialog closedby="any"> light-dismiss (e.g., Safari)
if (typeof HTMLDialogElement !== "undefined" && !("closedBy" in HTMLDialogElement.prototype)) {
  const outsideDialog = (e, dialog) => {
    const r = dialog.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };
  document.querySelectorAll('dialog[closedby="any"]').forEach((dialog) => {
    let pressedOutside = false;
    dialog.addEventListener("pointerdown", (e) => {
      pressedOutside = outsideDialog(e, dialog);
    });
    dialog.addEventListener("pointerup", (e) => {
      if (pressedOutside && outsideDialog(e, dialog)) dialog.close();
      pressedOutside = false;
    });
  });
}

// Render Events Schedule
function initEventsView() {
  const container = document.getElementById("eventsContainer");
  if (!container) return;

  const data = getClubData();
  const rawEvents = data.events || [];
  const events = rawEvents.filter(ev => ev && !["ev-2", "ev-3", "ev-4", "ev-5"].includes(ev.id));

  if (events.length === 0) {
    container.innerHTML = `
      <div class="col-span-full p-8 rounded-2xl bg-slate-900/60 border border-slate-800 text-center space-y-3">
        <div class="w-12 h-12 rounded-2xl bg-teal-500/10 text-teal-400 flex items-center justify-center mx-auto text-xl">
          <i class="fa-solid fa-calendar-check"></i>
        </div>
        <h4 class="text-white font-bold text-sm">Yaxın Zamanda Keçiriləcək Yeni Tədbirlər</h4>
        <p class="text-slate-400 text-xs max-w-md mx-auto">
          Yaxın zamanda keçiriləcək yeni elmi seminarlar və vörkşoplar Koordinatorlar Şurası tərəfindən elan olunacaqdır.
        </p>
      </div>
    `;
    return;
  }

  container.innerHTML = events.map(ev => {
    const hasPhotos = Array.isArray(ev.photos) && ev.photos.length > 0;
    const isCompleted = ev.status === "completed" || (ev.badge && ev.badge.includes("Keçirildi"));
    const galleryKey = ev.id === "ev-orientation-2026"
      ? "orientation2026"
      : (ev.id === "ev-techbrains-2026" ? "techbrains2026" : "garib");
    const showcaseId = ev.id === "ev-orientation-2026"
      ? "orientation2026Showcase"
      : (ev.id === "ev-techbrains-2026" ? "techbrains2026Showcase" : "garibSeminarShowcase");

    return `
    <div class="bg-slate-900/80 border ${isCompleted ? 'border-teal-500/50 bg-gradient-to-b from-teal-950/20 to-slate-900/90' : 'border-slate-800'} rounded-2xl p-6 hover:border-teal-500/60 transition flex flex-col justify-between space-y-4 shadow-lg relative overflow-hidden">
      ${isCompleted ? '<div class="absolute top-0 right-0 w-28 h-28 bg-teal-500/10 rounded-full blur-xl pointer-events-none"></div>' : ''}
      <div class="space-y-3">
        <div class="flex items-center justify-between gap-2 flex-wrap">
          <span class="text-xs font-semibold px-2.5 py-1 rounded-full ${isCompleted ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40' : 'bg-teal-500/20 text-teal-300 border border-teal-500/30'}">
            ${isCompleted ? '<i class="fa-solid fa-circle-check mr-1 text-emerald-400"></i>' : ''}${ev.category}
          </span>
          <span class="text-xs font-medium px-2.5 py-0.5 rounded-full ${isCompleted ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40' : 'bg-slate-800 text-amber-300 border border-slate-700'}">
            ${ev.badge}
          </span>
        </div>
        <h4 class="text-base font-bold text-white hover:text-teal-300 transition">${ev.title}</h4>
        ${ev.poster && !hasPhotos ? `
        <a href="${ev.poster}" target="_blank" rel="noopener noreferrer" class="block relative overflow-hidden rounded-xl border border-slate-700 aspect-video bg-[#f3f5f8]">
          <img src="${ev.poster}" alt="${ev.title}" class="w-full h-full object-contain p-1 hover:scale-105 transition duration-300" loading="lazy" />
        </a>
        ` : ''}
        <p class="text-xs text-slate-300 leading-relaxed">${ev.description}</p>
        
        ${ev.report ? `
        <div class="p-3 rounded-xl bg-teal-950/60 border border-teal-500/30 text-[11px] text-teal-200 space-y-1">
          <div class="flex items-center gap-1.5 font-bold text-teal-300">
            <i class="fa-solid fa-comment-dots text-teal-400"></i>
            <span>Tədbir Qeydi:</span>
          </div>
          <p class="leading-relaxed">${ev.report}</p>
        </div>
        ` : ''}

        ${hasPhotos ? `
        <div class="pt-2">
          <div class="flex items-center justify-between text-[11px] text-slate-400 mb-1.5 font-semibold">
            <span class="flex items-center gap-1"><i class="fa-regular fa-images text-teal-400"></i> Fotoreportaj (${ev.photos.length} Foto):</span>
            <button type="button" onclick="document.getElementById('${showcaseId}')?.scrollIntoView({behavior:'smooth'})" class="text-teal-300 hover:underline">Geniş bax</button>
          </div>
          <div class="grid grid-cols-4 gap-1.5">
            ${ev.photos.slice(0, 8).map((p, idx) => {
              const src = p.src || p;
              const isSlide = String(src).includes('_slide_');
              const isLastOverflow = idx === 7 && ev.photos.length > 8;
              const extraCount = ev.photos.length - 8;
              const fitClass = isSlide
                ? 'object-contain'
                : (String(src).includes('stage_presentation') || String(src).includes('banner_participants') || String(src).includes('orientation_2026_')
                  ? 'object-cover object-center'
                  : 'object-cover object-top');
              return `
              <button type="button" onclick="openEventPhotoModal(${idx}, '${galleryKey}')" aria-label="${p.title || 'Tədbir fotosu'}" class="event-card-thumb h-14 w-full p-0 ${isSlide ? 'bg-white' : 'bg-transparent'} rounded-lg overflow-hidden border border-slate-700 hover:border-teal-400 cursor-pointer transition relative group block">
                <img src="${src}" alt="${p.title || 'Foto'}" class="w-full h-full ${fitClass} group-hover:scale-110 transition duration-300" loading="lazy" />
                ${isLastOverflow
                  ? `<div class="absolute inset-0 bg-slate-950/75 flex items-center justify-center text-xs font-extrabold text-teal-300">+${extraCount} Foto</div>`
                  : `<div class="absolute inset-0 bg-black/15 group-hover:bg-transparent transition pointer-events-none"></div>`}
              </button>
              `;
            }).join('')}
          </div>
        </div>
        ` : ''}
      </div>

      <div class="space-y-2 pt-4 border-t border-slate-800/80 text-xs text-slate-400">
        <div class="flex items-center gap-2">
          <i class="fa-regular fa-calendar text-teal-400 w-4"></i>
          <span>${ev.date} (${ev.time})</span>
        </div>
        <div class="flex items-center gap-2">
          <i class="fa-solid fa-location-dot text-rose-400 w-4"></i>
          <span>${ev.location}</span>
        </div>
        <div class="flex items-center gap-2">
          <i class="fa-solid fa-chalkboard-user text-cyan-400 w-4"></i>
          <span class="text-slate-300">${ev.speaker}</span>
        </div>
        ${hasPhotos ? `
        <button type="button" onclick="openEventPhotoModal(0, '${galleryKey}')" class="w-full mt-2 py-2 rounded-xl bg-slate-800 hover:bg-teal-500 hover:text-slate-950 text-teal-300 font-bold transition flex items-center justify-center gap-1.5 text-xs border border-slate-700">
          <i class="fa-regular fa-images"></i> Fotoreportajı Tam Ekranda Aç (${ev.photos.length} Foto)
        </button>
        ` : ''}
      </div>
    </div>
  `}).join("");
}
window.renderEvents = initEventsView;

// Interactive Bio-Tools UI Engine
function initBioToolsView() {
  if (_isRealEngine(window.BioconductorEngine) && typeof window.BioconductorEngine.init === "function" && !window.BioconductorEngine._initialized) {
    window.BioconductorEngine._initialized = true;
    window.BioconductorEngine.init();
  }

  const input = document.getElementById("dnaInput");
  const analyzeBtn = document.getElementById("btnAnalyzeDna");
  const sampleSelect = document.getElementById("sampleSeqSelect");
  const clearBtn = document.getElementById("btnClearDna");

  if (!input || !analyzeBtn || typeof BioSequenceAnalyzer === "undefined") return;
  if (input.dataset.cmssBound === "true") return;
  input.dataset.cmssBound = "true";
  window._bioToolsBound = true;

  // Auto analyze initial value
  runAnalysis();

  analyzeBtn.addEventListener("click", runAnalysis);

  const debouncedAnalyze = (window.CMSS && window.CMSS.scheduler)
    ? window.CMSS.scheduler.debounce(runAnalysis, 180)
    : (() => {
        clearTimeout(window.bioDebounce);
        window.bioDebounce = setTimeout(runAnalysis, 180);
      });
  input.addEventListener("input", debouncedAnalyze);

  if (clearBtn) {
    clearBtn.addEventListener("click", () => {
      input.value = "";
      runAnalysis();
    });
  }

  if (sampleSelect) {
    sampleSelect.addEventListener("change", (e) => {
      const key = e.target.value;
      if (SAMPLE_SEQUENCES[key]) {
        input.value = SAMPLE_SEQUENCES[key].sequence;
        runAnalysis();
        showToast(`${SAMPLE_SEQUENCES[key].name} yükləndi!`, "success");
      }
    });
  }
}
window.initBioToolsView = initBioToolsView;

function runAnalysis() {
  const input = document.getElementById("dnaInput");
  if (!input) return;

  const result = BioSequenceAnalyzer.analyze(input.value);

  const elLength = document.getElementById("resLength");
  const elGc = document.getElementById("resGcPercent");
  const elAt = document.getElementById("resAtPercent");
  const elMw = document.getElementById("resMw");
  const elComp = document.getElementById("resComplement");
  const elRevComp = document.getElementById("resRevComplement");
  const elMrna = document.getElementById("resMrna");
  const elProtein = document.getElementById("resProtein");
  const elCounts = document.getElementById("resCounts");

  if (!result) {
    if (elLength) elLength.innerText = "0 bp";
    if (elGc) elGc.innerText = "0%";
    if (elAt) elAt.innerText = "0%";
    if (elMw) elMw.innerText = "0 g/mol";
    if (elComp) elComp.innerText = "—";
    if (elRevComp) elRevComp.innerText = "—";
    if (elMrna) elMrna.innerText = "—";
    if (elProtein) elProtein.innerText = "—";
    if (elCounts) elCounts.innerHTML = "A: 0 | T: 0 | G: 0 | C: 0";
    return;
  }

  if (elLength) elLength.innerText = `${result.length} bp`;
  if (elGc) elGc.innerText = `${result.gcPercent}%`;
  if (elAt) elAt.innerText = `${result.atPercent}%`;
  if (elMw) elMw.innerText = `${result.molecularWeight} g/mol`;
  if (elComp) elComp.innerText = result.complementary;
  if (elRevComp) elRevComp.innerText = result.reverseComplementary;
  if (elMrna) elMrna.innerText = result.mrna;
  if (elProtein) elProtein.innerText = result.protein;
  if (elCounts) {
    elCounts.innerHTML = `
      <span class="text-emerald-400 font-bold">A:</span> ${result.counts.A} &nbsp;|&nbsp;
      <span class="text-cyan-400 font-bold">T:</span> ${result.counts.T} &nbsp;|&nbsp;
      <span class="text-amber-400 font-bold">G:</span> ${result.counts.G} &nbsp;|&nbsp;
      <span class="text-blue-400 font-bold">C:</span> ${result.counts.C}
    `;
  }
}

// Copy to clipboard helper
function copyTextById(elementId, label = "Mətn") {
  const el = document.getElementById(elementId);
  if (!el) return;
  const text = el.innerText || el.value;
  navigator.clipboard.writeText(text).then(() => {
    showToast(`${label} kopyalandı!`, "success");
  });
}
window.copyTextById = copyTextById;

// Application Form Processing & Profile Photo Selection
let selectedRegistrationPhoto = null;

function handleRegistrationPhotoSelect(event) {
  const file = event.target.files && event.target.files[0];
  const previewBox = document.getElementById("appPhotoPreviewBox");
  if (!file) {
    selectedRegistrationPhoto = null;
    if (previewBox) previewBox.innerHTML = '<i class="fa-solid fa-camera text-sm"></i>';
    return;
  }
  if (!file.type.startsWith("image/")) {
    showToast("Zəhmət olmasa şəkil formatında fayl seçin.", "warning");
    return;
  }
  const reader = new FileReader();
  reader.onload = (e) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      const maxSize = 256;
      let w = img.width;
      let h = img.height;
      if (w > h) {
        if (w > maxSize) {
          h = Math.round((h * maxSize) / w);
          w = maxSize;
        }
      } else {
        if (h > maxSize) {
          w = Math.round((w * maxSize) / h);
          h = maxSize;
        }
      }
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0, w, h);
      selectedRegistrationPhoto = canvas.toDataURL("image/jpeg", 0.82);
      if (previewBox) {
        previewBox.innerHTML = `<img src="${selectedRegistrationPhoto}" class="w-full h-full object-cover rounded-xl" />`;
      }
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
}
window.handleRegistrationPhotoSelect = handleRegistrationPhotoSelect;

function setCourseSelectValue(selectEl, rawCourse, fallback = "Bakalavr (I kurs)") {
  if (!selectEl) return;
  selectEl.querySelectorAll('option[data-dynamic-course="1"]').forEach(o => o.remove());
  const raw = String(rawCourse || "").trim();
  const target = raw || fallback;
  const legacyMap = {
    "bakalavr (i kurs": "Bakalavr (I kurs)",
    "bakalavr (ii kurs": "Bakalavr (II kurs)",
    "bakalavr (iii kurs": "Bakalavr (III kurs)",
    "bakalavr (iv kurs": "Bakalavr (IV kurs)",
    "bakalavr (v kurs": "Bakalavr (V kurs)",
    "i kurs": "Bakalavr (I kurs)",
    "ii kurs": "Bakalavr (II kurs)",
    "iii kurs": "Bakalavr (III kurs)",
    "iv kurs": "Bakalavr (IV kurs)",
    "v kurs": "Bakalavr (V kurs)",
    "magistrant i": "Magistratura (I kurs)",
    "magistrant (i kurs)": "Magistratura (I kurs)",
    "magistrant ii": "Magistratura (II kurs)",
    "magistrant (ii kurs)": "Magistratura (II kurs)",
    "doktorant": "Doktorantura",
    "bakalavr məzun": "Bakalavr (Məzun)",
    "bakalavr məzunu": "Bakalavr (Məzun)",
    "magistr məzun": "Magistratura (Məzun)",
    "magistr məzunu": "Magistratura (Məzun)",
    "magistratura məzun": "Magistratura (Məzun)",
    "magistratura məzunu": "Magistratura (Məzun)",
    "doktorantura məzun": "Doktorantura (Məzun)",
    "doktorantura məzunu": "Doktorantura (Məzun)"
  };
  const resolved = legacyMap[target.toLowerCase()] || target;
  const hasOption = Array.from(selectEl.options).some(opt => opt.value === resolved);
  if (hasOption) {
    selectEl.value = resolved;
  } else {
    const customOpt = document.createElement("option");
    customOpt.value = resolved;
    customOpt.textContent = resolved;
    customOpt.dataset.dynamicCourse = "1";
    selectEl.appendChild(customOpt);
    selectEl.value = resolved;
  }
}
window.setCourseSelectValue = setCourseSelectValue;

function handleRegistrationRoleTypeChange(type) {
  const extraFields = document.getElementById("teacherExtraFields");
  const courseSelect = document.getElementById("appCourse");
  const roleSelect = document.getElementById("appRoleInterest");
  if (type === "teacher") {
    if (extraFields) extraFields.classList.remove("hidden");
    if (courseSelect) {
      courseSelect.innerHTML = `
        <option value="Müəllim / Tədqiqatçı" selected>Müəllim / Tədqiqatçı</option>
        <option value="Dosent / Professor">Dosent / Professor</option>
        <option value="Akademik Mentor">Akademik Mentor</option>
        <option value="Laboratoriya Rəhbəri">Laboratoriya Rəhbəri</option>
        <option value="Doktorantura / PhD">Doktorantura / PhD</option>
        <option value="Doktorantura (Məzun)">Doktorantura (Məzun)</option>
      `;
    }
    if (roleSelect) {
      roleSelect.innerHTML = `
        <option value="Akademik Mentor / Tədris Rəhbəri" selected>Akademik Mentor / Tədris Rəhbəri</option>
        <option value="Elmi Tədqiqatçı Müəllim">Elmi Tədqiqatçı Müəllim</option>
        <option value="Laboratoriya Mentoru">Laboratoriya Mentoru</option>
      `;
    }
  } else {
    if (extraFields) extraFields.classList.add("hidden");
    if (courseSelect) {
      courseSelect.innerHTML = `
        <option value="Bakalavr (I kurs)">Bakalavr (I kurs)</option>
        <option value="Bakalavr (II kurs)">Bakalavr (II kurs)</option>
        <option value="Bakalavr (III kurs)">Bakalavr (III kurs)</option>
        <option value="Bakalavr (IV kurs)">Bakalavr (IV kurs)</option>
        <option value="Bakalavr (V kurs)">Bakalavr (V kurs)</option>
        <option value="Bakalavr (Məzun)">Bakalavr (Məzun)</option>
        <option value="Magistratura">Magistratura</option>
        <option value="Magistratura (I kurs)">Magistratura (I kurs)</option>
        <option value="Magistratura (II kurs)">Magistratura (II kurs)</option>
        <option value="Magistratura (Məzun)">Magistratura (Məzun)</option>
        <option value="Doktorantura">Doktorantura</option>
        <option value="Doktorantura (Məzun)">Doktorantura (Məzun)</option>
      `;
    }
    if (roleSelect) {
      roleSelect.innerHTML = `
        <option value="Aktiv Tələbə / Təlim və Seminar İştirakçısı">Aktiv Tələbə / Təlim və Seminar İştirakçısı</option>
        <option value="Tədqiqatçı / Layihə və Hakaton Komandası Üzvü">Tədqiqatçı / Layihə və Hakaton Komandası Üzvü</option>
        <option value="Təşkilatçı Üzv (Tədbir təşkili, PR, Dizayn və Texniki dəstək)">Təşkilatçı Üzv (Tədbir təşkili, PR, Dizayn, Texniki dəstək)</option>
      `;
    }
  }
}
window.handleRegistrationRoleTypeChange = handleRegistrationRoleTypeChange;

function initApplicationForm() {
  const form = document.getElementById("membershipApplicationForm");
  if (!form) return;

  if (window.ClubSecurity) {
    window.ClubSecurity.registerFormRender("membershipApplicationForm");
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();

    // 1. Kiber Təhlükəsizlik və Anti-Spam Dərəcə Məhdudiyyəti (Rate Limiting)
    if (window.ClubSecurity) {
      const rateCheck = window.ClubSecurity.checkRateLimit("app_submission", {
        maxAttempts: 3,
        windowMs: 60000,
        lockoutMs: 30000
      });
      if (!rateCheck.allowed) {
        showToast(rateCheck.reason, "error");
        return;
      }

      // 2. Anti-Bot Honeypot və Dwell-Time yoxlanışı
      const hp = document.getElementById("appHoneypot")?.value || "";
      const botCheck = window.ClubSecurity.verifyFormSubmission("membershipApplicationForm", hp);
      if (!botCheck.isHuman) {
        showToast(botCheck.reason, "error");
        return;
      }
    }

    const submitBtn = form.querySelector('button[type="submit"]');
    const originalBtnText = submitBtn ? submitBtn.innerHTML : "Müraciəti Göndər";

    const fullName = window.ClubSecurity ? window.ClubSecurity.sanitizeText(document.getElementById("appFullName").value) : document.getElementById("appFullName").value.trim();
    const patronymic = document.getElementById("appPatronymic")?.value.trim() || "";
    const email = document.getElementById("appEmail").value.trim();
    const phone = document.getElementById("appPhone").value.trim();
    const profileUrl = document.getElementById("appProfileUrl")?.value.trim() || "";
    const faculty = document.getElementById("appFaculty").value;
    const major = document.getElementById("appMajor").value.trim();
    const course = document.getElementById("appCourse").value;
    const studyLang = document.getElementById("appStudyLang")?.value || "Azərbaycan bölməsi";
    const gpa = document.getElementById("appGpa")?.value.trim() || "";
    const progSkill = document.querySelector('input[name="progSkill"]:checked')?.value || "Heç bir təcrübəm yoxdur";
    const bioKnowledge = document.getElementById("appBioKnowledge")?.value || "";
    const osType = document.getElementById("appOsType")?.value || "Windows";
    const roleInterest = document.getElementById("appRoleInterest")?.value || "Aktiv Tələbə / İştirakçı";
    const weeklyTime = document.getElementById("appWeeklyTime")?.value || "Həftədə 2–4 saat";
    const motivation = document.getElementById("appMotivation").value.trim();
    const yearGoal = document.getElementById("appYearGoal")?.value.trim() || "";

    // Üzvün daxili panel üçün təyin etdiyi login və şifrə
    let rawUsername = (document.getElementById("appUsername")?.value || "").trim().toLowerCase();
    let rawPassword = (document.getElementById("appPassword")?.value || "").trim();

    if (!rawUsername) {
      rawUsername = fullName.toLowerCase().replace(/[^a-z0-9]/g, "") + Math.floor(10 + Math.random() * 89);
    }
    if (!rawPassword) {
      rawPassword = "wcu" + Math.floor(1000 + Math.random() * 9000);
    }

    if (rawUsername.length < 3) {
      showToast("İstifadəçi adı ən azı 3 simvol olmalıdır.", "warning");
      return;
    }
    if (rawPassword.length < 4) {
      showToast("Giriş şifrəsi ən azı 4 simvol olmalıdır.", "warning");
      return;
    }

    const data = getClubData();
    data.members = data.members || [];
    const isTaken = data.members.some(m => (m.username || "").toLowerCase() === rawUsername);
    if (isTaken) {
      showToast(`"@${rawUsername}" istifadəçi adı artıq tutulub. Zəhmət olmasa başqa login seçin.`, "warning");
      return;
    }

    // Gather checked programming tools
    const tools = [];
    document.querySelectorAll('input[name="toolsCheck"]:checked').forEach(cb => tools.push(cb.value));

    // Gather checked biological databases
    const bioTools = [];
    document.querySelectorAll('input[name="bioToolsCheck"]:checked').forEach(cb => bioTools.push(cb.value));

    // Gather checked research tracks
    const tracks = [];
    document.querySelectorAll('input[name="tracksCheck"]:checked').forEach(cb => tracks.push(cb.value));

    if (!fullName || !email || !major) {
      showToast("Zəhmət olmasa tələb olunan bütün xanaları doldurun.", "warning");
      return;
    }

    // Təkrar klik (double-submit) kilidi — eyni qeydiyyatın ard-arda 2 dəfə göndərilməsinin qarşısını alır
    if (window._cmssSubmittingRegistration) {
      return;
    }

    // Dublikat qeydiyyat yoxlanışı (v4.3.1): eyni login, e-poçt və ya telefonla artıq müraciət/üzv varsa təkrar e-poçt və qeyd yaratma!
    const normRegEmail = email.toLowerCase().trim();
    const normRegUser = rawUsername.toLowerCase().replace(/^@/, "").trim();
    const normRegPhone = typeof _normalizePhoneKey === "function" ? _normalizePhoneKey(phone) : "";
    const existingRecord = [...(data.members || []), ...(data.applications || [])].find(r => {
      if (!r || (typeof window.isRemovedFormerMember === "function" && window.isRemovedFormerMember(r))) return false;
      const rEmail = String(r.email || "").toLowerCase().trim();
      const rUser = String(r.username || "").toLowerCase().replace(/^@/, "").trim();
      const rPhone = typeof _normalizePhoneKey === "function" ? _normalizePhoneKey(r.phone) : "";
      return (
        (normRegEmail && rEmail && rEmail === normRegEmail) ||
        (normRegUser && rUser && rUser === normRegUser) ||
        (normRegPhone && normRegPhone.length >= 9 && rPhone && rPhone === normRegPhone)
      );
    });
    if (existingRecord && existingRecord.status !== "Rədd edildi") {
      const isAlreadyApproved = existingRecord.status === "Aktiv" || existingRecord.status === "Təsdiqləndi";
      if (isAlreadyApproved) {
        showToast(`Hörmətli ${existingRecord.fullName || fullName}, bu məlumatlarla artıq təsdiqli CMSS üzv hesabınız var (@${existingRecord.username || normRegUser}). Yenidən qeydiyyat lazım deyil — birbaşa "Üzv Girişi" ilə daxil olun!`, "info", 7000);
        if (typeof openMemberLoginModal === "function") openMemberLoginModal();
      } else {
        showToast(`Hörmətli ${existingRecord.fullName || fullName}, müraciətiniz artıq qeydə alınıb və Koordinatorlar Şurası və Sistem İdarəçisinin təsdiqini gözləyir. Təkrar qeydiyyat göndərməyə ehtiyac yoxdur.`, "warning", 7000);
      }
      return;
    }

    window._cmssSubmittingRegistration = true;
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin mr-2"></i> Müraciət Sədrə Göndərilir...';
    }

    const regRoleType = document.querySelector('input[name="registrationRoleType"]:checked')?.value || "student";
    const teacherTitle = (document.getElementById("appTeacherTitle")?.value || "").trim();
    const teacherDept = (document.getElementById("appTeacherDepartment")?.value || "").trim();

  // YALNIZ istifadəçinin açıq şəkildə seçdiyi "Müəllim / Mentor" kateqoriyası müəllim rolunu təyin edir.
    // Tələbələrin universitet ixtisas adında ("Biologiya müəllimliyi", "Kimya müəllimliyi" və s.)
    // "müəllim" sözünün olması onları HEÇ VAXT müəllimə çevirməməlidir!
    const isTeacherRole = regRoleType === "teacher";

    const memberId = "mem-" + Date.now();
    const teacherId = "teacher-" + Date.now();

    const sAuth = window.CMSSCryptoVault
      ? await window.CMSSCryptoVault.hashPasswordWithSalt(rawPassword)
      : { authSalt: "", authHash: "" };
    const sLoginHash = window.CMSSCryptoVault
      ? await window.CMSSCryptoVault.hashLoginIdentifier(rawUsername)
      : "";
    const sEncVault = window.CMSSCryptoVault
      ? await window.CMSSCryptoVault.sealForAdmin({
          id: isTeacherRole ? teacherId : memberId,
          roleType: isTeacherRole ? "teacher" : "member",
          fullName: fullName + (patronymic ? ` (${patronymic})` : ""),
          username: rawUsername,
          password: rawPassword,
          email,
          phone
        })
      : null;

    const newApp = {
      id: "app-" + Date.now(),
      memberId: memberId,
      teacherId: isTeacherRole ? teacherId : null,
      isTeacher: isTeacherRole,
      regRoleType: isTeacherRole ? "teacher" : "student",
      fullName: fullName + (patronymic ? ` (${patronymic})` : ""),
      email,
      phone,
      photo: selectedRegistrationPhoto || "",
      profileUrl,
      faculty,
      major,
      course,
      studyLang,
      gpa,
      username: rawUsername,
      password: "",
      authSalt: sAuth.authSalt,
      authHash: sAuth.authHash,
      loginHash: sLoginHash,
      encVault: sEncVault,
      programmingSkill: progSkill,
      tools,
      bioTools,
      bioKnowledge,
      osType,
      researchTracks: tracks,
      weeklyTime,
      roleInterest,
      motivation,
      yearGoal,
      dateApplied: new Date().toISOString().slice(0, 10),
      status: "Gözləyir",
      adminNotes: isTeacherRole
        ? "Sayt qeydiyyat formu vasitəsilə daxil olmuş müəllim müraciəti (Koordinatorlar Şurası / Admin təsdiqi gözləyir)."
        : "Sayt qeydiyyat formu vasitəsilə daxil olmuş tələbə müraciəti (Koordinatorlar Şurası / Admin təsdiqi gözləyir)."
    };

    const newMember = {
      id: memberId,
      fullName: fullName + (patronymic ? ` (${patronymic})` : ""),
      email,
      phone,
      photo: selectedRegistrationPhoto || "",
      faculty,
      major,
      course,
      role: isTeacherRole ? "Akademik Mentor / Müəllim" : "Klub Üzvü",
      username: rawUsername,
      password: "",
      authSalt: sAuth.authSalt,
      authHash: sAuth.authHash,
      loginHash: sLoginHash,
      encVault: sEncVault,
      registeredAt: new Date().toISOString().slice(0, 10),
      status: "Gözləyir",
      customTasks: [],
      notes: []
    };

    data.applications = data.applications || [];
    data.applications.unshift(newApp);
    data.approvedAppIds = data.approvedAppIds || [];

    if (isTeacherRole) {
      data.teachers = data.teachers || [];
      data.teacherApplications = data.teacherApplications || [];

      const newTeacher = {
        id: teacherId,
        fullName: fullName + (patronymic ? ` (${patronymic})` : ""),
        title: teacherTitle || "Akademik Mentor & Tədqiqatçı",
        academicDegree: teacherTitle || course || "Müəllim / Mentor",
        university: faculty || "Qərbi Kaspi Universiteti (WCU)",
        faculty: faculty,
        department: teacherDept || major || "Təbiət Elmləri Kafedrası",
        email: email,
        phone: phone,
        username: rawUsername,
        password: "",
        authSalt: sAuth.authSalt,
        authHash: sAuth.authHash,
        loginHash: sLoginHash,
        encVault: sEncVault,
        photo: selectedRegistrationPhoto || "",
        specialties: tracks.length ? tracks : ["Bioinformatika", "Genom Analizi"],
        orcid: profileUrl || "",
        bio: motivation || "CarboxMol Scientific Society (CMSS) akademik mentoru.",
        status: "Gözləyir",
        registeredAt: new Date().toISOString().slice(0, 10),
        adminNotes: "Sayt qeydiyyat formu vasitəsilə daxil olmuş müəllim müraciəti."
      };

      const newTeacherApp = {
        id: "teach-app-" + Date.now(),
        teacherId: teacherId,
        ...newTeacher,
        dateApplied: new Date().toISOString().slice(0, 10)
      };

      data.teachers.unshift(newTeacher);
      data.teacherApplications.unshift(newTeacherApp);
    }

    data.members.unshift(newMember);
    saveClubData(data);

    // Qalıcı ehtiyat yaddaşa yaz (Cache təmizlənsə belə müraciət itməsin!)
    try {
      let permApps = JSON.parse(localStorage.getItem("carboxmol_permanent_applications") || "[]");
      if (!permApps.some(p => p.id === newApp.id)) {
        permApps.unshift(newApp);
        localStorage.setItem("carboxmol_permanent_applications", JSON.stringify(permApps));
      }
    } catch (e) {}

    // HƏR BİR ÜZV ÜÇÜN FƏRDİ QALICI VERİLƏNLƏR BAZASININ YARADILMASI (IndexedDB)
    if (window.ClubDatabase) {
      window.ClubDatabase.provisionMember(newMember);
      if (typeof window.ClubDatabase.saveApplication === "function") {
        window.ClubDatabase.saveApplication(newApp);
      }
    }

    // Edge Cloud API & Canlı ntfy Bulud Şini Sinxronizasiyası
    const registrationPayload = {
      action: "REGISTER_STUDENT",
      memberId: memberId,
      username: rawUsername,
      member: newMember,
      application: newApp,
      data: { fullName, email, faculty, major, course },
      timestamp: Date.now()
    };

    if (typeof fetch === "function") {
      fetch("/api/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(registrationPayload)
      }).catch((err) => {
        console.warn("[Cloud Sync] Offline fallback aktivdir:", err);
      });

      // Canlı bulud şininə dərhal yönləndir (yığcam JSON + text/plain CORS preflight-sız, keepalive: true)
      const compactApp = {
        id: newApp.id,
        memberId: newApp.memberId,
        isTeacher: newApp.isTeacher,
        fullName: newApp.fullName,
        email: newApp.email,
        phone: newApp.phone,
        profileUrl: newApp.profileUrl,
        faculty: newApp.faculty,
        major: newApp.major,
        course: newApp.course,
        studyLang: newApp.studyLang,
        gpa: newApp.gpa,
        username: newApp.username,
        password: "",
        authSalt: newApp.authSalt,
        authHash: newApp.authHash,
        loginHash: newApp.loginHash,
        encVault: newApp.encVault,
        programmingSkill: newApp.programmingSkill,
        tools: newApp.tools,
        bioTools: newApp.bioTools,
        researchTracks: newApp.researchTracks,
        roleInterest: newApp.roleInterest,
        weeklyTime: newApp.weeklyTime,
        motivation: (newApp.motivation || "").slice(0, 350),
        yearGoal: (newApp.yearGoal || "").slice(0, 250),
        dateApplied: newApp.dateApplied,
        status: "Gözləyir"
      };
      const ntfyPayload = {
        eventId: "evt-reg-" + Date.now() + "-" + Math.random().toString(36).slice(2, 6),
        action: "REGISTER_STUDENT",
        memberId: memberId,
        username: rawUsername,
        application: compactApp,
        timestamp: Date.now()
      };

      // KRİTİK: 1.5 saniyəlik abort SİLİNDİ! Mobil internetdə (2–6s) qeydiyyat kəsilməsin deyə
      // 3 avtomatik təkrar cəhdli + oflayn outbox-lu qeyri-bloklayıcı göndəriş işlədilir!
      try {
        if (typeof window.publishCloudSyncEvent === "function") {
          window.publishCloudSyncEvent(ntfyPayload);
        } else {
          fetch("https://ntfy.sh/cmss_org_cloud_sync_v1_secure", {
            method: "POST",
            headers: { "Content-Type": "text/plain; charset=utf-8" },
            body: JSON.stringify(ntfyPayload),
            keepalive: true
          }).catch(() => {});
        }
        // İstifadəçi səhifədən dərhal çıxsa belə sorğunun yola çıxması üçün qısa (400ms) gözləmə
        await new Promise(r => setTimeout(r, 400));
      } catch (err) {
        console.warn("[ntfy Bus] Göndərilmə gecikməsi:", err);
      }
    }

    // Send Real-time notification to Suleyman Hajizadeh via FormSubmit API (Primary + CC)
    const emailPayload = {
      "Təşkilat / Platforma": "CarboxMol Scientific Society (CMSS) — https://cmss-org.github.io/",
      "Müraciət Növü": isTeacherRole ? "Müəllim / Akademik Mentor Qeydiyyatı" : "Tələbə / Tədqiqatçı Üzvlük Qeydiyyatı",
      "Ad, Soyad və Ata Adı": fullName + (patronymic ? ` (${patronymic})` : ""),
      "E-poçt Ünvanı": email,
      "Tələbə E-poçtu": email,
      "Əlaqə Nömrəsi (WhatsApp)": phone,
      "Təyin Edilmiş Login (@username)": "@" + rawUsername,
      "Şifrə Təhlükəsizlik Statusu": "RSA-OAEP-2048 + SHA-256 Şifrələnib (Yalnız Admin Panel Seyfində açılır)",
      "Profil (LinkedIn/GitHub)": profileUrl || "Qeyd edilməyib",
      "Fakültə və İxtisas": `${faculty} - ${major} (${course})`,
      "Tədris Dili və ÜÖMG": `${studyLang} | GPA: ${gpa || "Qeyd edilməyib"}`,
      "Proqramlaşdırma Səviyyəsi": progSkill,
      "İstifadə Etdiyi Dillər/Alətlər": tools.length ? tools.join(", ") : "Heç biri",
      "Bioloji Verilənlər Bazaları": bioTools.length ? bioTools.join(", ") : "Heç biri",
      "Bioloji Baza Biliyi": bioKnowledge,
      "Əməliyyat Sistemi": osType,
      "Maraqlandığı Tədqiqat İstiqamətləri": tracks.length ? tracks.join(", ") : "Ümumi Bioinformatika",
      "CMSS-də Maraqlandığı Rol": isTeacherRole ? (teacherTitle || "Akademik Mentor / Müəllim") : roleInterest,
      "Həftəlik Ayıra Biləcəyi Vaxt": weeklyTime,
      "Motivasiya Məktubu": motivation,
      "1 İllik Şəxsi Hədəf": yearGoal || "Qeyd edilməyib",
      "_subject": isTeacherRole
        ? `CarboxMol Scientific Society (CMSS) — Yeni Müəllim/Mentor Müraciəti: ${fullName} (@${rawUsername})`
        : `CarboxMol Scientific Society (CMSS) — Yeni Üzvlük Müraciəti: ${fullName} (@${rawUsername})`,
      "_template": "table",
      "_captcha": "false",
      "_replyto": email,
      "_cc": "suleyman.hacizade.232bioing@wcu.edu.az"
    };

    let sentOnline = false;
    let emailRes = null;
    const regEventKind = isTeacherRole ? "teacher_registration" : "student_registration";
    const regIdempotencyKey = `${regEventKind}::${(email || rawUsername).toLowerCase().trim()}`;
    if (navigator.onLine) {
      try {
        if (window.CMSS && window.CMSS.email && typeof window.CMSS.email.sendRegistrationNotice === "function") {
          emailRes = await window.CMSS.email.sendRegistrationNotice(emailPayload, {
            eventKind: regEventKind,
            idempotencyKey: regIdempotencyKey
          });
          sentOnline = Boolean(emailRes && (emailRes.delivered || emailRes.maybeDelivered));
        }
      } catch (err) {
        console.warn("FormSubmit notice (offline və ya şəbəkə gecikməsi):", err);
      }
    }

    // Yalnız real oflayn/pre-request şəbəkə xətasında növbəyə yaz (timeout / permanent xətada təkrar e-poçt GÖNDƏRMƏ!)
    if (!sentOnline && !(emailRes && (emailRes.maybeDelivered || emailRes.permanentFailure || emailRes.needsActivation))) {
      if (typeof addToOfflineQueue === "function") {
        addToOfflineQueue({
          type: isTeacherRole ? "teacher_application" : "application",
          idempotencyKey: regIdempotencyKey,
          data: emailPayload
        });
      }
      showToast("Müraciət yerli bazaya qeyd edildi və Admin panelinə sinxronlaşdırıldı.", "info");
    }

    window._cmssSubmittingRegistration = false;
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.innerHTML = originalBtnText;
    }

    // Reset Form & Photo Preview
    form.reset();
    selectedRegistrationPhoto = null;
    const previewBox = document.getElementById("appPhotoPreviewBox");
    if (previewBox) previewBox.innerHTML = '<i class="fa-solid fa-camera text-sm"></i>';

    // Broadcast across tabs and portals
    if (window.SyncEngine) {
      window.SyncEngine.broadcast("NEW_MEMBER_REGISTERED", { memberId, username: rawUsername });
    }

    // Setup direct WhatsApp alert to Suleyman (+994 70 550 69 07)
    const waBtn = document.getElementById("successWhatsAppBtn");
    if (waBtn) {
      const trackSummary = tracks.length ? tracks.join(", ") : "Bioinformatika";
      const waMsg = `Salam Süleyman bəy! Mən ${fullName}. CarboxMol Scientific Society (CMSS)-ə qeydiyyatdan keçdim.\n\nİstifadəçi adım: @${rawUsername}\nŞifrəm: ${rawPassword}\nİxtisas: ${major} (${course})\nMaraq sahələrim: ${trackSummary}\nTel: ${phone}`;
      waBtn.href = `https://wa.me/994705506907?text=${encodeURIComponent(waMsg)}`;
    }

    // Show congratulation modal with credentials
    const successModal = document.getElementById("appSuccessModal");
    if (successModal) {
      const applicantNameEl = document.getElementById("successApplicantName");
      if (applicantNameEl) applicantNameEl.innerText = fullName;

      const userBadgeEl = document.getElementById("successApplicantUser");
      if (userBadgeEl) userBadgeEl.innerText = "@" + rawUsername;

      const passBadgeEl = document.getElementById("successApplicantPass");
      if (passBadgeEl) passBadgeEl.innerText = rawPassword;

      successModal.classList.remove("hidden");
    } else {
      showToast(`Təbriklər, ${fullName}! Üzvlük qeydiyyatınız tamamlandı və Admin panelinə göndərildi!`, "success");
    }

    // Refresh president table only if PresidentPortal is already loaded
    if (_isRealEngine(window.PresidentPortal)) {
      PresidentPortal.renderMetrics();
      PresidentPortal.renderApplicationsTable();
      if (PresidentPortal.renderMembersAccountsTable) PresidentPortal.renderMembersAccountsTable();
    }
  });
}
