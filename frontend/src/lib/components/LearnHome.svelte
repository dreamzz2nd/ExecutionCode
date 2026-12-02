<script lang="ts">
  import momoImg from '../../assets/momo.png';
  import iconBook from '../../assets/icons/icon-1-book.png';
  import iconMedal from '../../assets/icons/icon-2-medal.png';
  import iconCloud from '../../assets/icons/icon-3-cloud.png';
  import iconChecklist from '../../assets/icons/icon-4-checklist.png';
  import iconMountain from '../../assets/icons/icon-5-mountain.png';
  import iconProfile from '../../assets/icons/icon-6-profile.png';
  import type { GithubUser } from '../github';

  type HomeTab = 'learn' | 'leaderboard' | 'quests' | 'profile';

  interface Props {
    activeRepoLabel: string;
    fileName: string;
    fileBadge: string;
    githubUser: GithubUser | null;
    xp: number;
    hearts: number;
    streak: number;
    completedLessons: number;
    correctQuizzes: number;
    completedSamples: string[];
    chestClaimed: boolean;
    onStartSample: (key: 'js' | 'php' | 'python') => void;
    onOpenVisualizer: () => void;
    onOpenGithub: () => void;
    onClaimChest: () => void;
  }

  let {
    activeRepoLabel,
    fileName,
    fileBadge,
    githubUser,
    xp,
    hearts,
    streak,
    completedLessons,
    correctQuizzes,
    completedSamples,
    chestClaimed,
    onStartSample,
    onOpenVisualizer,
    onOpenGithub,
    onClaimChest
  }: Props = $props();

  let activeTab: HomeTab = $state('learn');

  const leaderboardEntries = $derived.by(() => {
    const base = [
      { name: 'Raka Pratama', xp: 480, avatar: '🦊', isMe: false },
      { name: 'Sinta Wijaya', xp: 340, avatar: '🐼', isMe: false },
      { name: githubUser ? `@${githubUser.login}` : 'Kamu', xp, avatar: '🐱', isMe: true },
      { name: 'Bima Saputra', xp: 95, avatar: '🐯', isMe: false }
    ];
    return [...base].sort((a, b) => b.xp - a.xp);
  });

  function isSampleDone(key: string): boolean {
    return completedSamples.includes(key);
  }
</script>

<div class="min-h-screen bg-white text-[#3c3c3c] flex flex-col md:flex-row pb-20 md:pb-0">
  <!-- ================= LEFT SIDEBAR ================= -->
  <aside class="hidden md:flex md:w-64 lg:w-68 shrink-0 flex-col border-r-2 border-gray-200 bg-white sticky top-0 h-screen px-4 py-6">
    <div class="px-3 mb-7 flex items-center gap-2.5">
      <img src={momoImg} alt="ExCode" class="w-9 h-9 object-contain" />
      <span class="font-black text-3xl text-[#58cc02] tracking-tight">excode</span>
    </div>

    <nav class="flex flex-col gap-2 flex-1">
      <button
        onclick={() => (activeTab = 'learn')}
        class="flex items-center gap-4 px-4 py-3 rounded-xl font-black text-sm tracking-wide uppercase transition-all cursor-pointer border-2 {activeTab === 'learn'
          ? 'bg-[#ddf4ff] border-[#84d8ff] text-[#1cb0f6]'
          : 'bg-white border-transparent text-gray-500 hover:bg-gray-100'}"
      >
        <img src={iconBook} alt="" class="w-8 h-8 object-contain shrink-0" />
        <span>Belajar</span>
      </button>

      <button
        onclick={onOpenVisualizer}
        class="flex items-center gap-4 px-4 py-3 rounded-xl font-black text-sm tracking-wide uppercase transition-all cursor-pointer border-2 border-transparent text-gray-500 hover:bg-gray-100"
      >
        <img src={iconChecklist} alt="" class="w-8 h-8 object-contain shrink-0" />
        <span>Bedah Kode</span>
      </button>

      <button
        onclick={onOpenGithub}
        class="flex items-center gap-4 px-4 py-3 rounded-xl font-black text-sm tracking-wide uppercase transition-all cursor-pointer border-2 border-transparent text-gray-500 hover:bg-gray-100"
      >
        <img src={iconCloud} alt="" class="w-8 h-8 object-contain shrink-0" />
        <span>Import Repo</span>
      </button>

      <button
        onclick={() => (activeTab = 'leaderboard')}
        class="flex items-center gap-4 px-4 py-3 rounded-xl font-black text-sm tracking-wide uppercase transition-all cursor-pointer border-2 {activeTab === 'leaderboard'
          ? 'bg-[#ddf4ff] border-[#84d8ff] text-[#1cb0f6]'
          : 'bg-white border-transparent text-gray-500 hover:bg-gray-100'}"
      >
        <img src={iconMedal} alt="" class="w-8 h-8 object-contain shrink-0" />
        <span>Papan Skor</span>
      </button>

      <button
        onclick={() => (activeTab = 'quests')}
        class="flex items-center gap-4 px-4 py-3 rounded-xl font-black text-sm tracking-wide uppercase transition-all cursor-pointer border-2 {activeTab === 'quests'
          ? 'bg-[#ddf4ff] border-[#84d8ff] text-[#1cb0f6]'
          : 'bg-white border-transparent text-gray-500 hover:bg-gray-100'}"
      >
        <img src={iconMountain} alt="" class="w-8 h-8 object-contain shrink-0" />
        <span>Misi</span>
      </button>

      <button
        onclick={() => (activeTab = 'profile')}
        class="flex items-center gap-4 px-4 py-3 rounded-xl font-black text-sm tracking-wide uppercase transition-all cursor-pointer border-2 {activeTab === 'profile'
          ? 'bg-[#ddf4ff] border-[#84d8ff] text-[#1cb0f6]'
          : 'bg-white border-transparent text-gray-500 hover:bg-gray-100'}"
      >
        <img src={iconProfile} alt="" class="w-8 h-8 object-contain shrink-0" />
        <span>Profil</span>
      </button>
    </nav>

    <div class="pt-4 border-t-2 border-gray-100 px-2">
      <button
        onclick={onOpenGithub}
        class="w-full flex items-center gap-3 p-2.5 rounded-xl bg-gray-50 hover:bg-gray-100 border-2 border-gray-200 transition-colors cursor-pointer text-left"
      >
        {#if githubUser?.avatar_url}
          <img src={githubUser.avatar_url} alt={githubUser.login} class="w-8 h-8 rounded-full border border-gray-300 shrink-0" />
          <div class="min-w-0">
            <p class="text-xs font-black text-gray-800 truncate">@{githubUser.login}</p>
            <p class="text-[10px] font-bold text-[#58cc02]">GitHub Terhubung</p>
          </div>
        {:else}
          <div class="w-8 h-8 rounded-full bg-gray-900 text-white flex items-center justify-center text-xs font-black shrink-0">GH</div>
          <div class="min-w-0">
            <p class="text-xs font-black text-gray-700 truncate">Login GitHub</p>
            <p class="text-[10px] font-bold text-gray-400">Import repo private</p>
          </div>
        {/if}
      </button>
    </div>
  </aside>

  <!-- ================= MOBILE TOP HEADER ================= -->
  <div class="flex md:hidden items-center justify-between px-4 py-3 border-b-2 border-gray-200 bg-white sticky top-0 z-20">
    <div class="flex items-center gap-2">
      <img src={momoImg} alt="ExCode" class="w-8 h-8 object-contain" />
      <span class="font-black text-xl text-[#58cc02]">excode</span>
    </div>
    <div class="flex items-center gap-4 text-sm font-black">
      <span class="text-orange-500">🔥 {streak}</span>
      <span class="text-sky-500">💎 {xp}</span>
      <span class="text-red-500">❤️ {hearts}</span>
    </div>
  </div>

  <!-- ================= CENTER MAIN CONTENT ================= -->
  <main class="flex-1 min-w-0 px-4 sm:px-8 py-6 flex justify-center">
    <div class="w-full max-w-[580px]">
      {#if activeTab === 'learn'}
        <!-- Unit Banner Hijau Ala Duolingo -->
        <div class="bg-[#58cc02] border-b-4 border-[#58a700] text-white rounded-2xl px-6 py-5 flex items-center justify-between gap-4 mb-10 shadow-xs">
          <div class="min-w-0">
            <div class="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-white/85 mb-1">
              <span>← BAGIAN 1, UNIT 1</span>
              {#if activeRepoLabel !== 'Pilih Repo GitHub'}
                <span class="bg-white/20 px-2 py-0.5 rounded-full truncate max-w-[160px]">{activeRepoLabel}</span>
              {/if}
            </div>
            <h1 class="text-xl sm:text-2xl font-black leading-tight">
              Membedah Alur Kode & Variabel
            </h1>
          </div>

          <button
            onclick={onOpenVisualizer}
            class="bg-[#58cc02] hover:bg-[#61e002] border-2 border-[#46a302] border-b-4 rounded-2xl px-4 py-3 text-xs font-black uppercase tracking-wide flex items-center gap-2 text-white shrink-0 cursor-pointer active:translate-y-0.5 transition-all"
          >
            <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2.4" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
            </svg>
            <span class="hidden sm:inline">Buku Panduan</span>
          </button>
        </div>

        <!-- Peta Belajar Berkelok (Learning Path) -->
        <div class="relative flex flex-col items-center gap-7 py-4">
          <!-- Node 1 (Aktif - JS Checkout) -->
          <div class="relative flex flex-col items-center">
            <div class="mb-3 bg-white border-2 border-gray-200 shadow-xs rounded-xl px-4 py-1.5 text-xs font-black uppercase tracking-wider text-[#58cc02] animate-bounce relative">
              MULAI
              <span class="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-3 h-3 bg-white border-r-2 border-b-2 border-gray-200 rotate-45"></span>
            </div>

            <div class="relative flex items-center justify-center">
              <!-- Cincin Progres Luar -->
              <svg class="w-28 h-28 -rotate-90" viewBox="0 0 100 100">
                <circle cx="50" cy="50" r="44" fill="none" stroke="#e5e5e5" stroke-width="7" />
                <circle
                  cx="50"
                  cy="50"
                  r="44"
                  fill="none"
                  stroke="#58cc02"
                  stroke-width="7"
                  stroke-linecap="round"
                  stroke-dasharray="276"
                  stroke-dashoffset={isSampleDone('js') ? '0' : '185'}
                />
              </svg>

              <button
                onclick={() => onStartSample('js')}
                title="Mulai: checkoutController.js (JavaScript)"
                class="absolute w-20 h-20 rounded-full bg-[#58cc02] hover:bg-[#61e002] border-b-[6px] border-[#46a302] flex items-center justify-center text-white cursor-pointer active:translate-y-1 active:border-b-0 transition-all shadow-sm"
              >
                <svg class="w-10 h-10" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M12 2.5l2.9 6.26L21.8 9.6l-5 4.87L18 21.3 12 18l-6 3.3 1.2-6.83-5-4.87 6.9-.84L12 2.5z" />
                </svg>
              </button>
            </div>
            <span class="mt-2 text-xs font-black text-gray-500">1. Variabel & Diskon (JS)</span>
          </div>

          <!-- Node 2 (PHP Percabangan) -->
          <div class="flex flex-col items-center -translate-x-12 sm:-translate-x-16">
            <button
              onclick={() => onStartSample('php')}
              title="Bedah: AbsensiController.php (PHP)"
              class="w-[74px] h-[74px] rounded-full flex items-center justify-center cursor-pointer active:translate-y-1 active:border-b-0 transition-all {isSampleDone('php')
                ? 'bg-[#58cc02] hover:bg-[#61e002] border-b-[6px] border-[#46a302] text-white'
                : 'bg-[#f0f0f0] hover:bg-[#e7e7e7] border-b-[6px] border-[#cfcfcf] text-gray-400 hover:text-gray-600'}"
            >
              <svg class="w-9 h-9" fill="currentColor" viewBox="0 0 24 24">
                <path d="M12 2.5l2.9 6.26L21.8 9.6l-5 4.87L18 21.3 12 18l-6 3.3 1.2-6.83-5-4.87 6.9-.84L12 2.5z" />
              </svg>
            </button>
            <span class="mt-2 text-xs font-extrabold text-gray-400">2. Percabangan IF (PHP)</span>
          </div>

          <!-- Baris Node Peti Harta + Maskot Burung Hantu -->
          <div class="relative w-full flex items-center justify-center">
            <div class="flex flex-col items-center -translate-x-20 sm:-translate-x-24">
              <button
                onclick={onClaimChest}
                disabled={chestClaimed}
                title={chestClaimed ? 'Bonus XP sudah diklaim!' : 'Klaim Peti Bonus +25 XP'}
                class="w-[76px] h-[68px] rounded-2xl flex items-center justify-center text-3xl transition-all cursor-pointer {chestClaimed
                  ? 'bg-gray-100 border-2 border-gray-200 opacity-60 cursor-default'
                  : 'bg-[#ffc800] hover:bg-[#ffd433] border-b-[6px] border-[#e5a400] active:translate-y-1 active:border-b-0'}"
              >
                {chestClaimed ? '📭' : '🧰'}
              </button>
              <span class="mt-1.5 text-[11px] font-black {chestClaimed ? 'text-gray-400' : 'text-amber-600'}">
                {chestClaimed ? 'Sudah Diklaim' : '+25 XP Bonus'}
              </span>
            </div>

            <!-- Maskot Momo ExCode -->
            <div class="absolute right-2 sm:right-10 flex flex-col items-center">
              <div class="w-28 h-24 rounded-full bg-amber-50/70 border-2 border-amber-200/80 flex items-center justify-center shadow-xs p-2">
                <img src={momoImg} alt="Momo" class="w-20 h-20 object-contain mix-blend-multiply select-none" />
              </div>
              <span class="mt-1.5 text-[11px] font-black text-amber-600 uppercase tracking-wider">Momo 🐾</span>
            </div>
          </div>

          <!-- Node 3 (Python) -->
          <div class="flex flex-col items-center -translate-x-10 sm:-translate-x-14">
            <button
              onclick={() => onStartSample('python')}
              title="Bedah: hitung_xp.py (Python)"
              class="w-[74px] h-[74px] rounded-full flex items-center justify-center cursor-pointer active:translate-y-1 active:border-b-0 transition-all {isSampleDone('python')
                ? 'bg-[#58cc02] hover:bg-[#61e002] border-b-[6px] border-[#46a302] text-white'
                : 'bg-[#f0f0f0] hover:bg-[#e7e7e7] border-b-[6px] border-[#cfcfcf] text-gray-400 hover:text-gray-600'}"
            >
              <svg class="w-9 h-9" fill="currentColor" viewBox="0 0 24 24">
                <path d="M12 2.5l2.9 6.26L21.8 9.6l-5 4.87L18 21.3 12 18l-6 3.3 1.2-6.83-5-4.87 6.9-.84L12 2.5z" />
              </svg>
            </button>
            <span class="mt-2 text-xs font-extrabold text-gray-400">3. Logika XP (Python)</span>
          </div>

          <!-- Node 4 (Trophy — Bedah Repo GitHub Sendiri) -->
          <div class="flex flex-col items-center">
            <button
              onclick={onOpenGithub}
              title="Bedah Repo GitHub Sendiri (Public / Private)"
              class="w-[78px] h-[78px] rounded-full bg-[#1cb0f6] hover:bg-[#2fc0ff] border-b-[6px] border-[#1899d6] flex items-center justify-center text-white cursor-pointer active:translate-y-1 active:border-b-0 transition-all shadow-sm"
            >
              <span class="text-3xl">🏆</span>
            </button>
            <span class="mt-2 text-xs font-black text-[#1cb0f6]">4. Import Repo GitHub Kamu!</span>
          </div>
        </div>
      {:else if activeTab === 'leaderboard'}
        <div class="duo-card p-6">
          <div class="flex items-center justify-between mb-5">
            <div>
              <h2 class="text-2xl font-black text-gray-800">Papan Skor Mingguan</h2>
              <p class="text-xs font-bold text-gray-400">Kumpulkan XP dengan membedah kode dan menjawab kuis!</p>
            </div>
            <span class="text-3xl">🛡️</span>
          </div>

          <div class="space-y-3">
            {#each leaderboardEntries as entry, i}
              <div class="flex items-center justify-between p-3.5 rounded-2xl border-2 {entry.isMe ? 'bg-[#ddf4ff] border-[#84d8ff]' : 'bg-white border-gray-200'}">
                <div class="flex items-center gap-3">
                  <span class="w-7 text-center font-black text-sm {i === 0 ? 'text-amber-500' : 'text-gray-400'}">#{i + 1}</span>
                  {#if entry.isMe}
                    <img src={momoImg} alt="Momo" class="w-7 h-7 object-contain mix-blend-multiply" />
                  {:else}
                    <span class="text-2xl">{entry.avatar}</span>
                  {/if}
                  <span class="font-black text-sm text-gray-800">{entry.name}</span>
                </div>
                <span class="font-black text-sm text-sky-600">{entry.xp} XP</span>
              </div>
            {/each}
          </div>
        </div>
      {:else if activeTab === 'quests'}
        <div class="duo-card p-6 space-y-5">
          <div>
            <h2 class="text-2xl font-black text-gray-800">Misi Harian</h2>
            <p class="text-xs font-bold text-gray-400">Selesaikan target belajar hari ini untuk melatih logika kode.</p>
          </div>

          <div class="space-y-4">
            <div class="p-4 rounded-2xl border-2 border-gray-200 flex items-center gap-4">
              <span class="text-3xl">⚡</span>
              <div class="flex-1">
                <div class="flex justify-between text-sm font-black mb-1.5">
                  <span>Dapatkan 150 XP</span>
                  <span class="text-gray-400">{Math.min(xp, 150)} / 150</span>
                </div>
                <div class="w-full h-3.5 bg-gray-200 rounded-full overflow-hidden">
                  <div class="h-full bg-[#ffc800] rounded-full transition-all" style="width: {Math.min(100, Math.round((xp / 150) * 100))}%"></div>
                </div>
              </div>
            </div>

            <div class="p-4 rounded-2xl border-2 border-gray-200 flex items-center gap-4">
              <span class="text-3xl">🎯</span>
              <div class="flex-1">
                <div class="flex justify-between text-sm font-black mb-1.5">
                  <span>Selesaikan 1 Pelajaran Kode</span>
                  <span class="text-gray-400">{Math.min(completedLessons, 1)} / 1</span>
                </div>
                <div class="w-full h-3.5 bg-gray-200 rounded-full overflow-hidden">
                  <div class="h-full bg-[#58cc02] rounded-full transition-all" style="width: {Math.min(100, completedLessons * 100)}%"></div>
                </div>
              </div>
            </div>

            <div class="p-4 rounded-2xl border-2 border-gray-200 flex items-center gap-4">
              <span class="text-3xl">🧠</span>
              <div class="flex-1">
                <div class="flex justify-between text-sm font-black mb-1.5">
                  <span>Jawab 3 Kuis Tebak Variabel</span>
                  <span class="text-gray-400">{Math.min(correctQuizzes, 3)} / 3</span>
                </div>
                <div class="w-full h-3.5 bg-gray-200 rounded-full overflow-hidden">
                  <div class="h-full bg-[#1cb0f6] rounded-full transition-all" style="width: {Math.min(100, Math.round((correctQuizzes / 3) * 100))}%"></div>
                </div>
              </div>
            </div>
          </div>
        </div>
      {:else if activeTab === 'profile'}
        <div class="duo-card p-6 space-y-5">
          <div class="flex items-center justify-between gap-4">
            <div class="flex items-center gap-4">
              {#if githubUser?.avatar_url}
                <img src={githubUser.avatar_url} alt={githubUser.login} class="w-16 h-16 rounded-full border-2 border-[#58cc02]" />
              {:else}
                <div class="w-16 h-16 rounded-full bg-amber-50 border-2 border-amber-200 flex items-center justify-center p-1.5">
                  <img src={momoImg} alt="Momo" class="w-full h-full object-contain mix-blend-multiply" />
                </div>
              {/if}
              <div>
                <h2 class="text-xl font-black text-gray-800">{githubUser ? `@${githubUser.login}` : 'Pembelajar ExCode'}</h2>
                <p class="text-xs font-bold text-gray-400">File aktif: {fileName} ({fileBadge})</p>
              </div>
            </div>
            <button onclick={onOpenGithub} class="duo-btn duo-blue px-4 py-2 text-xs">
              {githubUser ? 'Kelola GitHub' : 'Login GitHub'}
            </button>
          </div>

          <div class="grid grid-cols-3 gap-3">
            <div class="p-3.5 rounded-2xl border-2 border-gray-200 text-center">
              <p class="text-xl font-black text-orange-500">🔥 {streak}</p>
              <p class="text-xs font-bold text-gray-400 mt-0.5">Streak</p>
            </div>
            <div class="p-3.5 rounded-2xl border-2 border-gray-200 text-center">
              <p class="text-xl font-black text-sky-500">💎 {xp}</p>
              <p class="text-xs font-bold text-gray-400 mt-0.5">Total XP</p>
            </div>
            <div class="p-3.5 rounded-2xl border-2 border-gray-200 text-center">
              <p class="text-xl font-black text-red-500">❤️ {hearts}</p>
              <p class="text-xs font-bold text-gray-400 mt-0.5">Nyawa</p>
            </div>
          </div>
        </div>
      {/if}
    </div>
  </main>

  <!-- ================= RIGHT SIDEBAR (STATS, GITHUB CARD, DAILY QUESTS) ================= -->
  <aside class="hidden lg:flex lg:w-96 shrink-0 flex-col gap-5 py-6 pr-6">
    <!-- Top Gamification Stats Row -->
    <div class="flex items-center justify-between px-2 py-1">
      <button
        onclick={onOpenGithub}
        class="flex items-center gap-1.5 px-2.5 py-1 rounded-xl border-2 border-gray-200 hover:bg-gray-50 text-xs font-black text-gray-600 cursor-pointer"
        title="Pilih Repo / Bahasa"
      >
        <span>💻</span>
        <span class="truncate max-w-[90px]">{fileBadge}</span>
      </button>

      <div class="flex items-center gap-1.5 font-black text-sm text-orange-500" title="Streak">
        <span>🔥</span> <span>{streak}</span>
      </div>
      <div class="flex items-center gap-1.5 font-black text-sm text-sky-500" title="Total XP">
        <span>💎</span> <span>{xp}</span>
      </div>
      <div class="flex items-center gap-1.5 font-black text-sm text-red-500" title="Nyawa">
        <span>❤️</span> <span>{hearts}</span>
      </div>
    </div>

    <!-- Card 1: Buka Papan Skor / Hubungkan GitHub -->
    <div class="duo-card p-5">
      <h3 class="font-black text-base text-gray-800 mb-3">
        {githubUser ? 'Akun GitHub Terhubung!' : 'Import Repo GitHub!'}
      </h3>
      <div class="flex items-center gap-4 mb-4">
        {#if githubUser?.avatar_url}
          <img src={githubUser.avatar_url} alt={githubUser.login} class="w-12 h-12 rounded-full border-2 border-[#58cc02] shrink-0" />
          <p class="text-xs font-bold text-gray-500 leading-relaxed">
            Login sebagai <span class="text-gray-800 font-black">@{githubUser.login}</span>. Pilih repo Public atau Private untuk langsung dibedah!
          </p>
        {:else}
          <div class="w-12 h-12 rounded-2xl bg-gray-100 border-2 border-gray-200 flex items-center justify-center text-2xl shrink-0">
            🛡️
          </div>
          <p class="text-xs font-bold text-gray-500 leading-relaxed">
            Login GitHub untuk mengimpor repository Public & Private kamu langsung ke visualizer kode.
          </p>
        {/if}
      </div>
      <button onclick={onOpenGithub} class="duo-btn duo-blue w-full py-2.5 text-xs">
        {githubUser ? 'Pilih Repo GitHub' : 'Login & Import Repo'}
      </button>
    </div>

    <!-- Card 2: Misi Harian -->
    <div class="duo-card p-5">
      <div class="flex items-center justify-between mb-4">
        <h3 class="font-black text-base text-gray-800">Misi Harian</h3>
        <button
          onclick={() => (activeTab = 'quests')}
          class="text-xs font-black text-[#1cb0f6] hover:underline uppercase cursor-pointer"
        >
          Lihat Semua
        </button>
      </div>

      <div class="space-y-4">
        <!-- Quest 1 -->
        <div class="flex items-center gap-3">
          <span class="text-2xl shrink-0">⚡</span>
          <div class="flex-1 min-w-0">
            <p class="text-xs font-black text-gray-700 mb-1.5">Dapatkan 150 XP</p>
            <div class="relative w-full h-4 bg-gray-200 rounded-full overflow-hidden">
              <div class="h-full bg-[#ffc800] rounded-full transition-all" style="width: {Math.min(100, Math.round((xp / 150) * 100))}%"></div>
              <span class="absolute inset-0 flex items-center justify-center text-[10px] font-black text-gray-600">
                {Math.min(xp, 150)} / 150
              </span>
            </div>
          </div>
          <span class="text-xl shrink-0">🧰</span>
        </div>

        <!-- Quest 2 -->
        <div class="flex items-center gap-3">
          <span class="text-2xl shrink-0">🎯</span>
          <div class="flex-1 min-w-0">
            <p class="text-xs font-black text-gray-700 mb-1.5">Selesaikan 1 pelajaran</p>
            <div class="relative w-full h-4 bg-gray-200 rounded-full overflow-hidden">
              <div class="h-full bg-[#58cc02] rounded-full transition-all" style="width: {Math.min(100, completedLessons * 100)}%"></div>
              <span class="absolute inset-0 flex items-center justify-center text-[10px] font-black text-gray-600">
                {Math.min(completedLessons, 1)} / 1
              </span>
            </div>
          </div>
          <span class="text-xl shrink-0">🧰</span>
        </div>

        <!-- Quest 3 -->
        <div class="flex items-center gap-3">
          <span class="text-2xl shrink-0">⏱️</span>
          <div class="flex-1 min-w-0">
            <p class="text-xs font-black text-gray-700 mb-1.5">Jawab 3 kuis benar</p>
            <div class="relative w-full h-4 bg-gray-200 rounded-full overflow-hidden">
              <div class="h-full bg-[#1cb0f6] rounded-full transition-all" style="width: {Math.min(100, Math.round((correctQuizzes / 3) * 100))}%"></div>
              <span class="absolute inset-0 flex items-center justify-center text-[10px] font-black text-gray-600">
                {Math.min(correctQuizzes, 3)} / 3
              </span>
            </div>
          </div>
          <span class="text-xl shrink-0">🧰</span>
        </div>
      </div>
    </div>
  </aside>

  <!-- ================= MOBILE BOTTOM NAVIGATION ================= -->
  <nav class="flex md:hidden fixed bottom-0 inset-x-0 bg-white border-t-2 border-gray-200 px-2 py-2 justify-around z-20">
    <button onclick={() => (activeTab = 'learn')} class="flex flex-col items-center gap-0.5 text-[10px] font-black {activeTab === 'learn' ? 'text-[#1cb0f6]' : 'text-gray-400'}">
      <img src={iconBook} alt="" class="w-6 h-6 object-contain" />
      <span>Belajar</span>
    </button>
    <button onclick={onOpenVisualizer} class="flex flex-col items-center gap-0.5 text-[10px] font-black text-gray-400">
      <img src={iconChecklist} alt="" class="w-6 h-6 object-contain" />
      <span>Bedah</span>
    </button>
    <button onclick={onOpenGithub} class="flex flex-col items-center gap-0.5 text-[10px] font-black text-gray-400">
      <img src={iconCloud} alt="" class="w-6 h-6 object-contain" />
      <span>GitHub</span>
    </button>
    <button onclick={() => (activeTab = 'quests')} class="flex flex-col items-center gap-0.5 text-[10px] font-black {activeTab === 'quests' ? 'text-[#1cb0f6]' : 'text-gray-400'}">
      <img src={iconMountain} alt="" class="w-6 h-6 object-contain" />
      <span>Misi</span>
    </button>
  </nav>
</div>
