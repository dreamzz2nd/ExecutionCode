<script lang="ts">
  import momoImg from '../../assets/momo.png';
  import QuestChestIcon from './QuestChestIcon.svelte';
  import FlatIcon from './FlatIcon.svelte';
  import {
    buildDailyQuests,
    formatRewardParts,
    getResetCountdownLabel,
    normalizeDailyActivityStats,
    type DailyActivityStats,
    type DailyQuestItem,
    type DailyQuestReward
  } from '../quests';

  interface Props {
    xp: number;
    hearts: number;
    energy: number;
    dailyStats: DailyActivityStats;
    onUseEnergyForHearts: () => boolean;
    onClaimQuestReward: (questId: string, reward: DailyQuestReward) => void;
    onNavigateTab: (tab: 'learn' | 'workspace') => void;
  }

  let {
    xp,
    hearts,
    energy,
    dailyStats,
    onUseEnergyForHearts,
    onClaimQuestReward,
    onNavigateTab
  }: Props = $props();

  let rewardBanner = $state<string | null>(null);

  const normalizedStats = $derived(
    normalizeDailyActivityStats(dailyStats, dailyStats.dateKey || undefined)
  );
  const quests = $derived(buildDailyQuests(normalizedStats));
  const progressQuests = $derived(quests.filter((q) => q.category === 'progress'));
  const resetLabel = $derived(getResetCountdownLabel());

  const CHEST_VARIANTS: Array<'blue' | 'purple' | 'red'> = ['blue', 'purple', 'red'];

  function chestVariantForIndex(idx: number): 'blue' | 'purple' | 'red' {
    return CHEST_VARIANTS[idx % CHEST_VARIANTS.length];
  }

  function barColorForVariant(variant: 'blue' | 'purple' | 'red', isDone: boolean): string {
    if (isDone) return 'bg-[#58cc02]';
    if (variant === 'purple') return 'bg-[#a855f7]';
    if (variant === 'red') return 'bg-[#ff4b4b]';
    return 'bg-[#1cb0f6]';
  }

  function showRewardNotice(text: string) {
    rewardBanner = text;
  }

  function handleClaimQuest(q: DailyQuestItem) {
    if (!q.isCompleted || q.isClaimed) return;
    onClaimQuestReward(q.id, q.reward);
    const summary = formatRewardParts(q.reward).join(', ');
    showRewardNotice(`Hadiah "${q.title}" diklaim: ${summary}!`);
  }

  function handleChestOrRowAction(q: DailyQuestItem) {
    if (q.isCompleted && !q.isClaimed) {
      handleClaimQuest(q);
      return;
    }
    if (!q.isCompleted) {
      if (q.actionTarget === 'workspace') {
        onNavigateTab('workspace');
      } else {
        onNavigateTab('learn');
      }
    }
  }

  function handleExchangeEnergy() {
    if (energy <= 0) return;
    const ok = onUseEnergyForHearts();
    if (ok) {
      showRewardNotice('1 Batre Energi digunakan: +2 Nyawa berhasil dipulihkan!');
    }
  }
</script>

  <div class="space-y-5">
    <!-- Ringkasan Resource (Hanya Icon & Angka) -->
    <div class="duo-card p-4 sm:p-5 bg-white space-y-3.5">
      <div class="grid grid-cols-3 gap-2.5">
        <div
          class="p-3 rounded-2xl border-2 border-amber-200 bg-amber-50/70 flex items-center justify-center gap-2.5"
          title="Batre Energi: {energy}/25"
        >
          <div class="w-9 h-9 rounded-xl bg-amber-100 text-amber-600 flex items-center justify-center shrink-0">
            <svg class="w-5 h-5" viewBox="0 0 24 24" fill="currentColor">
              <path d="M16 7H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-6a2 2 0 0 0-2-2zm4 3v4h1a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1h-1zm-9.5-1.5L7.5 13H10l-.5 3.5 3-4.5H10l.5-3.5z" />
            </svg>
          </div>
          <span class="text-base sm:text-lg font-black text-amber-600 leading-none tabular-nums">{energy}/25</span>
        </div>

        <div
          class="p-3 rounded-2xl border-2 border-rose-200 bg-rose-50/70 flex items-center justify-center gap-2.5"
          title="Nyawa: {hearts}/5"
        >
          <div class="w-9 h-9 rounded-xl bg-rose-100 text-rose-500 flex items-center justify-center shrink-0">
            <svg class="w-5 h-5" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
            </svg>
          </div>
          <span class="text-base sm:text-lg font-black text-rose-600 leading-none tabular-nums">{hearts}/5</span>
        </div>

        <div
          class="p-3 rounded-2xl border-2 border-sky-200 bg-sky-50/70 flex items-center justify-center gap-2.5"
          title="Permata: {xp}"
        >
          <div class="w-9 h-9 rounded-xl bg-sky-100 text-[#1cb0f6] flex items-center justify-center shrink-0">
            <svg class="w-5 h-5" viewBox="0 0 24 24" fill="currentColor">
              <path d="M6 3h12l4 6-10 12L2 9l4-6z" />
            </svg>
          </div>
          <span class="text-base sm:text-lg font-black text-[#1899d6] leading-none tabular-nums">{xp}</span>
        </div>
      </div>

        <div class="flex flex-wrap items-center justify-between gap-3 px-3 py-2.5 rounded-2xl bg-gray-50 border border-gray-200">
          <p class="text-xs font-bold text-gray-600 flex flex-wrap items-center gap-1">
            <FlatIcon name="battery" sizeClass="w-4 h-4 text-amber-500" />
            <span>Tukar <span class="font-black text-gray-800">1 Batre Energi</span> untuk memulihkan <span class="font-black text-rose-600">+2 Nyawa</span> (maks. 5).</span>
          </p>
          <button
            type="button"
            disabled={energy <= 0 || hearts >= 5}
            onclick={handleExchangeEnergy}
            class="duo-btn duo-outline px-3 py-1.5 text-[11px] bg-white! shrink-0"
          >
            {hearts >= 5 ? 'Nyawa Penuh (5/5)' : 'Tukar 1 Batre → +2 Nyawa'}
          </button>
        </div>
    </div>

    {#if rewardBanner}
      <div class="duo-card p-4 bg-[#d7ffb8] border-[#58cc02] flex items-center justify-between gap-3 animate-pop">
        <div class="flex items-center gap-3">
          <img src={momoImg} alt="Momo" class="w-9 h-9 object-contain shrink-0" />
          <p class="text-xs sm:text-sm font-black text-[#468700]">{rewardBanner}</p>
        </div>
        <button
          type="button"
          onclick={() => (rewardBanner = null)}
          class="text-xs font-black text-[#58a700] hover:underline cursor-pointer shrink-0"
        >
          Tutup
        </button>
      </div>
    {/if}

    <!-- ================= KARTU MISI HARIAN ================= -->
    <div class="duo-card p-5 sm:p-6 bg-white space-y-5">
      <div class="flex items-center justify-between">
        <span class="text-xs sm:text-sm font-black tracking-wider uppercase text-gray-400">
          MISI HARIAN
        </span>
        <span class="inline-flex items-center gap-1.5 text-xs sm:text-sm font-black text-gray-400">
          <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24">
            <circle cx="12" cy="12" r="9" />
            <path stroke-linecap="round" d="M12 7v5l3 2" />
          </svg>
          {resetLabel}
        </span>
      </div>

      <div class="space-y-5">
        {#each progressQuests as quest, idx}
          {@const variant = chestVariantForIndex(idx)}
          {@const readyToClaim = quest.isCompleted && !quest.isClaimed}
          {@const pct = Math.min(100, Math.round((quest.progress / quest.target) * 100))}
          <div class="flex items-center justify-between gap-4">
            <div class="flex-1 min-w-0 space-y-2">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <h3 class="text-base sm:text-lg font-black text-gray-800 leading-snug">
                  {quest.title}
                </h3>
                <span class="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-amber-100 text-amber-700">
                  {formatRewardParts(quest.reward).join(' • ')}
                </span>
              </div>

              <div class="relative w-full h-6 bg-gray-200 rounded-full overflow-hidden">
                <div
                  class="h-full {barColorForVariant(variant, quest.isCompleted)} rounded-full transition-all duration-300"
                  style="width: {pct}%"
                ></div>
                <span class="absolute inset-0 flex items-center justify-center text-xs font-black tabular-nums {pct >= 55 ? 'text-white' : 'text-gray-600'}">
                  {quest.progress} / {quest.target}
                </span>
              </div>

              <div class="flex items-center justify-between gap-2 pt-0.5">
                <p class="text-[11px] font-bold text-gray-400 truncate">{quest.description}</p>
                {#if quest.isClaimed}
                  <span class="text-[11px] font-black text-[#58a700] shrink-0">Diklaim ✓</span>
                {:else if readyToClaim}
                  <button
                    type="button"
                    onclick={() => handleClaimQuest(quest)}
                    class="duo-btn duo-green px-3 py-1 text-[11px] shrink-0"
                  >
                    Klaim Hadiah
                  </button>
                {:else}
                  <button
                    type="button"
                    onclick={() => handleChestOrRowAction(quest)}
                    class="duo-btn duo-outline px-3 py-1 text-[11px] bg-white! shrink-0"
                  >
                    {quest.actionTarget === 'workspace' ? 'Bedah Kode →' : 'Belajar →'}
                  </button>
                {/if}
              </div>
            </div>

            <button
              type="button"
              onclick={() => handleChestOrRowAction(quest)}
              class="cursor-pointer transition-transform hover:scale-105 active:scale-95 bg-transparent border-0 p-0 shrink-0"
            >
              <QuestChestIcon
                {variant}
                isOpen={quest.isClaimed}
                isReady={readyToClaim}
                sizeClass="w-16 h-14"
              />
            </button>
          </div>
        {/each}
      </div>
    </div>
  </div>
