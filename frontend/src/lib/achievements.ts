import type { FlatIconName } from './components/FlatIcon.svelte';

export interface ProfileAchievement {
  id: string;
  icon: FlatIconName;
  title: string;
  description: string;
  unlocked: boolean;
  progressLabel: string;
}

export function computeUserAchievements(stats: {
  xp: number;
  streak: number;
  completedLessons: number;
  correctQuizzes: number;
  hasGithub: boolean;
}): ProfileAchievement[] {
  const { xp, streak, completedLessons, correctQuizzes, hasGithub } = stats;
  return [
    {
      id: 'ach-first-lesson',
      icon: 'target',
      title: 'Langkah Pertama',
      description: 'Selesaikan minimal 1 pelajaran di menu Pembelajaran.',
      unlocked: completedLessons >= 1,
      progressLabel: `${Math.min(1, completedLessons)} / 1`
    },
    {
      id: 'ach-explorer',
      icon: 'book',
      title: 'Penjelajah Kode',
      description: 'Tuntaskan 5 pelajaran pembelajaran.',
      unlocked: completedLessons >= 5,
      progressLabel: `${Math.min(5, completedLessons)} / 5`
    },
    {
      id: 'ach-sharpshooter',
      icon: 'bolt',
      title: 'Penembak Jitu Kuis',
      description: 'Jawab 10 pertanyaan kuis dengan benar.',
      unlocked: correctQuizzes >= 10,
      progressLabel: `${Math.min(10, correctQuizzes)} / 10`
    },
    {
      id: 'ach-streak-3',
      icon: 'flame',
      title: 'Konsisten 3 Hari',
      description: 'Belajar berturut-turut selama 3 hari.',
      unlocked: streak >= 3,
      progressLabel: `${Math.min(3, streak)} / 3 Hari`
    },
    {
      id: 'ach-gem-collector',
      icon: 'diamond',
      title: 'Kolektor Diamond',
      description: 'Kumpulkan minimal 100 Diamond (EXP).',
      unlocked: xp >= 100,
      progressLabel: `${Math.min(100, xp)} / 100`
    },
    {
      id: 'ach-github-user',
      icon: 'git',
      title: 'Kolaborator GitHub',
      description: 'Menghubungkan akun GitHub untuk bedah repository.',
      unlocked: hasGithub,
      progressLabel: hasGithub ? 'Terhubung' : 'Belum'
    }
  ];
}
