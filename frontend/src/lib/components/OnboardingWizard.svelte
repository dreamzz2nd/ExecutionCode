<script lang="ts">
  import momoImg from '../../assets/momo.png';
  import TechIcon from './TechIcon.svelte';
  import { sound } from '../audio';
  import type { LanguageId } from '../languages';
  import {
    EXPERIENCE_OPTIONS,
    EXPLANATION_STYLE_OPTIONS,
    GOAL_OPTIONS,
    ONBOARDING_LANGUAGE_CHOICES,
    STARTER_LANGUAGE_IDS,
    getOnboardingLanguageOption,
    type ExperienceLevel,
    type ExplanationStyle,
    type LearningGoal,
    type OnboardingLanguageChoice,
    type UserOnboardingProfile
  } from '../onboarding';

  interface Props {
    userName?: string;
    initialProfile?: UserOnboardingProfile | null;
    onComplete: (profile: UserOnboardingProfile) => void;
    onCancel?: () => void;
  }

  let {
    userName = '',
    initialProfile = null,
    onComplete,
    onCancel
  }: Props = $props();

  const TOTAL_STEPS = 5;

  let step = $state(0);
  let experienceLevel = $state<ExperienceLevel | null>(null);
  let usedLanguages = $state<string[]>([]);
  let favoriteLanguage = $state<LanguageId | null>(null);
  let mainGoal = $state<LearningGoal | null>(null);
  let explanationStyle = $state<ExplanationStyle | null>(null);
  let limitWarning = $state(false);
  let syncedInitial = false;

  $effect(() => {
    if (!syncedInitial && initialProfile) {
      syncedInitial = true;
      experienceLevel = initialProfile.experienceLevel;
      usedLanguages = [...initialProfile.usedLanguages];
      favoriteLanguage = initialProfile.favoriteLanguage;
      mainGoal = initialProfile.mainGoal;
      explanationStyle = initialProfile.explanationStyle;
    }
  });

  const displayUserName = $derived(userName.trim() || 'Teman');

  const stepQuestions = $derived([
    `Halo ${displayUserName}, seberapa jauh pengalaman kamu dalam pemrograman?`,
    'Pilih maksimal 3 bahasa yang pernah kamu gunakan?',
    'Dari bahasa yang kamu pilih, mana yang paling kamu sukai?',
    'Apa tujuan utama kamu menggunakan bedah kode?',
    'Penjelasan seperti apa yang paling membantu kamu?'
  ] as const);

  const favoriteChoices = $derived.by((): OnboardingLanguageChoice[] => {
    const picked = usedLanguages
      .filter((id) => id !== 'none')
      .map((id) => getOnboardingLanguageOption(id))
      .filter((item): item is OnboardingLanguageChoice => Boolean(item));

    if (picked.length > 0) return picked;

    return STARTER_LANGUAGE_IDS
      .map((id) => getOnboardingLanguageOption(id))
      .filter((item): item is OnboardingLanguageChoice => Boolean(item));
  });

  // Pastikan favoriteLanguage tetap sinkron dengan pilihan pada langkah 2
  $effect(() => {
    const validIds = favoriteChoices.map((c) => c.id);
    if (favoriteLanguage && !validIds.includes(favoriteLanguage)) {
      favoriteLanguage = null;
    }
    if (step === 2 && !favoriteLanguage && favoriteChoices.length === 1) {
      favoriteLanguage = favoriteChoices[0].id as LanguageId;
    }
  });

  const momoSubHint = $derived.by(() => {
    if (step === 0) {
      const matched = EXPERIENCE_OPTIONS.find((o) => o.id === experienceLevel);
      if (matched) return matched.momoReaction;
      return 'Biar Momo kenal levelmu dulu sebelum mulai membedah kode.';
    }
    if (step === 1) {
      if (limitWarning) {
        return 'Maksimal 3 bahasa ya! Klik salah satu yang sudah dipilih kalau mau ganti.';
      }
      if (usedLanguages.includes('none')) {
        return 'Tidak masalah! Semua orang mulai dari nol, nanti Momo siapkan bahasa paling ramah.';
      }
      if (usedLanguages.length > 0) {
        return `Mantap! Terpilih ${usedLanguages.length} dari maksimal 3 bahasa.`;
      }
      return 'Pilih 1 sampai 3 bahasa yang pernah kamu coba atau pakai sebelumnya.';
    }
    if (step === 2) {
      if (usedLanguages.includes('none')) {
        return 'Karena kamu baru mulai, pilih 1 bahasa yang paling bikin kamu penasaran!';
      }
      if (favoriteLanguage) {
        const label = getOnboardingLanguageOption(favoriteLanguage)?.label ?? favoriteLanguage;
        return `Sip! ${label} akan jadi bahasa utama rekomendasi di workspace-mu.`;
      }
      return 'Pilih satu yang paling bikin kamu nyaman saat ngoding.';
    }
    if (step === 3) {
      const matched = GOAL_OPTIONS.find((o) => o.id === mainGoal);
      return matched
        ? matched.momoReaction
        : 'Beri tahu Momo target utamamu supaya jalur belajar & workspace-nya pas.';
    }
    const matched = EXPLANATION_STYLE_OPTIONS.find((o) => o.id === explanationStyle);
    return matched
      ? matched.momoReaction
      : 'Gaya ini juga dipakai Momo & AI saat menjabarkan kode untukmu nanti.';
  });

  const canContinue = $derived.by(() => {
    if (step === 0) return experienceLevel !== null;
    if (step === 1) return usedLanguages.length >= 1 && usedLanguages.length <= 3;
    if (step === 2) return favoriteLanguage !== null;
    if (step === 3) return mainGoal !== null;
    return explanationStyle !== null;
  });

  const progressPercent = $derived(((step + 1) / TOTAL_STEPS) * 100);
  const selectedLangCount = $derived(usedLanguages.includes('none') ? 0 : usedLanguages.length);
  const noneSelected = $derived(usedLanguages.includes('none'));

  function selectExperience(id: ExperienceLevel) {
    experienceLevel = id;
    sound.playStep();
  }

  function toggleUsedLanguage(id: string) {
    limitWarning = false;
    if (id === 'none') {
      usedLanguages = usedLanguages.includes('none') ? [] : ['none'];
      sound.playStep();
      return;
    }

    const withoutNone = usedLanguages.filter((item) => item !== 'none');
    if (withoutNone.includes(id)) {
      usedLanguages = withoutNone.filter((item) => item !== id);
      sound.playStep();
      return;
    }

    if (withoutNone.length >= 3) {
      limitWarning = true;
      sound.playError();
      return;
    }

    usedLanguages = [...withoutNone, id];
    sound.playStep();
  }

  function selectFavorite(id: LanguageId) {
    favoriteLanguage = id;
    sound.playStep();
  }

  function selectGoal(id: LearningGoal) {
    mainGoal = id;
    sound.playStep();
  }

  function selectExplanationStyle(id: ExplanationStyle) {
    explanationStyle = id;
    sound.playStep();
  }

  function handleBack() {
    if (step > 0) {
      limitWarning = false;
      step -= 1;
      sound.playStep();
      return;
    }
    onCancel?.();
  }

  function handleNext() {
    if (!canContinue) return;
    limitWarning = false;

    if (step < TOTAL_STEPS - 1) {
      step += 1;
      sound.playStep();
      return;
    }

    if (!experienceLevel || !favoriteLanguage || !mainGoal || !explanationStyle) return;
    sound.playFanfare();
    onComplete({
      experienceLevel,
      usedLanguages: [...usedLanguages],
      favoriteLanguage,
      mainGoal,
      explanationStyle,
      completedAt: Date.now()
    });
  }
</script>

<div class="min-h-screen bg-white text-[#3c3c3c] flex flex-col justify-between">
  <!-- ================= TOP PROGRESS BAR (DUOLINGO STYLE) ================= -->
  <header class="w-full max-w-4xl mx-auto px-5 sm:px-8 pt-6 pb-3 flex items-center gap-4">
    {#if step > 0 || onCancel}
      <button
        type="button"
        onclick={handleBack}
        aria-label={step > 0 ? 'Kembali ke pertanyaan sebelumnya' : 'Tutup kuesioner'}
        class="w-10 h-10 rounded-xl border-2 border-gray-200 hover:bg-gray-100 text-gray-500 flex items-center justify-center transition-colors cursor-pointer shrink-0"
      >
        <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2.8" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" d="M15 19l-7-7 7-7" />
        </svg>
      </button>
    {:else}
      <div class="w-10 h-10 shrink-0" aria-hidden="true"></div>
    {/if}

    <div
      class="flex-1 h-4 bg-gray-200 rounded-full overflow-hidden relative"
      role="progressbar"
      aria-valuenow={step + 1}
      aria-valuemin={1}
      aria-valuemax={TOTAL_STEPS}
    >
      <div
        class="h-full bg-[#58cc02] rounded-full transition-all duration-300 ease-out relative"
        style="width: {progressPercent}%"
      >
        <div class="absolute inset-x-2 top-1 h-1 bg-white/30 rounded-full"></div>
      </div>
    </div>

    <span class="text-xs font-black text-gray-400 tabular-nums shrink-0 min-w-10 text-right">
      {step + 1} / {TOTAL_STEPS}
    </span>
  </header>

  <!-- ================= MAIN QUESTION AREA ================= -->
  <main class="flex-1 w-full max-w-3xl mx-auto px-5 sm:px-8 py-4 sm:py-6 flex flex-col justify-center">
    <!-- Momo Mascot + Speech Bubble -->
    {#key step}
      <div class="flex items-start sm:items-center gap-4 sm:gap-5 mb-7 animate-pop">
        <div class="w-18 h-18 sm:w-22 sm:h-22 rounded-3xl bg-amber-50 border-2 border-amber-200 border-b-4 flex items-center justify-center shrink-0 p-1.5 shadow-2xs">
          <img src={momoImg} alt="Momo Pemandu ExCode" class="w-full h-full object-contain select-none" />
        </div>

        <div class="relative flex-1 bg-white border-2 border-gray-200 border-b-4 rounded-2xl px-4 sm:px-5 py-3.5 sm:py-4">
          <span
            class="hidden sm:block absolute -left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 bg-white border-l-2 border-b-2 border-gray-200 rotate-45"
            aria-hidden="true"
          ></span>
          <p class="text-[11px] font-black uppercase tracking-wider text-[#58cc02] mb-1">
            Momo • Pertanyaan {step + 1} dari {TOTAL_STEPS}
          </p>
          <h1 class="text-lg sm:text-2xl font-black text-[#2b2b2b] leading-snug">
            {stepQuestions[step]}
          </h1>
          <p class="text-xs sm:text-sm font-bold mt-1.5 {limitWarning ? 'text-rose-500' : 'text-gray-500'}">
            {momoSubHint}
          </p>
        </div>
      </div>
    {/key}

    <!-- Step 1: Pengalaman Pemrograman -->
    {#if step === 0}
      <div class="grid grid-cols-1 gap-3">
        {#each EXPERIENCE_OPTIONS as opt}
          {@const selected = experienceLevel === opt.id}
          <button
            type="button"
            onclick={() => selectExperience(opt.id)}
            aria-pressed={selected}
            class="duo-outline {selected ? 'selected' : ''} w-full px-5 py-4 rounded-2xl text-left flex items-center justify-between gap-4 cursor-pointer transition-all"
          >
            <div>
              <p class="font-black text-sm sm:text-base">{opt.title}</p>
              <p class="text-xs font-bold {selected ? 'text-[#1899d6]/80' : 'text-gray-400'} mt-0.5">
                {opt.description}
              </p>
            </div>
            <div
              class="w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 {selected
                ? 'bg-[#1cb0f6] border-[#1899d6] text-white'
                : 'border-gray-300 bg-white'}"
            >
              {#if selected}
                <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="3" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" />
                </svg>
              {/if}
            </div>
          </button>
        {/each}
      </div>

    <!-- Step 2: Pilih Maksimal 3 Bahasa -->
    {:else if step === 1}
      <div class="space-y-4">
        <div class="flex items-center justify-between px-1">
          <span class="text-xs font-black uppercase tracking-wider text-gray-400">
            Pilih maksimal 3 bahasa
          </span>
          <span
            class="px-3 py-1 rounded-full text-xs font-black {selectedLangCount === 3
              ? 'bg-[#ddf4ff] text-[#1899d6]'
              : 'bg-gray-100 text-gray-500'}"
          >
            {usedLanguages.includes('none') ? 'Baru mulai' : `${selectedLangCount} / 3 dipilih`}
          </span>
        </div>

        <div class="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3">
          {#each ONBOARDING_LANGUAGE_CHOICES.filter((l) => l.id !== 'none') as lang}
            {@const selected = usedLanguages.includes(lang.id)}
            {@const maxedOut = !selected && selectedLangCount >= 3}
            <button
              type="button"
              onclick={() => toggleUsedLanguage(lang.id)}
              aria-pressed={selected}
              class="duo-outline {selected ? 'selected' : ''} {maxedOut ? 'opacity-55' : ''} px-3.5 py-3 rounded-2xl text-left flex items-center gap-3 cursor-pointer transition-all"
            >
              <TechIcon name={lang.iconFileName} sizeClass="w-7 h-7" />
              <div class="min-w-0 flex-1">
                <p class="font-black text-xs sm:text-sm truncate">{lang.label}</p>
                <p class="text-[10px] font-bold {selected ? 'text-[#1899d6]/80' : 'text-gray-400'} truncate">
                  {lang.subtitle}
                </p>
              </div>
            </button>
          {/each}
        </div>

        <!-- Opsi Belum Pernah Ngoding -->
        <button
          type="button"
          onclick={() => toggleUsedLanguage('none')}
          aria-pressed={noneSelected}
          class="duo-outline {noneSelected ? 'selected' : ''} w-full px-4 py-3 rounded-2xl text-left flex items-center justify-between gap-3 cursor-pointer transition-all"
        >
          <div>
            <p class="font-black text-xs sm:text-sm">Belum pernah pakai bahasa pemrograman apa pun</p>
            <p class="text-[11px] font-bold {noneSelected ? 'text-[#1899d6]/80' : 'text-gray-400'}">
              Momo akan pilihkan bahasa yang paling ramah untuk pemula di langkah berikutnya.
            </p>
          </div>
          <div
            class="w-5 h-5 rounded-md border-2 flex items-center justify-center shrink-0 {noneSelected
              ? 'bg-[#1cb0f6] border-[#1899d6] text-white'
              : 'border-gray-300 bg-white'}"
          >
            {#if noneSelected}
              <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="3" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" />
              </svg>
            {/if}
          </div>
        </button>
      </div>

    <!-- Step 3: Bahasa Paling Disukai dari Pilihan Sebelumnya -->
    {:else if step === 2}
      <div class="grid grid-cols-1 {favoriteChoices.length > 1 ? 'sm:grid-cols-2' : ''} gap-3">
        {#each favoriteChoices as lang}
          {@const selected = favoriteLanguage === lang.id}
          <button
            type="button"
            onclick={() => selectFavorite(lang.id as LanguageId)}
            aria-pressed={selected}
            class="duo-outline {selected ? 'selected' : ''} px-5 py-4 rounded-2xl text-left flex items-center justify-between gap-4 cursor-pointer transition-all"
          >
            <div class="flex items-center gap-3.5 min-w-0">
              <TechIcon name={lang.iconFileName} sizeClass="w-9 h-9" />
              <div class="min-w-0">
                <p class="font-black text-base truncate">{lang.label}</p>
                <p class="text-xs font-bold {selected ? 'text-[#1899d6]/80' : 'text-gray-400'}">
                  {lang.subtitle}
                </p>
              </div>
            </div>
            <div
              class="w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 {selected
                ? 'bg-[#1cb0f6] border-[#1899d6] text-white'
                : 'border-gray-300 bg-white'}"
            >
              {#if selected}
                <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="3" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" />
                </svg>
              {/if}
            </div>
          </button>
        {/each}
      </div>

    <!-- Step 4: Tujuan Utama -->
    {:else if step === 3}
      <div class="grid grid-cols-1 gap-3">
        {#each GOAL_OPTIONS as opt}
          {@const selected = mainGoal === opt.id}
          <button
            type="button"
            onclick={() => selectGoal(opt.id)}
            aria-pressed={selected}
            class="duo-outline {selected ? 'selected' : ''} w-full px-5 py-4 rounded-2xl text-left flex items-center justify-between gap-4 cursor-pointer transition-all"
          >
            <div>
              <p class="font-black text-sm sm:text-base">{opt.title}</p>
              <p class="text-xs font-bold {selected ? 'text-[#1899d6]/80' : 'text-gray-400'} mt-0.5">
                {opt.description}
              </p>
            </div>
            <div
              class="w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 {selected
                ? 'bg-[#1cb0f6] border-[#1899d6] text-white'
                : 'border-gray-300 bg-white'}"
            >
              {#if selected}
                <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="3" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" />
                </svg>
              {/if}
            </div>
          </button>
        {/each}
      </div>

    <!-- Step 5: Gaya Penjelasan yang Paling Membantu -->
    {:else}
      <div class="grid grid-cols-1 gap-3">
        {#each EXPLANATION_STYLE_OPTIONS as opt}
          {@const selected = explanationStyle === opt.id}
          <button
            type="button"
            onclick={() => selectExplanationStyle(opt.id)}
            aria-pressed={selected}
            class="duo-outline {selected ? 'selected' : ''} w-full px-5 py-4 rounded-2xl text-left flex items-center justify-between gap-4 cursor-pointer transition-all"
          >
            <div>
              <p class="font-black text-sm sm:text-base">{opt.title}</p>
              <p class="text-xs font-bold {selected ? 'text-[#1899d6]/80' : 'text-gray-400'} mt-0.5">
                {opt.description}
              </p>
            </div>
            <div
              class="w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 {selected
                ? 'bg-[#1cb0f6] border-[#1899d6] text-white'
                : 'border-gray-300 bg-white'}"
            >
              {#if selected}
                <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="3" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" />
                </svg>
              {/if}
            </div>
          </button>
        {/each}
      </div>
    {/if}
  </main>

  <!-- ================= STICKY BOTTOM BAR ================= -->
  <footer class="bg-white border-t-2 border-gray-200 px-5 sm:px-8 py-4 shrink-0">
    <div class="max-w-4xl mx-auto flex items-center justify-between gap-4">
      <p class="hidden sm:block text-xs font-extrabold text-gray-400">
        {#if canContinue}
          Siap! Klik tombol di kanan untuk melanjutkan.
        {:else}
          Pilih jawabanmu dulu agar Momo bisa lanjut.
        {/if}
      </p>

      <button
        type="button"
        onclick={handleNext}
        disabled={!canContinue}
        class="duo-btn duo-green w-full sm:w-auto sm:min-w-[190px] px-7 py-3.5 text-sm tracking-wider"
      >
        {step === TOTAL_STEPS - 1 ? 'SELESAI & MULAI!' : 'LANJUTKAN'}
      </button>
    </div>
  </footer>
</div>
