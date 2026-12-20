// CarboxMol Scientific Society (CMSS) - Müəllim və Mentor Paneli Modulu (Teacher / Mentor Portal)
// Bu modul akademik müəllimlər və laboratoriya mentorları üçün nəzərdə tutulub:
// 1. Tələbə həllərinin (submissions) yoxlanılması, qiymətləndirilməsi (0-100) və akademik rəy yazılması
// 2. Müəllim elanları, elmi tövsiyələr, sillabus resursları və məsləhət saatlarının dərci
// 3. 15 rəsmi klub üzvünün elmi istiqamətlərinin və inkişafının izlənməsi
// 4. Müəllim profili, elmi dərəcə və əlaqə məlumatlarının idarə olunması

function escapeTeacherHtml(str) {
  if (!str) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

// Məxfilik süzgəci: Müəllim panelində üzvlərin YALNIZ Ad və Soyadı göstərilir
// (ata adı mötərizələri, e-poçt, telefon, login, ixtisas və s. gizlədilir)
function formatPublicStudentName(fullName) {
  if (!fullName) return "Klub Üzvü";
  const cleaned = String(fullName).replace(/\s*\([^)]*\)\s*/g, " ").replace(/\s+/g, " ").trim();
  const parts = cleaned.split(" ").filter(Boolean);
  if (parts.length >= 2) return `${parts[0]} ${parts[1]}`;
  return cleaned || "Klub Üzvü";
}

const TeacherPortal = {
  currentFilter: "all",
  colleagueSearchQuery: "",
  colleagueUniFilter: "all",

  getActiveTeacher() {
    if (typeof getActiveTeacher === "function") {
      return getActiveTeacher();
    }
    const id = localStorage.getItem("wcu_active_teacher_id");
    if (!id) return null;
    const data = typeof getClubData === "function" ? getClubData() : null;
    if (!data || !Array.isArray(data.teachers)) return null;
    return data.teachers.find(t => t.id === id || t.username === id) || null;
  },

  renderTeacherDashboard() {
    const teacher = this.getActiveTeacher();
    const loginGateway = document.getElementById("teacherLoginGateway");
    const activeDashboard = document.getElementById("teacherActiveDashboard");

    if (!teacher) {
      if (loginGateway) loginGateway.classList.remove("hidden");
      if (activeDashboard) activeDashboard.classList.add("hidden");
      if (typeof updateAuthUI === "function") updateAuthUI();
    } else {
      if (loginGateway) loginGateway.classList.add("hidden");
      if (activeDashboard) activeDashboard.classList.remove("hidden");

      const currentTeacher = teacher;
      this.renderHeader(currentTeacher);
      if (window.BioMeetEngine && typeof window.BioMeetEngine.renderMeetingRequestsForPortal === "function") {
        window.BioMeetEngine.renderMeetingRequestsForPortal("teacherPortalMeetingRequestsContainer", "teacher");
      }
    }
    this.renderMetrics();
    this.renderAssignedTasks();
    this.renderSubmissions(this.currentFilter);
    this.renderAnnouncements();
    this.renderColleaguesRoster();
    this.renderStudentsRoster();
    if (window.BioMeetEngine && typeof window.BioMeetEngine.renderPortalMeetings === "function") {
      window.BioMeetEngine.renderPortalMeetings("teacher");
    }
  },

  async openAssignTaskModal(preselectStudentId = "all") {
    const isPres = typeof isPresidentLoggedIn === "function" && isPresidentLoggedIn();
    const teacher = this.getActiveTeacher();
    if (!teacher && !isPres) {
      if (typeof showToast === "function") {
        showToast("Tapşırıq təyin etmək üçün müəllim hesabınıza daxil olun.", "warning");
      }
      if (typeof openTeacherLoginModal === "function") openTeacherLoginModal();
      return;
    }

    if (window.CMSS && window.CMSS.loader && typeof window.CMSS.loader.load === "function") {
      await window.CMSS.loader.load("president").catch(() => {});
    }
    if (window.PresidentPortal && typeof window.PresidentPortal.openCreateTaskModal === "function") {
      window.PresidentPortal.openCreateTaskModal(preselectStudentId || "all");
    }
  },

  async openEditAssignedTaskModal(taskId) {
    if (window.CMSS && window.CMSS.loader && typeof window.CMSS.loader.load === "function") {
      await window.CMSS.loader.load("president").catch(() => {});
    }
    if (window.PresidentPortal && typeof window.PresidentPortal.openEditTaskModal === "function") {
      window.PresidentPortal.openEditTaskModal(taskId);
    }
  },

  async deleteAssignedTask(taskId) {
    if (window.CMSS && window.CMSS.loader && typeof window.CMSS.loader.load === "function") {
      await window.CMSS.loader.load("president").catch(() => {});
    }
    if (window.PresidentPortal && typeof window.PresidentPortal.deleteTask === "function") {
      window.PresidentPortal.deleteTask(taskId);
    }
  },

  renderAssignedTasks() {
    const container = document.getElementById("teacherAssignedTasksContainer");
    const countBadge = document.getElementById("teacherAssignedTasksCountBadge");
    if (!container) return;

    const data = typeof getClubData === "function" ? getClubData() : {};
    const tasks = Array.isArray(data.tasks) ? data.tasks : [];

    if (countBadge) countBadge.innerText = `${tasks.length} Tapşırıq`;

    if (tasks.length === 0) {
      container.innerHTML = `
        <div class="col-span-full py-10 text-center text-slate-400 bg-slate-900/40 rounded-2xl border border-slate-800 space-y-2">
          <i class="fa-solid fa-flask-vial text-3xl text-slate-600 block"></i>
          <p class="font-bold text-slate-300 text-xs sm:text-sm">Hələ heç bir tapşırıq təyin edilməyib.</p>
          <p class="text-[11px] text-slate-500 max-w-md mx-auto">Yuxarıdakı <strong>"Yeni Tapşırıq Təyin Et"</strong> düyməsi və ya aşağıdakı tələbə siyahısından hər bir tələbəyə ayrıca fərdi tapşırıq göndərə bilərsiniz.</p>
        </div>
      `;
      return;
    }

    container.innerHTML = tasks.map(task => {
      const isPersonal = task.assignedTo && task.assignedTo !== "all";
      const targetName = isPersonal ? formatPublicStudentName(task.assignedToName || "Seçilmiş Tələbə") : "Bütün CMSS Üzvləri";
      const subs = Array.isArray(task.submissions) ? task.submissions : [];
      const gradedSubs = subs.filter(s => s.status === "Qiymətləndirildi").length;
      const pendingSubs = subs.length - gradedSubs;

      return `
        <div class="glass-panel p-5 rounded-2xl border ${isPersonal ? 'border-amber-500/40 bg-gradient-to-br from-slate-900 via-amber-950/15 to-slate-900' : 'border-slate-800 bg-slate-900/70'} hover:border-indigo-500/40 transition flex flex-col justify-between space-y-3.5">
          <div class="space-y-2.5">
            <div class="flex items-center justify-between gap-2 flex-wrap">
              <span class="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${isPersonal ? 'bg-amber-500/15 text-amber-300 border-amber-500/40' : 'bg-teal-500/15 text-teal-300 border-teal-500/40'}">
                ${isPersonal ? `Fərdi: ${escapeTeacherHtml(targetName)}` : 'Bütün Tələbələr'}
              </span>
              <span class="text-[10px] font-mono text-slate-400">
                <i class="fa-regular fa-clock text-amber-400 mr-1"></i>${escapeTeacherHtml(task.deadline || 'Növbəti dərsədək')}
              </span>
            </div>
            <div>
              <h4 class="text-sm font-extrabold text-white leading-snug line-clamp-2">${escapeTeacherHtml(task.title)}</h4>
              <p class="text-[11px] text-slate-400 line-clamp-2 mt-1 leading-relaxed">${escapeTeacherHtml(task.summary || '')}</p>
            </div>
            <div class="flex items-center justify-between text-[11px] text-slate-400 bg-slate-950/70 px-3 py-2 rounded-xl border border-slate-800/80">
              <span><i class="fa-solid fa-paper-plane text-cyan-400 mr-1"></i> ${subs.length} təhvil</span>
              <span class="${pendingSubs > 0 ? 'text-amber-300 font-bold' : 'text-slate-500'}">${pendingSubs} gözləyir</span>
              <span class="text-emerald-300 font-bold">${gradedSubs} qiymətli</span>
            </div>
          </div>
          <div class="pt-2 border-t border-slate-800/80 flex items-center justify-between gap-2 text-xs">
            <span class="text-[10px] text-slate-400 truncate">${escapeTeacherHtml(task.assignedBy || 'Akademik Mentor')}</span>
            <div class="flex items-center gap-1.5 shrink-0">
              <button onclick="TeacherPortal.openEditAssignedTaskModal('${escapeTeacherHtml(task.id)}')" class="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-[11px] font-bold transition" title="Tapşırığı Redaktə Et">
                <i class="fa-solid fa-pen-to-square text-indigo-400"></i>
              </button>
              <button onclick="TeacherPortal.deleteAssignedTask('${escapeTeacherHtml(task.id)}')" class="px-2.5 py-1.5 rounded-lg bg-rose-950/60 hover:bg-rose-900 text-rose-300 border border-rose-800/60 text-[11px] font-bold transition" title="Tapşırığı Sil">
                <i class="fa-solid fa-trash-can"></i>
              </button>
            </div>
          </div>
        </div>
      `;
    }).join("");
  },

  renderHeader(teacher) {
    const elName = document.getElementById("teacherActiveName");
    const elTitle = document.getElementById("teacherActiveTitle");
    const elMeta = document.getElementById("teacherActiveMeta");
    const elStatus = document.getElementById("teacherActiveStatus");
    const elAvatar = document.getElementById("teacherActiveAvatar");
    const elBio = document.getElementById("teacherActiveBio");
    const elUni = document.getElementById("teacherActiveUniversity");
    const elSpecialties = document.getElementById("teacherActiveSpecialties");
    const elTags = document.getElementById("teacherSpecialtiesContainer");

    if (elName) elName.innerText = teacher.fullName || "Müəllim / Mentor";
    if (elTitle) elTitle.innerText = teacher.title || "Akademik Mentor";
    if (elMeta) {
      elMeta.innerText = `${teacher.university || 'Universitet'} • ${teacher.department || 'Akademik Kafedra'} • @${teacher.username || 'muellim'}`;
    }
    if (elStatus) {
      elStatus.className = "px-2.5 py-0.5 rounded-full text-[10px] font-bold border " +
        (teacher.status === "Aktiv" ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/30" : "bg-amber-500/20 text-amber-300 border-amber-500/30");
      elStatus.innerText = teacher.status === "Aktiv" ? "Aktiv Mentor" : teacher.status;
    }
    if (elAvatar) {
      if (teacher.photo) {
        elAvatar.src = teacher.photo;
      } else {
        elAvatar.src = `https://api.dicebear.com/7.x/identicon/svg?seed=${encodeURIComponent(teacher.username || 'teacher')}`;
      }
    }
    if (elBio) {
      elBio.innerText = teacher.bio || "Bioinformatika sahəsində tələbələrə elmi dəstək və akademik rəhbərlik göstərir.";
    }
    if (elUni) {
      elUni.innerText = teacher.university || "Universitet qeyd edilməyib";
    }
    if (elSpecialties) {
      const specs = Array.isArray(teacher.specialties) ? teacher.specialties.join(", ") : (teacher.specialties || "Bioinformatika");
      elSpecialties.innerText = specs;
    }
    if (elTags) {
      const specs = Array.isArray(teacher.specialties) ? teacher.specialties : ["Bioinformatika", "Genom Analizi"];
      elTags.innerHTML = specs.map(s => `
        <span class="px-2.5 py-1 rounded-lg bg-indigo-500/10 text-indigo-300 border border-indigo-500/20 text-xs font-semibold">
          <i class="fa-solid fa-dna mr-1 text-indigo-400"></i> ${escapeTeacherHtml(s)}
        </span>
      `).join("");
    }
  },

  renderMetrics() {
    const data = typeof getClubData === "function" ? getClubData() : {};
    const canon = (window.CMSS && window.CMSS.store && typeof window.CMSS.store.getCanonicalCollections === "function")
      ? window.CMSS.store.getCanonicalCollections()
      : null;
    const members = canon ? canon.activeMembers : (data.members || []).filter(m => m.status === "Aktiv" || m.status === "Təsdiqləndi");
    const tasks = data.tasks || [];
    const announcements = data.teacherAnnouncements || [];

    let totalSubmissions = 0;
    let pendingReviews = 0;
    let gradedCount = 0;

    tasks.forEach(t => {
      (t.submissions || []).forEach(s => {
        totalSubmissions++;
        if (s.status === "Qiymətləndirildi") {
          gradedCount++;
        } else {
          pendingReviews++;
        }
      });
    });

    const elTeachers = document.getElementById("teacherMetricTeachers");
    const elStudents = document.getElementById("teacherMetricStudents");
    const elPending = document.getElementById("teacherMetricPending");
    const elGraded = document.getElementById("teacherMetricGraded");
    const elTasks = document.getElementById("teacherMetricTasks");
    const elAnn = document.getElementById("teacherMetricAnnouncements");

    const activeTeachers = (data.teachers || []).filter(t => t.status === "Aktiv" || t.status === "Təsdiqləndi");
    if (elTeachers) elTeachers.innerText = activeTeachers.length || 4;
    if (elStudents) elStudents.innerText = members.length;
    if (elPending) elPending.innerText = pendingReviews;
    if (elGraded) elGraded.innerText = gradedCount;
    if (elTasks) elTasks.innerText = tasks.length;
    if (elAnn) elAnn.innerText = announcements.length;
  },

  renderSubmissions(filter = "all") {
    this.currentFilter = filter;
    const container = document.getElementById("teacherSubmissionsContainer");
    if (!container) return;

    const data = typeof getClubData === "function" ? getClubData() : {};
    const tasks = data.tasks || [];

    // Bütün tələbə həllərini topla
    let submissionsList = [];
    tasks.forEach(task => {
      (task.submissions || []).forEach(sub => {
        submissionsList.push({
          taskId: task.id,
          taskTitle: task.title,
          taskCategory: task.category,
          taskDifficulty: task.difficulty,
          taskAssignedTo: task.assignedTo || "all",
          ...sub
        });
      });
    });

    // Filtrləmə
    if (filter === "pending") {
      submissionsList = submissionsList.filter(s => s.status !== "Qiymətləndirildi");
    } else if (filter === "graded") {
      submissionsList = submissionsList.filter(s => s.status === "Qiymətləndirildi");
    }

    // Tarixə görə sırala (ən yeni ən üstdə)
    submissionsList.sort((a, b) => new Date(b.submittedAt || 0) - new Date(a.submittedAt || 0));

    if (submissionsList.length === 0) {
      container.innerHTML = `
        <div class="col-span-full py-12 text-center text-slate-400 bg-slate-900/40 rounded-2xl border border-slate-800">
          <i class="fa-solid fa-clipboard-check text-4xl text-slate-600 mb-3 block"></i>
          <p class="font-bold text-slate-300">Bu kateqoriyada yoxlanılacaq tələbə həlli yoxdur.</p>
          <p class="text-xs text-slate-500 mt-1">Tələbələr tapşırıqları təqdim etdikcə burada dərhal canlı olaraq görünəcəkdir.</p>
        </div>
      `;
      return;
    }

    container.innerHTML = submissionsList.map((sub, idx) => {
      const isGraded = sub.status === "Qiymətləndirildi";
      const gradeBadge = isGraded
        ? `<span class="px-2.5 py-1 rounded-lg bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-xs font-black">
             <i class="fa-solid fa-star text-emerald-400 mr-1"></i> ${sub.grade || 100} / 100 bal
           </span>`
        : `<span class="px-2.5 py-1 rounded-lg bg-amber-500/20 text-amber-300 border border-amber-500/30 text-xs font-bold animate-pulse">
             <i class="fa-solid fa-hourglass-half text-amber-400 mr-1"></i> Yoxlama Gözləyir
           </span>`;

      const isPersonalTask = sub.taskAssignedTo && sub.taskAssignedTo !== "all";
      return `
        <div class="glass-panel p-5 rounded-2xl border ${isPersonalTask ? 'border-amber-500/35 hover:border-amber-400/60' : 'border-slate-800 hover:border-indigo-500/40'} transition space-y-4 bg-slate-900/70">
          <div class="flex items-start justify-between gap-3">
            <div>
              <div class="flex items-center gap-1.5 flex-wrap">
                <span class="text-[10px] font-bold uppercase tracking-wider text-teal-400 px-2 py-0.5 rounded bg-teal-950/80 border border-teal-800/80">
                  ${escapeTeacherHtml(sub.taskCategory || 'Bioinformatika')}
                </span>
                ${isPersonalTask ? `<span class="text-[10px] font-bold text-amber-300 px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/40"><i class="fa-solid fa-bullseye mr-1"></i>Fərdi Tapşırıq</span>` : ''}
              </div>
              <h4 class="text-sm sm:text-base font-bold text-white mt-1.5 leading-snug">
                ${escapeTeacherHtml(sub.taskTitle)}
              </h4>
            </div>
            <div>${gradeBadge}</div>
          </div>

          <!-- Student Info -->
          <div class="flex items-center gap-3 p-2.5 rounded-xl bg-slate-950/80 border border-slate-800/80">
            <div class="w-9 h-9 rounded-lg bg-indigo-950/80 border border-indigo-700/50 flex items-center justify-center text-indigo-300 font-bold text-xs shrink-0">
              <i class="fa-solid fa-user-graduate"></i>
            </div>
            <div class="min-w-0 flex-1">
              <div class="text-xs font-bold text-white truncate">${escapeTeacherHtml(formatPublicStudentName(sub.studentName))}</div>
              <div class="text-[11px] text-slate-400 truncate">Klub Üzvü</div>
            </div>
            <div class="text-right text-[10px] text-slate-500 shrink-0 font-mono">
              ${sub.submittedAt ? sub.submittedAt.split("T")[0] : (sub.submissionDate || 'Yeni')}
            </div>
          </div>

          <!-- Student Solution Preview -->
          <div class="space-y-1.5">
            <span class="text-[11px] font-semibold text-slate-400 flex items-center gap-1.5">
              <i class="fa-solid fa-code text-cyan-400"></i> Tələbənin Təqdim Etdiyi Kod / Cavab:
            </span>
            ${sub.solutionUrl ? `
              <div class="pb-1.5 flex items-center justify-between gap-2">
                <span class="text-[11px] text-slate-400">Təqdim olunmuş Həll Linki:</span>
                <a href="${escapeTeacherHtml(sub.solutionUrl)}" target="_blank" rel="noopener noreferrer" class="text-teal-400 hover:text-teal-300 font-mono text-[11px] underline flex items-center gap-1 font-bold">
                  <i class="fa-solid fa-arrow-up-right-from-square text-[10px]"></i> Linki Aç
                </a>
              </div>
            ` : ''}
            ${(sub.attachedDocName || sub.attachedVideoUrl) ? `
              <div class="flex items-center gap-2 flex-wrap text-[11px] pb-1">
                ${sub.attachedDocName ? `<span class="px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-slate-300"><i class="fa-solid fa-paperclip text-teal-400 mr-1"></i>${escapeTeacherHtml(sub.attachedDocName)}</span>` : ''}
                ${sub.attachedVideoUrl ? `<a href="${escapeTeacherHtml(sub.attachedVideoUrl)}" target="_blank" rel="noopener noreferrer" class="px-2 py-0.5 rounded bg-rose-950/60 border border-rose-700/50 text-rose-300 hover:text-white"><i class="fa-solid fa-video mr-1"></i>Video İzah</a>` : ''}
              </div>
            ` : ''}
            <div class="p-3 rounded-xl bg-slate-950 border border-slate-800 font-mono text-xs text-slate-300 max-h-32 overflow-y-auto whitespace-pre-wrap leading-relaxed select-text">
              ${escapeTeacherHtml(sub.solutionCode || sub.answer || sub.notes || (sub.solutionUrl ? 'Həll yuxarıdakı link vasitəsilə təqdim edilib.' : 'Həll mətni daxil edilməyib.'))}
            </div>
          </div>

          ${isGraded && sub.feedback ? `
            <!-- Existing Teacher Feedback -->
            <div class="p-3 rounded-xl bg-indigo-950/40 border border-indigo-500/30 space-y-1">
              <div class="flex items-center justify-between text-[11px] font-bold text-indigo-300">
                <span><i class="fa-solid fa-comment-dots mr-1"></i> Müəllim Rəyi:</span>
                <span class="text-slate-400 font-normal">${escapeTeacherHtml(sub.reviewedBy || 'Müəllim')}</span>
              </div>
              <p class="text-xs text-slate-200 leading-relaxed">${escapeTeacherHtml(sub.feedback)}</p>
            </div>
          ` : ''}

          <!-- Action Button -->
          <div class="pt-2 border-t border-slate-800/80 flex items-center justify-between gap-2">
            <span class="text-[11px] text-slate-400">
              ${isGraded ? `<i class="fa-solid fa-check-double text-emerald-400 mr-1"></i> Yoxlanılıb` : `<i class="fa-solid fa-clock text-amber-400 mr-1"></i> Rəy verilməlidir`}
            </span>
            <button onclick="TeacherPortal.openGradeModal('${escapeTeacherHtml(sub.taskId)}', '${escapeTeacherHtml(sub.id)}')" class="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-400 hover:to-purple-500 text-white font-bold text-xs shadow-md flex items-center gap-1.5 transition">
              <i class="fa-solid fa-pen-to-square text-xs"></i> ${isGraded ? 'Rəyi Yenilə / Bal Dəyiş' : 'Yoxla və Rəy Yaz'}
            </button>
          </div>
        </div>
      `;
    }).join("");
  },

  openGradeModal(taskId, submissionId) {
    const isPres = typeof isPresidentLoggedIn === "function" && isPresidentLoggedIn();
    const teacher = this.getActiveTeacher();
    if (!teacher && !isPres) {
      if (typeof showToast === "function") {
        showToast("Tələbə həllini qiymətləndirmək üçün zəhmət olmasa müəllim hesabınıza daxil olun.", "warning");
      }
      if (typeof openTeacherLoginModal === "function") openTeacherLoginModal();
      return;
    }

    const data = typeof getClubData === "function" ? getClubData() : {};
    const task = (data.tasks || []).find(t => t.id === taskId);
    if (!task) return;
    const sub = (task.submissions || []).find(s => s.id === submissionId);
    if (!sub) return;

    const modal = document.getElementById("gradeSubmissionModal");
    if (!modal) return;

    const elTaskTitle = document.getElementById("gradeModalTaskTitle");
    const elStudent = document.getElementById("gradeModalStudent");
    const elCode = document.getElementById("gradeModalCode");
    const elGrade = document.getElementById("gradeModalInputScore");
    const elFeedback = document.getElementById("gradeModalInputFeedback");
    const elTaskId = document.getElementById("gradeModalTaskId");
    const elSubId = document.getElementById("gradeModalSubmissionId");

    if (elTaskTitle) elTaskTitle.innerText = task.title;
    if (elStudent) elStudent.innerText = formatPublicStudentName(sub.studentName);
    if (elCode) {
      const codeBody = sub.solutionCode || sub.answer || sub.notes || "";
      const parts = [];
      if (sub.solutionUrl) parts.push(`Həll Linki: ${sub.solutionUrl}`);
      if (sub.attachedDocName) parts.push(`Sənəd: ${sub.attachedDocName}`);
      if (sub.attachedVideoUrl) parts.push(`Video: ${sub.attachedVideoUrl}`);
      if (codeBody) parts.push(codeBody);
      elCode.innerText = parts.length ? parts.join("\n\n") : "Həll mətni daxil edilməyib.";
    }
    if (elGrade) elGrade.value = (sub.grade !== undefined && sub.grade !== null && sub.grade !== "") ? sub.grade : "";
    if (elFeedback) elFeedback.value = sub.feedback || "";
    if (elTaskId) elTaskId.value = taskId;
    if (elSubId) elSubId.value = submissionId;

    modal.classList.remove("hidden");
  },

  closeGradeModal() {
    const modal = document.getElementById("gradeSubmissionModal");
    if (modal) modal.classList.add("hidden");
  },

  submitGrade(e) {
    if (e) e.preventDefault();

    const taskId = document.getElementById("gradeModalTaskId")?.value;
    const subId = document.getElementById("gradeModalSubmissionId")?.value;
    const gradeVal = parseInt(document.getElementById("gradeModalInputScore")?.value, 10);
    const feedbackVal = (document.getElementById("gradeModalInputFeedback")?.value || "").trim();

    if (isNaN(gradeVal) || gradeVal < 0 || gradeVal > 100) {
      if (typeof showToast === "function") showToast("Zəhmət olmasa 0 ilə 100 arasında düzgün bal daxil edin.", "error");
      return;
    }

    const data = typeof getClubData === "function" ? getClubData() : null;
    if (!data) return;

    const task = (data.tasks || []).find(t => t.id === taskId);
    if (!task) return;
    const sub = (task.submissions || []).find(s => s.id === subId);
    if (!sub) return;

    const teacher = this.getActiveTeacher() || { fullName: "Klub Müəllimi" };

    // Təhlükəsizlik: XSS filtrasiyası
    const sanitizedFeedback = typeof ClubSecurity !== "undefined" && ClubSecurity.sanitizeText
      ? ClubSecurity.sanitizeText(feedbackVal)
      : feedbackVal.replace(/[<>]/g, "");

    sub.grade = gradeVal;
    sub.feedback = sanitizedFeedback;
    sub.reviewedBy = teacher.fullName;
    sub.reviewedAt = new Date().toISOString();
    sub.status = "Qiymətləndirildi";

    if (typeof saveClubData === "function") {
      saveClubData(data);
    }

    // Bulud və cihazlararası real-time sinxronizasiya (düzgün ntfy.sh publishCloudSyncEvent şini!)
    if (window.SyncEngine) {
      window.SyncEngine.broadcast("SUBMISSION_GRADED", {
        taskId: taskId,
        submissionId: subId,
        submission: sub,
        grade: gradeVal,
        feedback: sanitizedFeedback,
        teacherName: teacher.fullName,
        status: "Qiymətləndirildi"
      });
    }
    if (typeof window.publishCloudSyncEvent === "function") {
      window.publishCloudSyncEvent({
        action: "SUBMISSION_GRADED",
        taskId: taskId,
        submissionId: subId,
        submission: sub,
        grade: gradeVal,
        feedback: sanitizedFeedback,
        teacherName: teacher.fullName,
        reviewedAt: sub.reviewedAt,
        status: "Qiymətləndirildi",
        actorRole: "teacher",
        actorName: teacher.fullName,
        actorUsername: teacher.username || ""
      });
    }

    this.closeGradeModal();
    if (window.PresidentPortal && window.PresidentPortal.renderAcademicSupervision) {
      window.PresidentPortal.renderAcademicSupervision();
    }
    if (window.MembersPortal && window.MembersPortal.renderTasks) {
      window.MembersPortal.renderTasks();
    }
    this.renderMetrics();
    this.renderAssignedTasks();
    this.renderSubmissions(this.currentFilter);

    if (typeof showToast === "function") {
      showToast(`Tələbə ${sub.studentName} üçün qiymətləndirmə (${gradeVal}/100) və rəy uğurla yadda saxlanıldı!`, "success");
    }
  },

  renderAnnouncements() {
    const container = document.getElementById("teacherAnnouncementsContainer");
    if (!container) return;

    const data = typeof getClubData === "function" ? getClubData() : {};
    const announcements = data.teacherAnnouncements || [];

    if (announcements.length === 0) {
      container.innerHTML = `
        <div class="col-span-full py-8 text-center text-slate-400 bg-slate-900/40 rounded-2xl border border-slate-800">
          <i class="fa-solid fa-bullhorn text-3xl text-slate-600 mb-2 block"></i>
          <p class="text-xs font-semibold text-slate-300">Hələ heç bir müəllim elanı və ya sillabus resursu dərc edilməyib.</p>
          <button onclick="TeacherPortal.openCreateAnnouncementModal()" class="mt-3 px-3 py-1.5 rounded-xl bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 text-xs font-bold hover:bg-indigo-500/30 transition">
            <i class="fa-solid fa-plus mr-1"></i> İlk Elanı Paylaş
          </button>
        </div>
      `;
      return;
    }

    container.innerHTML = announcements.map(ann => {
      return `
        <div class="p-4 rounded-2xl bg-slate-950/80 border border-slate-800 hover:border-indigo-500/40 transition space-y-3">
          <div class="flex items-start justify-between gap-2">
            <div>
              <span class="text-[10px] font-bold uppercase tracking-wider text-indigo-400 bg-indigo-950/80 px-2 py-0.5 rounded border border-indigo-800/60">
                ${escapeTeacherHtml(ann.category || 'Müəllim Məsləhəti')}
              </span>
              <h4 class="text-sm font-bold text-white mt-1.5">${escapeTeacherHtml(ann.title)}</h4>
            </div>
            <button onclick="TeacherPortal.deleteAnnouncement('${ann.id}')" class="text-slate-500 hover:text-rose-400 p-1 text-xs transition" title="Elanı Sil">
              <i class="fa-solid fa-trash-can"></i>
            </button>
          </div>

          <p class="text-xs text-slate-300 leading-relaxed">${escapeTeacherHtml(ann.content)}</p>

          <div class="pt-2 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <div class="text-slate-400">
              <i class="fa-solid fa-chalkboard-user text-indigo-400 mr-1"></i> ${escapeTeacherHtml(ann.teacherName || 'Müəllim')}
            </div>
            ${ann.resourceLink ? `
              <a href="${escapeTeacherHtml(ann.resourceLink)}" target="_blank" rel="noopener" class="text-teal-400 hover:text-teal-300 font-bold flex items-center gap-1">
                <i class="fa-solid fa-up-right-from-square text-[10px]"></i> ${escapeTeacherHtml(ann.resourceLabel || 'Resursa Keç')}
              </a>
            ` : ''}
          </div>
        </div>
      `;
    }).join("");
  },

  openCreateAnnouncementModal() {
    const isPres = typeof isPresidentLoggedIn === "function" && isPresidentLoggedIn();
    const teacher = this.getActiveTeacher();
    if (!teacher && !isPres) {
      if (typeof showToast === "function") {
        showToast("Müəllim elanı paylaşmaq üçün zəhmət olmasa hesabınıza daxil olun.", "warning");
      }
      if (typeof openTeacherLoginModal === "function") openTeacherLoginModal();
      return;
    }

    const modal = document.getElementById("teacherAnnouncementModal");
    if (modal) {
      const f = document.getElementById("teacherAnnouncementForm");
      if (f) f.reset();
      modal.classList.remove("hidden");
    }
  },

  closeCreateAnnouncementModal() {
    const modal = document.getElementById("teacherAnnouncementModal");
    if (modal) modal.classList.add("hidden");
  },

  submitAnnouncement(e) {
    if (e) e.preventDefault();

    const title = (document.getElementById("teachAnnTitle")?.value || "").trim();
    const category = document.getElementById("teachAnnCategory")?.value || "Akademik Məsləhət";
    const content = (document.getElementById("teachAnnContent")?.value || "").trim();
    const resourceLink = (document.getElementById("teachAnnLink")?.value || "").trim();
    const resourceLabel = (document.getElementById("teachAnnLabel")?.value || "").trim() || "Elmi Mənbə";

    if (!title || !content) {
      if (typeof showToast === "function") showToast("Zəhmət olmasa elanın başlığını və məzmununu doldurun.", "error");
      return;
    }

    const teacher = this.getActiveTeacher() || { fullName: "Müəllim / Mentor" };
    const data = typeof getClubData === "function" ? getClubData() : null;
    if (!data) return;

    data.teacherAnnouncements = data.teacherAnnouncements || [];

    const newAnn = {
      id: "teach-ann-" + Date.now(),
      teacherId: teacher.id || "teacher-sefanya",
      teacherName: teacher.fullName,
      teacherTitle: teacher.title || "Akademik Mentor",
      title: typeof ClubSecurity !== "undefined" ? ClubSecurity.sanitizeText(title) : title,
      category: category,
      content: typeof ClubSecurity !== "undefined" ? ClubSecurity.sanitizeText(content) : content,
      resourceLink: resourceLink,
      resourceLabel: resourceLabel,
      createdAt: new Date().toISOString().split("T")[0],
      badge: "Yeni"
    };

    data.teacherAnnouncements.unshift(newAnn);
    if (typeof saveClubData === "function") saveClubData(data);

    // Bulud sinxronizasiyası (Canlı cihazlararası)
    if (typeof window.publishCloudSyncEvent === "function") {
      window.publishCloudSyncEvent({
        action: "ADD_TEACHER_ANNOUNCEMENT",
        announcement: newAnn,
        actorRole: "teacher",
        actorName: teacher.fullName,
        actorUsername: teacher.username || ""
      });
    }
    if (window.CMSS && window.CMSS.sync && window.CMSS.sync.hasServerApi && window.CMSS.sync.hasServerApi()) {
      fetch("/api/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "ADD_TEACHER_ANNOUNCEMENT",
          announcement: newAnn
        })
      }).catch(() => {});
    }

    this.closeCreateAnnouncementModal();
    this.renderMetrics();
    this.renderAnnouncements();

    if (typeof showToast === "function") {
      showToast("Müəllim elanı uğurla dərc edildi və tələbələrə çatdırıldı!", "success");
    }
  },

  deleteAnnouncement(annId) {
    if (!confirm("Bu elanı silmək istədiyinizdən əminsiniz?")) return;

    const data = typeof getClubData === "function" ? getClubData() : null;
    if (!data) return;

    data.teacherAnnouncements = (data.teacherAnnouncements || []).filter(a => a.id !== annId);
    if (typeof saveClubData === "function") saveClubData(data);

    if (typeof window.publishCloudSyncEvent === "function") {
      window.publishCloudSyncEvent({
        action: "DELETE_TEACHER_ANNOUNCEMENT",
        announcementId: annId
      });
    }
    if (window.CMSS && window.CMSS.sync && window.CMSS.sync.hasServerApi && window.CMSS.sync.hasServerApi()) {
      fetch("/api/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "DELETE_TEACHER_ANNOUNCEMENT",
          announcementId: annId
        })
      }).catch(() => {});
    }

    this.renderMetrics();
    this.renderAnnouncements();

    if (typeof showToast === "function") showToast("Elan silindi.", "info");
  },

  renderColleaguesRoster(searchQuery = this.colleagueSearchQuery, filterUni = this.colleagueUniFilter) {
    this.colleagueSearchQuery = (searchQuery || "").trim().toLowerCase();
    this.colleagueUniFilter = filterUni || "all";

    const container = document.getElementById("teacherColleaguesContainer");
    const badge = document.getElementById("teacherColleaguesCountBadge");
    if (!container) return;

    const data = typeof getClubData === "function" ? getClubData() : {};
    const currentActiveTeacher = this.getActiveTeacher();
    let teachers = (data.teachers || []).filter(t => t.status === "Aktiv" || t.status === "Təsdiqləndi");

    // Also include any approved teacher from teacherApplications if not yet in teachers list
    if (Array.isArray(data.teacherApplications)) {
      data.teacherApplications.forEach(app => {
        if ((app.status === "Aktiv" || app.status === "Təsdiqləndi") && !teachers.some(t => t.id === app.teacherId || t.id === app.id || (t.username && app.username && t.username.toLowerCase() === app.username.toLowerCase()))) {
          teachers.push({
            id: app.teacherId || app.id,
            fullName: app.fullName,
            title: app.title || "Müəllim / Akademik Mentor",
            academicDegree: app.academicDegree || "Müəllim",
            university: app.university || "Universitet",
            faculty: app.faculty || "",
            department: app.department || app.faculty || "Kafedra",
            email: app.email,
            phone: app.phone,
            username: app.username,
            photo: app.photo || `https://api.dicebear.com/7.x/identicon/svg?seed=${encodeURIComponent(app.username || app.fullName || 'teacher')}`,
            specialties: app.specialties || ["Bioinformatika"],
            bio: app.bio || "",
            status: "Aktiv"
          });
        }
      });
    }

    if (badge) {
      badge.innerText = `${teachers.length} Müəllim`;
    }

    // Filter by university
    if (this.colleagueUniFilter !== "all") {
      teachers = teachers.filter(t => {
        const uni = ((t.university || "") + " " + (t.faculty || "")).toUpperCase();
        if (this.colleagueUniFilter === "WCU") return uni.includes("WCU") || uni.includes("QƏRBİ KASPİ") || uni.includes("WESTERN CASPIAN");
        if (this.colleagueUniFilter === "BDU") return uni.includes("BDU") || uni.includes("BAKI DÖVLƏT") || uni.includes("BAKU STATE");
        if (this.colleagueUniFilter === "Digər") {
          return !uni.includes("WCU") && !uni.includes("QƏRBİ KASPİ") && !uni.includes("WESTERN CASPIAN") && !uni.includes("BDU") && !uni.includes("BAKI DÖVLƏT") && !uni.includes("BAKU STATE");
        }
        return true;
      });
    }

    // Filter by search query
    if (this.colleagueSearchQuery) {
      const q = this.colleagueSearchQuery.replace(/^@/, "").trim();
      const normalize = (str) =>
        (str || "")
          .toLowerCase()
          .replace(/ə/g, "e")
          .replace(/ı/g, "i")
          .replace(/ö/g, "o")
          .replace(/ü/g, "u")
          .replace(/ç/g, "c")
          .replace(/ş/g, "s")
          .replace(/ğ/g, "g");
      const normQ = normalize(q);

      teachers = teachers.filter(t => {
        const name = (t.fullName || "").toLowerCase();
        const uname = (t.username || "").toLowerCase();
        const uni = (t.university || "").toLowerCase();
        const title = (t.title || "").toLowerCase();
        const dept = (t.department || t.faculty || "").toLowerCase();
        const specs = Array.isArray(t.specialties) ? t.specialties.join(" ").toLowerCase() : (t.specialties || "").toLowerCase();
        const email = (t.email || "").toLowerCase();

        const rawMatch = name.includes(q) || uname.includes(q) || uni.includes(q) || title.includes(q) || dept.includes(q) || specs.includes(q) || email.includes(q);
        if (rawMatch) return true;

        const normTarget = normalize(`${name} ${uname} ${uni} ${title} ${dept} ${specs} ${email}`);
        return normTarget.includes(normQ);
      });
    }

    if (teachers.length === 0) {
      container.innerHTML = `
        <div class="col-span-full py-10 text-center text-slate-400 bg-slate-900/40 rounded-2xl border border-slate-800">
          <i class="fa-solid fa-user-slash text-3xl text-slate-600 mb-2 block"></i>
          <p class="font-bold text-slate-300">Axtarışa uyğun müəllim və ya mentor tapılmadı.</p>
          <p class="text-xs text-slate-500 mt-1">Axtarış sözünü dəyişin və ya filtri "Hamısı" seçin.</p>
        </div>
      `;
      return;
    }

    container.innerHTML = teachers.map(t => {
      const isSelf = currentActiveTeacher && (t.id === currentActiveTeacher.id || (t.username && currentActiveTeacher.username && t.username.toLowerCase() === currentActiveTeacher.username.toLowerCase()));
      const avatarSrc = t.photo || `https://api.dicebear.com/7.x/identicon/svg?seed=${encodeURIComponent(t.username || t.fullName || 'teacher')}`;
      const specs = Array.isArray(t.specialties) ? t.specialties : (t.specialties ? [t.specialties] : ["Bioinformatika"]);

      return `
        <div class="glass-panel p-5 rounded-2xl border ${isSelf ? 'border-cyan-500/50 bg-slate-900/90 ring-1 ring-cyan-500/30' : 'border-slate-800 bg-slate-900/70 hover:border-indigo-500/40'} transition flex flex-col justify-between space-y-4 shadow-lg group">
          <div>
            <!-- Header: Avatar, Name, Title, Self Badge -->
            <div class="flex items-start gap-3.5">
              <div class="relative w-14 h-14 rounded-xl bg-gradient-to-tr from-indigo-500 via-cyan-400 to-teal-400 p-0.5 shrink-0 shadow-md">
                <img src="${escapeTeacherHtml(avatarSrc)}" alt="${escapeTeacherHtml(t.fullName)}" class="w-full h-full object-cover rounded-[10px] bg-slate-950" onerror="this.src='https://api.dicebear.com/7.x/identicon/svg?seed=${encodeURIComponent(t.username || 't')}'" />
                <span class="absolute -bottom-1 -right-1 w-3.5 h-3.5 rounded-full bg-emerald-500 border-2 border-slate-950" title="Aktiv Həmkar"></span>
              </div>
              <div class="min-w-0 flex-1">
                <div class="flex items-center gap-1.5 flex-wrap">
                  <h4 class="text-sm font-extrabold text-white truncate leading-snug group-hover:text-cyan-300 transition">
                    ${escapeTeacherHtml(t.fullName)}
                  </h4>
                  ${isSelf ? '<span class="px-2 py-0.5 rounded-md text-[10px] font-extrabold bg-cyan-500/20 text-cyan-300 border border-cyan-500/40">Siz</span>' : ''}
                </div>
                <p class="text-xs text-indigo-300 font-semibold truncate mt-0.5">${escapeTeacherHtml(t.title || 'Akademik Mentor')}</p>
                <p class="text-[11px] text-slate-400 truncate mt-0.5"><i class="fa-solid fa-building-columns text-[10px] text-slate-500 mr-1"></i>${escapeTeacherHtml(t.university || 'Universitet')}</p>
              </div>
            </div>

            <!-- Department / Faculty -->
            ${t.department || t.faculty ? `
              <div class="mt-3 text-[11px] text-slate-400 bg-slate-950/60 p-2 rounded-lg border border-slate-800/80 flex items-center gap-2">
                <i class="fa-solid fa-microscope text-indigo-400 text-xs shrink-0"></i>
                <span class="truncate">${escapeTeacherHtml(t.department || t.faculty)}</span>
              </div>
            ` : ''}

            <!-- Bio snippet -->
            <p class="mt-2.5 text-xs text-slate-300 leading-relaxed line-clamp-2">
              ${escapeTeacherHtml(t.bio || 'Bioinformatika və molekulyar elmlər üzrə klubun akademik mentoru.')}
            </p>

            <!-- Specialties pills -->
            <div class="flex flex-wrap gap-1 mt-3">
              ${specs.slice(0, 3).map(s => `
                <span class="px-2 py-0.5 rounded-md bg-indigo-500/10 text-indigo-300 border border-indigo-500/20 text-[10px] font-medium">
                  ${escapeTeacherHtml(s)}
                </span>
              `).join('')}
              ${specs.length > 3 ? `<span class="px-1.5 py-0.5 rounded-md bg-slate-800 text-slate-400 text-[10px]">+${specs.length - 3}</span>` : ''}
            </div>
          </div>

          <!-- Actions: BioMeet Call & Email & Profile -->
          <div class="pt-3 border-t border-slate-800/80 flex items-center justify-between gap-2 text-xs">
            <div class="flex items-center gap-1.5">
              ${t.email ? `
                <a href="mailto:${escapeTeacherHtml(t.email)}" class="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 text-xs font-semibold flex items-center gap-1.5 transition" title="E-poçt göndər">
                  <i class="fa-solid fa-envelope text-indigo-400"></i> <span class="hidden sm:inline">E-poçt</span>
                </a>
              ` : ''}
              ${t.phone ? `
                <a href="https://wa.me/${escapeTeacherHtml((t.phone || '').replace(/[^0-9]/g, ''))}" target="_blank" rel="noopener" class="px-2.5 py-1.5 rounded-lg bg-emerald-950/60 hover:bg-emerald-900/80 text-emerald-300 border border-emerald-800/60 text-xs font-semibold flex items-center gap-1.5 transition" title="WhatsApp ilə əlaqə">
                  <i class="fa-brands fa-whatsapp text-emerald-400"></i>
                </a>
              ` : ''}
            </div>

            <button onclick="BioMeetEngine.openScheduleModalFromPortal('teacher', true)" class="px-3 py-1.5 rounded-lg bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-500 hover:to-red-500 text-white font-bold text-xs flex items-center gap-1.5 shadow transition active:scale-95" title="Birgə BioMeet Görüşü Təşkil Et">
              <i class="fa-solid fa-video text-[10px]"></i> <span>BioMeet</span>
            </button>
          </div>
        </div>
      `;
    }).join("");
  },

  filterColleagues(query) {
    this.renderColleaguesRoster(query, this.colleagueUniFilter);
  },

  filterColleaguesByUni(uni) {
    this.colleagueUniFilter = uni;
    const btnAll = document.getElementById("colleagueFilterBtn-all");
    const btnWCU = document.getElementById("colleagueFilterBtn-WCU");
    const btnBDU = document.getElementById("colleagueFilterBtn-BDU");
    const btnOther = document.getElementById("colleagueFilterBtn-Other");

    [btnAll, btnWCU, btnBDU, btnOther].forEach(b => {
      if (b) {
        b.className = "px-2.5 py-1.5 rounded-lg text-xs font-bold text-slate-400 hover:text-white transition whitespace-nowrap";
      }
    });

    const activeMap = {
      all: btnAll,
      WCU: btnWCU,
      BDU: btnBDU,
      Digər: btnOther
    };
    if (activeMap[uni]) {
      activeMap[uni].className = "px-2.5 py-1.5 rounded-lg text-xs font-bold text-cyan-300 bg-cyan-500/20 transition whitespace-nowrap";
    }

    this.renderColleaguesRoster(this.colleagueSearchQuery, uni);
  },

  filterStudents(searchQuery = "") {
    this.renderStudentsRoster(searchQuery);
  },

  renderStudentsRoster(searchQuery = "") {
    const container = document.getElementById("teacherStudentsRosterTableBody");
    if (!container) return;

    const data = typeof getClubData === "function" ? getClubData() : {};
    const canon = (window.CMSS && window.CMSS.store && typeof window.CMSS.store.getCanonicalCollections === "function")
      ? window.CMSS.store.getCanonicalCollections()
      : null;
    let members = canon
      ? [...canon.activeMembers]
      : (data.members || []).filter(m => m && (m.status === "Aktiv" || m.status === "Təsdiqləndi"));
    members.sort((a, b) => formatPublicStudentName(a.fullName).localeCompare(formatPublicStudentName(b.fullName), "az"));

    const badge = document.getElementById("teacherRosterCountBadge");
    if (badge) badge.innerText = `${members.length} Üzv`;

    // Məxfilik qaydası: YALNIZ Ad və Soyad üzrə axtarış və göstərim (e-poçt, telefon, login, fakültə və s. gizlidir)
    if (searchQuery.trim() !== "") {
      const q = searchQuery.toLowerCase().trim();
      members = members.filter(m =>
        formatPublicStudentName(m.fullName).toLowerCase().includes(q)
      );
    }

    if (members.length === 0) {
      container.innerHTML = `<tr><td colspan="3" class="text-center py-6 text-slate-400">Axtarışa uyğun aktiv CMSS üzvü tapılmadı.</td></tr>`;
      return;
    }

    const tasks = Array.isArray(data.tasks) ? data.tasks : [];

    container.innerHTML = members.map((mem, idx) => {
      const publicName = formatPublicStudentName(mem.fullName);
      const initials = publicName
        .split(" ")
        .map(w => w[0] || "")
        .slice(0, 2)
        .join("")
        .toUpperCase();
      const memUser = String(mem.username || "").toLowerCase().replace(/^@/, "").trim();
      const personalCount = tasks.filter(t => {
        if (!t || !t.assignedTo || t.assignedTo === "all") return false;
        const tTo = String(t.assignedTo).toLowerCase().replace(/^@/, "").trim();
        const tToU = String(t.assignedToUsername || "").toLowerCase().replace(/^@/, "").trim();
        return tTo === String(mem.id || "").toLowerCase() || (memUser && (tTo === memUser || tToU === memUser));
      }).length;

      return `
        <tr class="border-b border-slate-800/70 hover:bg-slate-900/60 transition text-xs">
          <td class="py-2.5 px-4 font-mono text-slate-400 w-16">#${idx + 1}</td>
          <td class="py-2.5 px-4">
            <div class="flex items-center gap-3">
              <div class="w-8 h-8 rounded-xl bg-teal-950/80 border border-teal-500/35 flex items-center justify-center text-teal-300 text-xs shrink-0 font-bold">
                ${escapeTeacherHtml(initials || 'Ü')}
              </div>
              <div class="min-w-0">
                <div class="font-bold text-slate-100 text-sm truncate">${escapeTeacherHtml(publicName)}</div>
                ${personalCount > 0 ? `<span class="text-[10px] text-amber-300 font-semibold">${personalCount} fərdi tapşırıq təyin edilib</span>` : ''}
              </div>
            </div>
          </td>
          <td class="py-2.5 px-4 text-right">
            <button onclick="TeacherPortal.openAssignTaskModal('${escapeTeacherHtml(mem.id)}')"
              class="px-3 py-1.5 rounded-xl bg-teal-600/20 hover:bg-teal-500 text-teal-300 hover:text-slate-950 border border-teal-500/40 text-[11px] font-bold inline-flex items-center gap-1.5 transition"
              title="Bu tələbəyə ayrıca fərdi tapşırıq ver">
              <i class="fa-solid fa-plus text-[10px]"></i> <span>Fərdi Tapşırıq Ver</span>
            </button>
          </td>
        </tr>
      `;
    }).join("");
  },

  openEditProfileModal() {
    const isPres = typeof isPresidentLoggedIn === "function" && isPresidentLoggedIn();
    const teacher = this.getActiveTeacher();
    if (!teacher && !isPres) {
      if (typeof showToast === "function") {
        showToast("Müəllim profilini redaktə etmək üçün zəhmət olmasa hesabınıza daxil olun.", "warning");
      }
      if (typeof openTeacherLoginModal === "function") openTeacherLoginModal();
      return;
    }
    const currentTeacher = teacher || (typeof getClubData === "function" && getClubData().teachers?.[0]) || null;
    if (!currentTeacher) return;

    const modal = document.getElementById("editTeacherProfileModal");
    if (!modal) return;

    const elTitle = document.getElementById("editTeacherTitle");
    const elUni = document.getElementById("editTeacherUniversity");
    const elUniCustom = document.getElementById("editTeacherUniversityCustom");
    const elUniCustomWrap = document.getElementById("editTeacherUniCustomWrap");
    const elSpecialties = document.getElementById("editTeacherSpecialties");
    const elBio = document.getElementById("editTeacherBio");
    const elOrcid = document.getElementById("editTeacherOrcid");

    if (elTitle) elTitle.value = currentTeacher.title || "";
    if (elUni) {
      const standardUnis = [
        "Qərbi Kaspi Universiteti (WCU)", "Bakı Dövlət Universiteti (BDU)", "Azərbaycan Tibb Universiteti (ATU)",
        "Xəzər Universiteti", "Azərbaycan Dövlət Neft və Sənaye Universiteti (ADNSU)", "ADA Universiteti",
        "Bakı Mühəndislik Universiteti (BMU)", "Bakı Ali Neft Məktəbi (BANM)", "Fransız-Azərbaycan Universiteti (UFAZ)",
        "Azərbaycan Dövlət İqtisad Universiteti (UNEC)", "ETN Molekulyar Biologiya İnstitutu",
        "AR ETN Genetik Ehtiyatlar İnstitutu", "Cambridge University (MRC LMB)"
      ];
      if (standardUnis.includes(currentTeacher.university)) {
        elUni.value = currentTeacher.university;
        if (elUniCustomWrap) elUniCustomWrap.classList.add("hidden");
      } else if (currentTeacher.university) {
        elUni.value = "Digər";
        if (elUniCustom) elUniCustom.value = currentTeacher.university;
        if (elUniCustomWrap) elUniCustomWrap.classList.remove("hidden");
      } else {
        elUni.value = "Qərbi Kaspi Universiteti (WCU)";
        if (elUniCustomWrap) elUniCustomWrap.classList.add("hidden");
      }
    }
    if (elSpecialties) {
      elSpecialties.value = Array.isArray(currentTeacher.specialties) ? currentTeacher.specialties.join(", ") : (currentTeacher.specialties || "");
    }
    if (elBio) elBio.value = currentTeacher.bio || "";
    if (elOrcid) elOrcid.value = currentTeacher.orcid || "";

    modal.classList.remove("hidden");
  },

  closeEditProfileModal() {
    const modal = document.getElementById("editTeacherProfileModal");
    if (modal) modal.classList.add("hidden");
  },

  saveTeacherProfile(e) {
    if (e) e.preventDefault();

    const teacher = this.getActiveTeacher();
    if (!teacher) return;

    const data = typeof getClubData === "function" ? getClubData() : null;
    if (!data) return;

    const tIdx = (data.teachers || []).findIndex(t => t.id === teacher.id);
    if (tIdx === -1) return;

    const titleVal = (document.getElementById("editTeacherTitle")?.value || "").trim();
    let uniVal = (document.getElementById("editTeacherUniversity")?.value || "").trim();
    if (uniVal === "Digər") {
      const customVal = (document.getElementById("editTeacherUniversityCustom")?.value || "").trim();
      if (customVal) uniVal = customVal;
    }
    const specsVal = (document.getElementById("editTeacherSpecialties")?.value || "").trim();
    const bioVal = (document.getElementById("editTeacherBio")?.value || "").trim();
    const orcidVal = (document.getElementById("editTeacherOrcid")?.value || "").trim();

    const specArray = specsVal ? specsVal.split(",").map(s => s.trim()).filter(Boolean) : (data.teachers[tIdx].specialties || ["Bioinformatika"]);

    const prevT = data.teachers[tIdx];
    const cleanTitle = typeof ClubSecurity !== "undefined" ? ClubSecurity.sanitizeText(titleVal) : titleVal;
    const cleanUni = typeof ClubSecurity !== "undefined" ? ClubSecurity.sanitizeText(uniVal) : uniVal;
    const cleanBio = typeof ClubSecurity !== "undefined" ? ClubSecurity.sanitizeText(bioVal) : bioVal;
    const cleanOrcid = typeof ClubSecurity !== "undefined" ? ClubSecurity.sanitizeText(orcidVal) : orcidVal;

    const changedFields = [];
    if ((prevT.title || "") !== cleanTitle) changedFields.push("Elmi Titul");
    if ((prevT.university || "") !== cleanUni) changedFields.push("Universitet");
    if (JSON.stringify(prevT.specialties || []) !== JSON.stringify(specArray)) changedFields.push("İxtisas Sahələri");
    if ((prevT.bio || "") !== cleanBio) changedFields.push("Bioqrafiya");
    if ((prevT.orcid || "") !== cleanOrcid) changedFields.push("ORCID / Link");
    if (changedFields.length === 0) changedFields.push("Profil məlumatları");

    const editedAt = new Date().toISOString();
    data.teachers[tIdx].title = cleanTitle;
    data.teachers[tIdx].university = cleanUni;
    data.teachers[tIdx].specialties = specArray;
    data.teachers[tIdx].bio = cleanBio;
    data.teachers[tIdx].orcid = cleanOrcid;
    data.teachers[tIdx].lastProfileEditedAt = editedAt;

    // Müraciət qeydini də yenilə
    const aIdx = (data.teacherApplications || []).findIndex(a => a.teacherId === teacher.id || a.id === teacher.id);
    if (aIdx !== -1) {
      data.teacherApplications[aIdx].title = data.teachers[tIdx].title;
      data.teacherApplications[aIdx].university = data.teachers[tIdx].university;
      data.teacherApplications[aIdx].specialties = data.teachers[tIdx].specialties;
      data.teacherApplications[aIdx].bio = data.teachers[tIdx].bio;
      data.teacherApplications[aIdx].orcid = data.teachers[tIdx].orcid;
      data.teacherApplications[aIdx].lastProfileEditedAt = editedAt;
    }

    const evtId = "evt-teacher-" + Date.now() + "-" + Math.random().toString(36).slice(2, 6);
    if (typeof window.recordProfileChangeLog === "function") {
      window.recordProfileChangeLog(data, {
        eventId: evtId,
        timestamp: Date.now(),
        actorRole: "teacher",
        actorName: data.teachers[tIdx].fullName,
        actorUsername: data.teachers[tIdx].username || "",
        actionLabel: "Müəllim öz profilini yenilədi",
        changedFields
      });
    }

    if (typeof saveClubData === "function") saveClubData(data);

    // Dərhal canlı bulud şininə (ntfy SSE) yayımla ki, Sədr panelində anında görünsün!
    if (typeof window.publishCloudSyncEvent === "function") {
      window.publishCloudSyncEvent({
        eventId: evtId,
        action: "TEACHER_PROFILE_UPDATED",
        teacherId: data.teachers[tIdx].id,
        username: data.teachers[tIdx].username || "",
        teacher: { ...data.teachers[tIdx], photo: "" },
        actorRole: "teacher",
        actorName: data.teachers[tIdx].fullName,
        actorUsername: data.teachers[tIdx].username || "",
        actionLabel: "Müəllim öz profilini yenilədi",
        changedFields
      });
    }

    this.closeEditProfileModal();
    this.renderHeader(data.teachers[tIdx]);
    this.renderColleaguesRoster();
    if (window.PresidentPortal) {
      if (PresidentPortal.renderTeachersAccountsTable) PresidentPortal.renderTeachersAccountsTable();
      if (PresidentPortal.renderProfileChangeLog) PresidentPortal.renderProfileChangeLog();
    }
    if (window.MembersPortal && typeof MembersPortal.renderTeachersDirectory === "function") {
      MembersPortal.renderTeachersDirectory();
    }

    if (typeof showToast === "function") {
      showToast("Müəllim profil məlumatları uğurla yeniləndi və Admin panelinə canlı sinxronlaşdırıldı!", "success");
    }
  }
};

window.TeacherPortal = TeacherPortal;
