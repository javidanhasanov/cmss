/**
 * CarboxMol Scientific Society (CMSS) — Interactive Two-Track Curriculum & Journal Club Engine (v4.7.0)
 * Implements the approved "Körpü + Ortaq Nüvə" (Bridge + Shared Core) 28-week academic architecture:
 *  - Week 1       : Joint Orientation, 10-Question Diagnostic & Track Confirmation
 *  - Weeks 2–6    : Parallel Foundation Bridge (Trek A: Field/Bio/Chem vs Trek B: IT/CS + 4 new  modules)
 *  - Weeks 7–25   : Shared Core Lectures with Track-Specific Roles & Mixed Pods (3-4 Trek A + 1 Trek B)
 *  - Weeks 26–28  : CMSS Scientific Hackathon & Annual Poster Defense
 *  - Parallel     : 12-Week Molecular Docking & SBDD Course (Leyla Budagova) + Monthly Journal Club (≥1/mo KPI)
 *  - Standards    : Aligned with ISCB Competency Framework v3.0 (2024) & Software Carpentry hybrid practice
 */
(function (global) {
  'use strict';

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /** Complete 28-week Two-Track ("Körpü + Ortaq Nüvə") canonical schedule */
  const TWO_TRACK_WEEKS = [
    {
      week: 1,
      phase: 'opening',
      semester: 1,
      format: 'Ortaq (Açılış)',
      title: 'Böyük Açılış, Diaqnostik Qiymətləndirmə və Treklərin Təsdiqi',
      trekA: {
        title: 'Bioinformatika Ekosistemi & Diaqnostik Test',
        desc: 'Müasir genomika, struktur biologiyası, Google Colab & GitHub hesablarının açılması, 10 suallıq diaqnostik test və Trek A təsdiqi.',
        practice: 'Üzv Kabinetində diaqnostik testin tamamlanması və fərdi 1 illik tədqiqat hədəfinin təsdiqi.',
        isNew: false
      },
      trekB: {
        title: 'Bioinformatikaya Hesablama Baxışı & Diaqnostik Test',
        desc: 'Bioloji məlumatların xüsusiyyətləri, açıq elm alətləri, Google Colab & GitHub mühitinin qurulması və Trek B təsdiqi.',
        practice: 'Diaqnostik testin tamamlanması və bioloji verilənlər ekosisteminin xəritələnməsi.',
        isNew: false
      },
      tools: ['Google Colab', 'GitHub', 'BioMeet Pro']
    },
    {
      week: 2,
      phase: 'bridge',
      semester: 1,
      format: 'Paralel Körpü (Trek A / Trek B)',
      title: 'Təməl Modul #1 — Linux/Bash /  Molekulyar Biologiya Əsasları',
      trekA: {
        title: 'Linux Terminalı və Bash Scripting',
        desc: 'Əməliyyat sistemləri, fayl strukturları, axınların yönləndirilməsi (pipes) və avtomatlaşdırma məntiqi (WCU əyani laboratoriya dəstəyi ilə).',
        practice: 'grep, awk, sed, sort, uniq, cut əmrləri ilə FASTA süzgəci yazmaq.',
        isNew: false
      },
      trekB: {
        title: ' Molekulyar Biologiya Əsasları',
        desc: 'DNT, RNT və zülal; mərkəzi dogma; gen, ekzon/intron, genom; nöqtəvi və struktur mutasiyalar; gen ifadəsi mexanizmləri.',
        practice: 'Real insan genində (NCBI Gene) transkripsiya, splaysinq və translyasiyanın addım-addım izlənməsi.',
        isNew: true
      },
      tools: ['Ubuntu/WSL', 'Bash', 'Google Colab', 'NCBI Gene']
    },
    {
      week: 3,
      phase: 'bridge',
      semester: 1,
      format: 'Paralel Körpü (Trek A / Trek B)',
      title: 'Təməl Modul #2 — Python Giriş /  Kimya və Keminformatika (RDKit)',
      trekA: {
        title: 'Python ilə Bioinformatikaya Giriş',
        desc: 'Python sintaksisi, dəyişənlər, şərtlər, dövrlər, funksiyalar, siyahılar və lüğətlər (Lists, Dictionaries) — canlı kodlaşdırma ilə.',
        practice: 'DNT ardıcıllığının uzunluğu, GC faizinin hesablanması və RNT transkripsiya skripti.',
        isNew: false
      },
      trekB: {
        title: ' Kimya və Keminformatikaya Giriş (RDKit)',
        desc: 'Molekulyar quruluş, funksional qruplar, SMILES təsviri, Lipinski Ro5 qaydası və molekulyar deskriptorlar.',
        practice: 'RDKit (Google Colab) və CMSS SMILES aləti ilə Astragalin və EGFR inhibitorlarının deskriptor analizi.',
        isNew: true
      },
      tools: ['Python 3', 'RDKit', 'Google Colab', 'CMSS SMILES Tool']
    },
    {
      week: 4,
      phase: 'bridge',
      semester: 1,
      format: 'Paralel Körpü (Trek A / Trek B)',
      title: 'Təməl Modul #3 — Biopython Əsasları / Bioloji Verilənlər Bazaları',
      trekA: {
        title: 'Biopython Kitabxanası: Əsas Modullar',
        desc: 'Bio.Seq və Bio.SeqRecord obyektləri, komplementar zəncir, kodon cədvəli və 6 oxuma çərçivəsində translyasiya.',
        practice: 'Naməlum DNT fraqmentində bütün açıq oxuma çərçivələrinin (ORF) tapılması.',
        isNew: false
      },
      trekB: {
        title: 'Bioloji Verilənlər Bazaları və Fayl Formatları',
        desc: 'GenBank, RefSeq, UniProt, Ensembl, PDB arxitekturası; FASTA, FASTQ, SAM/BAM, GFF3, VCF standartları.',
        practice: 'NCBI Entrez, Ensembl REST API və UniProt-dan məlumatın Python ilə proqramlı çıxarılması.',
        isNew: false
      },
      tools: ['Biopython (Bio.Seq)', 'NCBI Entrez', 'Ensembl API', 'UniProtKB']
    },
    {
      week: 5,
      phase: 'bridge',
      semester: 1,
      format: 'Paralel Körpü (Trek A / Trek B)',
      title: 'Təməl Modul #4 — FASTA/FASTQ Emalı / Sürətləndirilmiş Biopython',
      trekA: {
        title: 'Fayl Emalı, FASTA Parserləri və FASTQ Keyfiyyəti',
        desc: 'Bio.SeqIO ilə böyük genom fayllarının axınla oxunması, FASTQ Phred keyfiyyət balları və məlumat təmizləmə.',
        practice: 'Çoxsaylı gen ardıcıllığı olan faylın süzülməsi və GC faizinə görə çeşidlənməsi.',
        isNew: false
      },
      trekB: {
        title: ' Sürətləndirilmiş Biopython & Bio-Data Pipeline',
        desc: 'Mövcud Python bazası üzərində 1 həftədə Bio.Seq + Bio.SeqIO + Phred keyfiyyət filtrləri və vektorlaşdırılmış emal.',
        practice: 'Avtomatlaşdırılmış ORF aşkarlayıcı + FASTQ Phred keyfiyyət süzgəci CLI skripti.',
        isNew: true
      },
      tools: ['Biopython (Bio.SeqIO)', 'Python 3', 'FASTQ/FASTA']
    },
    {
      week: 6,
      phase: 'bridge',
      semester: 1,
      format: 'Paralel Körpü + Trek Yoxlaması',
      title: 'Təməl Modul #5 — Bazalar & Ensembl /  Struktur Biologiyası Əsasları',
      trekA: {
        title: 'Bioloji Verilənlər Bazaları (NCBI, UniProt, Ensembl, PDB)',
        desc: 'GenBank, RefSeq, Ensembl gen/transkript xəritələri, UniProt funksional annotasiyaları və əsas bio-formatlar.',
        practice: 'Ensembl & UniProt-dan hədəf genin izoform və domen annotasiyalarının çıxarılması + Python mini-testi.',
        isNew: false
      },
      trekB: {
        title: ' Struktur Biologiyası Əsasları (PDB / mmCIF)',
        desc: 'Zülalların 1-ci, 2-ci, 3-cü və 4-cü dərəcəli quruluşu, peptid rabitəsi, torsiya bucaqları, PDB/mmCIF koordinat strukturu.',
        practice: 'PDB faylının oxunması, aktiv mərkəz qalıqlarının identifikasiyası + Biologiya/Kimya anlayışları testi.',
        isNew: true
      },
      tools: ['Ensembl', 'UniProtKB', 'RCSB PDB', 'UCSF ChimeraX']
    },
    {
      week: 7,
      phase: 'core1',
      semester: 1,
      format: 'Ortaq Nüvə (Qarışıq Komanda)',
      title: 'Ardıcıllıqların Hizalanması (Sequence Alignment)',
      trekA: {
        title: 'Trek A Rolu — Bioloji Məna & Matris Seçimi',
        desc: 'Qlobal vs lokal hizalamanın bioloji əsaslandırılması, BLOSUM62 / PAM250 təkamül matrislərinin seçimi və konservativ motivlərin şərhi.'
      },
      trekB: {
        title: 'Trek B Rolu — Dinamik Proqramlaşdırma İcrası',
        desc: 'Needleman-Wunsch və Smith-Waterman dinamik proqramlaşdırma matrislərini Python kodunda qurmaq və cərimə funksiyalarını test etmək.'
      },
      tools: ['Python', 'EMBOSS Needle/Water']
    },
    {
      week: 8,
      phase: 'core1',
      semester: 1,
      format: 'Ortaq Nüvə (Qarışıq Komanda)',
      title: 'BLAST Alqoritmi və Avtomatlaşdırılmış Verilənlər Axtarışı',
      trekA: {
        title: 'Trek A Rolu — Homoloqluq & Statistik Şərh',
        desc: 'E-value, bit-score, query coverage göstəricilərinin bioloji şərhi; ortoloq və paraloq zülalların fərqləndirilməsi.'
      },
      trekB: {
        title: 'Trek B Rolu — Avtomatlaşdırılmış BLAST Parseri',
        desc: 'Bio.Blast.NCBIWWW və lokal BLAST+ ilə kütləvi sorğu göndərmək və XML/TSV nəticələrini avtomatik filtr edən skript yazmaq.'
      },
      tools: ['NCBI BLAST+', 'Biopython']
    },
    {
      week: 9,
      phase: 'core1',
      semester: 1,
      format: 'Ortaq Nüvə • Elmi Müzakirə',
      title: 'Journal Club #1: CRISPR-Cas9 və Hesablama Alətləri',
      trekA: {
        title: 'Trek A Rolu — Eksperimental Dizayn & Bioloji Sual',
        desc: 'Məqalənin bioloji hipotezini, guide RNA seçimini, off-target risklərini və eksperimental təsdiqini təqdim etmək.'
      },
      trekB: {
        title: 'Trek B Rolu — Alqoritmik Metod & Skorinq Modeli',
        desc: 'Məqalədəki hesablama metodunu, ardıcıllıq uyğunlaşdırma/ML skorinq alqoritmini və kodun təkrarlanabilirliyini izah etmək.'
      },
      tools: ['Nature / Bioinformatics', 'Elmi Təqdimat']
    },
    {
      week: 10,
      phase: 'core1',
      semester: 1,
      format: 'Ortaq Nüvə (Qarışıq Komanda)',
      title: 'Struktur Bioinformatikası Əsasları & Koordinat Analizi',
      trekA: {
        title: 'Trek A Rolu — Ramachandran & 3D Struktur Şərhi',
        desc: 'Ramachandran diaqramı, icazəli φ/ψ bucaqları, 2°/3° struktur elementləri və kənarlaşan qalıqların bioloji şərhi.'
      },
      trekB: {
        title: 'Trek B Rolu — Bio.PDB Həndəsi Skriptlər',
        desc: 'Bio.PDB / Gemmi ilə atom koordinatlarının oxunması, hidrogen rabitəsi məsafələrinin və RMSD-nin avtomatik hesablanması.'
      },
      tools: ['RCSB PDB', 'Bio.PDB', 'Gemmi']
    },
    {
      week: 11,
      phase: 'core1',
      semester: 1,
      format: 'Ortaq Nüvə • Müəllif Mühazirəsi',
      title: '3D Vizuallaşdırma, Elektron Sıxlığı & Carbox / CarboxMol Laboratoriyası',
      trekA: {
        title: 'Trek A Rolu — Struktur-Funksiya & Anomal Protonasiya',
        desc: 'Aktiv mərkəz Asp/Glu cütləri, qısa hidrogen rabitələri (LBHB), 2mFo-DFc elektron sıxlığı və mutasiyaların bioloji təsiri.'
      },
      trekB: {
        title: 'Trek B Rolu — Koordinat Analizi & CarboxMol CLI/CXL',
        desc: 'Koordinatların həndəsi analizi və vizuallaşdırma çıxışlarının skriptlə emalı. (Qeyd: Carbox/CarboxMol yalnız müəlliflər — S. Hacızadə və Prof. Q. Mürşüdov tərəfindən izah olunur.)'
      },
      tools: ['PyMOL', 'ChimeraX', 'Coot', 'Carbox', 'CarboxMol']
    },
    {
      week: 12,
      phase: 'core1',
      semester: 1,
      format: 'Ortaq Nüvə (Qarışıq Komanda)',
      title: 'AlphaFold, ESMFold & AI Struktur Biologiyası İnqilabı',
      trekA: {
        title: 'Trek A Rolu — pLDDT / PAE Etibarlılıq Şərhi',
        desc: 'pLDDT və PAE xəritələrinin, domen sərhədlərinin, nizamsız (disordered) bölgələrin və ESMFold sürətli proqnozlarının bioloji qiymətləndirilməsi.'
      },
      trekB: {
        title: 'Trek B Rolu — ColabFold & ESMFold API Pipeline',
        desc: 'ColabFold və ESMFold işlətmək, proqnozlaşdırılmış modeli eksperimental PDB ilə TM-score / RMSD skripti ilə müqayisə etmək.'
      },
      tools: ['AlphaFold DB', 'ColabFold', 'ESMFold']
    },
    {
      week: 13,
      phase: 'core1',
      semester: 1,
      format: 'Ortaq Nüvə (Qarışıq Komanda)',
      title: 'Filogenetik Analiz və Təkamül Ağacları',
      trekA: {
        title: 'Trek A Rolu — Növ Seçimi & Təkamül Şərhi',
        desc: 'Outgroup seçimi, bootstrap dəyərlərinin bioloji etibarlılığı və kladların təkamül baxımından izahı.'
      },
      trekB: {
        title: 'Trek B Rolu — Çoxlu Hizalama & Ağac Pipeline-ı',
        desc: 'Clustal Omega / MAFFT ilə MSA və IQ-TREE / MEGA ilə reproduktiv filogenetik ağacqurma axınının qurulması.'
      },
      tools: ['Clustal Omega', 'MEGA', 'FigTree']
    },
    {
      week: 14,
      phase: 'core1',
      semester: 1,
      format: 'Ortaq • Semestr Yoxlaması',
      title: 'I Semestr Yekun Qiymətləndirməsi, Bio-Quiz & Qış Məktəbi Hazırlığı',
      trekA: {
        title: 'Trek A — Bio-Quiz & Tədqiqat Sualı Müdafiəsi',
        desc: 'I semestr səriştə yoxlaması (0–100 bal), qarışıq komanda layihələrinin bioloji hipotez hesabatı.'
      },
      trekB: {
        title: 'Trek B — Bio-Quiz & GitHub Kod Audit Hesabatı',
        desc: 'I semestr səriştə yoxlaması (0–100 bal), komanda repozitoriyasının ilkin kod icmalı.'
      },
      tools: ['Bio-Quiz', 'GitHub', 'Rosalind.info (Qış Məktəbi)']
    },
    {
      week: 15,
      phase: 'core2',
      semester: 2,
      format: 'Ortaq Nüvə (II Semestr)',
      title: 'R Dili və RStudio Ekosisteminə Giriş',
      trekA: {
        title: 'Trek A Rolu — Bioloji Cədvəllər & Statistik Xülasə',
        desc: 'Eksperimental ölçmə cədvəllərinin təmizlənməsi, paylanma yoxlamaları və biostatistik nəticələrin şərhi.'
      },
      trekB: {
        title: 'Trek B Rolu — Python -> R Müqayisəli Tidyverse',
        desc: 'R-in Python/pandas ilə müqayisəli sintaksisi; dplyr/tidyr ilə təkrarlanan məlumat emalı funksiyaları.'
      },
      tools: ['RStudio', 'Tidyverse']
    },
    {
      week: 16,
      phase: 'core2',
      semester: 2,
      format: 'Ortaq Nüvə (II Semestr)',
      title: 'R Qrafikləri və ggplot2 ilə Elmi Nəşr Vizuallaşdırması',
      trekA: {
        title: 'Trek A Rolu — Elmi Fiqurun Mesajı & Dizaynı',
        desc: 'Məqalə keyfiyyətli qrafiklərdə ox, vahid, əhəmiyyətlilik (p-value) və bioloji mesajın düzgün formalaşdırılması.'
      },
      trekB: {
        title: 'Trek B Rolu — Grammar of Graphics Avtomatlaşdırması',
        desc: 'Çoxpanelli fiqur şablonlarının və avtomatik vektor (SVG/PDF) ixrac funksiyalarının yazılması.'
      },
      tools: ['R', 'ggplot2', 'patchwork']
    },
    {
      week: 17,
      phase: 'core2',
      semester: 2,
      format: 'Ortaq Nüvə (II Semestr)',
      title: 'Bioconductor və Genomik İnfrastruktur',
      trekA: {
        title: 'Trek A Rolu — Gen, Ekzon & Promotor Annotasiyaları',
        desc: 'Genomik koordinat sistemləri, transkript izoformları və tənzimləyici bölgələrin bioloji izahı.'
      },
      trekB: {
        title: 'Trek B Rolu — GenomicRanges & SummarizedExperiment',
        desc: 'Bioconductor S4 obyektləri, interval kəsişmələri və yüksək-performanslı genomik sorğular.'
      },
      tools: ['R Bioconductor', 'GRanges', 'CMSS Bioconductor Lab']
    },
    {
      week: 18,
      phase: 'core2',
      semester: 2,
      format: 'Ortaq Nüvə (II Semestr)',
      title: 'NGS Texnologiyaları, Keyfiyyət Nəzarəti & Variant Aşkarlanması (VCF)',
      trekA: {
        title: 'Trek A Rolu — Sekvensləmə Artefaktları & Mutasiya Şərhi',
        desc: 'Illumina/Nanopore texnologiyaları, adapter/keyfiyyət problemləri və SNP/Indel mutasiyalarının bioloji/klinik mənası.'
      },
      trekB: {
        title: 'Trek B Rolu — FastQC / Trimmomatic / BCFtools Avtomatlaşdırması',
        desc: 'FastQC, Trimmomatic, MultiQC və BCFtools/VCF mutasiya aşkarlanması addımlarının Bash/Python axınına salınması.'
      },
      tools: ['FastQC', 'Trimmomatic', 'MultiQC', 'BCFtools / VCF']
    },
    {
      week: 19,
      phase: 'core2',
      semester: 2,
      format: 'Ortaq Nüvə (II Semestr)',
      title: 'RNA-Seq: Oxunuşların Genoma Uyğunlaşdırılması (Mapping)',
      trekA: {
        title: 'Trek A Rolu — Eksperimental Dizayn & Replikatlar',
        desc: 'Bioloji vs texniki replikatlar, referans genom (GRCh38) seçimi və batch-effect risklərinin qiymətləndirilməsi.'
      },
      trekB: {
        title: 'Trek B Rolu — HISAT2 / STAR & Samtools Axını',
        desc: 'Splays-həssas hizalama (HISAT2/STAR), BAM indeksasiya (Samtools) və FeatureCounts sayım matrisi skripti.'
      },
      tools: ['HISAT2 / STAR', 'Samtools', 'FeatureCounts']
    },
    {
      week: 20,
      phase: 'core2',
      semester: 2,
      format: 'Ortaq Nüvə (II Semestr)',
      title: 'Diferensial Gen İfadəsi (DGE Analizi) & TCGA Kohortları',
      trekA: {
        title: 'Trek A Rolu — Əhəmiyyətli Genlər & Klinik Kontekst',
        desc: 'log2FoldChange, adjusted p-value (FDR) sərhədləri və TCGA xərçəng kohortlarında onkogen/supressor genlərin şərhi.'
      },
      trekB: {
        title: 'Trek B Rolu — DESeq2 / edgeR & TCGAbiolinks Kodu',
        desc: 'DESeq2 / edgeR normallaşdırma, dispersiya modeli və TCGA açıq ekspressiya matrislərinin avtomatik emalı.'
      },
      tools: ['DESeq2', 'edgeR', 'TCGA / TCGAbiolinks']
    },
    {
      week: 21,
      phase: 'core2',
      semester: 2,
      format: 'Ortaq Nüvə (II Semestr)',
      title: 'Qabaqcıl RNA-Seq Vizuallaşdırması (PCA, Volcano, Heatmap)',
      trekA: {
        title: 'Trek A Rolu — Volcano Plot & Klaster Oxunuşu',
        desc: 'Up/down-requlyasiya olunan gen qruplarının bioloji izahı və nümunə qruplaşmasının klinik əlaqəsi.'
      },
      trekB: {
        title: 'Trek B Rolu — EnhancedVolcano & pheatmap Pipeline',
        desc: 'PCA, Volcano plot və iyerarxik Clustered Heatmap qrafiklərinin təkrarlanan R/Python skriptlə hazırlanması.'
      },
      tools: ['EnhancedVolcano', 'pheatmap', 'PCA']
    },
    {
      week: 22,
      phase: 'core2',
      semester: 2,
      format: 'Ortaq Nüvə (II Semestr)',
      title: 'Funksional Zənginləşdirmə: GO, KEGG & PPI Şəbəkələri',
      trekA: {
        title: 'Trek A Rolu — Siqnal Yollarının Bioloji Şərhi',
        desc: 'Zənginləşən Gene Ontology (BP/MF/CC), KEGG siqnal yolları və STRING zülal-zülal qarşılıqlı təsir mərkəzlərinin şərhi.'
      },
      trekB: {
        title: 'Trek B Rolu — clusterProfiler & Şəbəkə Analizi',
        desc: 'ORA / GSEA testlərinin clusterProfiler ilə icrası və hub-genlərin qraf alqoritmləri ilə çıxarılması.'
      },
      tools: ['clusterProfiler', 'STRING-DB', 'KEGG']
    },
    {
      week: 23,
      phase: 'core2',
      semester: 2,
      format: 'Ortaq Nüvə • Elmi Müzakirə',
      title: 'Journal Club #2: Dəqiq Onkologiya & TCGA Multi-Omics',
      trekA: {
        title: 'Trek A Rolu — Klinik & Bioloji Təsirin Təqdimatı',
        desc: 'Xərçəng biomarker məqaləsinin patofizioloji və terapevtik əhəmiyyətinin müzakirəsi.'
      },
      trekB: {
        title: 'Trek B Rolu — Bioinformatik Pipeline & Validasiya',
        desc: 'Məqalədəki TCGA / multi-omics məlumat axınının, statistik validasiyasının və açıq kodunun təhlili.'
      },
      tools: ['TCGA', 'JCIM / Bioinformatics', 'Elmi Müzakirə']
    },
    {
      week: 24,
      phase: 'core2',
      semester: 2,
      format: 'Ortaq Nüvə + Keminformatika Körpüsü',
      title: 'Molekulyar Dokinq, Keminformatika & Dərman Dizaynı (SBDD)',
      trekA: {
        title: 'Trek A Rolu — Hədəf Zülal, Aktiv Mərkəz & ΔG Şərhi',
        desc: 'Hədəf zülal/liqand seçimi (EGFR/CDK2 — Astragalin), aktiv mərkəz qarşılıqlı təsirləri və bağlanma enerjisinin (ΔG) şərhi. Dərin kurs: 12 həftəlik Molecular Docking & SBDD (Leyla Budaqova, Bazar 21:00).'
      },
      trekB: {
        title: 'Trek B Rolu — Virtual Skrininq & RDKit Filtrləri',
        desc: '3-cü həftə keminformatika deskriptorları (Lipinski Ro5, TPSA, cLogP) ilə liqand kitabxanasının filtrasiyası və AutoDock Vina skript avtomatlaşdırması.'
      },
      tools: ['AutoDock Vina', 'RDKit', 'PyMOL', 'ChimeraX', 'CarboxMol']
    },
    {
      week: 25,
      phase: 'core2',
      semester: 2,
      format: 'Ortaq Nüvə (II Semestr)',
      title: 'Bioinformatikada Maşın Öyrənməsi (Biomedical ML)',
      trekA: {
        title: 'Trek A Rolu — Bioloji Xüsusiyyətlər (Features) & Şərh',
        desc: 'Biomarker/molekulyar xüsusiyyətlərin seçilməsi, data leakage riskinin qarşısının alınması və model nəticələrinin bioloji izahı.'
      },
      trekB: {
        title: 'Trek B Rolu — Random Forest, SVM & Çarpaz Yoxlama',
        desc: 'scikit-learn ilə təsnifat/reqressiya modellərinin qurulması, k-fold çarpaz yoxlama, ROC-AUC və feature importance qrafikləri.'
      },
      tools: ['Python scikit-learn', 'SHAP', 'Google Colab']
    },
    {
      week: 26,
      phase: 'hackathon',
      semester: 2,
      format: 'Qarışıq Komandalar (Pod)',
      title: 'İlk CMSS Elmi Hakatonu: Start, Komanda Qurulması & Hipotez',
      trekA: {
        title: 'Trek A Rolu — Elmi Hipotez & Bioloji Sual',
        desc: 'Hər qarışıq pod-da (3–4 Trek A + 1 Trek B) tədqiqat sualının, hədəf datasetin və bioloji qiymətləndirmə meyarlarının qoyulması.'
      },
      trekB: {
        title: 'Trek B Rolu — GitHub Repo, Data Təmizləmə & Arxitektura',
        desc: 'Ortaq GitHub repozitoriyasının, reproduktiv notebook/pipeline strukturunun və iş bölgüsünün qurulması.'
      },
      tools: ['GitHub Classroom', 'Kaggle', 'BioMeet Pro']
    },
    {
      week: 27,
      phase: 'hackathon',
      semester: 2,
      format: 'Qarışıq Komandalar • Mentorluq',
      title: 'Hakaton: Aktiv Mentorluq, Kod Audit & Poster Hazırlığı',
      trekA: {
        title: 'Trek A Rolu — Nəticələrin Bioloji Şərhi & Poster Mətni',
        desc: 'Alınmış nəticələrin ədəbiyyatla müqayisəsi, elmi posterin giriş/nəticə/müzakirə hissələrinin hazırlanması.'
      },
      trekB: {
        title: 'Trek B Rolu — Təkrarlana Bilən (Reproducible) Kod Təhvili',
        desc: 'Analiz skriptlərinin sənədləşdirilməsi, requirements/README təhvili və mentorlarla kod yoxlanışı.'
      },
      tools: ['GitHub', 'Mentor Saatları', 'CarboxMol Studio']
    },
    {
      week: 28,
      phase: 'hackathon',
      semester: 2,
      format: 'Yekun Sərgi & Sertifikat Müdafiəsi',
      title: 'İllik Elmi Sərgi, Poster Müdafiəsi & CMSS Sertifikat Mərasimi',
      trekA: {
        title: 'Trek A Rolu — Bioloji Nəticələr & Elmi Müzakirə Müdafiəsi',
        desc: 'Akademik münsiflər (müəllimlər + qonaq alimlər) qarşısında elmi tapıntıların və məqalə potensialının təqdimatı.'
      },
      trekB: {
        title: 'Trek B Rolu — Metodologiya, Alqoritm & Canlı Demo',
        desc: 'Komandanın hesablama axınının, statistik validasiyasının və açıq mənbə alətinin təqdimatı.'
      },
      tools: ['WCU Auditoriya', 'BioMeet Pro', 'Rəsmi CMSS Sertifikatı']
    }
  ];

  /** Default Monthly Journal Club Calendar (satisfies SK-08 KPI: ≥1 Journal Club / month) */
  const DEFAULT_JOURNAL_CLUBS = [
    {
      id: 'jc-2026-12',
      month: 'Dekabr 2026',
      date: '2026-12-26',
      time: '19:30',
      journal: 'Bioinformatics / Nature Methods',
      title: 'AlphaFold3 & Struktur Proqnozlaşdırmada Liqand-Zülal Qarşılıqlı Təsirləri',
      paperUrl: 'https://www.nature.com/articles/s41586-024-07487-w',
      trekAPresenter: 'Elm Koordinatoru & Biologiya Qrupu',
      trekBPresenter: 'İT / Hesablama Qrupu',
      status: 'Planlaşdırılıb',
      roomId: 'journal-club'
    },
    {
      id: 'jc-2027-01',
      month: 'Yanvar 2027',
      date: '2027-01-30',
      time: '19:30',
      journal: 'Journal of Chemical Information and Modeling (JCIM)',
      title: 'Struktur Əsaslı Dərman Dizaynında Virtual Skrininq və Lipinski / ADMET Filtrləri',
      paperUrl: 'https://pubs.acs.org/journal/jcisd8',
      trekAPresenter: 'Trek A (Biologiya / Kimya)',
      trekBPresenter: 'Trek B (Keminformatika / RDKit)',
      status: 'Planlaşdırılıb',
      roomId: 'journal-club'
    },
    {
      id: 'jc-2027-02',
      month: 'Fevral 2027',
      date: '2027-02-27',
      time: '19:30',
      journal: 'Nature Biotechnology',
      title: 'CRISPR-Cas9 Guide RNA Dizaynı və Off-Target Proqnoz Alqoritmləri',
      paperUrl: 'https://www.nature.com/nbt/',
      trekAPresenter: 'Trek A (Eksperimental Dizayn)',
      trekBPresenter: 'Trek B (Alqoritmik Skorinq)',
      status: 'Planlaşdırılıb',
      roomId: 'journal-club'
    },
    {
      id: 'jc-2027-03',
      month: 'Mart 2027',
      date: '2027-03-27',
      time: '19:30',
      journal: 'Acta Crystallographica D / Nature Structural & Molecular Biology',
      title: 'Yüksək Ayırdetməli Zülal Kristallarında Anomal Protonasiya və Qısa Hidrogen Rabitələri (LBHB)',
      paperUrl: 'https://project-carbox.github.io/',
      trekAPresenter: 'Trek A (Struktur-Funksiya)',
      trekBPresenter: 'Trek B (Carbox / CarboxMol Analizi)',
      status: 'Planlaşdırılıb',
      roomId: 'journal-club'
    },
    {
      id: 'jc-2027-04',
      month: 'Aprel 2027',
      date: '2027-04-24',
      time: '19:30',
      journal: 'Genome Biology / Bioinformatics',
      title: 'TCGA Dəqiq Onkologiya Kohortlarında RNA-Seq və Biomarker Kəşfi',
      paperUrl: 'https://www.cancer.gov/ccg/research/genome-sequencing/tcga',
      trekAPresenter: 'Trek A (Klinik & Bioloji Şərh)',
      trekBPresenter: 'Trek B (DESeq2 & ML Pipeline)',
      status: 'Planlaşdırılıb',
      roomId: 'journal-club'
    }
  ];

  class TwoTrackCurriculumEngine {
    constructor() {
      this.activeView = 'all'; // 'all' | 'bridge' | 'trek_a' | 'trek_b' | 'core' | 'journal_club'
      this._initialized = false;
    }

    getJournalClubSessions() {
      const data = typeof global.getClubData === 'function' ? global.getClubData() : {};
      const custom = Array.isArray(data.journalClubSessions) ? data.journalClubSessions : [];
      const merged = [...custom];
      DEFAULT_JOURNAL_CLUBS.forEach((def) => {
        if (!merged.some((x) => x && x.id === def.id)) {
          merged.push(def);
        }
      });
      return merged.sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')));
    }

    setView(view) {
      this.activeView = view || 'all';
      this.render();
    }

    init() {
      this._initialized = true;
      this.render();
    }

    render() {
      const container = document.getElementById('curriculumContainer');
      if (!container) return;

      const tabs = [
        { id: 'all', label: 'Bütün 28 Həftə', icon: 'fa-layer-group', count: '28' },
        { id: 'bridge', label: 'Paralel Körpü (Həftə 2–6)', icon: 'fa-code-branch', count: '5' },
        { id: 'trek_a', label: 'Trek A • Sahə Əsasları', icon: 'fa-dna', count: 'Bio/Kimya' },
        { id: 'trek_b', label: 'Trek B • Hesablama Əsasları', icon: 'fa-terminal', count: 'İT/CS' },
        { id: 'core', label: 'Ortaq Nüvə & Hakaton (7–28)', icon: 'fa-people-group', count: '22' },
        { id: 'journal_club', label: 'Aylıq Journal Club', icon: 'fa-book-open-reader', count: String(this.getJournalClubSessions().length) }
      ];

      const tabsHtml = `
        <div class="glass-panel p-5 sm:p-6 rounded-3xl border border-teal-500/40 bg-gradient-to-br from-slate-900/95 via-teal-950/25 to-slate-900/95 space-y-5 shadow-xl">
          <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-800">
            <div class="space-y-1">
              <div class="flex items-center gap-2 flex-wrap">
                <span class="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                   Redaksiya 3.0 • İki-Trekli Model (ISCB v3.0 Uyğun)
                </span>
                <span class="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-cyan-500/15 text-cyan-300 border border-cyan-500/35">
                  Körpü (2–6) + Ortaq Nüvə (7–28)
                </span>
              </div>
              <h3 class="text-lg sm:text-2xl font-extrabold text-white">
                İki-Trekli Tədris Proqramı: Sahə Əsasları (Trek A) & Hesablama Əsasları (Trek B)
              </h3>
              <p class="text-xs text-slate-300 max-w-3xl leading-relaxed">
                Treklər «güclü/zəif» bölgüsü deyil — fərqli başlanğıc profili modelidir. 2–6-cı həftələrdə hər qrup öz çatışmayan təməlini BioMeet Pro-nun paralel zallarında (+ WCU əyani laboratoriya dəstəyi ilə) tamamlayır, 7-ci həftədən isə qarışıq komandalarda (3–4 Trek A + 1 Trek B) birləşir.
              </p>
            </div>
            <div class="flex items-center gap-2 flex-wrap shrink-0">
              <button onclick="navigateTo('members-portal')"
                class="px-4 py-2.5 rounded-xl bg-gradient-to-r from-teal-500 to-cyan-500 hover:from-teal-400 hover:to-cyan-400 text-slate-950 font-extrabold text-xs flex items-center gap-2 shadow-lg transition">
                <i class="fa-solid fa-compass"></i> Trek Diaqnostik Testini Keç
              </button>
              <button onclick="navigateTo('biomeet')"
                class="px-3.5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-teal-300 border border-teal-500/40 font-bold text-xs flex items-center gap-1.5 transition">
                <i class="fa-solid fa-video"></i> Paralel BioMeet Zalları
              </button>
            </div>
          </div>

          <!-- Two Track Summary Cards -->
          <div class="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div class="p-4 rounded-2xl bg-emerald-950/25 border border-emerald-500/35 space-y-2">
              <div class="flex items-center justify-between gap-2">
                <span class="font-extrabold text-emerald-300 flex items-center gap-2 text-sm">
                  <i class="fa-solid fa-dna"></i> TREK A — Sahə Əsasları
                </span>
                <span class="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-200 border border-emerald-500/40 text-[10px] font-bold">Biologiya / Kimya / Müəllimlər</span>
              </div>
              <p class="text-slate-300 leading-relaxed">
                <strong>Həftə 2–6 təməli:</strong> Linux/Bash, Python 3, Biopython (Bio.Seq / Bio.SeqIO), NCBI/Ensembl/UniProt bazaları.
              </p>
              <p class="text-emerald-200/90 text-[11px]">
                <strong>Ortaq mərhələ rolu:</strong> Bioloji sualın qoyulması, eksperimental dizayn və nəticələrin elmi şərhi.
              </p>
            </div>

            <div class="p-4 rounded-2xl bg-cyan-950/25 border border-cyan-500/35 space-y-2">
              <div class="flex items-center justify-between gap-2">
                <span class="font-extrabold text-cyan-300 flex items-center gap-2 text-sm">
                  <i class="fa-solid fa-terminal"></i> TREK B — Hesablama Əsasları
                </span>
                <span class="px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-200 border border-cyan-500/40 text-[10px] font-bold">İT / Kompüter Elmləri</span>
              </div>
              <p class="text-slate-300 leading-relaxed">
                <strong>Həftə 2–6 təməli:</strong> Molekulyar biologiya,  Kimya & Keminformatika (RDKit/SMILES),  Sürətləndirilmiş Biopython,  Struktur biologiyası (PDB).
              </p>
              <p class="text-cyan-200/90 text-[11px]">
                <strong>Ortaq mərhələ rolu:</strong> Alqoritm, reproduktiv pipeline, avtomatlaşdırma və ML/dokinq skriptləri.
              </p>
            </div>
          </div>

          <!-- Interactive Filter Tabs -->
          <div class="flex items-center gap-2 flex-wrap pt-1" role="tablist" aria-label="Sillabus trek filtrləri">
            ${tabs.map((t) => {
              const active = this.activeView === t.id;
              return `
                <button type="button" role="tab" aria-selected="${active}"
                  onclick="TwoTrackCurriculumEngine.setView('${t.id}')"
                  class="px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition cursor-pointer ${
                    active
                      ? 'bg-gradient-to-r from-teal-500 to-cyan-500 text-slate-950 shadow-md shadow-teal-500/20'
                      : 'bg-slate-950/80 text-slate-300 border border-slate-800 hover:border-teal-500/40 hover:text-white'
                  }">
                  <i class="fa-solid ${t.icon}"></i>
                  <span>${esc(t.label)}</span>
                  <span class="px-1.5 py-0.5 rounded-md text-[10px] font-mono ${active ? 'bg-slate-950/20 text-slate-950' : 'bg-slate-800 text-slate-400'}">${esc(t.count)}</span>
                </button>
              `;
            }).join('')}
          </div>
        </div>
      `;

      let bodyHtml = '';
      if (this.activeView === 'journal_club') {
        bodyHtml = this._renderJournalClubView();
      } else {
        bodyHtml = this._renderWeeksView();
      }

      const winterAndCertHtml = `
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-5 text-xs">
          <div class="glass-panel p-5 rounded-3xl border border-indigo-500/35 bg-gradient-to-br from-indigo-950/30 to-slate-950/90 space-y-2.5">
            <div class="flex items-center gap-2 text-indigo-300 font-extrabold text-sm">
              <i class="fa-solid fa-snowflake"></i> Qış İntensiv Məktəbi (Yanvarın Son Həftəsi • 3 Gün × 3 Saat)
            </div>
            <p class="text-slate-300 leading-relaxed">
              Hər iki trekin ortaq intensiv düşərgəsi: qarışıq komandalarda <strong>Rosalind.info</strong> bioinformatika alqoritm məsələlərinin həlli, <strong>Git / GitHub budaq (branch & PR)</strong> axını və WCU laboratoriyasında əyani kodlaşdırma sessiyası.
            </p>
            <div class="flex items-center gap-2 flex-wrap pt-1 text-[11px]">
              <span class="px-2.5 py-1 rounded-lg bg-indigo-500/15 text-indigo-200 border border-indigo-500/30 font-semibold">Rosalind.info</span>
              <span class="px-2.5 py-1 rounded-lg bg-indigo-500/15 text-indigo-200 border border-indigo-500/30 font-semibold">Git & Pull Request</span>
              <span class="px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-200 border border-amber-500/30 font-semibold">Paralel Kurs: 12 Həftəlik Molecular Docking (Bazar 21:00)</span>
            </div>
          </div>

          <div class="glass-panel p-5 rounded-3xl border border-amber-500/35 bg-gradient-to-br from-amber-950/20 to-slate-950/90 space-y-2.5">
            <div class="flex items-center gap-2 text-amber-300 font-extrabold text-sm">
              <i class="fa-solid fa-award"></i> Vahid CMSS Sertifikat Meyarı (Hər İki Trek Üçün Eyni)
            </div>
            <ul class="space-y-1.5 text-slate-300 leading-relaxed">
              <li><i class="fa-solid fa-check text-emerald-400 mr-1.5"></i> <strong>Davamiyyət:</strong> Canlı BioMeet / WCU sessiyalarında ≥ 65–70% iştirak.</li>
              <li><i class="fa-solid fa-check text-emerald-400 mr-1.5"></i> <strong>Fərdi Qiymətləndirmə (0–100 bal):</strong> Tələbə Kabinetində fərdi tapşırıqların ≥ 75% təhvili (cüt işi fərdi balı əvəz etmir).</li>
              <li><i class="fa-solid fa-check text-emerald-400 mr-1.5"></i> <strong>Layihə & Poster Müdafiəsi:</strong> 26–28-ci həftələrdə qarışıq komanda (3–4 Trek A + 1 Trek B) layihəsinin müdafiəsi.</li>
            </ul>
          </div>
        </div>
      `;

      container.innerHTML = tabsHtml + bodyHtml + winterAndCertHtml;
    }

    _renderWeeksView() {
      let list = TWO_TRACK_WEEKS;
      if (this.activeView === 'bridge') {
        list = TWO_TRACK_WEEKS.filter((w) => w.phase === 'bridge');
      } else if (this.activeView === 'core') {
        list = TWO_TRACK_WEEKS.filter((w) => w.phase === 'core1' || w.phase === 'core2' || w.phase === 'hackathon');
      }

      const showOnlyA = this.activeView === 'trek_a';
      const showOnlyB = this.activeView === 'trek_b';

      const groups = [
        { key: 'opening', title: 'Açılış və Diaqnostik Yerləşdirmə (Həftə 1)', badge: 'Ortaq Start', border: 'border-teal-500/35' },
        { key: 'bridge', title: 'Təməl Körpü Mərhələsi (Həftə 2–6) — Paralel Zallar: Trek A / Trek B', badge: '5 Həftə Paralel • 4 Yeni  Modul', border: 'border-amber-500/40' },
        { key: 'core1', title: 'I Semestr Ortaq Nüvə (Həftə 7–14) — Qarışıq Komandalar', badge: 'Alignment • Struktur • AlphaFold/ESMFold', border: 'border-cyan-500/35' },
        { key: 'core2', title: 'II Semestr Tətbiqi Omics & Dərman Dizaynı (Həftə 15–25)', badge: 'R/Bioconductor • NGS/VCF • TCGA • Docking • ML', border: 'border-emerald-500/35' },
        { key: 'hackathon', title: 'İlk CMSS Elmi Hakatonu & İllik Sərgi (Həftə 26–28)', badge: 'Qarışıq Pod-lar & Müdafiə', border: 'border-purple-500/35' }
      ];

      return groups.map((g) => {
        const items = list.filter((w) => w.phase === g.key);
        if (items.length === 0) return '';
        return `
          <div class="bg-slate-900/65 border ${g.border} rounded-3xl p-5 sm:p-7 space-y-5">
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-800">
              <div>
                <span class="text-[10px] font-extrabold uppercase tracking-wider text-teal-300 bg-teal-950/70 px-3 py-1 rounded-full border border-teal-700/50">
                  ${esc(g.badge)}
                </span>
                <h3 class="text-lg sm:text-xl font-extrabold text-white mt-2">${esc(g.title)}</h3>
              </div>
              <span class="text-xs text-slate-400 font-mono">${items.length} həftə</span>
            </div>

            <div class="grid grid-cols-1 gap-4">
              ${items.map((w) => {
                const isBridge = w.phase === 'bridge';
                const gridCols = (showOnlyA || showOnlyB) ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-2';
                return `
                  <article class="p-4 sm:p-5 rounded-2xl bg-slate-950/85 border border-slate-800 hover:border-teal-500/45 transition space-y-3.5">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                      <div class="flex items-center gap-2.5 flex-wrap">
                        <span class="px-2.5 py-1 rounded-lg bg-teal-500/20 text-teal-300 border border-teal-500/40 font-mono font-extrabold text-xs">
                          Həftə ${String(w.week).padStart(2, '0')}
                        </span>
                        <h4 class="text-sm sm:text-base font-extrabold text-white">${esc(w.title)}</h4>
                      </div>
                      <span class="px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                        isBridge
                          ? 'bg-amber-500/15 text-amber-300 border border-amber-500/35'
                          : 'bg-slate-800 text-slate-300 border border-slate-700'
                      }">
                        ${esc(w.format)}
                      </span>
                    </div>

                    <div class="grid ${gridCols} gap-3 text-xs">
                      ${!showOnlyB ? `
                        <div class="p-3.5 rounded-xl bg-emerald-950/20 border border-emerald-500/25 space-y-1.5">
                          <div class="flex items-center justify-between gap-2 flex-wrap">
                            <span class="font-extrabold text-emerald-300 flex items-center gap-1.5">
                              <i class="fa-solid fa-dna text-[11px]"></i> ${esc(w.trekA.title)}
                            </span>
                            ${w.trekA.isNew ? '<span class="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40 text-[9px] font-extrabold"> YENİ MODUL</span>' : ''}
                          </div>
                          <p class="text-slate-300 leading-relaxed">${esc(w.trekA.desc)}</p>
                          ${w.trekA.practice ? `<p class="text-[11px] text-emerald-200/85 pt-1 border-t border-emerald-500/15"><strong>Praktika:</strong> ${esc(w.trekA.practice)}</p>` : ''}
                        </div>
                      ` : ''}

                      ${!showOnlyA ? `
                        <div class="p-3.5 rounded-xl bg-cyan-950/20 border border-cyan-500/25 space-y-1.5">
                          <div class="flex items-center justify-between gap-2 flex-wrap">
                            <span class="font-extrabold text-cyan-300 flex items-center gap-1.5">
                              <i class="fa-solid fa-terminal text-[11px]"></i> ${esc(w.trekB.title)}
                            </span>
                            ${w.trekB.isNew ? '<span class="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40 text-[9px] font-extrabold"> YENİ MODUL</span>' : ''}
                          </div>
                          <p class="text-slate-300 leading-relaxed">${esc(w.trekB.desc)}</p>
                          ${w.trekB.practice ? `<p class="text-[11px] text-cyan-200/85 pt-1 border-t border-cyan-500/15"><strong>Praktika:</strong> ${esc(w.trekB.practice)}</p>` : ''}
                        </div>
                      ` : ''}
                    </div>

                    <div class="flex items-center justify-between flex-wrap gap-2 pt-2 border-t border-slate-900">
                      <div class="flex items-center gap-1.5 flex-wrap">
                        <span class="text-[10px] text-slate-500 uppercase font-bold mr-1">Alətlər:</span>
                        ${(w.tools || []).map((tl) => `<span class="px-2 py-0.5 rounded-md bg-slate-900 border border-slate-800 text-[10px] font-mono text-slate-300">${esc(tl)}</span>`).join('')}
                      </div>
                      ${w.week === 3 || w.week === 24 ? `
                        <button type="button" onclick="navigateTo('biotools')"
                          class="text-[11px] font-bold text-amber-300 hover:text-amber-200 flex items-center gap-1 transition">
                          <i class="fa-solid fa-flask"></i> SMILES / Keminformatika Alətini Aç ->
                        </button>
                      ` : ''}
                    </div>
                  </article>
                `;
              }).join('')}
            </div>
          </div>
        `;
      }).join('');
    }

    _renderJournalClubView() {
      const sessions = this.getJournalClubSessions();
      return `
        <div class="glass-panel p-6 sm:p-8 rounded-3xl border border-purple-500/40 bg-gradient-to-br from-purple-950/25 via-slate-950/90 to-slate-950/90 space-y-5">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-800">
            <div>
              <span class="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-purple-500/20 text-purple-200 border border-purple-500/40">
                CMSS-2026/SK-08 KPI • Ayda ən azı 1 Elmi Müzakirə
              </span>
              <h3 class="text-lg sm:text-2xl font-extrabold text-white mt-1.5">Aylıq CMSS Journal Club Təqvimi və Arxivi</h3>
              <p class="text-xs text-slate-300 mt-1">
                Hər ayın son həftəsində Nature, Bioinformatics, JCIM və Acta Cryst. jurnallarından 1 seçilmiş məqalə iki təqdimatçı ilə (1 Trek A bioloji şərh + 1 Trek B hesablama metodu) BioMeet Pro-nun Journal Club otağında müzakirə olunur.
              </p>
            </div>
            <button type="button" onclick="navigateTo('biomeet')"
              class="px-4 py-2.5 rounded-xl bg-purple-600/30 hover:bg-purple-600/45 text-purple-200 border border-purple-400/40 text-xs font-bold flex items-center gap-2 shrink-0 transition">
              <i class="fa-solid fa-video"></i> Journal Club Otağına Keç
            </button>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            ${sessions.map((s) => `
              <article class="p-4 rounded-2xl bg-slate-950/85 border border-purple-500/25 hover:border-purple-400/50 transition flex flex-col justify-between space-y-3">
                <div class="space-y-2">
                  <div class="flex items-center justify-between gap-2 flex-wrap">
                    <span class="px-2.5 py-0.5 rounded-full bg-purple-500/20 text-purple-200 border border-purple-500/35 text-[10px] font-extrabold">
                      ${esc(s.month || s.date)}
                    </span>
                    <span class="text-[11px] font-mono text-amber-300">${esc(s.date)} ${s.time ? '• ' + esc(s.time) : ''}</span>
                  </div>
                  <div class="text-[10px] font-bold uppercase tracking-wider text-cyan-400">${esc(s.journal || 'Elmi Jurnal')}</div>
                  <h4 class="text-sm font-extrabold text-white leading-snug">${esc(s.title)}</h4>
                  <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 text-[11px]">
                    <div class="p-2 rounded-lg bg-emerald-950/30 border border-emerald-500/20 text-emerald-200">
                      <span class="text-[9px] uppercase font-bold text-emerald-400 block">Trek A (Bioloji Şərh)</span>
                      ${esc(s.trekAPresenter || 'Təyin edilir')}
                    </div>
                    <div class="p-2 rounded-lg bg-cyan-950/30 border border-cyan-500/20 text-cyan-200">
                      <span class="text-[9px] uppercase font-bold text-cyan-400 block">Trek B (Hesablama Metodu)</span>
                      ${esc(s.trekBPresenter || 'Təyin edilir')}
                    </div>
                  </div>
                </div>
                <div class="flex items-center justify-between gap-2 pt-2 border-t border-slate-900">
                  <span class="px-2 py-0.5 rounded-md text-[10px] font-bold ${
                    s.status === 'Keçirilib'
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/35'
                      : 'bg-amber-500/15 text-amber-300 border border-amber-500/35'
                  }">${esc(s.status || 'Planlaşdırılıb')}</span>
                  ${s.paperUrl ? `
                    <a href="${esc(s.paperUrl)}" target="_blank" rel="noopener noreferrer"
                      class="text-purple-300 hover:text-purple-200 font-bold text-[11px] flex items-center gap-1">
                      Məqaləyə Bax <i class="fa-solid fa-arrow-up-right-from-square text-[10px]"></i>
                    </a>
                  ` : ''}
                </div>
              </article>
            `).join('')}
          </div>
        </div>
      `;
    }
  }

  const engine = new TwoTrackCurriculumEngine();
  global.TwoTrackCurriculumEngine = engine;
  global.CMSS_TWO_TRACK_WEEKS = TWO_TRACK_WEEKS;
  global.CMSS_DEFAULT_JOURNAL_CLUBS = DEFAULT_JOURNAL_CLUBS;
})(typeof window !== 'undefined' ? window : globalThis);
