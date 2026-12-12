import type { FlatIconName } from './components/FlatIcon.svelte';

export type AwardMetric =
  | 'completedLessons'
  | 'correctQuizzes'
  | 'streak'
  | 'xp'
  | 'hasGithub'
  | 'codeStepsToday';

export type AwardCategory = 'Pembelajaran' | 'Konsistensi' | 'Bedah Kode' | 'Komunitas';

export interface AdminAwardDefinition {
  id: string;
  title: string;
  summary: string;
  steps: string[];
  icon: FlatIconName;
  category: AwardCategory;
  metric: AwardMetric;
  target: number;
  createdBy: string;
  isActive: boolean;
}

export interface EvaluatedAward extends AdminAwardDefinition {
  progress: number;
  unlocked: boolean;
  progressLabel: string;
}

export const ADMIN_AWARDS_STORAGE_KEY = 'excode_admin_awards_catalog_v1';

// Data dummy penghargaan yang disiapkan untuk dikelola oleh sistem Admin
export const DEFAULT_ADMIN_AWARDS: AdminAwardDefinition[] = [
  {
    id: 'awd-first-lesson',
    title: 'Perintis Kode',
    summary: 'Menyelesaikan pelajaran pertama di jalur belajar.',
    steps: [
      'Buka menu Belajar dan pilih bahasa pemrograman favoritmu.',
      'Pelajari materi level pertama di Unit 1.',
      'Selesaikan kuis hingga halaman ringkasan hasil muncul.'
    ],
    icon: 'target',
    category: 'Pembelajaran',
    metric: 'completedLessons',
    target: 1,
    createdBy: 'Admin ExCode',
    isActive: true
  },
  {
    id: 'awd-explorer-5',
    title: 'Penjelajah Materi',
    summary: 'Menuntaskan 5 pelajaran pembelajaran secara menyeluruh.',
    steps: [
      'Selesaikan level-level lanjutan di Unit 1 dan Unit 2.',
      'Kumpulkan total 5 pelajaran selesai pada bahasa mana saja.'
    ],
    icon: 'book',
    category: 'Pembelajaran',
    metric: 'completedLessons',
    target: 5,
    createdBy: 'Admin ExCode',
    isActive: true
  },
  {
    id: 'awd-quiz-10',
    title: 'Penembak Jitu Kuis',
    summary: 'Menjawab 10 pertanyaan kuis dengan benar.',
    steps: [
      'Masuk ke sesi latihan pada menu Belajar.',
      'Pilih jawaban yang tepat hingga mencapai 10 jawaban benar.'
    ],
    icon: 'bolt',
    category: 'Pembelajaran',
    metric: 'correctQuizzes',
    target: 10,
    createdBy: 'Admin ExCode',
    isActive: true
  },
  {
    id: 'awd-streak-3',
    title: 'Konsisten 3 Hari',
    summary: 'Menjaga kebiasaan belajar selama 3 hari berturut-turut.',
    steps: [
      'Selesaikan minimal 1 pelajaran setiap hari.',
      'Pertahankan streak harian tanpa terputus selama 3 hari.'
    ],
    icon: 'flame',
    category: 'Konsistensi',
    metric: 'streak',
    target: 3,
    createdBy: 'Admin ExCode',
    isActive: true
  },
  {
    id: 'awd-streak-7',
    title: 'Master Konsistensi',
    summary: 'Bertahan belajar konsisten selama 7 hari penuh.',
    steps: [
      'Aktif menyelesaikan pelajaran setiap hari di ExCode.',
      'Capai rekor streak 7 hari berturut-turut.'
    ],
    icon: 'crown',
    category: 'Konsistensi',
    metric: 'streak',
    target: 7,
    createdBy: 'Admin ExCode',
    isActive: true
  },
  {
    id: 'awd-diamond-100',
    title: 'Kolektor Diamond',
    summary: 'Mengumpulkan minimal 100 Diamond dari belajar dan misi.',
    steps: [
      'Selesaikan pelajaran untuk memperoleh EXP/Diamond.',
      'Klaim hadiah Diamond di menu Misi hingga total mencapai 100.'
    ],
    icon: 'diamond',
    category: 'Pembelajaran',
    metric: 'xp',
    target: 100,
    createdBy: 'Admin ExCode',
    isActive: true
  },
  {
    id: 'awd-code-surgeon',
    title: 'Ahli Bedah Kode',
    summary: 'Membedah alur eksekusi kode minimal 5 langkah.',
    steps: [
      'Buka menu Bedah Kode dan buka salah satu file proyek.',
      'Jalankan langkah bedah kode/trace minimal 5 langkah hari ini.'
    ],
    icon: 'terminal',
    category: 'Bedah Kode',
    metric: 'codeStepsToday',
    target: 5,
    createdBy: 'Admin ExCode',
    isActive: true
  },
  {
    id: 'awd-github-collab',
    title: 'Kolaborator GitHub',
    summary: 'Menghubungkan akun GitHub untuk import repository.',
    steps: [
      'Buka menu Bedah Kode lalu pilih Import Repo GitHub.',
      'Login dengan akun GitHub agar terhubung ke workspace ExCode.'
    ],
    icon: 'git',
    category: 'Komunitas',
    metric: 'hasGithub',
    target: 1,
    createdBy: 'Admin ExCode',
    isActive: true
  }
];

export function loadAdminAwardCatalog(): AdminAwardDefinition[] {
  try {
    const raw = localStorage.getItem(ADMIN_AWARDS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.filter((item) => item && typeof item.id === 'string' && item.isActive !== false);
      }
    }
  } catch {
    // Abaikan jika localStorage tidak tersedia
  }
  return DEFAULT_ADMIN_AWARDS;
}

export function evaluateUserAwards(
  stats: {
    xp: number;
    streak: number;
    completedLessons: number;
    correctQuizzes: number;
    hasGithub: boolean;
    codeStepsToday?: number;
  },
  catalog: AdminAwardDefinition[] = loadAdminAwardCatalog()
): EvaluatedAward[] {
  return catalog
    .filter((item) => item.isActive)
    .map((award) => {
      let rawProgress = 0;
      switch (award.metric) {
        case 'completedLessons':
          rawProgress = Math.max(0, stats.completedLessons);
          break;
        case 'correctQuizzes':
          rawProgress = Math.max(0, stats.correctQuizzes);
          break;
        case 'streak':
          rawProgress = Math.max(0, stats.streak);
          break;
        case 'xp':
          rawProgress = Math.max(0, stats.xp);
          break;
        case 'hasGithub':
          rawProgress = stats.hasGithub ? 1 : 0;
          break;
        case 'codeStepsToday':
          rawProgress = Math.max(0, stats.codeStepsToday ?? 0);
          break;
      }

      const target = Math.max(1, award.target);
      const progress = Math.min(target, rawProgress);
      const unlocked = rawProgress >= target;
      const progressLabel =
        award.metric === 'hasGithub'
          ? unlocked
            ? 'Terhubung'
            : 'Belum Terhubung'
          : award.metric === 'streak'
            ? `${progress} / ${target} Hari`
            : `${progress} / ${target}`;

      return {
        ...award,
        progress,
        unlocked,
        progressLabel
      };
    });
}

export function saveAdminAwardCatalog(list: AdminAwardDefinition[]): void {
  try {
    localStorage.setItem(ADMIN_AWARDS_STORAGE_KEY, JSON.stringify(list));
  } catch {
    // ignore storage errors
  }
}

export async function syncAdminAwardsFromServer(): Promise<AdminAwardDefinition[]> {
  const local = loadAdminAwardCatalog();
  const merged = new Map<string, AdminAwardDefinition>();
  for (const a of DEFAULT_ADMIN_AWARDS) {
    merged.set(a.id, a);
  }
  for (const a of local) {
    merged.set(a.id, a);
  }

  try {
    const res = await fetch('/api/awards');
    const json = await res.json().catch(() => null);
    if (res.ok && json?.success && Array.isArray(json.data)) {
      for (const srv of json.data as AdminAwardDefinition[]) {
        if (srv && srv.id && srv.title) {
          merged.set(srv.id, srv);
        }
      }
    }
  } catch {
    // ignore offline error
  }

  const list = Array.from(merged.values());
  saveAdminAwardCatalog(list);
  return list;
}

export async function upsertAdminAwardOnServer(params: {
  award: AdminAwardDefinition;
  adminEmail?: string | null;
  adminGithubLogin?: string | null;
}): Promise<AdminAwardDefinition[]> {
  const current = loadAdminAwardCatalog();
  const next = [params.award, ...current.filter((a) => a.id !== params.award.id)];
  saveAdminAwardCatalog(next);

  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (params.adminEmail) headers['X-Admin-Email'] = params.adminEmail;
  if (params.adminGithubLogin) headers['X-Admin-Github'] = params.adminGithubLogin;

  const res = await fetch('/api/admin/awards', {
    method: 'POST',
    credentials: 'include',
    headers,
    body: JSON.stringify(params.award)
  });
  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.success) {
    throw new Error(json?.message || `Gagal menyimpan achievement ke server (HTTP ${res.status}).`);
  }
  return next;
}

export async function deleteAdminAwardOnServer(params: {
  awardId: string;
  adminEmail?: string | null;
  adminGithubLogin?: string | null;
}): Promise<AdminAwardDefinition[]> {
  const next = loadAdminAwardCatalog().filter((a) => a.id !== params.awardId);
  saveAdminAwardCatalog(next);

  const headers: Record<string, string> = {};
  if (params.adminEmail) headers['X-Admin-Email'] = params.adminEmail;
  if (params.adminGithubLogin) headers['X-Admin-Github'] = params.adminGithubLogin;

  await fetch(`/api/admin/awards?id=${encodeURIComponent(params.awardId)}`, {
    method: 'DELETE',
    credentials: 'include',
    headers
  }).catch(() => {});

  return next;
}
