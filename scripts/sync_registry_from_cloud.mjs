#!/usr/bin/env node
/**
 * CarboxMol Scientific Society (CMSS) — Avtomatik Daimi Reyestr Sinxronizasiya Skripti
 *
 * ntfy.sh canlı bulud kanalındakı bütün yeni hadisələri (təsdiqlər, yeni müraciətlər,
 * profil/şifrə/şəkil dəyişiklikləri, müəllim redaktələri) oxuyur və
 * `data/members_registry.json` faylına DAİMİ olaraq yazır.
 *
 * QAYDA:
 *  - Yeni qeydiyyatlar (`REGISTER_STUDENT`) HEÇ VAXT avtomatik təsdiqlənmir;
 *    `pendingApplications` siyahısında `"Gözləyir"` statusunda daimi saxlanılır.
 *  - Yalnız Sədrin `"Təsdiqləndi"` (`UPDATE_STATUS`) qərarı olan şəxslər
 *    `members` (`"Aktiv"`) və `applications` (`"Təsdiqləndi"`) reyestrinə əbədi əlavə edilir.
 */

import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const REGISTRY_PATH = path.join(ROOT, "data", "members_registry.json");
const NTFY_URLS = [
  "https://ntfy.sh/cmss_org_auth_approvals_v2/json?poll=1&since=all",
  "https://ntfy.sh/cmss_org_cloud_sync_v1_secure/json?poll=1&since=all"
];

const KNOWN_REAL_TEACHERS = new Set(["sefanyamuellim", "fidan_m", "hasanovasusan", "leyla_25"]);
const STUDENT_USER_GUARD = new Set([
  "fatimapirieva", "fatimapiriyeva", "xaqan", "nuhov", "anar_aliyev", "gunay",
  "elmir_m", "kenan_bio", "fatimirzz", "nuray", "nigar",
  "ayla_hüseynova", "ayla_huseynova", "solo", "bakhshaliyevsky"
]);
const STUDENT_EMAIL_GUARD = new Set([
  "fatimapirieva700@gmail.com", "fatima.babayeva2026@khazar.org", "xaqan.aliyev@wcu.edu.az",
  "nicatnuhov389@gmail.com", "ms.ayla2004@gmail.com",
  "sadaf.suleyman2025@khazar.org", "shamsabakhshaliyeva@gmail.com"
]);

function normUser(u) {
  return String(u || "").toLowerCase().replace(/^@/, "").trim();
}

function normEmail(e) {
  return String(e || "").toLowerCase().trim();
}

function isMisclassifiedStudent(item) {
  if (!item) return false;
  const u = normUser(item.username);
  const em = normEmail(item.email);
  const fn = String(item.fullName || "").toLowerCase();
  if (KNOWN_REAL_TEACHERS.has(u)) return false;
  if (STUDENT_USER_GUARD.has(u) || STUDENT_EMAIL_GUARD.has(em)) return true;
  if (fn.includes("ayla hüseynova") || fn.includes("ayla huseynova")) return true;
  const majorStr = `${item.major || ""} ${item.department || ""} ${item.academicDegree || ""}`.toLowerCase();
  return majorStr.includes("müəllimliyi") || majorStr.includes("muellimliyi");
}

function isMockRecord(rec) {
  if (!rec) return true;
  const id = String(rec.id || "").toLowerCase();
  return id === "dummy" || id === "prototype-dummy";
}

function _hashRemovedMemberKey(str) {
  let h1 = 0x811c9dc5 >>> 0;
  let h2 = 0x9e3779b9 >>> 0;
  for (let i = 0; i < str.length; i++) {
    const c = str.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193) >>> 0;
    h2 ^= (c + i) & 0xffff;
    h2 = Math.imul(h2, 0x85ebca6b) >>> 0;
  }
  return h1.toString(16).padStart(8, "0") + h2.toString(16).padStart(8, "0");
}
const REMOVED_FORMER_MEMBER_HASHES = new Set([
  "1a4a218f20fd6a99",
  "93ead9a15ce43aa9",
  "9d93650870c5e696",
  "893ecac65f91ab18",
  "5b2cb10129f233cf",
  "150c7477f5b2cf77",
  "268df547fcefa997",
  "60b5181ffba633d7",
  "f04c65df900554df",
  "5cb511d3e3f70a2b",
  "228deefbe5407feb",
  "8a5ae50bbc740af7",
  "eff2d309760518c7",
  "1512563f42ffde8c",
  "9687f76323199f67",
  "72b07a5b3a3a0d2b",
  "008577226bf8ea1e",
  "9373bba664789032",
  "4d9edb2502f8ce27",
  "97d012f7ce4de328",
  "93a36a2d15d8066a",
  "93976dbf49333ffa",
  "fb60752d00c0f4bf",
  "9e7d1ad530696f06",
  "fcf566a76fd2c8f6",
  "ebcae3d5ccde41c0",
  "c5c40328e780774b",
  "5419fe6211f74907",
  "8a548a7c80fd37d7",
  "c92d37624eeeb72f",
  "6659ecb564b04047",
  "a29f45799a750bcf",
  "97b3d66f3c86d0c6",
  "f0d4b448aa47c69e",
  "e740f5b69fa6aa20",
  "a48532e8a4af3a6e"
]);
function _matchesRemovedHash(val) {
  return Boolean(val) && REMOVED_FORMER_MEMBER_HASHES.has(_hashRemovedMemberKey(val));
}

function isRemovedFormerMember(item) {
  if (!item) return false;
  if (typeof item === "string") {
    const s = item.toLowerCase().replace(/^@/, "").trim();
    if (_matchesRemovedHash(s)) return true;
    return s === "mirzzadbagdagul" || s === "mem-fs-mirzzadbagdagul" || s === "app-fs-mirzzadbagdagul" || s === "bagdagul.mirzzad@235bioing" || s.includes("bağdagül") || s.includes("bagdagul") || s.includes("baghdagul");
  }
  const id = String(item.id || "").toLowerCase().trim();
  const memId = String(item.memberId || "").toLowerCase().trim();
  const u = normUser(item.username || item.actorUsername || item.studentUsername);
  const em = normEmail(item.email || item.studentEmail);
  const fn = String(item.fullName || item.name || item.actorName || item.studentName || "").toLowerCase().trim();
  const phoneDigits = String(item.phone || "").replace(/\D/g, "");
  const phoneTail = phoneDigits.length >= 9 ? phoneDigits.slice(-9) : phoneDigits;
  if (_matchesRemovedHash(id) || _matchesRemovedHash(memId) || _matchesRemovedHash(u) || _matchesRemovedHash(em) || _matchesRemovedHash(fn) || _matchesRemovedHash(phoneTail)) return true;
  if (id === "mem-fs-mirzzadbagdagul" || id === "app-fs-mirzzadbagdagul" || memId === "mem-fs-mirzzadbagdagul") return true;
  if (u === "mirzzadbagdagul" || u === "bagdagul" || u === "baghdagul") return true;
  if (em === "bagdagul.mirzzad@235bioing") return true;
  if (phoneDigits.endsWith("514431115")) return true;
  if (fn.includes("bağdagül") || fn.includes("bagdagul") || fn.includes("baghdagul")) return true;
  return false;
}

function setOutput(key, val) {
  if (process.env.GITHUB_OUTPUT) {
    fs.appendFileSync(process.env.GITHUB_OUTPUT, `${key}=${val}\n`);
  }
}

async function fetchWithRetry(url, retries = 3) {
  let lastErr;
  for (let i = 0; i < retries; i++) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 15000);
      const res = await fetch(url, {
        cache: "no-store",
        signal: controller.signal,
        headers: { "User-Agent": "CMSS-Registry-Sync/3.0" }
      });
      clearTimeout(timer);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.text();
    } catch (err) {
      lastErr = err;
      await new Promise((r) => setTimeout(r, 1200 * (i + 1)));
    }
  }
  throw lastErr;
}

function appendChangeLog(reg, entry) {
  reg.profileChangeLog = Array.isArray(reg.profileChangeLog) ? reg.profileChangeLog : [];
  const eid = entry.eventId || entry.id || `evt-${entry.timestamp || Date.now()}-${normUser(entry.actorUsername)}`;
  if (reg.profileChangeLog.some((x) => x && x.id === eid)) return false;
  reg.profileChangeLog.unshift({
    id: eid,
    timestamp: entry.timestamp || Date.now(),
    actorRole: entry.actorRole || "member",
    actorName: entry.actorName || "İstifadəçi",
    actorUsername: normUser(entry.actorUsername),
    actionLabel: entry.actionLabel || "Profil məlumatlarını yenilədi",
    changedFields: Array.isArray(entry.changedFields) ? entry.changedFields : []
  });
  if (reg.profileChangeLog.length > 100) {
    reg.profileChangeLog = reg.profileChangeLog.slice(0, 100);
  }
  return true;
}

function findIndexByIdentity(list, id, memberId, username, email) {
  const u = normUser(username);
  const em = normEmail(email);
  return list.findIndex((item) => {
    if (!item) return false;
    const iu = normUser(item.username);
    const iem = normEmail(item.email);
    return (
      (id && item.id === id) ||
      (memberId && (item.id === memberId || item.memberId === memberId)) ||
      (u && iu && iu === u) ||
      ((!iu || !u || iu === u) && em && iem && iem === em)
    );
  });
}

function buildMemberFromApp(app, status = "Aktiv") {
  return {
    id: app.memberId || `mem-${Date.now()}`,
    fullName: app.fullName || "",
    username: app.username || (app.email ? app.email.split("@")[0] : "user"),
    email: app.email || "",
    phone: app.phone || "",
    password: app.password || "",
    role: "Klub Üzvü",
    university: app.university || app.faculty || "",
    faculty: app.faculty || "",
    major: app.major || "",
    course: app.course || "",
    joinDate: app.dateApplied || new Date().toISOString().slice(0, 10),
    registeredAt: app.dateApplied || new Date().toISOString().slice(0, 10),
    status,
    photo: app.photo || "",
    profileUrl: app.profileUrl || "",
    studyLang: app.studyLang || "Azərbaycan bölməsi",
    gpa: app.gpa || "",
    skills: app.researchTracks || app.tools || ["Python", "Bioinformatika"],
    tools: app.tools || [],
    bioTools: app.bioTools || [],
    motivation: app.motivation || "",
    yearGoal: app.yearGoal || "",
    customTasks: [],
    notes: [],
    lastProfileEditedAt: app.lastProfileEditedAt || ""
  };
}

function normalizeRegistry(reg) {
  reg.registryVersion = "3.0.0";
  reg.organization = reg.organization || "CarboxMol Scientific Society (CMSS)";
  reg.shortName = reg.shortName || "CMSS";
  reg.domain = reg.domain || "https://cmss-org.github.io/";
  reg.foundingUniversityPartner = reg.foundingUniversityPartner || "Qərbi Kaspi Universiteti (WCU) Bioinformatika Klubu";
  reg.approvedBy = reg.approvedBy || "Süleyman Hacızadə (CMSS Sədri)";
  reg.autoSyncEnabled = true;
  reg.members = Array.isArray(reg.members) ? reg.members : [];
  reg.applications = Array.isArray(reg.applications) ? reg.applications : [];
  reg.pendingApplications = Array.isArray(reg.pendingApplications) ? reg.pendingApplications : [];
  reg.rejectedAppIds = Array.isArray(reg.rejectedAppIds) ? reg.rejectedAppIds : [];
  reg.teachers = Array.isArray(reg.teachers) ? reg.teachers : [];
  reg.tasks = Array.isArray(reg.tasks) ? reg.tasks : [];
  reg.deletedTaskIds = Array.isArray(reg.deletedTaskIds) ? reg.deletedTaskIds : [];
  reg.coordinatorHandoffs = Array.isArray(reg.coordinatorHandoffs) ? reg.coordinatorHandoffs : [];
  reg.journalClubSessions = Array.isArray(reg.journalClubSessions) ? reg.journalClubSessions : [];
  reg.partnerPipeline = Array.isArray(reg.partnerPipeline) ? reg.partnerPipeline : [];
  reg.profileChangeLog = Array.isArray(reg.profileChangeLog) ? reg.profileChangeLog : [];
  reg.processedEventIds = Array.isArray(reg.processedEventIds) ? reg.processedEventIds : [];
  return reg;
}

function snapshotWithoutMeta(reg) {
  const copy = { ...reg };
  delete copy.lastUpdated;
  return JSON.stringify(copy);
}

async function main() {
  if (!fs.existsSync(REGISTRY_PATH)) {
    throw new Error(`Registry file not found: ${REGISTRY_PATH}`);
  }

  const reg = normalizeRegistry(JSON.parse(fs.readFileSync(REGISTRY_PATH, "utf8")));
  const beforeSnap = snapshotWithoutMeta(reg);
  const processedSet = new Set(reg.processedEventIds);

  const rawLines = [];
  for (const url of NTFY_URLS) {
    try {
      const txt = await fetchWithRetry(url);
      rawLines.push(...txt.trim().split("\n").filter(Boolean));
    } catch (err) {
      console.warn(`[AutoSync] Could not reach ${url} (${err.message}); continuing.`);
    }
  }
  if (rawLines.length === 0) {
    console.log("[AutoSync] No cloud events fetched from ntfy channels; keeping registry intact.");
    setOutput("changed", "false");
    return;
  }
  console.log(`[AutoSync] Fetched ${rawLines.length} cloud event(s) across v2+v1 ntfy channels.`);

  const events = [];
  for (const line of rawLines) {
    try {
      const item = JSON.parse(line);
      let payload = null;
      if (item && item.attachment && item.attachment.url) {
        try {
          const attTxt = await fetchWithRetry(item.attachment.url, 2);
          payload = JSON.parse(attTxt);
        } catch {}
      }
      if (!payload && item && item.message) {
        const m = item.message;
        payload = typeof m === "string" && m.trim().startsWith("{") ? JSON.parse(m) : (typeof m === "object" ? m : null);
      }
      if (payload && typeof payload === "object" && payload.action) {
        const dedupKey = payload.eventId || item.id || `${payload.action}:${payload.timestamp || item.time || ""}:${normUser(payload.username || payload.application?.username || payload.member?.username)}`;
        events.push({
          dedupKey,
          ts: Number(payload.timestamp || (item.time ? item.time * 1000 : 0)),
          payload
        });
      }
    } catch {}
  }

  // Replay strictly in chronological order
  events.sort((a, b) => a.ts - b.ts);

  let appliedCount = 0;

  for (const ev of events) {
    if (processedSet.has(ev.dedupKey)) continue;
    const p = ev.payload;
    if (isRemovedFormerMember(p) || isRemovedFormerMember(p.application) || isRemovedFormerMember(p.member) || isRemovedFormerMember(p.teacher)) {
      processedSet.add(ev.dedupKey);
      continue;
    }

    if (p.action === "REGISTER_STUDENT" || p.action === "REGISTER_MEMBER") {
      if (isMockRecord(p.application)) {
        processedSet.add(ev.dedupKey);
        continue;
      }
      const app = { ...p.application };
      if (isMisclassifiedStudent(app) || !app.regRoleType || app.regRoleType === "student") {
        app.isTeacher = false;
        app.regRoleType = "student";
        delete app.teacherId;
      }
      const u = normUser(app.username || p.username);
      const em = normEmail(app.email);
      const alreadyApproved = findIndexByIdentity(reg.applications, app.id, app.memberId, u, em) !== -1 ||
                              findIndexByIdentity(reg.members, app.memberId, app.memberId, u, em) !== -1;
      const alreadyRejected = reg.rejectedAppIds.includes(app.id) || (u && reg.rejectedAppIds.includes(u));
      if (!alreadyApproved && !alreadyRejected) {
        const pIdx = findIndexByIdentity(reg.pendingApplications, app.id, app.memberId, u, em);
        app.status = "Gözləyir";
        if (pIdx === -1) {
          reg.pendingApplications.unshift(app);
          appliedCount++;
        }
      }
      processedSet.add(ev.dedupKey);
    } else if (p.action === "REGISTER_TEACHER" && (p.teacher || p.teacherApplication)) {
      const tObj = { ...(p.teacher || p.teacherApplication), status: "Gözləyir" };
      if (!isMisclassifiedStudent(tObj)) {
        const u = normUser(tObj.username || p.username);
        const em = normEmail(tObj.email);
        reg.pendingTeacherApplications = Array.isArray(reg.pendingTeacherApplications) ? reg.pendingTeacherApplications : [];
        const existsTeacher = reg.teachers.some((t) => t && ((u && normUser(t.username) === u) || (em && normEmail(t.email) === em)));
        const existsPend = reg.pendingTeacherApplications.some((t) => t && ((u && normUser(t.username) === u) || (em && normEmail(t.email) === em)));
        if (!existsTeacher && !existsPend) {
          reg.pendingTeacherApplications.unshift(tObj);
          appliedCount++;
        }
      }
      processedSet.add(ev.dedupKey);
    } else if (p.action === "UPDATE_STATUS" && p.status) {
      const incApp = p.application || null;
      const incMem = p.member || null;
      const u = normUser(p.username || incApp?.username || incMem?.username);
      const em = normEmail(p.email || incApp?.email || incMem?.email);
      const appId = p.appId || incApp?.id || "";
      const memId = incMem?.id || incApp?.memberId || "";
      const st = p.status;

      if (st === "Təsdiqləndi" || st === "Qəbul Edildi") {
        // Pull full metadata from pendingApplications if available
        const pendIdx = findIndexByIdentity(reg.pendingApplications, appId, memId, u, em);
        const pendRecord = pendIdx !== -1 ? reg.pendingApplications[pendIdx] : null;
        if (pendIdx !== -1) reg.pendingApplications.splice(pendIdx, 1);

        const mergedApp = {
          ...(pendRecord || {}),
          ...(incApp || {}),
          id: (pendRecord && pendRecord.id) || appId || `app-${Date.now()}`,
          memberId: (pendRecord && pendRecord.memberId) || memId || `mem-${Date.now()}`,
          isTeacher: false,
          regRoleType: "student",
          status: "Təsdiqləndi",
          approvedAt: (incApp && incApp.approvedAt) || new Date().toISOString().slice(0, 10),
          approvedBy: (incApp && incApp.approvedBy) || "Süleyman Hacızadə (Klub Sədri)"
        };

        const aIdx = findIndexByIdentity(reg.applications, mergedApp.id, mergedApp.memberId, u, em);
        if (aIdx !== -1) {
          const prevPhoto = reg.applications[aIdx].photo || "";
          reg.applications[aIdx] = {
            ...reg.applications[aIdx],
            ...mergedApp,
            id: reg.applications[aIdx].id,
            photo: mergedApp.photo || prevPhoto
          };
        } else if (mergedApp.username || mergedApp.email) {
          reg.applications.unshift(mergedApp);
        }

        const mIdx = findIndexByIdentity(reg.members, memId, mergedApp.memberId, u, em);
        const baseMem = incMem ? { ...buildMemberFromApp(mergedApp, "Aktiv"), ...incMem, status: "Aktiv" } : buildMemberFromApp(mergedApp, "Aktiv");
        if (mIdx !== -1) {
          const prevPhoto = reg.members[mIdx].photo || "";
          reg.members[mIdx] = {
            ...reg.members[mIdx],
            ...baseMem,
            id: reg.members[mIdx].id,
            role: isMisclassifiedStudent(baseMem) ? "Klub Üzvü" : (reg.members[mIdx].role || baseMem.role || "Klub Üzvü"),
            status: "Aktiv",
            photo: baseMem.photo || prevPhoto
          };
        } else if (baseMem.username || baseMem.email) {
          reg.members.unshift(baseMem);
        }

        reg.rejectedAppIds = reg.rejectedAppIds.filter((x) => x !== appId && x !== mergedApp.id && (!u || x !== u));
        appliedCount++;
      } else if (st === "Rədd edildi") {
        const aIdx = findIndexByIdentity(reg.applications, appId, memId, u, em);
        if (aIdx !== -1) reg.applications.splice(aIdx, 1);
        const mIdx = findIndexByIdentity(reg.members, memId, memId, u, em);
        if (mIdx !== -1) reg.members.splice(mIdx, 1);
        const pIdx = findIndexByIdentity(reg.pendingApplications, appId, memId, u, em);
        if (pIdx !== -1) reg.pendingApplications.splice(pIdx, 1);
        if (appId && !reg.rejectedAppIds.includes(appId)) reg.rejectedAppIds.push(appId);
        if (u && !reg.rejectedAppIds.includes(u)) reg.rejectedAppIds.push(u);
        appliedCount++;
      } else if (st === "Gözləyir") {
        const aIdx = findIndexByIdentity(reg.applications, appId, memId, u, em);
        const existingApp = aIdx !== -1 ? reg.applications.splice(aIdx, 1)[0] : null;
        const mIdx = findIndexByIdentity(reg.members, memId, memId, u, em);
        if (mIdx !== -1) reg.members.splice(mIdx, 1);
        const pendObj = { ...(existingApp || {}), ...(incApp || {}), status: "Gözləyir" };
        if (pendObj.username || pendObj.email) {
          const pIdx = findIndexByIdentity(reg.pendingApplications, pendObj.id, pendObj.memberId, u, em);
          if (pIdx === -1) reg.pendingApplications.unshift(pendObj);
          else reg.pendingApplications[pIdx] = { ...reg.pendingApplications[pIdx], ...pendObj, status: "Gözləyir" };
        }
        appliedCount++;
      }
      processedSet.add(ev.dedupKey);
    } else if (p.action === "UPDATE_MEMBER_DOSSIER" || p.action === "MEMBER_PROFILE_UPDATED") {
      const u = normUser(p.username || p.member?.username || p.application?.username);
      const em = normEmail(p.member?.email || p.application?.email);
      if (p.member) {
        const mIdx = findIndexByIdentity(reg.members, p.member.id, p.memberId, u, em);
        if (mIdx !== -1) {
          const prevPhoto = reg.members[mIdx].photo || "";
          reg.members[mIdx] = {
            ...reg.members[mIdx],
            ...p.member,
            id: reg.members[mIdx].id,
            photo: p.member.photo || prevPhoto
          };
          appliedCount++;
        }
      }
      if (p.application) {
        const aIdx = findIndexByIdentity(reg.applications, p.application.id, p.application.memberId, u, em);
        if (aIdx !== -1) {
          const prevPhoto = reg.applications[aIdx].photo || "";
          reg.applications[aIdx] = {
            ...reg.applications[aIdx],
            ...p.application,
            id: reg.applications[aIdx].id,
            photo: p.application.photo || prevPhoto
          };
          appliedCount++;
        }
      }
      if (p.actorRole === "member" || (Array.isArray(p.changedFields) && p.changedFields.length > 0)) {
        if (appendChangeLog(reg, {
          eventId: p.eventId || ev.dedupKey,
          timestamp: ev.ts || Date.now(),
          actorRole: "member",
          actorName: p.actorName || p.member?.fullName || p.application?.fullName || u,
          actorUsername: u,
          actionLabel: p.actionLabel || "Üzv profil məlumatlarını yenilədi",
          changedFields: p.changedFields || []
        })) appliedCount++;
      }
      processedSet.add(ev.dedupKey);
    } else if (p.action === "MEMBER_PASSWORD_CHANGED" && p.newPassword) {
      const u = normUser(p.username);
      const mIdx = findIndexByIdentity(reg.members, p.memberId, p.memberId, u, "");
      if (mIdx !== -1) { reg.members[mIdx].password = p.newPassword; appliedCount++; }
      const aIdx = findIndexByIdentity(reg.applications, "", p.memberId, u, "");
      if (aIdx !== -1) { reg.applications[aIdx].password = p.newPassword; appliedCount++; }
      appendChangeLog(reg, {
        eventId: p.eventId || ev.dedupKey,
        timestamp: ev.ts || Date.now(),
        actorRole: "member",
        actorName: p.actorName || (mIdx !== -1 ? reg.members[mIdx].fullName : u),
        actorUsername: u,
        actionLabel: "Giriş şifrəsini yenilədi",
        changedFields: ["Giriş şifrəsi"]
      });
      processedSet.add(ev.dedupKey);
    } else if (p.action === "MEMBER_PHOTO_UPDATED") {
      const u = normUser(p.username);
      const mIdx = findIndexByIdentity(reg.members, p.memberId, p.memberId, u, "");
      if (mIdx !== -1) { reg.members[mIdx].photo = p.photo || ""; appliedCount++; }
      const aIdx = findIndexByIdentity(reg.applications, "", p.memberId, u, "");
      if (aIdx !== -1) { reg.applications[aIdx].photo = p.photo || ""; appliedCount++; }
      appendChangeLog(reg, {
        eventId: p.eventId || ev.dedupKey,
        timestamp: ev.ts || Date.now(),
        actorRole: "member",
        actorName: p.actorName || (mIdx !== -1 ? reg.members[mIdx].fullName : u),
        actorUsername: u,
        actionLabel: p.photo ? "Profil şəklini yenilədi" : "Profil şəklini sildi",
        changedFields: ["Profil şəkli"]
      });
      processedSet.add(ev.dedupKey);
    } else if (p.action === "TEACHER_PROFILE_UPDATED" && p.teacher) {
      const ut = p.teacher;
      const u = normUser(ut.username || p.username);
      if (!isMisclassifiedStudent(ut)) {
        const tIdx = reg.teachers.findIndex((t) => t && (t.id === ut.id || (u && normUser(t.username) === u)));
        if (tIdx !== -1) {
          const prevPhoto = reg.teachers[tIdx].photo || "";
          reg.teachers[tIdx] = {
            ...reg.teachers[tIdx],
            ...ut,
            id: reg.teachers[tIdx].id,
            photo: ut.photo || prevPhoto
          };
          appliedCount++;
        }
        appendChangeLog(reg, {
          eventId: p.eventId || ev.dedupKey,
          timestamp: ev.ts || Date.now(),
          actorRole: "teacher",
          actorName: p.actorName || ut.fullName || u,
          actorUsername: u,
          actionLabel: p.actionLabel || "Müəllim öz profilini yenilədi",
          changedFields: p.changedFields || []
        });
      }
      processedSet.add(ev.dedupKey);
    } else if (p.action === "TASK_CREATED" || p.action === "TASK_UPDATED") {
      if (p.task && p.task.id) {
        reg.deletedTaskIds = reg.deletedTaskIds.filter((id) => id !== p.task.id);
        const tIdx = reg.tasks.findIndex((t) => t && t.id === p.task.id);
        if (tIdx === -1) {
          reg.tasks.unshift({ submissions: [], ...p.task });
        } else {
          const prevSubs = Array.isArray(reg.tasks[tIdx].submissions) ? reg.tasks[tIdx].submissions : [];
          reg.tasks[tIdx] = { ...reg.tasks[tIdx], ...p.task, submissions: prevSubs.length > 0 && (!p.task.submissions || p.task.submissions.length === 0) ? prevSubs : (p.task.submissions || prevSubs) };
        }
        appliedCount++;
      }
      processedSet.add(ev.dedupKey);
    } else if (p.action === "TASK_DELETED" && p.taskId) {
      reg.tasks = reg.tasks.filter((t) => t && t.id !== p.taskId);
      if (!reg.deletedTaskIds.includes(p.taskId)) reg.deletedTaskIds.push(p.taskId);
      appliedCount++;
      processedSet.add(ev.dedupKey);
    } else if (p.action === "TASK_SUBMISSION_ADDED" && p.taskId && p.submission) {
      const task = reg.tasks.find((t) => t && t.id === p.taskId);
      if (task) {
        task.submissions = Array.isArray(task.submissions) ? task.submissions : [];
        const sIdx = task.submissions.findIndex((s) => s && (s.id === p.submission.id || (p.submission.studentUsername && s.studentUsername && normUser(s.studentUsername) === normUser(p.submission.studentUsername))));
        if (sIdx === -1) task.submissions.unshift({ ...p.submission });
        else task.submissions[sIdx] = { ...task.submissions[sIdx], ...p.submission };
        appliedCount++;
      }
      processedSet.add(ev.dedupKey);
    } else if ((p.action === "SUBMISSION_GRADED" || p.action === "PRESIDENT_SUBMISSION_REVIEWED") && p.taskId) {
      const subId = p.submissionId || p.submission?.id;
      const task = reg.tasks.find((t) => t && t.id === p.taskId);
      if (task && subId) {
        task.submissions = Array.isArray(task.submissions) ? task.submissions : [];
        let sub = task.submissions.find((s) => s && s.id === subId);
        if (!sub && p.submission) {
          sub = { ...p.submission };
          task.submissions.unshift(sub);
        }
        if (sub) {
          if (p.grade !== undefined && p.grade !== null) sub.grade = p.grade;
          if (p.feedback !== undefined) sub.feedback = p.feedback;
          if (p.teacherName) sub.reviewedBy = p.teacherName;
          if (p.reviewedAt || p.submission?.reviewedAt) sub.reviewedAt = p.reviewedAt || p.submission.reviewedAt;
          if (p.presidentFeedback !== undefined) sub.presidentFeedback = p.presidentFeedback;
          sub.status = p.status || "Qiymətləndirildi";
          appliedCount++;
        }
      }
      processedSet.add(ev.dedupKey);
    } else if (p.action === "MEMBER_TRACK_UPDATED" && p.track) {
      const u = normUser(p.username);
      const em = normEmail(p.email);
      const mIdx = findIndexByIdentity(reg.members, p.memberId, p.memberId, u, em);
      if (mIdx !== -1) {
        reg.members[mIdx].track = p.track;
        if (p.trackAssignedAt) reg.members[mIdx].trackAssignedAt = p.trackAssignedAt;
        if (p.trackUpdatedAt) reg.members[mIdx].trackUpdatedAt = p.trackUpdatedAt;
        if (p.diagnosticResult) reg.members[mIdx].diagnosticResult = p.diagnosticResult;
        appliedCount++;
      }
      const aIdx = findIndexByIdentity(reg.applications, "", p.memberId, u, em);
      if (aIdx !== -1) {
        reg.applications[aIdx].track = p.track;
        if (p.trackAssignedAt) reg.applications[aIdx].trackAssignedAt = p.trackAssignedAt;
        if (p.trackUpdatedAt) reg.applications[aIdx].trackUpdatedAt = p.trackUpdatedAt;
        if (p.diagnosticResult) reg.applications[aIdx].diagnosticResult = p.diagnosticResult;
        appliedCount++;
      }
      appendChangeLog(reg, {
        eventId: p.eventId || ev.dedupKey,
        timestamp: ev.ts || Date.now(),
        actorRole: "member",
        actorName: p.actorName || (mIdx !== -1 ? reg.members[mIdx].fullName : u),
        actorUsername: u,
        actionLabel: p.actionLabel || `Tədris treki seçildi (${p.track})`,
        changedFields: ["Tədris Treki"]
      });
      processedSet.add(ev.dedupKey);
    } else if (p.action === "COORD_HANDOFF_UPDATED" && p.handoff && p.handoff.id) {
      const idx = reg.coordinatorHandoffs.findIndex((x) => x && x.id === p.handoff.id);
      if (idx === -1) reg.coordinatorHandoffs.unshift(p.handoff);
      else reg.coordinatorHandoffs[idx] = { ...reg.coordinatorHandoffs[idx], ...p.handoff };
      appliedCount++;
      processedSet.add(ev.dedupKey);
    } else if (p.action === "JOURNAL_CLUB_UPDATED" && p.session && p.session.id) {
      const idx = reg.journalClubSessions.findIndex((x) => x && x.id === p.session.id);
      if (idx === -1) reg.journalClubSessions.unshift(p.session);
      else reg.journalClubSessions[idx] = { ...reg.journalClubSessions[idx], ...p.session };
      appliedCount++;
      processedSet.add(ev.dedupKey);
    } else if (p.action === "PARTNER_CRM_UPDATED" && p.partner && p.partner.id) {
      const idx = reg.partnerPipeline.findIndex((x) => x && x.id === p.partner.id);
      if (idx === -1) reg.partnerPipeline.unshift(p.partner);
      else reg.partnerPipeline[idx] = { ...reg.partnerPipeline[idx], ...p.partner };
      appliedCount++;
      processedSet.add(ev.dedupKey);
    } else if (p.action === "CUSTOM_TASK_ADDED" || p.action === "MEMBER_NOTE_ADDED") {
      if (appendChangeLog(reg, {
        eventId: p.eventId || ev.dedupKey,
        timestamp: ev.ts || Date.now(),
        actorRole: "member",
        actorName: p.actorName || p.username || "Üzv",
        actorUsername: p.actorUsername || p.username || "",
        actionLabel: p.actionLabel || (p.action === "CUSTOM_TASK_ADDED" ? "Yeni fərdi tapşırıq əlavə etdi" : "Yeni qeyd əlavə etdi"),
        changedFields: p.changedFields || []
      })) appliedCount++;
      processedSet.add(ev.dedupKey);
    }
  }

  // Final safety cleanup: zero misclassified students in teachers & zero removed former members anywhere
  reg.members = reg.members.filter((m) => m && !isRemovedFormerMember(m));
  reg.applications = reg.applications.filter((a) => a && !isRemovedFormerMember(a));
  reg.pendingApplications = reg.pendingApplications.filter((a) => a && !isRemovedFormerMember(a));
  reg.teachers = reg.teachers.filter((t) => t && !isMisclassifiedStudent(t) && !isRemovedFormerMember(t));
  reg.profileChangeLog = reg.profileChangeLog.filter((c) => c && !isRemovedFormerMember(c));
  reg.totalApprovedMembers = reg.members.length;
  reg.totalApplications = reg.applications.length;
  reg.totalPendingApplications = reg.pendingApplications.length;
  reg.totalTeachers = reg.teachers.length;
  reg.removedMemberHashes = Array.from(REMOVED_FORMER_MEMBER_HASHES);
  reg.processedEventIds = Array.from(processedSet).slice(-500);

  const afterSnap = snapshotWithoutMeta(reg);
  if (afterSnap === beforeSnap) {
    console.log("[AutoSync] No registry changes detected.");
    setOutput("changed", "false");
    return;
  }

  reg.lastUpdated = new Date().toISOString();
  fs.writeFileSync(REGISTRY_PATH, JSON.stringify(reg, null, 2) + "\n", "utf8");
  console.log(`[AutoSync] Updated data/members_registry.json (${appliedCount} event(s) applied; totalApprovedMembers=${reg.totalApprovedMembers}, pending=${reg.totalPendingApplications}).`);
  setOutput("changed", "true");
}

main().catch((err) => {
  console.error("[AutoSync] Fatal error:", err);
  process.exit(1);
});
