<script lang="ts">
  import momoImg from '../../assets/momo.png';
  import ChallengePlayer from './ChallengePlayer.svelte';
  import QuestChestIcon from './QuestChestIcon.svelte';
  import {
    buildDailyQuests,
    DAILY_BONUS_CHEST_REQUIRED_CLAIMS,
    DAILY_BONUS_CHEST_REWARD,
    formatRewardParts,
    getResetCountdownLabel,
    normalizeDailyActivityStats,
    type DailyActivityStats,
    type DailyQuestItem,
    type DailyQuestReward
  } from '../quests';
  import type { ChallengeLessonSpec } from '../curriculum';

  interface Props {
    xp: number;
    hearts: number;
    energy: number;
    dailyStats: DailyActivityStats;
    onAnswerOutcome: (correct: boolean, isWarmupUnit1: boolean) => void;
    onRestoreHearts: () => void;
    onUseEnergyForHearts: () => boolean;
    onCompleteDailyChallenge: (questId: string, passed: boolean) => void;
    onClaimQuestReward: (questId: string, reward: DailyQuestReward) => void;
    onClaimBonusChest: () => void;
    onNavigateTab: (tab: 'learn' | 'workspace') => void;
  }

  let {
    xp,
    hearts,
    energy,
    dailyStats,
    onAnswerOutcome,
    onRestoreHearts,
    onUseEnergyForHearts,
    onCompleteDailyChallenge,
    onClaimQuestReward,
    onClaimBonusChest,
    onNavigateTab
  }: Props = $props();

  let activeChallenge = $state<{ questId: string; lesson: ChallengeLessonSpec } | null>(null);
  let rewardBanner = $state<string | null>(null);

  const normalizedStats = $derived(normalizeDailyActivityStats(dailyStats));
  const quests = $derived(buildDailyQuests(normalizedStats));
  const challengeQuests = $derived(quests.filter((q) => q.category === 'challenge'));
  const progressQuests = $derived(quests.filter((q) => q.category === 'progress'));
  const claimedCount = $derived(normalizedStats.claimedQuestIds.length);
  const canClaimBonusChest = $derived(
    claimedCount >= DAILY_BONUS_CHEST_REQUIRED_CLAIMS && !normalizedStats.bonusChestClaimed
  );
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
      if (q.challengeLesson) {
        activeChallenge = { questId: q.id, lesson: q.challengeLesson };
      } else if (q.actionTarget === 'workspace') {
        onNavigateTab('workspace');
      } else {
        onNavigateTab('learn');
      }
    }
  }

  function handleClaimChest() {
    if (!canClaimBonusChest) return;
    onClaimBonusChest();
    const summary = formatRewardParts(DAILY_BONUS_CHEST_REWARD).join(', ');
    showRewardNotice(`Peti Bonus Misi Harian terbuka: ${summary}!`);
  }

  function handleExchangeEnergy() {
    if (energy <= 0) return;
    const ok = onUseEnergyForHearts();
    if (ok) {
      showRewardNotice('1 Batre Energi digunakan: +2 Nyawa berhasil dipulihkan!');
    }
  }
</script>

{#if activeChallenge}
  <ChallengePlayer
    lesson={activeChallenge.lesson}
    languageLabel="Misi Harian"
    {hearts}
    {energy}
    exitLabel="Misi Harian"
    {onAnswerOutcome}
    {onRestoreHearts}
    {onUseEnergyForHearts}
    onComplete={(res) => {
      const finishedId = activeChallenge!.questId;
      activeChallenge = null;
      onCompleteDailyChallenge(finishedId, res.passed);
      if (res.passed) {
        showRewardNotice('Tantangan selesai! Klik peti harta atau tombol Klaim pada misi di bawah.');
      }
    }}
    onExit={() => (activeChallenge = null)}
  />
{:else}
  <div class="space-y-5">
    <!-- Ringkasan Resource (Batre Energi, Nyawa, EXP) -->
    <div class="duo-card p-4 sm:p-5 bg-white space-y-3.5">
      <div class="grid grid-cols-3 gap-2.5">
        <div class="p-3 rounded-2xl border-2 border-amber-200 bg-amber-50/70 flex items-center gap-2.5">
          <div class="w-9 h-9 rounded-xl bg-amber-100 text-amber-600 flex items-center justify-center shrink-0">
            <svg class="w-5 h-5" viewBox="0 0 24 24" fill="currentColor">
              <path d="M16 7H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-6a2 2 0 0 0-2-2zm4 3v4h1a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1h-1zm-9.5-1.5L7.5 13H10l-.5 3.5 3-4.5H10l.5-3.5z" />
            </svg>
          </div>
          <div class="min-w-0">
            <p class="text-base font-black text-amber-600 leading-none">{energy}</p>
            <p class="text-[11px] font-extrabold text-amber-700/80 truncate mt-0.5">Batre Energi</p>
          </div>
        </div>

        <div class="p-3 rounded-2xl border-2 border-rose-200 bg-rose-50/70 flex items-center gap-2.5">
          <div class="w-9 h-9 rounded-xl bg-rose-100 text-rose-500 flex items-center justify-center shrink-0">
            <svg class="w-5 h-5" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
            </svg>
          </div>
          <div class="min-w-0">
            <p class="text-base font-black text-rose-600 leading-none">{hearts}</p>
            <p class="text-[11px] font-extrabold text-rose-700/80 truncate mt-0.5">Nyawa</p>
          </div>
        </div>

        <div class="p-3 rounded-2xl border-2 border-sky-200 bg-sky-50/70 flex items-center gap-2.5">
          <div class="w-9 h-9 rounded-xl bg-sky-100 text-[#1cb0f6] flex items-center justify-center shrink-0">
            <svg class="w-5 h-5" viewBox="0 0 24 24" fill="currentColor">
              <path d="M6 3h12l4 6-10 12L2 9l4-6z" />
            </svg>
          </div>
          <div class="min-w-0">
            <p class="text-base font-black text-[#1899d6] leading-none">{xp}</p>
            <p class="text-[11px] font-extrabold text-sky-700/80 truncate mt-0.5">Total EXP</p>
          </div>
        </div>
      </div>

      <div class="flex flex-wrap items-center justify-between gap-3 px-3 py-2.5 rounded-2xl bg-gray-50 border border-gray-200">
        <p class="text-xs font-bold text-gray-600">
          🔋 Tukar <span class="font-black text-gray-800">1 Batre Energi</span> untuk memulihkan <span class="font-black text-rose-600">+2 Nyawa</span>.
        </p>
        <button
          type="button"
          disabled={energy <= 0}
          onclick={handleExchangeEnergy}
          class="duo-btn duo-outline px-3 py-1.5 text-[11px] bg-white! shrink-0"
        >
          Tukar 1 Batre → +2 Nyawa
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

    <!-- ================= KARTU UTAMA MISI HARIAN (GAYA DUOLINGO) ================= -->
    <div class="bg-[#131f24] border-2 border-[#253740] border-b-4 rounded-2xl p-5 sm:p-6 text-white space-y-5 shadow-sm">
      <div class="flex items-center justify-between">
        <span class="text-xs sm:text-sm font-black tracking-wider uppercase text-[#8ba1ac]">
          MISI HARIAN • TANTANGAN KODE
        </span>
        <span class="inline-flex items-center gap-1.5 text-xs sm:text-sm font-black text-[#8ba1ac]">
          <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24">
            <circle cx="12" cy="12" r="9" />
            <path stroke-linecap="round" d="M12 7v5l3 2" />
          </svg>
          {resetLabel}
        </span>
      </div>

      <div class="space-y-5">
        {#each challengeQuests as quest, idx}
          {@const variant = chestVariantForIndex(idx)}
          {@const readyToClaim = quest.isCompleted && !quest.isClaimed}
          {@const pct = Math.min(100, Math.round((quest.progress / quest.target) * 100))}
          <div class="flex items-center justify-between gap-4">
            <div class="flex-1 min-w-0 space-y-2">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <h3 class="text-base sm:text-lg font-black text-white leading-snug">
                  {quest.title}
                </h3>
                <span
                  class="px-2 py-0.5 rounded-full text-[10px] font-black {quest.reward.energy
                    ? 'bg-amber-400/20 text-amber-300'
                    : quest.reward.hearts
                      ? 'bg-rose-400/20 text-rose-300'
                      : 'bg-sky-400/20 text-sky-300'}"
                >
                  {formatRewardParts(quest.reward).join(' • ')}
                </span>
              </div>

              <!-- Progress Pill Bar (seperti gambar) -->
              <div class="relative w-full h-6 bg-[#37464f] rounded-full overflow-hidden">
                <div
                  class="h-full {barColorForVariant(variant, quest.isCompleted)} rounded-full transition-all duration-300"
                  style="width: {pct}%"
                ></div>
                <span class="absolute inset-0 flex items-center justify-center text-xs font-black text-[#dce6eb] tabular-nums">
                  {quest.progress} / {quest.target}
                </span>
              </div>

              <div class="flex items-center justify-between gap-2 pt-0.5">
                <p class="text-[11px] font-bold text-[#8ba1ac] truncate">{quest.description}</p>
                {#if quest.isClaimed}
                  <span class="text-[11px] font-black text-[#58cc02] shrink-0">Diklaim ✓</span>
                {:else if readyToClaim}
                  <button
                    type="button"
                    onclick={() => handleClaimQuest(quest)}
                    class="px-3 py-1 rounded-xl bg-[#58cc02] hover:bg-[#61e002] text-white text-[11px] font-black uppercase cursor-pointer shrink-0"
                  >
                    Klaim Hadiah
                  </button>
                {:else}
                  <button
                    type="button"
                    onclick={() => handleChestOrRowAction(quest)}
                    class="px-3 py-1 rounded-xl bg-[#1f323b] hover:bg-[#2a424d] border border-[#37464f] text-[#56c8ff] text-[11px] font-black uppercase cursor-pointer shrink-0"
                  >
                    Mulai →
                  </button>
                {/if}
              </div>
            </div>

            <button
              type="button"
              onclick={() => handleChestOrRowAction(quest)}
              title={readyToClaim
                ? `Klaim ${formatRewardParts(quest.reward).join(' + ')}`
                : quest.isClaimed
                  ? 'Sudah diklaim'
                  : 'Klik untuk mulai tantangan'}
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

    <!-- ================= KARTU TARGET AKTIVITAS & PETI BONUS ================= -->
    <div class="bg-[#131f24] border-2 border-[#253740] border-b-4 rounded-2xl p-5 sm:p-6 text-white space-y-5 shadow-sm">
      <div class="flex items-center justify-between">
        <span class="text-xs sm:text-sm font-black tracking-wider uppercase text-[#8ba1ac]">
          TARGET BELAJAR HARIAN
        </span>
        <span class="text-xs font-black text-[#58cc02]">
          {claimedCount} / {DAILY_BONUS_CHEST_REQUIRED_CLAIMS} Peti Bonus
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
                <h3 class="text-base sm:text-lg font-black text-white leading-snug">
                  {quest.title}
                </h3>
                <span class="px-2 py-0.5 rounded-full text-[10px] font-black bg-[#22343d] text-[#ffd900]">
                  {formatRewardParts(quest.reward).join(' • ')}
                </span>
              </div>

              <div class="relative w-full h-6 bg-[#37464f] rounded-full overflow-hidden">
                <div
                  class="h-full {barColorForVariant(variant, quest.isCompleted)} rounded-full transition-all duration-300"
                  style="width: {pct}%"
                ></div>
                <span class="absolute inset-0 flex items-center justify-center text-xs font-black text-[#dce6eb] tabular-nums">
                  {quest.progress} / {quest.target}
                </span>
              </div>

              <div class="flex items-center justify-between gap-2 pt-0.5">
                <p class="text-[11px] font-bold text-[#8ba1ac] truncate">{quest.description}</p>
                {#if quest.isClaimed}
                  <span class="text-[11px] font-black text-[#58cc02] shrink-0">Diklaim ✓</span>
                {:else if readyToClaim}
                  <button
                    type="button"
                    onclick={() => handleClaimQuest(quest)}
                    class="px-3 py-1 rounded-xl bg-[#58cc02] hover:bg-[#61e002] text-white text-[11px] font-black uppercase cursor-pointer shrink-0"
                  >
                    Klaim Hadiah
                  </button>
                {:else}
                  <button
                    type="button"
                    onclick={() => handleChestOrRowAction(quest)}
                    class="px-3 py-1 rounded-xl bg-[#1f323b] hover:bg-[#2a424d] border border-[#37464f] text-[#56c8ff] text-[11px] font-black uppercase cursor-pointer shrink-0"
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

      <!-- Peti Bonus Gabungan -->
      <div class="pt-4 border-t border-[#253740] flex items-center justify-between gap-4">
        <div class="flex-1 min-w-0 space-y-2">
          <div class="flex items-center justify-between gap-2">
            <h4 class="text-sm sm:text-base font-black text-[#ffd900]">Peti Bonus Harian</h4>
            <span class="text-[10px] font-black text-[#8ba1ac]">
              +3 Batre • +2 Nyawa • +80 EXP
            </span>
          </div>
          <div class="relative w-full h-6 bg-[#37464f] rounded-full overflow-hidden">
            <div
              class="h-full bg-[#ffc800] rounded-full transition-all duration-300"
              style="width: {Math.min(100, Math.round((claimedCount / DAILY_BONUS_CHEST_REQUIRED_CLAIMS) * 100))}%"
            ></div>
            <span class="absolute inset-0 flex items-center justify-center text-xs font-black text-[#dce6eb] tabular-nums">
              {Math.min(claimedCount, DAILY_BONUS_CHEST_REQUIRED_CLAIMS)} / {DAILY_BONUS_CHEST_REQUIRED_CLAIMS} Misi
            </span>
          </div>
        </div>

        <button
          type="button"
          disabled={!canClaimBonusChest && !normalizedStats.bonusChestClaimed}
          onclick={handleClaimChest}
          class="cursor-pointer disabled:cursor-not-allowed bg-transparent border-0 p-0 shrink-0"
          title={canClaimBonusChest ? 'Klaim Peti Bonus!' : 'Klaim 3 misi untuk membuka peti'}
        >
          <QuestChestIcon
            variant="red"
            isOpen={normalizedStats.bonusChestClaimed}
            isReady={canClaimBonusChest}
            sizeClass="w-16 h-14"
          />
        </button>
      </div>
    </div>
  </div>
{/if}
