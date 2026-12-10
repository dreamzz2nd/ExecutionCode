import type { ChallengeLessonSpec, CurriculumQuestion } from './curriculum';

export interface DailyQuestReward {
  energy?: number;
  hearts?: number;
  xp?: number;
}

export interface DailyActivityStats {
  dateKey: string;
  xpEarnedToday: number;
  lessonsCompletedToday: number;
  correctQuizzesToday: number;
  codeStepsToday: number;
  completedChallengeIds: string[];
  claimedQuestIds: string[];
  bonusChestClaimed: boolean;
}

export interface DailyQuestItem {
  id: string;
  title: string;
  description: string;
  category: 'challenge' | 'progress';
  accent: 'amber' | 'rose' | 'sky' | 'emerald';
  reward: DailyQuestReward;
  target: number;
  progress: number;
  isCompleted: boolean;
  isClaimed: boolean;
  actionTarget?: 'challenge' | 'learn' | 'workspace';
  challengeLesson?: ChallengeLessonSpec;
}

export function getLocalDateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getResetCountdownLabel(now = new Date()): string {
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0);
  const diffMs = Math.max(60_000, tomorrow.getTime() - now.getTime());
  const hours = Math.floor(diffMs / 3_600_000);
  if (hours >= 1) return `${hours}J`;
  const mins = Math.max(1, Math.floor(diffMs / 60_000));
  return `${mins}M`;
}

export function createEmptyDailyActivityStats(dateKey = getLocalDateKey()): DailyActivityStats {
  return {
    dateKey,
    xpEarnedToday: 0,
    lessonsCompletedToday: 0,
    correctQuizzesToday: 0,
    codeStepsToday: 0,
    completedChallengeIds: [],
    claimedQuestIds: [],
    bonusChestClaimed: false
  };
}

export function normalizeDailyActivityStats(raw?: Partial<DailyActivityStats> | null): DailyActivityStats {
  const today = getLocalDateKey();
  if (!raw || raw.dateKey !== today) {
    return createEmptyDailyActivityStats(today);
  }
  return {
    dateKey: today,
    xpEarnedToday: Math.max(0, Number(raw.xpEarnedToday) || 0),
    lessonsCompletedToday: Math.max(0, Number(raw.lessonsCompletedToday) || 0),
    correctQuizzesToday: Math.max(0, Number(raw.correctQuizzesToday) || 0),
    codeStepsToday: Math.max(0, Number(raw.codeStepsToday) || 0),
    completedChallengeIds: Array.isArray(raw.completedChallengeIds) ? raw.completedChallengeIds : [],
    claimedQuestIds: Array.isArray(raw.claimedQuestIds) ? raw.claimedQuestIds : [],
    bonusChestClaimed: Boolean(raw.bonusChestClaimed)
  };
}

const DAILY_CHALLENGE_BANK: Record<
  string,
  {
    title: string;
    subtitle: string;
    questions: CurriculumQuestion[];
  }
> = {
  'quest-challenge-energy': {
    title: 'Tantangan Batre Energi: Trace Loop & Akumulator',
    subtitle: 'Selesaikan 2 soal alur loop untuk mengisi +2 Batre Energi',
    questions: [
      {
        id: 'dq-energy-1',
        kind: 'flow-quiz',
        prompt: 'Berapa nilai akhir variabel `energi` setelah perulangan `for` selesai dijalankan?',
        hint: 'Perhatikan bahwa kondisi `i % 2 === 0` hanya bernilai benar saat `i` genap (0, 2, 4).',
        files: [
          {
            name: 'battery_boost.js',
            code: `let energi = 1;
for (let i = 0; i < 5; i++) {
  if (i % 2 === 0) {
    energi += 2;
  }
}
console.log(energi);`
          }
        ],
        focusLine: 4,
        options: ['5', '7', '9', '11'],
        correctOptionIndex: 1,
        explanation: 'Nilai `i` genap di bawah 5 adalah 0, 2, dan 4 (3 kali). Energi awal 1 + (3 × 2) = 7.'
      },
      {
        id: 'dq-energy-2',
        kind: 'flow-quiz',
        prompt: 'Apa output yang dicetak `console.log(total)` pada potongan kode berikut?',
        hint: 'Saat `stok === 0`, pernyataan `continue` melewati penambahan `total`.',
        files: [
          {
            name: 'stock_scan.js',
            code: `const stokList = [3, 0, 4, 0, 2];
let total = 0;
for (const stok of stokList) {
  if (stok === 0) continue;
  total += stok;
}
console.log(total);`
          }
        ],
        focusLine: 4,
        options: ['5', '7', '9', '11'],
        correctOptionIndex: 2,
        explanation: 'Hanya angka non-nol yang dijumlahkan: 3 + 4 + 2 = 9.'
      }
    ]
  },
  'quest-challenge-hearts': {
    title: 'Tantangan Nyawa: Detektif Bug Percabangan',
    subtitle: 'Temukan bug logika & nilai batas untuk hadiah +2 Nyawa',
    questions: [
      {
        id: 'dq-hearts-1',
        kind: 'bug-hunt',
        prompt: 'Fungsi `cekKelulusan` seharusnya meluluskan nilai >= 75, tetapi nilai tepat 75 malah dinyatakan tidak lulus. Klik baris yang salah!',
        hint: 'Periksa operator perbandingan pada kondisi `if`.',
        files: [
          {
            name: 'grading.js',
            code: `function cekKelulusan(nilai) {
  let status = "Belum Lulus";
  if (nilai > 75) {
    status = "Lulus";
  }
  return status;
}
console.log(cekKelulusan(75));`
          }
        ],
        bugFileIndex: 0,
        bugLine: 3,
        explanation: 'Baris 3 memakai `nilai > 75` sehingga angka tepat 75 gagal. Seharusnya `nilai >= 75`.'
      },
      {
        id: 'dq-hearts-2',
        kind: 'flow-quiz',
        prompt: 'Jika `nyawa = 2` dan `punyaPerisai = true`, apa hasil return `kenaSerangan(2, true)`?',
        hint: 'Kondisi pertama memotong cabang `if` lebih dulu dan langsung mengembalikan nilai.',
        files: [
          {
            name: 'shield.py',
            code: `def kena_serangan(nyawa, punya_perisai):
    if punya_perisai:
        return nyawa
    if nyawa > 0:
        return nyawa - 1
    return 0

print(kena_serangan(2, True))`
          }
        ],
        focusLine: 2,
        options: ['0', '1', '2', '3'],
        correctOptionIndex: 2,
        explanation: 'Karena `punya_perisai` bernilai `True`, fungsi langsung mengembalikan `nyawa` yaitu `2` tanpa pengurangan.'
      }
    ]
  },
  'quest-challenge-xp': {
    title: 'Tantangan EXP Ekstra: Bedah State & Memori',
    subtitle: 'Uji ketajaman trace variabel untuk bonus +60 EXP Ekstra',
    questions: [
      {
        id: 'dq-xp-1',
        kind: 'flow-quiz',
        prompt: 'Berapa isi array `skor` setelah fungsi `tambahBonus` dijalankan?',
        hint: 'Array dikirim secara referensi, sedangkan `bonus` yang lebih dari 50 diganti menjadi 50.',
        files: [
          {
            name: 'bonus_xp.js',
            code: `function tambahBonus(daftar, bonus) {
  const aman = bonus > 50 ? 50 : bonus;
  daftar.push(aman);
  return daftar.length;
}
const skor = [100, 120];
tambahBonus(skor, 80);
console.log(skor);`
          }
        ],
        focusLine: 2,
        options: ['[100, 120, 80]', '[100, 120, 50]', '[100, 120]', '[50, 100, 120]'],
        correctOptionIndex: 1,
        explanation: 'Karena `bonus = 80 > 50`, nilai `aman` dibatasi menjadi `50` lalu dimasukkan ke `skor` -> `[100, 120, 50]`.'
      },
      {
        id: 'dq-xp-2',
        kind: 'bug-hunt',
        prompt: 'Fungsi `hitungTotalXP` justru mengembalikan `NaN` karena inisialisasi variabel yang keliru. Klik baris penyebab bug!',
        hint: 'Cek nilai awal variabel `total` sebelum dijumlahkan.',
        files: [
          {
            name: 'total_xp.js',
            code: `function hitungTotalXP(listXP) {
  let total;
  for (const item of listXP) {
    total += item;
  }
  return total;
}
console.log(hitungTotalXP([20, 30, 50]));`
          }
        ],
        bugFileIndex: 0,
        bugLine: 2,
        explanation: '`let total;` bernilai `undefined`. Menjumlahkan `undefined + angka` menghasilkan `NaN`. Seharusnya `let total = 0;`.'
      }
    ]
  }
};

export function buildDailyQuests(stats: DailyActivityStats): DailyQuestItem[] {
  const norm = normalizeDailyActivityStats(stats);

  const mkChallengeQuest = (
    id: string,
    title: string,
    description: string,
    accent: DailyQuestItem['accent'],
    reward: DailyQuestReward
  ): DailyQuestItem => {
    const bank = DAILY_CHALLENGE_BANK[id];
    const done = norm.completedChallengeIds.includes(id);
    const claimed = norm.claimedQuestIds.includes(id);
    const challengeLesson: ChallengeLessonSpec = {
      nodeId: 'u2-l1',
      unit: 2,
      title: bank.title,
      subtitle: bank.subtitle,
      xpReward: 0,
      minCorrectToPass: bank.questions.length,
      questions: bank.questions
    };
    return {
      id,
      title,
      description,
      category: 'challenge',
      accent,
      reward,
      target: 1,
      progress: done ? 1 : 0,
      isCompleted: done,
      isClaimed: claimed,
      actionTarget: 'challenge',
      challengeLesson
    };
  };

  return [
    mkChallengeQuest(
      'quest-challenge-energy',
      'Tantangan Batre Energi',
      'Selesaikan kuis trace loop untuk mengisi ulang Batre Energi.',
      'amber',
      { energy: 2 }
    ),
    mkChallengeQuest(
      'quest-challenge-hearts',
      'Tantangan Pemulih Nyawa',
      'Temukan bug percabangan kode dan dapatkan Nyawa tambahan.',
      'rose',
      { hearts: 2 }
    ),
    mkChallengeQuest(
      'quest-challenge-xp',
      'Tantangan EXP Ekstra',
      'Analisis memori variabel & bug untuk bonus EXP melimpah.',
      'sky',
      { xp: 60 }
    ),
    {
      id: 'quest-progress-quizzes',
      title: 'Jawab 3 Kuis dengan Benar',
      description: 'Kumpulkan 3 jawaban benar di Peta Belajar atau Tantangan.',
      category: 'progress',
      accent: 'emerald',
      reward: { energy: 1, xp: 25 },
      target: 3,
      progress: Math.min(3, norm.correctQuizzesToday),
      isCompleted: norm.correctQuizzesToday >= 3,
      isClaimed: norm.claimedQuestIds.includes('quest-progress-quizzes'),
      actionTarget: 'learn'
    },
    {
      id: 'quest-progress-steps',
      title: 'Bedah 8 Langkah Alur Kode',
      description: 'Jalankan eksekusi langkah kode di menu Bedah Kode.',
      category: 'progress',
      accent: 'sky',
      reward: { hearts: 1, energy: 1 },
      target: 8,
      progress: Math.min(8, norm.codeStepsToday),
      isCompleted: norm.codeStepsToday >= 8,
      isClaimed: norm.claimedQuestIds.includes('quest-progress-steps'),
      actionTarget: 'workspace'
    },
    {
      id: 'quest-progress-lesson',
      title: 'Tuntaskan 1 Pelajaran Hari Ini',
      description: 'Selesaikan 1 level di Peta Belajar atau 1 file di Bedah Kode.',
      category: 'progress',
      accent: 'amber',
      reward: { xp: 45, energy: 1 },
      target: 1,
      progress: Math.min(1, norm.lessonsCompletedToday),
      isCompleted: norm.lessonsCompletedToday >= 1,
      isClaimed: norm.claimedQuestIds.includes('quest-progress-lesson'),
      actionTarget: 'learn'
    }
  ];
}

export const DAILY_BONUS_CHEST_REWARD: DailyQuestReward = {
  energy: 3,
  hearts: 2,
  xp: 80
};

export const DAILY_BONUS_CHEST_REQUIRED_CLAIMS = 3;

export function formatRewardParts(reward: DailyQuestReward): string[] {
  const parts: string[] = [];
  if (reward.energy) parts.push(`+${reward.energy} Batre Energi`);
  if (reward.hearts) parts.push(`+${reward.hearts} Nyawa`);
  if (reward.xp) parts.push(`+${reward.xp} EXP`);
  return parts;
}
