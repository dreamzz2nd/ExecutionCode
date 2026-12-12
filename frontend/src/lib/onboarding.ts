import type { LanguageId } from './languages';

export type ExperienceLevel = 'pemula' | 'dasar' | 'menengah' | 'mahir';
export type LearningGoal = 'paham_alur' | 'bedah_repo' | 'belajar_bahasa' | 'tugas_kerja';
export type ExplanationStyle =
  | 'santai_analogi'
  | 'langkah_demi_langkah'
  | 'teknis_ringkas'
  | 'contoh_nyata';

export type AvatarMode = 'default' | 'google' | 'upload';
export type GenderChoice = 'male' | 'female';

export interface UserOnboardingProfile {
  experienceLevel: ExperienceLevel;
  usedLanguages: string[];
  favoriteLanguage: LanguageId;
  mainGoal: LearningGoal;
  explanationStyle: ExplanationStyle;
  gender?: GenderChoice;
  nickname?: string;
  nicknameUpdatedAt?: number;
  avatarMode?: AvatarMode;
  avatarUrl?: string;
  completedAt: number;
}

export interface ChoiceOption<T extends string> {
  id: T;
  title: string;
  description: string;
  momoReaction: string;
}

export interface OnboardingLanguageChoice {
  id: LanguageId | 'none';
  label: string;
  subtitle: string;
  iconFileName: string;
}

export const EXPERIENCE_OPTIONS: ChoiceOption<ExperienceLevel>[] = [
  {
    id: 'pemula',
    title: 'Baru mulai dari nol',
    description: 'Belum pernah ngoding atau baru banget kenalan dengan kode.',
    momoReaction: 'Santai aja! Momo bakal jelasin pelan-pelan pakai bahasa sehari-hari.'
  },
  {
    id: 'dasar',
    title: 'Paham dasar-dasar',
    description: 'Sudah kenal variabel, if-else, dan perulangan sederhana.',
    momoReaction: 'Asik! Pondasimu sudah ada, tinggal pertajam alur logika kodenya.'
  },
  {
    id: 'menengah',
    title: 'Sudah pernah bikin proyek',
    description: 'Terbiasa bikin fitur/aplikasi dan membaca kode sendiri.',
    momoReaction: 'Keren! Bedah Kode bakal bantu kamu baca struktur proyek jauh lebih cepat.'
  },
  {
    id: 'mahir',
    title: 'Berpengalaman / Pro',
    description: 'Sering menangani codebase besar atau multi-bahasa.',
    momoReaction: 'Mantap! Kamu bisa langsung bedah repo GitHub dan trace eksekusi secara ringkas.'
  }
];

export const ONBOARDING_LANGUAGE_CHOICES: OnboardingLanguageChoice[] = [
  { id: 'javascript', label: 'JavaScript', subtitle: 'Web & Node.js', iconFileName: 'index.js' },
  { id: 'python', label: 'Python', subtitle: 'Data, AI & Scripting', iconFileName: 'main.py' },
  { id: 'php', label: 'PHP', subtitle: 'Web Backend', iconFileName: 'index.php' },
  { id: 'typescript', label: 'TypeScript', subtitle: 'JS Typed', iconFileName: 'index.ts' },
  { id: 'html', label: 'HTML', subtitle: 'Struktur Web', iconFileName: 'index.html' },
  { id: 'css', label: 'CSS', subtitle: 'Styling UI', iconFileName: 'style.css' },
  { id: 'go', label: 'Go', subtitle: 'Backend & CLI', iconFileName: 'main.go' },
  { id: 'java', label: 'Java', subtitle: 'OOP & Enterprise', iconFileName: 'Main.java' },
  { id: 'cpp', label: 'C / C++', subtitle: 'Algoritma & Sistem', iconFileName: 'main.cpp' },
  { id: 'blade', label: 'Laravel Blade', subtitle: 'Template Laravel', iconFileName: 'welcome.blade.php' },
  { id: 'ruby', label: 'Ruby', subtitle: 'Web & Scripting', iconFileName: 'main.rb' },
  { id: 'rust', label: 'Rust', subtitle: 'Systems & Safety', iconFileName: 'main.rs' },
  { id: 'none', label: 'Belum pernah pakai bahasa apa pun', subtitle: 'Baru mau mulai', iconFileName: 'readme.txt' }
];

export const STARTER_LANGUAGE_IDS: LanguageId[] = ['javascript', 'python', 'php', 'html'];

export const GOAL_OPTIONS: ChoiceOption<LearningGoal>[] = [
  {
    id: 'paham_alur',
    title: 'Pahami alur eksekusi kode baris demi baris',
    description: 'Melihat bagaimana variabel berubah dan kapan kondisi percabangan berjalan.',
    momoReaction: 'Pas banget! Fitur Bedah Kode & Visualizer dibuat khusus buat itu.'
  },
  {
    id: 'bedah_repo',
    title: 'Bedah proyek & repositori GitHub',
    description: 'Cepat memahami struktur file, entry point, dan fungsi di codebase yang sudah ada.',
    momoReaction: 'Siap! Setelah ini kamu bisa langsung buka Workspace & Import Repo GitHub.'
  },
  {
    id: 'belajar_bahasa',
    title: 'Belajar & coba bahasa pemrograman baru',
    description: 'Bereksperimen dengan sintaks baru langsung di browser tanpa ribet setup.',
    momoReaction: 'Seru! Di sini ada 20+ bahasa siap jalan langsung di Console.'
  },
  {
    id: 'tugas_kerja',
    title: 'Persiapan tugas, kuliah, atau kerja',
    description: 'Melatih pemahaman logika kode agar lebih percaya diri saat review atau coding test.',
    momoReaction: 'Semangat! Latihan rutin bareng Momo bikin kamu makin cepat nangkep pola kode.'
  }
];

export const EXPLANATION_STYLE_OPTIONS: ChoiceOption<ExplanationStyle>[] = [
  {
    id: 'santai_analogi',
    title: 'Santai dengan analogi sehari-hari',
    description: 'Penjelasan ringan, ramah pemula, dan mudah dibayangkan.',
    momoReaction: 'Oke! Momo akan pakai gaya ngobrol santai dan analogi yang gampang kebayang.'
  },
  {
    id: 'langkah_demi_langkah',
    title: 'Detail langkah demi langkah',
    description: 'Menjabarkan urutan eksekusi dan perubahan data di setiap blok kode.',
    momoReaction: 'Siap! Penjelasan akan runtut dari awal blok sampai efek akhirnya.'
  },
  {
    id: 'teknis_ringkas',
    title: 'Teknis, padat, dan to the point',
    description: 'Langsung ke inti logika, alur kontrol, dan arsitekturnya tanpa basa-basi.',
    momoReaction: 'Sip! Penjelasan dibuat ringkas, padat, dan fokus ke inti teknis.'
  },
  {
    id: 'contoh_nyata',
    title: 'Fokus dampak nyata ke aplikasi/UI',
    description: 'Menjelaskan kenapa kode itu ditulis dan apa efek nyatanya bagi pengguna.',
    momoReaction: 'Mantap! Momo bakal sorot hubungan tiap kode dengan hasil di aplikasi.'
  }
];

export function getOnboardingLanguageOption(id: string): OnboardingLanguageChoice | undefined {
  return ONBOARDING_LANGUAGE_CHOICES.find((item) => item.id === id);
}

export function getExperienceLabel(id: ExperienceLevel): string {
  return EXPERIENCE_OPTIONS.find((item) => item.id === id)?.title ?? id;
}

export function getGoalLabel(id: LearningGoal): string {
  return GOAL_OPTIONS.find((item) => item.id === id)?.title ?? id;
}

export function getExplanationStyleLabel(id: ExplanationStyle): string {
  return EXPLANATION_STYLE_OPTIONS.find((item) => item.id === id)?.title ?? id;
}

export function resolvePreferredLanguageId(profile: UserOnboardingProfile | null): LanguageId {
  return profile?.favoriteLanguage || 'javascript';
}

export function getLanguageLabel(langId: string): string {
  return getOnboardingLanguageOption(langId)?.label ?? langId;
}

export function resizeAvatarToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const size = 256;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(objectUrl);
          reject(new Error('Gagal memproses gambar.'));
          return;
        }
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
        URL.revokeObjectURL(objectUrl);
        resolve(dataUrl);
      } catch (err) {
        URL.revokeObjectURL(objectUrl);
        reject(err);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('File gambar tidak bisa dibaca.'));
    };
    img.src = objectUrl;
  });
}
