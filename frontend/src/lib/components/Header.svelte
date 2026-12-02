<script lang="ts">
  interface Props {
    activeRepoLabel: string;
    currentStep: number;
    totalSteps: number;
    streak: number;
    hearts: number;
    xp: number;
    onOpenGithub: () => void;
    onReset: () => void;
  }

  let {
    activeRepoLabel,
    currentStep,
    totalSteps,
    streak,
    hearts,
    xp,
    onOpenGithub,
    onReset
  }: Props = $props();

  let progressPercent = $derived(
    totalSteps > 0 ? Math.round(((currentStep + 1) / totalSteps) * 100) : 0
  );
</script>

<header class="bg-white border-b-2 border-gray-200 px-6 py-3 sticky top-0 z-30">
  <div class="max-w-6xl mx-auto flex items-center justify-between gap-6">
    
    <!-- Logo & Tombol Buka GitHub Repo -->
    <div class="flex items-center gap-3">
      <a href="#" class="flex items-center gap-2 font-black text-xl text-[#58cc02] tracking-tight mr-1 select-none hover:opacity-90 transition-opacity">
        <span class="text-2xl">⚡</span>
        <span>ExCode</span>
      </a>
      <button onclick={onOpenGithub} class="duo-btn duo-outline px-3 py-2 text-sm gap-2" title="Ganti Repo / File GitHub">
        <svg class="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
          <path fill-rule="evenodd" clip-rule="evenodd" d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"/>
        </svg>
        <span class="truncate max-w-[140px] sm:max-w-xs">{activeRepoLabel}</span>
      </button>
    </div>

    <!-- Progress Bar Eksekusi Kode -->
    <div class="flex-1 max-w-xl flex items-center gap-3">
      <button onclick={onReset} class="text-gray-400 hover:text-gray-600 font-black text-xl transition-colors cursor-pointer" title="Ulangi dari Baris 1">↺</button>
      <div class="w-full bg-gray-200 h-4 rounded-full overflow-hidden p-0.5">
        <div class="bg-[#58cc02] h-full rounded-full transition-all duration-300 relative" style="width: {progressPercent}%">
          <div class="bg-white/30 h-1.5 rounded-full mx-2 mt-0.5"></div>
        </div>
      </div>
      <span class="text-xs font-extrabold text-gray-400 whitespace-nowrap">{Math.max(0, currentStep + 1)} / {totalSteps}</span>
    </div>

    <!-- Status Gamifikasi (Streak, Hati, XP) -->
    <div class="flex items-center gap-4 sm:gap-5 text-sm sm:text-base font-extrabold">
      <div class="flex items-center gap-1.5 text-orange-500" title="Streak Belajar Kode">
        <span>🔥</span> <span>{streak}</span>
      </div>
      <div class="flex items-center gap-1.5 text-red-500" title="Nyawa Tebakan">
        <span>❤️</span> <span>{hearts}</span>
      </div>
      <div class="flex items-center gap-1.5 text-sky-500" title="Total XP">
        <span>💎</span> <span>{xp}</span>
      </div>
    </div>

  </div>
</header>
