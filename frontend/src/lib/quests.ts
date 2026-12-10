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

export function normalizeDailyActivityStats(
  raw?: Partial<DailyActivityStats> | null,
  today: string = getLocalDateKey()
): DailyActivityStats {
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

interface DummyProgressMissionTemplate {
  id: string;
  metric: 'correctQuizzesToday' | 'lessonsCompletedToday' | 'xpEarnedToday';
  title: string;
  description: string;
  target: number;
  accent: DailyQuestItem['accent'];
}

const DUMMY_QUIZ_MISSIONS: DummyProgressMissionTemplate[] = [
  {
    id: 'quest-learn-quiz-3',
    metric: 'correctQuizzesToday',
    title: 'Jawab 3 Kuis Benar',
    description: 'Kumpulkan 3 jawaban benar di menu Pembelajaran.',
    target: 3,
    accent: 'emerald'
  },
  {
    id: 'quest-learn-quiz-5',
    metric: 'correctQuizzesToday',
    title: 'Jawab 5 Kuis Benar',
    description: 'Raih 5 jawaban benar saat latihan di menu Pembelajaran.',
    target: 5,
    accent: 'sky'
  },
  {
    id: 'quest-learn-quiz-8',
    metric: 'correctQuizzesToday',
    title: 'Sniper Kode: 8 Jawaban Benar',
    description: 'Jawab 8 soal dengan tepat di menu Pembelajaran hari ini.',
    target: 8,
    accent: 'amber'
  }
];

const DUMMY_LESSON_MISSIONS: DummyProgressMissionTemplate[] = [
  {
    id: 'quest-learn-lesson-1',
    metric: 'lessonsCompletedToday',
    title: 'Tuntaskan 1 Pelajaran',
    description: 'Selesaikan 1 level di Peta Belajar hari ini.',
    target: 1,
    accent: 'amber'
  },
  {
    id: 'quest-learn-lesson-2',
    metric: 'lessonsCompletedToday',
    title: 'Maraton 2 Pelajaran',
    description: 'Selesaikan 2 level di menu Pembelajaran hari ini.',
    target: 2,
    accent: 'emerald'
  },
  {
    id: 'quest-learn-lesson-3',
    metric: 'lessonsCompletedToday',
    title: 'Juara Belajar: 3 Pelajaran',
    description: 'Tuntaskan 3 materi atau level Pembelajaran hari ini.',
    target: 3,
    accent: 'rose'
  }
];

const DUMMY_PERMATA_MISSIONS: DummyProgressMissionTemplate[] = [
  {
    id: 'quest-learn-xp-30',
    metric: 'xpEarnedToday',
    title: 'Kumpulkan 30 Permata',
    description: 'Raih minimal 30 Permata dari latihan di Pembelajaran.',
    target: 30,
    accent: 'sky'
  },
  {
    id: 'quest-learn-xp-45',
    metric: 'xpEarnedToday',
    title: 'Panen 45 Permata',
    description: 'Selesaikan level Pembelajaran hingga terkumpul 45 Permata.',
    target: 45,
    accent: 'amber'
  },
  {
    id: 'quest-learn-xp-80',
    metric: 'xpEarnedToday',
    title: 'Kolektor 80 Permata',
    description: 'Kumpulkan 80 Permata dari progres belajar hari ini.',
    target: 80,
    accent: 'emerald'
  }
];

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function createSeededRng(seedStr: string): () => number {
  let state = hashSeed(seedStr) || 1;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function getDayIndexFromKey(dateKey: string): number {
  const parsed = Date.parse(`${dateKey}T00:00:00Z`);
  if (!Number.isFinite(parsed)) return 0;
  return Math.floor(parsed / 86_400_000);
}

function buildDailyRandomizedRewards(dateKey: string, missionIds: string[]): DailyQuestReward[] {
  const rng = createSeededRng(`rewards:${dateKey}:${missionIds.join(',')}`);
  const guaranteedTypes: Array<'xp' | 'hearts' | 'energy'> = ['xp', 'hearts', 'energy'];

  // Acak urutan jaminan jenis hadiah agar ketiga jenis selalu muncul setiap hari
  for (let i = guaranteedTypes.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [guaranteedTypes[i], guaranteedTypes[j]] = [guaranteedTypes[j], guaranteedTypes[i]];
  }

  return missionIds.map((_, idx) => {
    const primary = guaranteedTypes[idx];
    const reward: DailyQuestReward = {};

    const includeXp = primary === 'xp' || rng() < 0.65;
    const includeHearts = primary === 'hearts' || rng() < 0.55;
    const includeEnergy = primary === 'energy' || rng() < 0.65;

    if (includeXp) {
      const steps = Math.floor(rng() * 10); // 0..9 -> 15..60 Permata
      reward.xp = 15 + steps * 5;
    }
    if (includeHearts) {
      reward.hearts = 1 + Math.floor(rng() * 2); // 1..2 Nyawa
    }
    if (includeEnergy) {
      reward.energy = 1 + Math.floor(rng() * 3); // 1..3 Batre Energi
    }
    return reward;
  });
}

export function buildDailyQuests(stats: DailyActivityStats): DailyQuestItem[] {
  const activeDateKey = stats.dateKey || getLocalDateKey();
  const norm = normalizeDailyActivityStats(stats, activeDateKey);
  const dayIndex = Math.abs(getDayIndexFromKey(activeDateKey));
  const dayRng = createSeededRng(`missions:${activeDateKey}`);

  // Pilih 1 misi per kategori & pastikan selalu bergeser saat tanggal berubah (termasuk tombol Debug)
  const pickedTemplates: DummyProgressMissionTemplate[] = [
    DUMMY_QUIZ_MISSIONS[(dayIndex + Math.floor(dayRng() * 2)) % DUMMY_QUIZ_MISSIONS.length],
    DUMMY_LESSON_MISSIONS[(dayIndex + Math.floor(dayRng() * 2)) % DUMMY_LESSON_MISSIONS.length],
    DUMMY_PERMATA_MISSIONS[(dayIndex + Math.floor(dayRng() * 2)) % DUMMY_PERMATA_MISSIONS.length]
  ];

  // Rotasi urutan tampilan 3 misi berdasarkan hari
  const rotateBy = dayIndex % pickedTemplates.length;
  const orderedTemplates = [
    ...pickedTemplates.slice(rotateBy),
    ...pickedTemplates.slice(0, rotateBy)
  ];

  const randomizedRewards = buildDailyRandomizedRewards(
    activeDateKey,
    orderedTemplates.map((m) => m.id)
  );

  const dailyProgressQuests: DailyQuestItem[] = orderedTemplates.map((tpl, idx) => {
    const rawProgress = norm[tpl.metric];
    return {
      id: tpl.id,
      title: tpl.title,
      description: tpl.description,
      category: 'progress',
      accent: tpl.accent,
      reward: randomizedRewards[idx],
      target: tpl.target,
      progress: Math.min(tpl.target, rawProgress),
      isCompleted: rawProgress >= tpl.target,
      isClaimed: norm.claimedQuestIds.includes(tpl.id),
      actionTarget: 'learn'
    };
  });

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
    ...dailyProgressQuests,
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
      'Tantangan Permata Ekstra',
      'Analisis memori variabel & bug untuk bonus Permata melimpah.',
      'sky',
      { xp: 60 }
    )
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
  if (reward.xp) parts.push(`+${reward.xp} Permata`);
  if (reward.hearts) parts.push(`+${reward.hearts} Nyawa`);
  if (reward.energy) parts.push(`+${reward.energy} Batre Energi`);
  return parts;
}
