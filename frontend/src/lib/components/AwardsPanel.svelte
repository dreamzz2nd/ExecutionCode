<script lang="ts">
  import FlatIcon from './FlatIcon.svelte';
  import type { EvaluatedAward } from '../awards';
  import iconBook from '../../assets/icons/awards/award-book.png';
  import iconCrown from '../../assets/icons/awards/award-crown.png';
  import iconDiamond from '../../assets/icons/awards/award-diamond.png';
  import iconFlame from '../../assets/icons/awards/award-flame.png';
  import iconGit from '../../assets/icons/awards/award-git.png';
  import iconTarget from '../../assets/icons/awards/award-target.png';
  import iconTerminal from '../../assets/icons/awards/award-terminal.png';

  const AWARD_IMAGE_MAP: Record<string, string> = {
    book: iconBook,
    crown: iconCrown,
    diamond: iconDiamond,
    flame: iconFlame,
    git: iconGit,
    target: iconTarget,
    bolt: iconTarget,
    terminal: iconTerminal
  };

  interface Props {
    awards: EvaluatedAward[];
    onNavigateTab: (tab: 'learn' | 'workspace') => void;
  }

  let { awards, onNavigateTab }: Props = $props();

  let filterMode = $state<'all' | 'unlocked' | 'locked'>('all');

  const unlockedAwards = $derived(awards.filter((a) => a.unlocked));
  const lockedAwards = $derived(awards.filter((a) => !a.unlocked));

  const visibleUnlocked = $derived(filterMode === 'locked' ? [] : unlockedAwards);
  const visibleLocked = $derived(filterMode === 'unlocked' ? [] : lockedAwards);

  const completionPct = $derived(
    awards.length > 0 ? Math.round((unlockedAwards.length / awards.length) * 100) : 0
  );
</script>

<div class="space-y-6">
  <!-- ================= HEADER MENU PENGHARGAAN ================= -->
  <div class="duo-card p-5 sm:p-6 bg-white space-y-4">
    <div class="flex flex-wrap items-start justify-between gap-4">
      <div class="space-y-1.5 max-w-xl">
        <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-700 text-[11px] font-black uppercase tracking-wider">
          <FlatIcon name="medal" sizeClass="w-3.5 h-3.5" />
          <span>Daftar Penghargaan • Dikelola Admin</span>
        </span>
        <h1 class="text-xl sm:text-2xl font-black text-gray-800 leading-tight">
          Penghargaan ExCode
        </h1>
        <p class="text-xs sm:text-sm font-bold text-gray-500 leading-relaxed">
          Pantau penghargaan yang sudah kamu raih maupun target yang masih terkunci beserta langkah untuk mendapatkannya.
        </p>
      </div>

      <div class="px-4 py-3 rounded-2xl bg-emerald-50 border-2 border-emerald-200 text-center min-w-[140px]">
        <p class="text-xl font-black text-[#58a700] leading-none">
          {unlockedAwards.length} / {awards.length}
        </p>
        <p class="text-[11px] font-extrabold text-emerald-700 mt-1">Tercapai ({completionPct}%)</p>
      </div>
    </div>

    <div class="w-full h-3 bg-gray-100 rounded-full overflow-hidden">
      <div
        class="h-full bg-[#58cc02] rounded-full transition-all duration-300"
        style="width: {completionPct}%"
      ></div>
    </div>

    <div class="flex flex-wrap items-center gap-2 pt-1">
      <button
        type="button"
        onclick={() => (filterMode = 'all')}
        class="px-3.5 py-1.5 rounded-xl border-2 text-xs font-black transition-colors cursor-pointer {filterMode === 'all'
          ? 'bg-[#ddf4ff] border-[#84d8ff] text-[#1899d6]'
          : 'bg-white border-gray-200 text-gray-500 hover:bg-gray-50'}"
      >
        Semua ({awards.length})
      </button>
      <button
        type="button"
        onclick={() => (filterMode = 'unlocked')}
        class="px-3.5 py-1.5 rounded-xl border-2 text-xs font-black transition-colors cursor-pointer {filterMode === 'unlocked'
          ? 'bg-emerald-50 border-[#58cc02] text-[#58a700]'
          : 'bg-white border-gray-200 text-gray-500 hover:bg-gray-50'}"
      >
        Sudah Dicapai ({unlockedAwards.length})
      </button>
      <button
        type="button"
        onclick={() => (filterMode = 'locked')}
        class="px-3.5 py-1.5 rounded-xl border-2 text-xs font-black transition-colors cursor-pointer {filterMode === 'locked'
          ? 'bg-amber-50 border-amber-300 text-amber-700'
          : 'bg-white border-gray-200 text-gray-500 hover:bg-gray-50'}"
      >
        Belum Dicapai ({lockedAwards.length})
      </button>
    </div>
  </div>

  <!-- ================= SUDAH DICAPAI ================= -->
  {#if visibleUnlocked.length > 0}
    <section class="space-y-3">
      <div class="flex items-center justify-between px-1">
        <h2 class="text-sm font-black uppercase tracking-wider text-[#58a700]">
          Penghargaan yang Sudah Dicapai ({visibleUnlocked.length})
        </h2>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        {#each visibleUnlocked as award}
          <div class="duo-card p-5 border-[#58cc02] bg-[#f7ffe5] space-y-4">
            <div class="flex items-start justify-between gap-3">
              <div class="flex items-start gap-3.5 min-w-0">
                <div class="w-12 h-12 rounded-2xl bg-[#58cc02]/15 text-[#58a700] flex items-center justify-center shrink-0 p-1.5">
                  {#if AWARD_IMAGE_MAP[award.icon]}
                    <img src={AWARD_IMAGE_MAP[award.icon]} alt="" class="w-full h-full object-contain" />
                  {:else}
                    <FlatIcon name={award.icon} sizeClass="w-6 h-6" />
                  {/if}
                </div>
                <div class="min-w-0 space-y-1">
                  <div class="flex flex-wrap items-center gap-1.5">
                    <span class="px-2 py-0.5 rounded-full bg-white border border-emerald-200 text-[10px] font-black text-[#58a700]">
                      Sudah Dicapai ✓
                    </span>
                    <span class="px-2 py-0.5 rounded-full bg-emerald-100/80 text-[10px] font-black text-emerald-800">
                      {award.category}
                    </span>
                  </div>
                  <h3 class="text-base font-black text-gray-800 leading-snug">{award.title}</h3>
                  <p class="text-xs font-bold text-gray-600 leading-relaxed">{award.summary}</p>
                </div>
              </div>
            </div>

            <div class="p-3.5 rounded-2xl bg-white/90 border border-emerald-200 space-y-2">
              <p class="text-[11px] font-black uppercase tracking-wider text-[#58a700]">
                Syarat yang Sudah Dipenuhi
              </p>
              <ul class="space-y-1.5">
                {#each award.steps as step, idx}
                  <li class="flex items-start gap-2 text-xs font-bold text-gray-700">
                    <span class="w-4 h-4 rounded-full bg-emerald-100 text-[#58a700] text-[10px] font-black flex items-center justify-center shrink-0 mt-0.5">
                      {idx + 1}
                    </span>
                    <span class="leading-snug">{step}</span>
                  </li>
                {/each}
              </ul>
            </div>

            <div class="flex items-center justify-between text-[11px] font-bold text-emerald-700/80">
              <span>Dibuat oleh: {award.createdBy}</span>
              <span class="font-black text-[#58a700]">{award.progressLabel}</span>
            </div>
          </div>
        {/each}
      </div>
    </section>
  {:else if filterMode === 'unlocked'}
    <div class="duo-card p-8 bg-white text-center space-y-2">
      <p class="text-sm font-black text-gray-700">Belum ada penghargaan yang dicapai.</p>
      <p class="text-xs font-bold text-gray-400">
        Pilih tab "Belum Dicapai" untuk melihat syarat apa saja yang perlu dilakukan.
      </p>
    </div>
  {/if}

  <!-- ================= BELUM DICAPAI ================= -->
  {#if visibleLocked.length > 0}
    <section class="space-y-3">
      <div class="flex items-center justify-between px-1">
        <h2 class="text-sm font-black uppercase tracking-wider text-gray-500">
          Penghargaan yang Belum Dicapai ({visibleLocked.length})
        </h2>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        {#each visibleLocked as award}
          {@const pct = Math.min(100, Math.round((award.progress / Math.max(1, award.target)) * 100))}
          <div class="duo-card p-5 bg-white space-y-4">
            <div class="flex items-start gap-3.5">
              <div class="w-12 h-12 rounded-2xl bg-gray-100 text-gray-500 flex items-center justify-center shrink-0 p-1.5">
                {#if AWARD_IMAGE_MAP[award.icon]}
                  <img src={AWARD_IMAGE_MAP[award.icon]} alt="" class="w-full h-full object-contain opacity-85" />
                {:else}
                  <FlatIcon name={award.icon} sizeClass="w-6 h-6" />
                {/if}
              </div>
              <div class="min-w-0 flex-1 space-y-1">
                <div class="flex flex-wrap items-center gap-1.5">
                  <span class="px-2 py-0.5 rounded-full bg-gray-100 text-[10px] font-black text-gray-500">
                    Belum Dicapai
                  </span>
                  <span class="px-2 py-0.5 rounded-full bg-sky-50 text-[10px] font-black text-[#1899d6]">
                    {award.category}
                  </span>
                </div>
                <h3 class="text-base font-black text-gray-800 leading-snug">{award.title}</h3>
                <p class="text-xs font-bold text-gray-500 leading-relaxed">{award.summary}</p>
              </div>
            </div>

            <div class="space-y-1.5">
              <div class="flex items-center justify-between text-[11px] font-black text-gray-500">
                <span>Progres Saat Ini</span>
                <span>{award.progressLabel}</span>
              </div>
              <div class="w-full h-2.5 bg-gray-100 rounded-full overflow-hidden">
                <div
                  class="h-full bg-[#1cb0f6] rounded-full transition-all duration-300"
                  style="width: {pct}%"
                ></div>
              </div>
            </div>

            <div class="p-3.5 rounded-2xl bg-gray-50 border border-gray-200 space-y-2">
              <p class="text-[11px] font-black uppercase tracking-wider text-[#1899d6]">
                Yang Harus Dilakukan
              </p>
              <ul class="space-y-1.5">
                {#each award.steps as step, idx}
                  <li class="flex items-start gap-2 text-xs font-bold text-gray-700">
                    <span class="w-4 h-4 rounded-full bg-sky-100 text-[#1899d6] text-[10px] font-black flex items-center justify-center shrink-0 mt-0.5">
                      {idx + 1}
                    </span>
                    <span class="leading-snug">{step}</span>
                  </li>
                {/each}
              </ul>
            </div>

            <div class="flex items-center justify-between gap-2 pt-0.5">
              <span class="text-[11px] font-bold text-gray-400">Dibuat oleh: {award.createdBy}</span>
              <button
                type="button"
                onclick={() => onNavigateTab(award.category === 'Bedah Kode' || award.category === 'Komunitas' ? 'workspace' : 'learn')}
                class="duo-btn duo-blue px-3.5 py-1.5 text-[11px] shrink-0"
              >
                {award.category === 'Bedah Kode' || award.category === 'Komunitas' ? 'Ke Bedah Kode →' : 'Mulai Belajar →'}
              </button>
            </div>
          </div>
        {/each}
      </div>
    </section>
  {:else if filterMode === 'locked'}
    <div class="duo-card p-8 bg-[#f7ffe5] border-[#58cc02] text-center space-y-2">
      <p class="text-sm font-black text-[#58a700]">Semua penghargaan sudah kamu capai!</p>
      <p class="text-xs font-bold text-emerald-700/80">
        Nantikan penghargaan baru berikutnya yang akan ditambahkan oleh Admin.
      </p>
    </div>
  {/if}
</div>
