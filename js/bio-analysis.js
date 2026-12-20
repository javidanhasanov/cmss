/**
 * CarboxMol Scientific Society (CMSS) - Multi-Omics Gene Set Activation Engine
 * Based on OpenKBC Multiple Sclerosis Project (Junhee Yoon, 2021)
 * Algorithms: Z-Score Gene Set Activation Analysis (get_zscore.py) & Snakemake Workflow
 * License: MIT License (Educational & Research Integration)
 */

(function () {
  'use strict';

  // Benchmark datasets modeled after OpenKBC Multiple Sclerosis microarray & RNA-Seq experiments
  var MS_PATHWAYS = {
    neuroinflammation: {
      name_az: "Neyro-iltihab Siqnal Yolu (Neuroinflammation)",
      name_en: "Neuroinflammation Pathway",
      description_az: "MS xəstəliyində mərkəzi sinir sistemində iltihab yaradan sitokin və transkripsiya faktorları.",
      description_en: "Pro-inflammatory cytokines and transcription factors active in MS neurolesions.",
      genes: ["TNF", "IL6", "IFNG", "STAT1", "CXCL10", "NFKB1", "IL1B", "CCL2", "NOS2", "TLR4"],
      reference_mean: 5.42,
      reference_std: 1.18,
      phenotypes: {
        ms_active: { name: "MS Aktiv Kəskin Ocaq (Active Lesion)", expression: [8.9, 9.4, 7.8, 8.2, 9.1, 7.5, 8.8, 8.0, 7.1, 7.9] },
        ms_chronic: { name: "MS Xroniki Ocaq (Chronic Lesion)", expression: [6.8, 6.5, 5.9, 6.4, 7.0, 6.2, 6.1, 5.8, 5.9, 6.0] },
        control: { name: "Sağlam Nəzarət (Healthy Control)", expression: [5.2, 5.1, 4.9, 5.3, 5.0, 5.5, 4.8, 5.2, 5.1, 5.4] }
      }
    },
    myelin_integrity: {
      name_az: "Mielin Təbəqəsinin Bütövlüyü və Remielinizasiya",
      name_en: "Myelin Integrity & Remyelination",
      description_az: "Akson örtüyü zülalları və oliqodendrosit differensiasiyası markerləri.",
      description_en: "Axonal sheath structural proteins and oligodendrocyte differentiation markers.",
      genes: ["MBP", "MOG", "PLP1", "MOBP", "MAG", "SOX10", "OLIG2", "CNP"],
      reference_mean: 7.85,
      reference_std: 1.35,
      phenotypes: {
        ms_active: { name: "MS Aktiv Kəskin Ocaq (Demielinizasiya)", expression: [3.1, 2.8, 3.4, 2.9, 3.2, 4.0, 4.2, 3.8] },
        ms_chronic: { name: "MS Xroniki Dəyişikliklər", expression: [4.9, 4.5, 5.1, 4.8, 4.6, 5.5, 5.2, 5.0] },
        control: { name: "Sağlam Mielin Toxuması", expression: [8.1, 7.9, 8.4, 7.8, 8.0, 7.6, 7.7, 8.2] }
      }
    },
    bbb_permeability: {
      name_az: "Qan-Beyin Səddi (BBB) Keçiriciliyi və Endotel Adheziyası",
      name_en: "Blood-Brain Barrier (BBB) Permeability & Adhesion",
      description_az: "Qan-beyin səddinin tamlığını və leykosit ekstravazasiyasını tənzimləyən genlər.",
      description_en: "Regulators of blood-brain barrier permeability and endothelial cell extravasation.",
      genes: ["MMP9", "VCAM1", "ICAM1", "PECAM1", "CLDN5", "OCLN", "CDH5"],
      reference_mean: 6.10,
      reference_std: 1.05,
      phenotypes: {
        ms_active: { name: "MS Aktiv Vaskulyar İltihab", expression: [9.2, 8.7, 8.5, 7.9, 4.1, 4.3, 5.0] },
        ms_chronic: { name: "MS Xroniki Vaskulopatiya", expression: [7.2, 7.0, 6.8, 6.5, 5.2, 5.5, 5.8] },
        control: { name: "İntakt Qan-Beyin Səddi", expression: [5.8, 5.9, 6.0, 6.2, 7.5, 7.3, 7.1] }
      }
    },
    tcell_autoimmunity: {
      name_az: "T-Hüceyrəli Autoimmun İnfiltrasiya",
      name_en: "T-Cell Mediated Autoimmunity",
      description_az: "Mərkəzi sinir sisteminə hücum edən patogen T-limfosit reseptorları və tənzimləyicilər.",
      description_en: "T-lymphocyte markers and checkpoint receptors infiltrating the CNS.",
      genes: ["CD4", "CD8A", "IL2RA", "FOXP3", "PTPRC", "CTLA4", "PDCD1"],
      reference_mean: 4.80,
      reference_std: 0.95,
      phenotypes: {
        ms_active: { name: "MS Kəskin T-Hüceyrə İnfiltrasiyası", expression: [8.4, 7.9, 8.6, 5.2, 8.8, 7.4, 7.1] },
        ms_chronic: { name: "MS Rezidual İnfiltrat", expression: [6.1, 5.8, 6.3, 4.9, 6.5, 5.6, 5.4] },
        control: { name: "Norma / İmmun Homestaz", expression: [4.7, 4.6, 4.8, 5.1, 4.9, 4.5, 4.8] }
      }
    }
  };

  /**
   * Junhee Yoon's get_zscore.py mathematical logic:
   * Z = (mean(gene_set) - background_mean) / (background_std / sqrt(len(gene_set)))
   */
  function calculateZScore(expressionVector, backgroundMean, backgroundStd) {
    if (!expressionVector || expressionVector.length === 0) return { z: 0, p: 1, mean: 0 };
    var n = expressionVector.length;
    var sum = expressionVector.reduce(function (a, b) { return a + b; }, 0);
    var mean = sum / n;
    var sem = backgroundStd / Math.sqrt(n);
    var z = (mean - backgroundMean) / sem;
    var p = 2 * (1 - normalCdf(Math.abs(z)));
    return {
      z: parseFloat(z.toFixed(3)),
      p: parseFloat(p.toFixed(5)),
      mean: parseFloat(mean.toFixed(3)),
      sem: parseFloat(sem.toFixed(3)),
      n: n
    };
  }

  // Standard Normal Cumulative Distribution Function (Hastings approximation)
  function normalCdf(x) {
    var b1 = 0.319381530;
    var b2 = -0.356563782;
    var b3 = 1.781477937;
    var b4 = -1.821255978;
    var b5 = 1.330274429;
    var p = 0.2316419;
    var c2 = 0.39894228;
    if (x >= 0.0) {
      var t = 1.0 / (1.0 + p * x);
      return (1.0 - c2 * Math.exp(-x * x / 2.0) * t *
        (t * (t * (t * (t * b5 + b4) + b3) + b2) + b1));
    } else {
      var t = 1.0 / (1.0 - p * x);
      return (c2 * Math.exp(-x * x / 2.0) * t *
        (t * (t * (t * (t * b5 + b4) + b3) + b2) + b1));
    }
  }

  // Render SVG Bar Chart of individual gene expression
  function renderExpressionChart(containerId, genes, expression, refMean) {
    var container = document.getElementById(containerId);
    if (!container) return;
    
    var maxVal = Math.max.apply(null, expression.concat([refMean, 10]));
    var barHeight = 24;
    var gap = 8;
    var svgHeight = genes.length * (barHeight + gap) + 40;
    var svgWidth = 500;
    var chartWidth = 320;
    var startX = 90;

    var svgHtml = '<svg viewBox="0 0 ' + svgWidth + ' ' + svgHeight + '" class="w-full h-auto text-xs font-mono select-none">';
    
    // Background Reference Line
    var refX = startX + (refMean / maxVal) * chartWidth;
    svgHtml += '<line x1="' + refX + '" y1="10" x2="' + refX + '" y2="' + (svgHeight - 20) + '" stroke="#14b8a6" stroke-width="1.5" stroke-dasharray="4" />';
    svgHtml += '<text x="' + (refX + 4) + '" y="20" fill="#2dd4bf" font-size="10" font-weight="bold">Ref \u03BC=' + refMean.toFixed(1) + '</text>';

    for (var i = 0; i < genes.length; i++) {
      var gene = genes[i];
      var val = expression[i] || 0;
      var y = 30 + i * (barHeight + gap);
      var w = Math.max(4, (val / maxVal) * chartWidth);
      var isHigh = val >= refMean;
      var barColor = isHigh ? '#0d9488' : '#6366f1';
      var textVal = val.toFixed(2);

      svgHtml += '<text x="' + (startX - 10) + '" y="' + (y + 16) + '" text-anchor="end" fill="#cbd5e1" font-weight="bold" font-size="11">' + gene + '</text>';
      svgHtml += '<rect x="' + startX + '" y="' + y + '" width="' + w + '" height="' + barHeight + '" rx="5" fill="' + barColor + '" class="transition-all duration-300 hover:brightness-125" />';
      svgHtml += '<text x="' + (startX + w + 8) + '" y="' + (y + 16) + '" fill="#94a3b8" font-size="11">' + textVal + '</text>';
    }

    svgHtml += '</svg>';
    container.innerHTML = svgHtml;
  }

  // Main UI Handler
  function updateAnalysis() {
    var pathwayKey = document.getElementById('analysisPathwaySelect') ? document.getElementById('analysisPathwaySelect').value : 'neuroinflammation';
    var phenotypeKey = document.getElementById('analysisPhenotypeSelect') ? document.getElementById('analysisPhenotypeSelect').value : 'ms_active';
    var pathway = MS_PATHWAYS[pathwayKey] || MS_PATHWAYS.neuroinflammation;
    var phenotype = pathway.phenotypes[phenotypeKey] || pathway.phenotypes.ms_active;

    var result = calculateZScore(phenotype.expression, pathway.reference_mean, pathway.reference_std);

    // Update Result DOM
    var zScoreValEl = document.getElementById('analysisZScoreValue');
    var pValueEl = document.getElementById('analysisPValue');
    var statusBadgeEl = document.getElementById('analysisStatusBadge');
    var meanValEl = document.getElementById('analysisMeanValue');

    if (zScoreValEl) zScoreValEl.textContent = (result.z > 0 ? '+' : '') + result.z;
    if (pValueEl) pValueEl.textContent = result.p < 0.0001 ? '< 0.0001' : result.p;
    if (meanValEl) meanValEl.textContent = result.mean;

    if (statusBadgeEl) {
      if (result.z >= 1.96) {
        statusBadgeEl.className = "px-3 py-1 rounded-full text-xs font-bold bg-teal-500/20 text-teal-300 border border-teal-500/40 inline-flex items-center gap-1.5";
        statusBadgeEl.innerHTML = '<i class="fa-solid fa-arrow-trend-up"></i> Yüksək Aktivləşmə (Activated, Z \u2265 1.96)';
      } else if (result.z <= -1.96) {
        statusBadgeEl.className = "px-3 py-1 rounded-full text-xs font-bold bg-rose-500/20 text-rose-300 border border-rose-500/40 inline-flex items-center gap-1.5";
        statusBadgeEl.innerHTML = '<i class="fa-solid fa-arrow-trend-down"></i> Baskılanma / Süstləşmə (Downregulated, Z \u2264 -1.96)';
      } else {
        statusBadgeEl.className = "px-3 py-1 rounded-full text-xs font-bold bg-slate-800 text-slate-300 border border-slate-700 inline-flex items-center gap-1.5";
        statusBadgeEl.innerHTML = '<i class="fa-solid fa-minus"></i> Dəyişməyən / Neytral (Baseline)';
      }
    }

    renderExpressionChart('analysisChartContainer', pathway.genes, phenotype.expression, pathway.reference_mean);
  }

  function exportAnalysisCsv() {
    var pathwayKey = document.getElementById('analysisPathwaySelect').value;
    var phenotypeKey = document.getElementById('analysisPhenotypeSelect').value;
    var pathway = MS_PATHWAYS[pathwayKey] || MS_PATHWAYS.neuroinflammation;
    var phenotype = pathway.phenotypes[phenotypeKey] || pathway.phenotypes.ms_active;
    var result = calculateZScore(phenotype.expression, pathway.reference_mean, pathway.reference_std);

    var rows = [
      ["Gene", "Expression (log2)", "Reference Mean", "Reference SD"],
    ];
    for (var i = 0; i < pathway.genes.length; i++) {
      rows.push([pathway.genes[i], phenotype.expression[i], pathway.reference_mean, pathway.reference_std]);
    }
    rows.push([]);
    rows.push(["Summary Metric", "Value"]);
    rows.push(["Gene Set Mean", result.mean]);
    rows.push(["Composite Z-Score", result.z]);
    rows.push(["P-Value (Two-Tailed)", result.p]);
    rows.push(["Number of Genes", result.n]);
    rows.push(["Phenotype", phenotype.name]);
    rows.push(["Citation", "OpenKBC Multiple Sclerosis Project (Junhee Yoon, 2021)"]);

    var csvContent = "data:text/csv;charset=utf-8," + rows.map(function (e) { return e.join(","); }).join("\n");
    var encodedUri = encodeURI(csvContent);
    var link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", "CarboxMol_ZScore_" + pathwayKey + "_" + phenotypeKey + ".csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  // CampusClubs-inspired Announcement and Event RSVP State
  var currentAnnFilter = 'all';

  var INITIAL_ANNOUNCEMENTS = [
    {
      id: "ann_orientation_day_2026",
      category: "academic",
      badge_az: "Əsas Elan • Rəsmi Orientasiya Günü",
      badge_en: "Main Announcement • Official Orientation Day",
      title_az: "CarboxMol Scientific Society (CMSS) — Rəsmi Orientasiya Günü (Qərbi Kaspi Universiteti, Saat 17:00)",
      title_en: "CarboxMol Scientific Society (CMSS) — Official Orientation Day (Western Caspian University, 17:00)",
      date: "2026-12-04",
      date_az: "Saat 17:00 • Qərbi Kaspi Universiteti (WCU)",
      date_en: "17:00 • Western Caspian University (WCU)",
      image: "assets/images/cmss_logo.png",
      content_az: "Yeni mövsümə rəsmi başlanğıc verən CMSS Orientasiya Günü Qərbi Kaspi Universitetində (WCU) saat 17:00-da keçiriləcəkdir. Görüşdə 28 həftəlik bioinformatika sillabusu, Carbox/CarboxMol 3D studiyası, BioMeet Pro, Tələbə Kabineti və qarşıdakı təlim proqramları təqdim olunacaq.",
      content_en: "CMSS Official Orientation Day launching the new academic season takes place at Western Caspian University (WCU) at 17:00, covering our 28-week bioinformatics syllabus, Carbox/CarboxMol 3D Studio, BioMeet Pro, Student Portal, and upcoming training tracks."
    },
    {
      id: "ann_molecular_docking_leyla_2026",
      category: "academic",
      badge_az: "Xüsusi 12 Həftəlik Təlim • Ayrıca Qrafik",
      badge_en: "12-Week Course • Separate Schedule",
      title_az: "«Molecular Docking & Structure-Based Drug Design» — 12 Həftəlik Nəzəri və Praktiki Təlim (Leyla Budaqova)",
      title_en: "«Molecular Docking & Structure-Based Drug Design» — 12-Week Theoretical & Practical Course (Leyla Budagova)",
      date: "2026-12-04",
      date_az: "12 Həftə • Ayrıca Tədris Qrafiki",
      date_en: "12 Weeks • Separate Schedule",
      image: "assets/images/announcements/leyla-budaqova-molecular-docking.jpg",
      content_az: "WCU müəllimi və AR ETN Molekulyar Biologiya İnstitutunun doktorantı Leyla Budaqova tərəfindən ayrıca qrafiklə keçiriləcək 12 həftəlik «Molecular Docking and Structure-Based Drug Design» kursu (RCSB PDB, PubChem, AutoDock Vina, ChimeraX, Discovery Studio, GROMACS, SwissADME; EGFR/CDK2 və Astragalin/Isoquercitrin layihəsi).",
      content_en: "12-week theoretical and practical course «Molecular Docking and Structure-Based Drug Design» led on its own schedule by WCU lecturer and IMB doctoral researcher Leyla Budagova, covering RCSB PDB, PubChem, AutoDock Vina, ChimeraX, Discovery Studio, GROMACS, SwissADME, and an in silico EGFR/CDK2 cancer-target project."
    },
    {
      id: "ann_free_trainings_2026",
      category: "academic",
      badge_az: "Əsas Elan • Ödənişsiz Təlimlər",
      badge_en: "Main Announcement • Free Trainings",
      title_az: "Tezliklə Beynəlxalq Təcrübəli Mütəxəssislərlə Ödənişsiz Təlimlər Başlayır!",
      title_en: "Free Bioinformatics Trainings with International Experts Starting Soon!",
      date: "Tezliklə",
      date_az: "Tezliklə",
      date_en: "Coming Soon",
      image: "assets/images/announcements/free-trainings-coming-soon.png",
      content_az: "CarboxMol Scientific Society (CMSS)-də tezliklə beynəlxalq təcrübəli mütəxəssislər və alimlərlə praktiki bioinformatika təlimləri başlayır. Bütün dərslər tam ödənişsizdir — maraqlanan bütün tələbə və gənc tədqiqatçılar indi kluba üzv olaraq dərslərə qoşula bilərlər!",
      content_en: "Practical bioinformatics trainings with internationally experienced specialists and scientists are starting soon at CarboxMol Scientific Society (CMSS). All classes are 100% free — interested students and young researchers can join the club now to participate!"
    },
    {
      id: "ann_techbrains_2026",
      category: "academic",
      badge_az: "Konfrans • Uğurla Keçirildi",
      badge_en: "Completed Talk • 7 Photos",
      title_az: "TechBrains 2026: «Hesablama Struktur Biologiyası və CarboxMol» Çıxışı Uğurla Keçirildi",
      title_en: "TechBrains 2026: «Hesablama Struktur Biologiyası və CarboxMol» Talk Completed",
      date: "2026-11-21",
      date_az: "21–22 Noyabr 2026",
      date_en: "21–22 Nov 2026",
      image: "assets/images/announcements/techbrains-2026-speaker.jpg",
      imageFit: "contain",
      posterBg: "bg-[#f3f5f8]",
      content_az: "21–22 Noyabr 2026 (11:00–16:00, Bakı) tarixində GOUP Baku Tech Community və CNCF Baku tərəfindən ADA Universiteti və İRİA tərəfdaşlığı ilə keçirilən TechBrains 2026 konfransında (Bio / Longevity • Bioinformatics bölməsi, Spiker 51/100) CMSS Təsisçisi, Koordinatoru və ETN Molekulyar Biologiya İnstitutunun böyük laborantı Süleyman Hacızadə «Hesablama Struktur Biologiyası və CarboxMol: Azərbaycanda Tələbə Bioinformatika Ekosisteminin Yaradılması» mövzusunda uğurla çıxış etdi.",
      content_en: "On 21–22 November 2026 (11:00–16:00, Baku) at TechBrains 2026 by GOUP Baku Tech Community & CNCF Baku in partnership with ADA University and IDDA (Bio / Longevity · Bioinformatics track, Speaker 51/100), CMSS Founder, Coordinator & System Administrator and Senior Lab Assistant at the Institute of Molecular Biology (MSE) Suleiman Hajizadeh successfully presented «Hesablama Struktur Biologiyası və CarboxMol: Building Azerbaijan's Student Bioinformatics Ecosystem»."
    },
    {
      id: "ann_wcu_approval_2026",
      category: "academic",
      badge_az: "Rəsmi Təsdiq & Akkreditasiya",
      badge_en: "Official Accreditation",
      title_az: "Qərbi Kaspi Universiteti CarboxMol Scientific Society (CMSS)-i Rəsmi Təsdiq Etdi",
      title_en: "Western Caspian University Officially Accreditates CarboxMol Scientific Society (CMSS)",
      date: "2026-11-12",
      date_az: "2026-11-12",
      date_en: "2026-11-12",
      image: "assets/images/announcements/wcu-approval-announcement.png",
      content_az: "Klubumuzun əsasnaməsi və elmi inkişaf proqramı Qərbi Kaspi Universiteti (WCU) rəhbərliyi tərəfindən rəsmi olaraq təsdiqləndi. Bu, klubumuzun ilk böyük institusional uğurudur! Növbəti mərhələdə digər yerli və xarici universitetlər və elmi-tədqiqat institutları ilə rəsmi tərəfdaşlıq və əməkdaşlıqlar qurulacaq.",
      content_en: "The charter and scientific roadmap of CarboxMol Scientific Society (CMSS) have been officially approved and accredited by Western Caspian University (WCU). Marking our first institutional milestone, our next phase focuses on establishing academic partnerships with other universities and research institutes."
    },
    {
      id: "ann_recruitment_2026",
      category: "recruitment",
      badge_az: "Tamamlandı • Artıq Tapıldı",
      badge_en: "Completed • Already Selected",
      title_az: "CarboxMol Komandasına 2 Koordinator Dəvət Edirik (Artıq Tapıldı)",
      title_en: "Welcoming 2 Coordinators to the CarboxMol Executive Team (Already Selected)",
      date: "2026-11-09",
      date_az: "09 Noyabr 2026",
      date_en: "09 Nov 2026",
      image: "assets/images/announcements/coordinator-recruitment.png",
      content_az: "Hər iki koordinator vakansiyası (Elm & Tədris və Təşkilat & Media) üzrə seçim uğurla başa çatdı və koordinatorlarımız artıq tapıldı! Maraq göstərən bütün tələbələrə təşəkkür edirik — kluba üzv olaraq tezliklə başlayacaq ödənişsiz təlimlərimizə qoşula bilərsiniz.",
      content_en: "Selection for both coordinator roles (Science & Academic and Operations & Media) has been successfully completed and our coordinators have already been selected! Thank you to all applicants — you can still join the club to participate in our upcoming free trainings."
    },
    {
      id: "ann_virtulab_collab",
      category: "recruitment",
      badge_az: "Kollaborasiya & Əməkdaşlıq",
      badge_en: "Call for Collaborators",
      title_az: "CarboxMol VirtuLab: 3D Virtual Laboratoriya Layihəsi Üzrə Əməkdaşlıq və Kollaborator Seçimi",
      title_en: "CarboxMol VirtuLab: Call for Collaborators & Scientific Partnerships",
      date: "2026-11-09",
      date_az: "2026-11-09",
      date_en: "2026-11-09",
      image: "assets/images/announcements/carboxmol-virtulab-collab.jpg",
      content_az: "Qərbi Kaspi Universiteti Təbiət Elmləri Kafedrasının dəstəyi ilə hazırlanan «CarboxMol VirtuLab» interaktiv 3D biotibbi təhsil platformasını genişləndirmək məqsədilə 3D WebGL mühəndisləri, həkimlər, anatomlar və biokimyaçılarla kollaborasiya (əməkdaşlıq) elan edirik.",
      content_en: "Western Caspian University Department of Natural Sciences is calling for collaborators to expand CarboxMol VirtuLab. We invite 3D WebGL engineers, medical doctors, anatomists, and biochemists to collaborate on our interactive 3D virtual laboratory."
    },
    {
      id: "ann_01",
      category: "academic",
      badge_az: "Elmi Seminar",
      badge_en: "Academic Seminar",
      title_az: "Oxford & IMB Tədqiqat Perspektivləri: Hesablama Biologiyası və Genomika",
      title_en: "Oxford & IMB Research Perspectives: Computational Biology & Genomics",
      date: "Tezliklə",
      date_az: "Tezliklə",
      date_en: "Coming Soon",
      image: "",
      content_az: "Oxford Universiteti və Elm və Təhsil Nazirliyinin Molekulyar Biologiya İnstitutu (IMB) tədqiqatçısı Gülnar Abdullayeva ilə bioinformatika və xərçəng genomikası üzrə xüsusi onlayn elmi seminar.",
      content_en: "Special academic seminar on bioinformatics and cancer genomics with Gülnar Abdullayeva (Oxford University & Institute of Molecular Biology)."
    },
    {
      id: "ann_02",
      category: "tools",
      badge_az: "Yeni Alət",
      badge_en: "New Pipeline Tool",
      title_az: "OpenKBC Dağınıq Skleroz Z-Balı Analiz Mühərriki İnteqrasiya Olundu",
      title_en: "OpenKBC Multiple Sclerosis Z-Score Engine Integrated",
      date: "Tezliklə",
      date_az: "Tezliklə",
      date_en: "Coming Soon",
      image: "",
      content_az: "Junhee Yoon tərəfindən hazırlanmış çoxpilləli Snakemake və Z-balı aktivasiya alqoritmi klub platformamızda tələbələrin sərəncamına verildi. Bu layihə üzrə ətraflı məlumat, təlim dərsi və elmi seminar tezliklə təşkil olunacaq.",
      content_en: "Multi-omics Snakemake workflow and Z-score activation engine by Junhee Yoon has been integrated into our club web platform. Detailed project documentation, workshop lecture, and academic seminar will be hosted soon."
    },
    {
      id: "ann_03",
      category: "academic",
      badge_az: "Sirkulyar İnkişaf Planı",
      badge_en: "Circular Roadmap",
      title_az: "İlk CarboxMol Scientific Society (CMSS) Hakatonu, Elmi Məqalələr və Sirkulyar Journal Club",
      title_en: "First CarboxMol Scientific Society (CMSS) Hackathon, Co-Authored Papers & Circular Journal Club",
      date: "Sirkulyar Proses",
      date_az: "Sirkulyar Proses",
      date_en: "Circular Process",
      image: "",
      content_az: "28 həftəlik tədris prosesinin ilk məzunları arasında İlk CarboxMol Scientific Society (CMSS) Hakatonunun təşkili, alimlərlə birgə elmi məqalələrin yazılmasına hazırlıq və elmi işçilər, üzvlər və müəllimlərlə Journal Club sessiyaları Azərbaycanda davamlı inkişaf üçün sirkulyar (dövri) olaraq davam edəcəkdir.",
      content_en: "Following the 28-week training program, we plan to organize the First CarboxMol Scientific Society (CMSS) Hackathon among our first graduates, initiate co-authored scientific paper preparation with scientists, and host Journal Club sessions with researchers, members, and mentors in a continuous circular cycle."
    }
  ];

  function openAnnouncementsModal() {
    var modal = document.getElementById('announcementsModal');
    if (!modal) return;
    renderAnnouncementsList();
    modal.classList.remove('hidden');
    modal.classList.add('flex');
  }

  function closeAnnouncementsModal() {
    var modal = document.getElementById('announcementsModal');
    if (!modal) return;
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  }

  function filterAnnouncements(category) {
    currentAnnFilter = category || 'all';
    
    // Update button visual styles
    var filterBtns = ['all', 'recruitment', 'academic', 'tools'];
    filterBtns.forEach(function (key) {
      var btn = document.getElementById('annFilter-' + key);
      if (btn) {
        if (key === currentAnnFilter) {
          btn.className = "px-3 py-1.5 rounded-lg text-xs font-bold text-teal-300 bg-teal-500/20 transition whitespace-nowrap";
        } else {
          btn.className = "px-3 py-1.5 rounded-lg text-xs font-bold text-slate-400 hover:text-white transition whitespace-nowrap";
        }
      }
    });

    // Toggle visibility of all featured announcement cards by their data-category
    var featuredCards = document.querySelectorAll('.announcement-item.featured-announcement');
    featuredCards.forEach(function (card) {
      var cardCat = card.getAttribute('data-category') || 'all';
      if (currentAnnFilter === 'all' || currentAnnFilter === cardCat) {
        card.classList.remove('hidden');
      } else {
        card.classList.add('hidden');
      }
    });

    renderAnnouncementsList();
  }
  window.filterAnnouncements = filterAnnouncements;

  function renderAnnouncementsList() {
    var lang = (window.CarboxMolI18n && window.CarboxMolI18n.getLanguage()) || 'az';

    // 1. Modal Container List
    var modalContainer = document.getElementById('announcementsListContainer');
    if (modalContainer) {
      var modalHtml = '';
      INITIAL_ANNOUNCEMENTS.forEach(function (ann) {
        var badge = lang === 'en' ? ann.badge_en : ann.badge_az;
        var title = lang === 'en' ? ann.title_en : ann.title_az;
        var content = lang === 'en' ? ann.content_en : ann.content_az;
        var dateDisplay = (lang === 'en' && ann.date_en) ? ann.date_en : (ann.date_az || ann.date);
        var badgeCls = ann.id === 'ann_recruitment_2026'
          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
          : 'bg-teal-500/20 text-teal-300 border border-teal-500/40';

        modalHtml += '<div class="p-4 rounded-2xl bg-slate-900/90 border border-slate-800 space-y-2 hover:border-teal-500/50 transition">';
        modalHtml += '  <div class="flex items-center justify-between gap-2">';
        modalHtml += '    <span class="px-2.5 py-0.5 rounded-full text-[10px] font-bold ' + badgeCls + '">' + badge + '</span>';
        modalHtml += '    <span class="text-[11px] font-mono ' + (dateDisplay === 'Tezliklə' || dateDisplay === 'Coming Soon' ? 'text-teal-400 font-bold' : 'text-slate-400') + '">' + dateDisplay + '</span>';
        modalHtml += '  </div>';
        modalHtml += '  <h4 class="text-sm font-bold text-white">' + title + '</h4>';
        modalHtml += '  <p class="text-xs text-slate-300 leading-relaxed">' + content + '</p>';
        modalHtml += '</div>';
      });
      modalContainer.innerHTML = modalHtml;
    }

    // 2. Full-page Announcements Grid (#announcementsPageGrid)
    var pageGrid = document.getElementById('announcementsPageGrid');
    if (pageGrid) {
      var filteredList = INITIAL_ANNOUNCEMENTS.filter(function (ann) {
        if (currentAnnFilter === 'all') return true;
        return ann.category === currentAnnFilter;
      });

      if (filteredList.length === 0) {
        pageGrid.innerHTML = '<div class="col-span-full py-10 text-center text-slate-400 bg-slate-900/50 rounded-2xl border border-slate-800">' +
          '<i class="fa-solid fa-bullhorn text-2xl text-slate-600 mb-2 block"></i>' +
          '<p class="text-xs font-semibold">' + (lang === 'en' ? 'No announcements found in this category.' : 'Bu kateqoriyada elan tapılmadı.') + '</p>' +
          '</div>';
        return;
      }

      var gridHtml = '';
      filteredList.forEach(function (ann) {
        var badge = lang === 'en' ? ann.badge_en : ann.badge_az;
        var title = lang === 'en' ? ann.title_en : ann.title_az;
        var content = lang === 'en' ? ann.content_en : ann.content_az;
        var dateDisplay = (lang === 'en' && ann.date_en) ? ann.date_en : (ann.date_az || ann.date);
        var cardBadgeCls = ann.id === 'ann_recruitment_2026'
          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
          : 'bg-teal-500/20 text-teal-300 border border-teal-500/30';

        gridHtml += '<div class="glass-panel p-5 rounded-2xl border border-slate-800 bg-slate-900/80 hover:border-teal-500/50 transition flex flex-col justify-between space-y-4 shadow-lg group">';
        gridHtml += '  <div class="space-y-3">';
        
        if (ann.image) {
          var isContain = ann.imageFit === 'contain';
          var imgBg = ann.posterBg || 'bg-slate-950';
          var imgFitClass = isContain ? 'object-contain p-1' : 'object-cover';
          gridHtml += '    <a href="' + ann.image + '" target="_blank" rel="noopener noreferrer" title="' + (lang === 'en' ? 'Click to view full poster' : 'Posteri tam ölçüdə açmaq üçün klikləyin') + '" class="block relative overflow-hidden rounded-xl border border-slate-800 aspect-video ' + imgBg + '">';
          gridHtml += '      <img src="' + ann.image + '" alt="' + title + '" class="w-full h-full ' + imgFitClass + ' group-hover:scale-105 transition duration-500" />';
          if (ann.id === 'ann_recruitment_2026') {
            gridHtml += '      <span class="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-emerald-600/95 text-white text-[9px] font-black uppercase tracking-wider shadow border border-emerald-300/50">' + (lang === 'en' ? 'Already Selected' : 'Artıq Tapıldı') + '</span>';
          }
          gridHtml += '    </a>';
        }

        gridHtml += '    <div class="flex items-center justify-between gap-2">';
        gridHtml += '      <span class="px-2.5 py-0.5 rounded-full text-[10px] font-bold ' + cardBadgeCls + ' whitespace-nowrap">' + badge + '</span>';
        gridHtml += '      <span class="text-[11px] font-mono whitespace-nowrap ' + (dateDisplay === 'Tezliklə' || dateDisplay === 'Coming Soon' ? 'text-teal-400 font-bold' : 'text-slate-400') + '">' + dateDisplay + '</span>';
        gridHtml += '    </div>';
        gridHtml += '    <h4 class="text-sm sm:text-base font-extrabold text-white group-hover:text-teal-300 transition leading-snug">' + title + '</h4>';
        gridHtml += '    <p class="text-xs text-slate-300 leading-relaxed line-clamp-3">' + content + '</p>';
        gridHtml += '  </div>';

        gridHtml += '  <div class="pt-3 border-t border-slate-800/80 flex items-center justify-between gap-2 text-xs">';
        if (ann.id === 'ann_free_trainings_2026') {
          gridHtml += '    <div class="flex items-center gap-1.5">';
          gridHtml += '      <button onclick="navigateTo(\'register\')" class="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-teal-500 to-emerald-500 hover:from-teal-400 hover:to-emerald-400 text-slate-950 font-extrabold text-xs flex items-center gap-1.5 transition shadow-sm">';
          gridHtml += '        <i class="fa-solid fa-user-plus text-xs"></i> <span>' + (lang === 'en' ? 'Join the Club' : 'Kluba Üzv Ol') + '</span>';
          gridHtml += '      </button>';
          gridHtml += '      <button onclick="navigateTo(\'curriculum\')" class="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-cyan-300 border border-slate-700 font-bold text-xs flex items-center gap-1 transition">';
          gridHtml += '        <i class="fa-solid fa-book-open text-xs"></i> <span>' + (lang === 'en' ? 'Curriculum' : 'Sillabus') + '</span>';
          gridHtml += '      </button>';
          gridHtml += '    </div>';
        } else if (ann.id === 'ann_techbrains_2026') {
          gridHtml += '    <div class="flex items-center gap-1.5">';
          gridHtml += '      <button onclick="navigateTo(\'events\'); setTimeout(function(){ document.getElementById(\'techbrains2026Showcase\')?.scrollIntoView({behavior:\'smooth\'}); }, 120);" class="px-3 py-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-teal-500 hover:from-indigo-500 hover:to-teal-400 text-white font-bold text-xs flex items-center gap-1.5 transition shadow-sm">';
          gridHtml += '        <i class="fa-regular fa-images text-xs"></i> <span>' + (lang === 'en' ? 'Photos (7)' : 'Fotoreportaj (7)') + '</span>';
          gridHtml += '      </button>';
          gridHtml += '      <a href="presentation.html" target="_blank" rel="noopener noreferrer" class="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-teal-300 border border-slate-700 font-bold text-xs flex items-center gap-1 transition">';
          gridHtml += '        <i class="fa-solid fa-display text-xs"></i> <span>' + (lang === 'en' ? 'Slides' : 'Slaydlar') + '</span>';
          gridHtml += '      </a>';
          gridHtml += '    </div>';
        } else if (ann.id === 'ann_wcu_approval_2026') {
          gridHtml += '    <button onclick="navigateTo(\'register\')" class="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-bold text-xs flex items-center gap-1.5 transition shadow-sm">';
          gridHtml += '      <img src="assets/images/wcu-logo.png" alt="WCU" class="w-3.5 h-3.5 object-contain" /> <span>' + (lang === 'en' ? 'Join as WCU Student' : 'WCU Tələbəsi Kimi Qoşul') + '</span>';
          gridHtml += '    </button>';
        } else if (ann.id === 'ann_virtulab_collab') {
          gridHtml += '    <a href="https://carboxmol-virtulab.github.io/" target="_blank" rel="noopener noreferrer" class="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-teal-500 to-cyan-500 hover:from-teal-400 hover:to-cyan-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 transition shadow-sm">';
          gridHtml += '      <i class="fa-solid fa-up-right-from-square text-xs"></i> <span>' + (lang === 'en' ? 'Explore VirtuLab' : 'VirtuLab Portalı') + '</span>';
          gridHtml += '    </a>';
        } else if (ann.id === 'ann_recruitment_2026') {
          gridHtml += '    <span class="px-3 py-1.5 rounded-xl bg-emerald-950/80 text-emerald-300 border border-emerald-700/60 font-bold text-xs inline-flex items-center gap-1.5">';
          gridHtml += '      <i class="fa-solid fa-circle-check text-xs"></i> <span>' + (lang === 'en' ? 'Selection Completed' : 'Seçim Tamamlandı') + '</span>';
          gridHtml += '    </span>';
        } else if (ann.category === 'recruitment') {
          gridHtml += '    <button onclick="navigateTo(\'register\')" class="px-3.5 py-1.5 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 transition">';
          gridHtml += '      <i class="fa-solid fa-user-plus text-xs"></i> <span>' + (lang === 'en' ? 'Join the Club' : 'Kluba Üzv Ol') + '</span>';
          gridHtml += '    </button>';
        } else if (ann.category === 'tools') {
          gridHtml += '    <button onclick="navigateTo(\'biotools\')" class="px-3.5 py-1.5 rounded-xl bg-cyan-950 hover:bg-cyan-900 text-cyan-300 border border-cyan-700/60 font-bold text-xs flex items-center gap-1.5 transition">';
          gridHtml += '      <i class="fa-solid fa-flask-vial text-xs"></i> <span>' + (lang === 'en' ? 'Try Bio-Tool' : 'Bio-Alətə Keç') + '</span>';
          gridHtml += '    </button>';
        } else {
          gridHtml += '    <button onclick="navigateTo(\'events\')" class="px-3.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold text-xs flex items-center gap-1.5 transition">';
          gridHtml += '      <i class="fa-solid fa-calendar-check text-xs text-teal-400"></i> <span>' + (lang === 'en' ? 'View Event' : 'Tədbirə Bax') + '</span>';
          gridHtml += '    </button>';
        }
        gridHtml += '    <span class="text-[11px] font-mono text-slate-500">#' + ann.id + '</span>';
        gridHtml += '  </div>';
        gridHtml += '</div>';
      });

      pageGrid.innerHTML = gridHtml;
    }
  }

  window.addEventListener('carboxmol:languageChanged', function () {
    renderAnnouncementsList();
  });

  // Event RSVP functionality inspired by CampusClubs
  function toggleRsvp(eventId) {
    var rsvps = JSON.parse(localStorage.getItem('carboxmol_rsvps') || '{}');
    var isRsvped = !rsvps[eventId];
    rsvps[eventId] = isRsvped;
    localStorage.setItem('carboxmol_rsvps', JSON.stringify(rsvps));

    var btn = document.getElementById('rsvpBtn_' + eventId);
    var countEl = document.getElementById('rsvpCount_' + eventId);
    var lang = (window.CarboxMolI18n && window.CarboxMolI18n.getLanguage()) || 'az';

    if (btn) {
      if (isRsvped) {
        btn.classList.add('bg-emerald-600', 'text-white', 'border-emerald-500');
        btn.classList.remove('bg-slate-900', 'text-teal-300');
        btn.innerHTML = '<i class="fa-solid fa-check"></i> ' + (lang === 'en' ? 'Registered' : 'Qeydiyyatdan Keçdiniz');
      } else {
        btn.classList.remove('bg-emerald-600', 'text-white', 'border-emerald-500');
        btn.classList.add('bg-slate-900', 'text-teal-300');
        btn.innerHTML = '<i class="fa-solid fa-calendar-plus"></i> ' + (lang === 'en' ? 'RSVP' : 'Qatılacağam');
      }
    }

    if (countEl) {
      var base = parseInt(countEl.getAttribute('data-base') || '18', 10);
      countEl.textContent = base + (isRsvped ? 1 : 0);
    }
  }

  // Initialize on load
  document.addEventListener('DOMContentLoaded', function () {
    var calcBtn = document.getElementById('analysisComputeBtn');
    if (calcBtn) calcBtn.addEventListener('click', updateAnalysis);

    var exportBtn = document.getElementById('analysisExportBtn');
    if (exportBtn) exportBtn.addEventListener('click', exportAnalysisCsv);

    var pathwaySelect = document.getElementById('analysisPathwaySelect');
    if (pathwaySelect) pathwaySelect.addEventListener('change', updateAnalysis);

    var phenotypeSelect = document.getElementById('analysisPhenotypeSelect');
    if (phenotypeSelect) phenotypeSelect.addEventListener('change', updateAnalysis);

    // Initial calculation if container is present
    if (document.getElementById('analysisChartContainer')) {
      updateAnalysis();
    }

    renderAnnouncementsList();
  });

  // Export functions
  window.BioAnalysisEngine = {
    calculateZScore: calculateZScore,
    updateAnalysis: updateAnalysis,
    exportAnalysisCsv: exportAnalysisCsv,
    openAnnouncementsModal: openAnnouncementsModal,
    closeAnnouncementsModal: closeAnnouncementsModal,
    toggleRsvp: toggleRsvp
  };

  window.openAnnouncementsModal = openAnnouncementsModal;
  window.closeAnnouncementsModal = closeAnnouncementsModal;
  window.toggleRsvp = toggleRsvp;
})();
