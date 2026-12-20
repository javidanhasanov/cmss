/**
 * CarboxMol Scientific Society (CMSS) — High-Performance BioSequenceAnalyzer Engine
 * Modular OOP architecture (GeneticCodeTable + BioSequenceAnalyzer) implementing
 * single-pass O(N) ASCII lookup processing for DNA/RNA/Protein analysis.
 */
(function (global) {
  'use strict';

  class GeneticCodeTable {
    static CODONS = Object.freeze({
      ATA: 'I', ATC: 'I', ATT: 'I', ATG: 'M',
      ACA: 'T', ACC: 'T', ACG: 'T', ACT: 'T',
      AAC: 'N', AAT: 'N', AAA: 'K', AAG: 'K',
      AGC: 'S', AGT: 'S', AGA: 'R', AGG: 'R',
      CTA: 'L', CTC: 'L', CTG: 'L', CTT: 'L',
      CCA: 'P', CCC: 'P', CCG: 'P', CCT: 'P',
      CAC: 'H', CAT: 'H', CAA: 'Q', CAG: 'Q',
      CGA: 'R', CGC: 'R', CGG: 'R', CGT: 'R',
      GTA: 'V', GTC: 'V', GTG: 'V', GTT: 'V',
      GCA: 'A', GCC: 'A', GCG: 'A', GCT: 'A',
      GAC: 'D', GAT: 'D', GAA: 'E', GAG: 'E',
      GGA: 'G', GGC: 'G', GGG: 'G', GGT: 'G',
      TCA: 'S', TCC: 'S', TCG: 'S', TCT: 'S',
      TTC: 'F', TTT: 'F', TTA: 'L', TTG: 'L',
      TAC: 'Y', TAT: 'Y', TAA: '*', TAG: '*',
      TGC: 'C', TGT: 'C', TGA: '*', TGG: 'W'
    });

    static AMINO_ACID_NAMES = Object.freeze({
      A: 'Ala (Alanin)', R: 'Arg (Arginin)', N: 'Asn (Asparagin)', D: 'Asp (Aspartat)',
      C: 'Cys (Sistein)', Q: 'Gln (Qlutamin)', E: 'Glu (Qlutamat)', G: 'Gly (Qlisin)',
      H: 'His (Histidin)', I: 'Ile (İzoleysin)', L: 'Leu (Leysin)', K: 'Lys (Lizin)',
      M: 'Met (Metionin - Start)', F: 'Phe (Fenilalanin)', P: 'Pro (Prolin)', S: 'Ser (Serin)',
      T: 'Thr (Treonin)', W: 'Trp (Triptofan)', Y: 'Tyr (Tirozin)', V: 'Val (Valin)',
      '*': 'STOP (Sonlanma)'
    });

    static SAMPLES = Object.freeze({
      insulin: {
        name: 'İnsan İnsulin Geni (INS Fragment)',
        sequence: `>Homo_sapiens_insulin_CDS
ATGGCCCTGTGGATGCGCCTCCTGCCCCTGCTGGCGCTGCTGGCCCTCTGGGGACCTGACCCAGCCGCAGCC
TTTGTGAACCAACACCTGTGCGGCTCACACCTGGTGGAAGCTCTCTACCTAGTGTGCGGGGAACGAGGCTTC
TTCTACACACCCAAGACCCGCCGGGAGGCAGAGGACCTGCAGGTGGGGCAGGTGGAGCTGGGCG`
      },
      sarscov2: {
        name: 'SARS-CoV-2 Spike Proteini (RBD Bağlanma Domeni Fraqmenti)',
        sequence: `>SARS-CoV-2_Spike_RBD_Fragment
AATATTACAAACTTGTGTCCTTTTGGAGAGGTTTTTAATGCTACTACATTCGCATCTGTT
TATGCATGGAATAGAAAAAGAATTAGTAACTGTGTAGCTGACTATTCCGTTCTTTATAAT
TCTGCATCATTTAGCACTTTTAAATGTTATGGAGTGTCTCCTACTAAATTAAATGATCTC`
      },
      hbb_normal: {
        name: 'İnsan HBB Geni (Normal Beta-Globin)',
        sequence: `>Human_HBB_Normal_BetaGlobin_Exon1
ATGGTGCATCTGACTCCTGAGGAGAAGTCTGCCGTTACTGCCCTGTGGGGCAAGGTGAAC
GTGGATGAAGTTGGTGGTGAGGCCCTGGGCAGGCTGCTGGTGGTCTACCCTTGGACCCAG
AGGTTCTTTGAGTCCTTTGGGGATCTGTCCACTCCTGATGCTGTTATGGGCAACCCTAAG`
      },
      hbb_sickle: {
        name: 'Oraqvari Hüceyrə Anemiyası Mutasiyası (HbS: GAG -> GTG)',
        sequence: `>Human_HBB_SickleCell_Mutation_HbS
ATGGTGCATCTGACTCCTGTGGAGAAGTCTGCCGTTACTGCCCTGTGGGGCAAGGTGAAC
GTGGATGAAGTTGGTGGTGAGGCCCTGGGCAGGCTGCTGGTGGTCTACCCTTGGACCCAG
AGGTTCTTTGAGTCCTTTGGGGATCTGTCCACTCCTGATGCTGTTATGGGCAACCCTAAG`
      }
    });

    static translateCodon(codon) {
      return this.CODONS[codon] || '?';
    }

    static getAminoAcidName(code) {
      return this.AMINO_ACID_NAMES[code] || 'Bilinməyən';
    }
  }

  // O(1) ASCII Complement Lookup Table (A=65, C=67, G=71, N=78, T=84, U=85)
  const COMP_CHAR_TABLE = new Array(128).fill('N');
  COMP_CHAR_TABLE[65] = 'T'; // A -> T
  COMP_CHAR_TABLE[84] = 'A'; // T -> A
  COMP_CHAR_TABLE[71] = 'C'; // G -> C
  COMP_CHAR_TABLE[67] = 'G'; // C -> G
  COMP_CHAR_TABLE[85] = 'A'; // U -> A
  COMP_CHAR_TABLE[78] = 'N'; // N -> N

  class BioSequenceAnalyzer {
    /**
     * Strip FASTA headers/comments and non-letter characters in O(N).
     * @param {string} rawText
     * @returns {string}
     */
    static cleanSequence(rawText) {
      if (!rawText) return '';
      const lines = String(rawText).split(/\r?\n/);
      const parts = [];
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i].trim();
        if (line.length > 0 && line.charCodeAt(0) !== 62 && line.charCodeAt(0) !== 59) {
          parts.push(line);
        }
      }
      return parts.join('').replace(/[^A-Za-z]/g, '').toUpperCase();
    }

    /**
     * Single-pass O(N) DNA analysis computing composition, MW, Tm,
     * complement, reverse complement, mRNA, and Frame-1 translation.
     * @param {string} rawDna
     */
    static analyze(rawDna) {
      const dna = this.cleanSequence(rawDna);
      const length = dna.length;
      if (length === 0) return null;

      let countA = 0, countT = 0, countG = 0, countC = 0, countOthers = 0;
      const compArr = new Array(length);
      const revCompArr = new Array(length);
      const mrnaArr = new Array(length);

      // Single O(N) pass over ASCII char codes
      for (let i = 0; i < length; i++) {
        const code = dna.charCodeAt(i);
        const ch = dna[i];
        let comp = 'N';

        if (code === 65) { // A
          countA++;
          comp = 'T';
          mrnaArr[i] = 'A';
        } else if (code === 84) { // T
          countT++;
          comp = 'A';
          mrnaArr[i] = 'U';
        } else if (code === 71) { // G
          countG++;
          comp = 'C';
          mrnaArr[i] = 'G';
        } else if (code === 67) { // C
          countC++;
          comp = 'G';
          mrnaArr[i] = 'C';
        } else {
          countOthers++;
          comp = code < 128 ? COMP_CHAR_TABLE[code] : 'N';
          mrnaArr[i] = ch;
        }

        compArr[i] = comp;
        revCompArr[length - 1 - i] = comp;
      }

      const gcCount = countG + countC;
      const atCount = countA + countT;
      const gcPercent = Number(((gcCount / length) * 100).toFixed(2));
      const atPercent = Number(((atCount / length) * 100).toFixed(2));

      // ssDNA molecular weight (g/mol)
      const mw = Number((
        (countA * 313.21) +
        (countT * 304.20) +
        (countC * 289.18) +
        (countG * 329.21) - 61.96
      ).toFixed(2));

      // Approximate Melting Temperature (Wallace rule <14bp, Salt-adjusted >=14bp)
      const meltingTempC = length < 14
        ? Number(((atCount * 2) + (gcCount * 4)).toFixed(1))
        : Number((64.9 + (41 * (gcCount - 16.4)) / length).toFixed(1));

      // Frame 1 Translation in O(N/3)
      const codonCount = Math.floor(length / 3);
      const proteinChars = new Array(codonCount);
      const codons = new Array(codonCount);
      for (let c = 0, i = 0; c < codonCount; c++, i += 3) {
        const codon = dna.slice(i, i + 3);
        const aa = GeneticCodeTable.translateCodon(codon);
        proteinChars[c] = aa;
        codons[c] = {
          codon,
          aminoAcid: aa,
          fullName: GeneticCodeTable.getAminoAcidName(aa)
        };
      }

      return {
        cleanDna: dna,
        length,
        counts: { A: countA, T: countT, G: countG, C: countC, others: countOthers },
        gcPercent,
        atPercent,
        molecularWeight: mw,
        meltingTempC,
        complementary: compArr.join(''),
        reverseComplementary: revCompArr.join(''),
        mrna: mrnaArr.join(''),
        protein: proteinChars.join(''),
        codons
      };
    }
  }

  // Backward-compatible global & Node exports
  global.GENETIC_CODE = GeneticCodeTable.CODONS;
  global.AMINO_ACID_NAMES = GeneticCodeTable.AMINO_ACID_NAMES;
  global.SAMPLE_SEQUENCES = GeneticCodeTable.SAMPLES;
  global.GeneticCodeTable = GeneticCodeTable;
  global.BioSequenceAnalyzer = BioSequenceAnalyzer;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { GeneticCodeTable, BioSequenceAnalyzer, SAMPLE_SEQUENCES: GeneticCodeTable.SAMPLES };
  }
})(typeof window !== 'undefined' ? window : globalThis);
