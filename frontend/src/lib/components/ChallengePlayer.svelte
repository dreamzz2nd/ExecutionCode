<script lang="ts">
  import momoImg from '../../assets/momo.png';
  import TechIcon from './TechIcon.svelte';
  import FlatIcon from './FlatIcon.svelte';
  import { sound } from '../audio';
  import type { ActivePathLesson, LessonMaterialSection } from '../curriculum';

  interface Props {
    lesson: ActivePathLesson;
    languageLabel: string;
    hearts: number;
    energy?: number;
    xp?: number;
    exitLabel?: string;
    onAnswerOutcome: (correct: boolean, isWarmupUnit1: boolean) => void;
    onRestoreHearts: () => void;
    onRefillEnergyWithDiamond?: () => boolean;
    onUseEnergyForHearts?: () => boolean;
    onComplete: (result: { passed: boolean; correctCount: number; totalCount: number; xpEarned: number }) => void;
    onExit: () => void;
  }

  let {
    lesson,
    languageLabel,
    hearts,
    energy = 0,
    xp = 0,
    exitLabel = 'Peta Belajar',
    onAnswerOutcome,
    onRestoreHearts,
    onRefillEnergyWithDiamond,
    onUseEnergyForHearts,
    onComplete,
    onExit
  }: Props = $props();

  const materialData = $derived<LessonMaterialSection | null>(
    'material' in lesson ? lesson.material : null
  );
  const isWarmupUnit1 = $derived(lesson.unit === 1);

  let phase = $state<'material' | 'quiz' | 'summary'>('quiz');
  let showMaterialPeek = $state(false);
  let showStartPopup = $state(false);
  let showExitConfirm = $state(false);
  let currentIdx = $state(0);
  let activeFileIdx = $state(0);
  let selectedOptionIdx = $state<number | null>(null);
  let selectedBugTarget = $state<{ fileIndex: number; line: number } | null>(null);
  let showHint = $state(false);
  let checkStatus = $state<'idle' | 'correct' | 'wrong'>('idle');
  let correctCount = $state(0);
  let wrongCount = $state(0);
  let quizStartedAt = $state<number | null>(null);
  let elapsedSeconds = $state(0);

  // Reset state saat lesson berganti
  let lastLessonNodeId = '';
  $effect(() => {
    const key = `${languageLabel}:${lesson.nodeId}`;
    if (key !== lastLessonNodeId) {
      lastLessonNodeId = key;
      const hasMaterial = 'material' in lesson;
      phase = hasMaterial ? 'material' : 'quiz';
      showMaterialPeek = false;
      showStartPopup = !hasMaterial;
      showExitConfirm = false;
      currentIdx = 0;
      activeFileIdx = 0;
      selectedOptionIdx = null;
      selectedBugTarget = null;
      showHint = false;
      checkStatus = 'idle';
      correctCount = 0;
      wrongCount = 0;
      quizStartedAt = null;
      elapsedSeconds = 0;
    }
  });

  const questions = $derived(lesson.questions);
  const currentQ = $derived(questions[currentIdx]);
  const currentFile = $derived(currentQ?.files[activeFileIdx] ?? currentQ?.files[0]);
  const codeLines = $derived((currentFile?.code ?? '').split('\n'));
  const materialLines = $derived((materialData?.codeExample ?? '').split('\n'));

  const progressPercent = $derived.by(() => {
    if (phase === 'material') return 10;
    if (phase === 'summary') return 100;
    if (questions.length === 0) return 0;
    return Math.round(
      ((currentIdx + (checkStatus !== 'idle' ? 1 : 0)) / questions.length) * 100
    );
  });

  $effect(() => {
    if (currentQ) {
      activeFileIdx = currentQ.activeFileIndex ?? 0;
    }
  });

  const isBugHuntMode = $derived(currentQ?.kind === 'bug-hunt');

  const DEFAULT_CORRECT_XP = 45;

  const earnedXp = $derived.by(() => {
    const total = questions.length;
    if (total <= 0 || correctCount <= 0) return 0;
    const multiplier = Math.max(0, 1 - wrongCount * 0.05);
    return Math.floor(DEFAULT_CORRECT_XP * multiplier);
  });

  const canCheck = $derived.by(() => {
    if (!currentQ || checkStatus !== 'idle') return false;
    if (energy <= 0 || hearts <= 0) return false;
    if (isBugHuntMode) return selectedBugTarget !== null;
    return selectedOptionIdx !== null;
  });

  const requiredPassCount = $derived(
    lesson.minCorrectToPass ?? Math.max(1, Math.ceil(questions.length / 2))
  );
  const passedSession = $derived(correctCount >= requiredPassCount);

  function resetQuestionState() {
    selectedOptionIdx = null;
    selectedBugTarget = null;
    showHint = false;
    checkStatus = 'idle';
  }

  function formatDuration(seconds: number): string {
    const s = Math.max(1, Math.round(seconds));
    if (s < 60) return `${s} dtk`;
    const mins = Math.floor(s / 60);
    const rem = s % 60;
    return rem === 0 ? `${mins} mnt` : `${mins}m ${rem}d`;
  }

  function startQuizFromMaterial() {
    showStartPopup = false;
    phase = 'quiz';
    showMaterialPeek = false;
    quizStartedAt = Date.now();
    elapsedSeconds = 0;
    sound.playStep();
  }

  function openStartPracticePopup() {
    showStartPopup = true;
    sound.playStep();
  }

  function handleSelectOption(idx: number) {
    if (checkStatus !== 'idle') return;
    selectedOptionIdx = idx;
    sound.playStep();
  }

  function handleClickCodeLine(lineNumber: number) {
    if (!isBugHuntMode || checkStatus !== 'idle') return;
    selectedBugTarget = { fileIndex: activeFileIdx, line: lineNumber };
    sound.playStep();
  }

  function handleCheckAnswer() {
    if (!currentQ || !canCheck) return;
    if (quizStartedAt === null) {
      quizStartedAt = Date.now();
    }

    let isCorrect = false;
    if (isBugHuntMode) {
      const targetFileIdx = currentQ.bugFileIndex ?? 0;
      isCorrect =
        selectedBugTarget !== null &&
        selectedBugTarget.fileIndex === targetFileIdx &&
        selectedBugTarget.line === currentQ.bugLine;
    } else {
      isCorrect = selectedOptionIdx === currentQ.correctOptionIndex;
    }

    if (isCorrect) {
      checkStatus = 'correct';
      correctCount += 1;
      sound.playSuccess();
    } else {
      checkStatus = 'wrong';
      wrongCount += 1;
      sound.playError();
    }
    onAnswerOutcome(isCorrect, isWarmupUnit1);
  }

  function handleAdvance() {
    if (currentIdx < questions.length - 1) {
      currentIdx += 1;
      resetQuestionState();
      sound.playStep();
      return;
    }

    elapsedSeconds = quizStartedAt
      ? Math.max(1, Math.round((Date.now() - quizStartedAt) / 1000))
      : 1;
    phase = 'summary';
    if (passedSession) {
      sound.playFanfare();
    }
  }

  function handleContinueAfterHeartEmpty() {
    if (hearts <= 0) {
      if (energy > 0 && onUseEnergyForHearts) {
        onUseEnergyForHearts();
      } else {
        onRestoreHearts();
      }
    }
    handleAdvance();
  }

  function handleRetrySession() {
    if (hearts <= 0) {
      if (energy > 0 && onUseEnergyForHearts) {
        onUseEnergyForHearts();
      } else {
        onRestoreHearts();
      }
    }
    const hasMaterial = Boolean(materialData);
    phase = hasMaterial ? 'material' : 'quiz';
    showStartPopup = !hasMaterial;
    currentIdx = 0;
    correctCount = 0;
    wrongCount = 0;
    quizStartedAt = null;
    elapsedSeconds = 0;
    showMaterialPeek = false;
    showExitConfirm = false;
    resetQuestionState();
    sound.playStep();
  }

  function requestExit() {
    if (phase === 'quiz' && !showStartPopup && !(energy <= 0 && xp < 250)) {
      showExitConfirm = true;
      return;
    }
    onExit();
  }

  function handleFinishExit() {
    onComplete({
      passed: passedSession,
      correctCount,
      totalCount: questions.length,
      xpEarned: earnedXp
    });
  }
</script>

<div class="w-full space-y-2.5">
  <!-- ================= TOP INLINE HEADER ================= -->
  <div class="duo-card px-3.5 py-2.5 bg-white flex flex-wrap items-center justify-between gap-2.5">
    <div class="flex items-center gap-2.5 min-w-0">
      <button
        type="button"
        onclick={requestExit}
        class="duo-btn duo-outline px-2.5 py-1 text-[11px] gap-1 bg-white! shrink-0"
      >
        <span>←</span>
        <span>{exitLabel}</span>
      </button>

      <div class="min-w-0">
        <p class="text-[10px] font-black uppercase tracking-wider {isWarmupUnit1 ? 'text-[#58cc02]' : 'text-[#1899d6]'}">
          {lesson.nodeId === 'jump-gate'
            ? `Tes Lompat • ${languageLabel}`
            : `Unit ${lesson.unit ?? 2} • ${languageLabel}`}
        </p>
        <h2 class="text-xs sm:text-sm font-black text-gray-800 truncate">{lesson.title}</h2>
      </div>
    </div>

    <div class="flex items-center gap-2.5 flex-1 min-w-[180px] max-w-sm">
      <div class="flex-1 h-2.5 bg-gray-200 rounded-full overflow-hidden p-0.5">
        <div
          class="h-full {isWarmupUnit1 ? 'bg-[#58cc02]' : 'bg-[#1cb0f6]'} rounded-full transition-all duration-300 relative"
          style="width: {progressPercent}%"
        >
          <div class="bg-white/30 h-0.5 rounded-full mx-1 mt-0.5"></div>
        </div>
      </div>

      <span class="text-[11px] font-black text-gray-400 tabular-nums shrink-0">
        {#if phase === 'material'}
          Materi
        {:else if phase === 'summary'}
          Selesai
        {:else}
          {Math.min(currentIdx + 1, questions.length)}/{questions.length}
        {/if}
      </span>

      <div class="flex items-center gap-1 font-black text-xs text-amber-500 shrink-0" title="Batre Energi tersisa (Maks. 25)">
        <svg class="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
          <path d="M16 7H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-6a2 2 0 0 0-2-2zm4 3v4h1a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1h-1zm-9.5-1.5L7.5 13H10l-.5 3.5 3-4.5H10l.5-3.5z" />
        </svg>
        <span>{energy}</span>
      </div>

      <div class="flex items-center gap-1 font-black text-xs text-red-500 shrink-0" title="Nyawa tersisa (Maks. 5)">
        <svg class="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
          <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
        </svg>
        <span>{hearts}</span>
      </div>
    </div>
  </div>

  {#if phase === 'material' && materialData}
    <!-- ================= FASE 1: MATERI PEMBELAJARAN ================= -->
    <div class="duo-card p-4 bg-white space-y-3.5 animate-pop">
      <div class="flex items-start gap-3">
        <div class="w-12 h-12 rounded-2xl bg-amber-50 border-2 border-amber-200 border-b-4 flex items-center justify-center p-1 shrink-0">
          <img src={momoImg} alt="Momo" class="w-full h-full object-contain" />
        </div>
        <div class="min-w-0">
          <span class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-100 text-[#58a700] mb-0.5">
            <FlatIcon name="book" sizeClass="w-3 h-3" />
            <span>Materi Level • {languageLabel}</span>
          </span>
          <h1 class="text-base sm:text-lg font-black text-gray-800 leading-snug">
            {materialData.headline}
          </h1>
          <p class="text-xs font-bold text-gray-600 leading-snug mt-1">
            {materialData.explanation}
          </p>
        </div>
      </div>

      <!-- Contoh Kode Materi -->
      <div class="rounded-2xl overflow-hidden bg-[#0f172a] border-2 border-[#1e293b] text-slate-100">
        <div class="bg-[#1e293b] px-3 py-1.5 flex items-center justify-between border-b border-slate-700">
          <div class="flex items-center gap-2 text-xs font-bold text-slate-200">
            <TechIcon name={materialData.codeFilename} sizeClass="w-4 h-4" />
            <span>{materialData.codeFilename}</span>
          </div>
          <span class="text-[10px] font-black uppercase tracking-wider text-emerald-300">
            Contoh Kode
          </span>
        </div>
        <div class="p-2.5 max-h-[170px] overflow-auto code-font text-xs leading-5">
          {#each materialLines as lineText, idx}
            <div class="flex items-start gap-2.5 px-2 py-0.5">
              <span class="w-5 text-right text-slate-500 select-none shrink-0">{idx + 1}</span>
              <pre class="whitespace-pre text-slate-100 font-[inherit] flex-1">{lineText || ' '}</pre>
            </div>
          {/each}
        </div>
      </div>

      <!-- Poin Kunci -->
      <div class="p-3 rounded-2xl bg-[#f7feff] border-2 border-[#bfe8ff] space-y-1.5">
        <p class="text-[11px] font-black uppercase tracking-wider text-[#1899d6]">
          Yang Perlu Diingat
        </p>
        <ul class="space-y-1.5">
          {#each materialData.keyPoints as point}
            <li class="flex items-start gap-2 text-xs font-bold text-gray-700">
              <span class="w-4 h-4 rounded-full bg-[#58cc02] text-white flex items-center justify-center shrink-0 mt-0.5 text-[10px] font-black">
                ✓
              </span>
              <span>{point}</span>
            </li>
          {/each}
        </ul>
      </div>

      <div class="flex flex-wrap items-center justify-between gap-2.5 pt-0.5">
        <p class="text-xs font-bold text-gray-400">
          Sudah paham materinya? Yuk lanjut ke latihan!
        </p>
        <button
          type="button"
          onclick={openStartPracticePopup}
          class="duo-btn duo-green w-full sm:w-auto px-5 py-2.5 text-xs sm:text-sm"
        >
          LANJUTKAN →
        </button>
      </div>
    </div>

  {:else if phase === 'summary'}
    <!-- ================= FASE 3: RINGKASAN SELESAI ================= -->
    <div class="duo-card p-7 text-center space-y-5 animate-pop bg-white max-w-md mx-auto">
      <div class="w-24 h-24 mx-auto rounded-3xl {passedSession ? 'bg-emerald-50 border-emerald-200' : 'bg-amber-50 border-amber-200'} border-2 border-b-4 flex items-center justify-center p-2">
        <img src={momoImg} alt="Momo" class="w-full h-full object-contain" />
      </div>

      <div class="space-y-1.5">
        <p class="text-xs font-black uppercase tracking-wider {passedSession ? 'text-[#58cc02]' : 'text-amber-600'}">
          {passedSession ? 'Level Selesai!' : 'Hampir Berhasil!'}
        </p>
        <h2 class="text-2xl font-black text-gray-800">{lesson.title}</h2>
        <p class="text-xs font-bold text-gray-500">
          {#if lesson.nodeId === 'jump-gate' && !passedSession}
            Untuk lompat langsung ke Level Sungguhan, jawab minimal {requiredPassCount} dari {questions.length} soal dengan benar.
          {:else if passedSession}
            Mantap! Kamu telah menuntaskan materi & kuis di level ini dan membuka langkah berikutnya.
          {:else}
            Yuk baca ulang materinya sebentar dan ulangi agar minimal {requiredPassCount} dari {questions.length} soal benar!
          {/if}
        </p>
      </div>

      <div class="grid grid-cols-3 gap-2.5">
        <div class="p-3 rounded-2xl border-2 border-gray-200 bg-gray-50">
          <p class="text-xl font-black text-[#1cb0f6]">{correctCount} / {questions.length}</p>
          <p class="text-[11px] font-bold text-gray-400">Benar</p>
        </div>
        <div class="p-3 rounded-2xl border-2 border-gray-200 bg-gray-50">
          <p class="text-xl font-black text-amber-500">{formatDuration(elapsedSeconds)}</p>
          <p class="text-[11px] font-bold text-gray-400">Waktu</p>
        </div>
        <div class="p-3 rounded-2xl border-2 border-gray-200 bg-gray-50">
          <p class="text-xl font-black text-[#58cc02]">
            +{earnedXp} XP
          </p>
          <p class="text-[11px] font-bold text-gray-400">Bonus XP</p>
        </div>
      </div>

      <div class="flex flex-col gap-2.5 pt-1">
        {#if passedSession}
          <button
            type="button"
            onclick={handleFinishExit}
            class="duo-btn duo-green w-full py-3.5 text-sm"
          >
            KEMBALI KE {exitLabel.toUpperCase()}
          </button>
        {:else}
          <button
            type="button"
            onclick={handleRetrySession}
            class="duo-btn duo-blue w-full py-3.5 text-sm"
          >
            ULANGI LEVEL INI
          </button>
          <button
            type="button"
            onclick={onExit}
            class="duo-btn duo-outline w-full py-3 text-xs bg-white!"
          >
            Kembali ke {exitLabel}
          </button>
        {/if}
      </div>
    </div>

  {:else if currentQ}
    <!-- ================= FASE 2: PERTANYAAN KUIS (KOMPAK TANPA SCROLL HALAMAN) ================= -->
    <div class="space-y-2.5">
      {#if materialData}
        <div class="flex items-center justify-between gap-2 px-1">
          <button
            type="button"
            onclick={() => (showMaterialPeek = !showMaterialPeek)}
            class="inline-flex items-center gap-1.5 text-[11px] font-black text-[#1899d6] hover:underline cursor-pointer"
          >
            {#if showMaterialPeek}
              <span>▲ Sembunyikan Materi</span>
            {:else}
              <FlatIcon name="book" sizeClass="w-3.5 h-3.5" />
              <span>Lihat Ringkasan Materi</span>
            {/if}
          </button>
          <span class="text-[11px] font-bold text-gray-400">
            Pertanyaan {currentIdx + 1} dari {questions.length}
          </span>
        </div>

        {#if showMaterialPeek}
          <div class="duo-card p-3 bg-[#f7feff] border-[#bfe8ff] space-y-1.5 text-xs">
            <p class="font-black text-gray-800">{materialData.headline}</p>
            <p class="font-bold text-gray-600 leading-snug">{materialData.explanation}</p>
            <pre class="p-2 rounded-xl bg-[#0f172a] text-slate-100 code-font text-[11px] max-h-28 overflow-auto">{materialData.codeExample}</pre>
          </div>
        {/if}
      {/if}

      <!-- Momo + Prompt -->
      <div class="flex items-start gap-2.5">
        <div class="w-11 h-11 rounded-2xl bg-amber-50 border-2 border-amber-200 border-b-4 flex items-center justify-center p-1 shrink-0">
          <img src={momoImg} alt="Momo" class="w-full h-full object-contain" />
        </div>

        <div class="flex-1 bg-white border-2 border-gray-200 border-b-4 rounded-2xl px-3.5 py-2.5">
          <div class="flex flex-wrap items-center justify-between gap-2 mb-0.5">
            <span
              class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider {currentQ.kind === 'bug-hunt'
                ? 'bg-rose-100 text-rose-600'
                : currentQ.kind === 'multi-file-flow'
                  ? 'bg-purple-100 text-purple-700'
                  : 'bg-sky-100 text-[#1899d6]'}"
            >
              {#if currentQ.kind === 'bug-hunt'}
                <FlatIcon name="bug" sizeClass="w-3 h-3" />
                <span>Cari Bug</span>
              {:else if currentQ.kind === 'multi-file-flow'}
                <FlatIcon name="layers" sizeClass="w-3 h-3" />
                <span>Bedah Multi-File</span>
              {:else}
                <FlatIcon name="bolt" sizeClass="w-3 h-3" />
                <span>Pertanyaan Pemahaman</span>
              {/if}
            </span>

            {#if currentQ.hint}
              <button
                type="button"
                onclick={() => (showHint = !showHint)}
                class="text-[11px] font-black text-[#1cb0f6] hover:underline cursor-pointer"
              >
                {showHint ? 'Tutup Petunjuk' : 'Petunjuk Momo?'}
              </button>
            {/if}
          </div>

          <h3 class="text-xs sm:text-sm font-black text-gray-800 leading-snug">
            {currentQ.prompt}
          </h3>

          {#if showHint && currentQ.hint}
            <p class="mt-1.5 text-[11px] font-bold text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-2.5 py-1.5 flex items-start gap-1.5">
              <FlatIcon name="bulb" sizeClass="w-3.5 h-3.5 text-amber-500 mt-0.5" />
              <span>{currentQ.hint}</span>
            </p>
          {/if}
        </div>
      </div>

      <!-- Interactive Code Panel -->
      <div class="rounded-2xl overflow-hidden bg-[#0f172a] border-2 border-[#1e293b] text-slate-100">
        <div class="bg-[#1e293b] px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 border-b border-slate-700">
          <div class="flex flex-wrap items-center gap-1.5">
            {#each currentQ.files as file, fIdx}
              <button
                type="button"
                onclick={() => (activeFileIdx = fIdx)}
                class="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer {activeFileIdx === fIdx
                  ? 'bg-[#0f172a] text-white border border-slate-600'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/70'}"
              >
                <TechIcon name={file.name} sizeClass="w-3.5 h-3.5" />
                <span>{file.name}</span>
              </button>
            {/each}
          </div>

          {#if isBugHuntMode}
            <span class="text-[10px] font-black text-amber-300">
              {selectedBugTarget
                ? `Dipilih: ${currentQ.files[selectedBugTarget.fileIndex]?.name} baris ${selectedBugTarget.line}`
                : 'Klik langsung baris kode yang bermasalah'}
            </span>
          {/if}
        </div>

        <div class="p-2.5 max-h-[195px] overflow-auto code-font text-xs leading-5">
          {#each codeLines as lineText, idx}
            {@const lineNum = idx + 1}
            {@const isFocus = !isBugHuntMode && currentQ.focusLine === lineNum}
            {@const isSelectedBug =
              isBugHuntMode &&
              selectedBugTarget?.fileIndex === activeFileIdx &&
              selectedBugTarget?.line === lineNum}
            {@const isActualBug =
              isBugHuntMode &&
              checkStatus !== 'idle' &&
              (currentQ.bugFileIndex ?? 0) === activeFileIdx &&
              currentQ.bugLine === lineNum}

            {#if isBugHuntMode}
              <button
                type="button"
                disabled={checkStatus !== 'idle'}
                onclick={() => handleClickCodeLine(lineNum)}
                class="w-full text-left flex items-start gap-2.5 px-2 py-0.5 rounded-md transition-colors cursor-pointer {isActualBug
                  ? 'bg-emerald-500/25 border-l-4 border-emerald-400'
                  : isSelectedBug && checkStatus === 'wrong'
                    ? 'bg-rose-500/25 border-l-4 border-rose-400'
                    : isSelectedBug
                      ? 'bg-sky-500/25 border-l-4 border-sky-400'
                      : 'hover:bg-slate-800/80'}"
              >
                <span class="w-5 text-right text-slate-500 select-none shrink-0">{lineNum}</span>
                <pre class="whitespace-pre text-slate-100 font-[inherit] flex-1">{lineText || ' '}</pre>
              </button>
            {:else}
              <div
                class="flex items-start gap-2.5 px-2 py-0.5 rounded-md {isFocus
                  ? 'bg-amber-400/20 border-l-4 border-amber-400'
                  : ''}"
              >
                <span class="w-5 text-right text-slate-500 select-none shrink-0">{lineNum}</span>
                <pre class="whitespace-pre text-slate-100 font-[inherit] flex-1">{lineText || ' '}</pre>
              </div>
            {/if}
          {/each}
        </div>
      </div>

      <!-- Pilihan Jawaban -->
      {#if !isBugHuntMode && currentQ.options}
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {#each currentQ.options as optionText, optIdx}
            {@const isSelected = selectedOptionIdx === optIdx}
            {@const isCorrectOption = checkStatus !== 'idle' && currentQ.correctOptionIndex === optIdx}
            {@const isWrongSelected = checkStatus === 'wrong' && isSelected && currentQ.correctOptionIndex !== optIdx}

            <button
              type="button"
              disabled={checkStatus !== 'idle'}
              onclick={() => handleSelectOption(optIdx)}
              aria-pressed={isSelected}
              class="duo-outline {isSelected && checkStatus === 'idle' ? 'selected' : ''} {isCorrectOption
                ? '!bg-[#d7ffb8] !border-[#58cc02] !text-[#58a700]'
                : isWrongSelected
                  ? '!bg-[#ffdfe0] !border-[#ff4b4b] !text-[#ea2b2b]'
                  : ''} w-full px-3 py-2 rounded-xl text-left flex items-center gap-2.5 cursor-pointer transition-all"
            >
              <span
                class="w-6 h-6 rounded-lg border-2 flex items-center justify-center text-[11px] font-black shrink-0 {isSelected
                  ? 'border-current bg-white/70'
                  : 'border-gray-300 text-gray-400'}"
              >
                {String.fromCharCode(65 + optIdx)}
              </span>
              <span class="font-black text-xs leading-snug">{optionText}</span>
            </button>
          {/each}
        </div>
      {/if}

      <!-- Feedback / Action Footer -->
      <div
        class="duo-card p-3 transition-colors {checkStatus === 'correct'
          ? 'bg-[#d7ffb8] border-[#58cc02]'
          : checkStatus === 'wrong'
            ? 'bg-[#ffdfe0] border-[#ff4b4b]'
            : 'bg-white border-gray-200'}"
      >
        <div class="flex flex-col sm:flex-row items-center justify-between gap-2.5">
          <div class="flex-1 min-w-0">
            {#if checkStatus === 'correct'}
              <p class="text-xs sm:text-sm font-black text-[#58a700] flex items-center gap-1 flex-wrap">
                <span>✓ Benar sekali!</span>
                <span class="inline-flex items-center gap-0.5 text-amber-600">(-1 <FlatIcon name="bolt" sizeClass="w-3.5 h-3.5" />)</span>
              </p>
              <p class="text-[11px] font-bold text-[#468700] mt-0.5">{currentQ.explanation}</p>
            {:else if checkStatus === 'wrong'}
              <p class="text-xs sm:text-sm font-black text-[#ea2b2b] flex items-center gap-1 flex-wrap">
                <span>✕ Belum tepat</span>
                <span class="inline-flex items-center gap-0.5">(-1 <FlatIcon name="heart" sizeClass="w-3.5 h-3.5" />, -1 <FlatIcon name="bolt" sizeClass="w-3.5 h-3.5 text-amber-500" />)</span>
              </p>
              <p class="text-[11px] font-bold text-[#b81d1d] mt-0.5">{currentQ.explanation}</p>
            {:else if hearts <= 0}
              <p class="text-xs font-extrabold text-rose-600 inline-flex items-center gap-1.5">
                <FlatIcon name="heart" sizeClass="w-3.5 h-3.5 text-rose-500" />
                <span>Nyawa habis! Pulihkan nyawa untuk lanjut menjawab.</span>
              </p>
            {:else}
              <p class="text-xs font-extrabold text-gray-400">
                {#if isBugHuntMode}
                  Klik baris kode yang mengandung bug lalu tekan Periksa.
                {:else}
                  Pilih salah satu jawaban di atas lalu tekan Periksa.
                {/if}
              </p>
            {/if}
          </div>

          <div class="w-full sm:w-auto shrink-0 flex flex-wrap gap-2 justify-end">
            {#if checkStatus === 'idle' && hearts <= 0}
              <button
                type="button"
                onclick={() => onRestoreHearts()}
                class="duo-btn duo-blue w-full sm:min-w-[170px] px-4 py-2 text-xs gap-1.5"
              >
                <FlatIcon name="heart" sizeClass="w-3.5 h-3.5" />
                <span>PULIHKAN NYAWA (+5)</span>
              </button>
            {:else if checkStatus === 'idle'}
              <button
                type="button"
                disabled={!canCheck}
                onclick={handleCheckAnswer}
                class="duo-btn duo-green w-full sm:min-w-[150px] px-5 py-2 text-xs sm:text-sm"
              >
                PERIKSA
              </button>
            {:else if hearts <= 0 && checkStatus === 'wrong'}
              <button
                type="button"
                onclick={handleContinueAfterHeartEmpty}
                class="duo-btn duo-blue w-full sm:min-w-[180px] px-4 py-2 text-xs"
              >
                {energy > 0 && onUseEnergyForHearts
                  ? 'PAKAI 1 BATRE ENERGI & LANJUT'
                  : 'PULIHKAN NYAWA & LANJUT'}
              </button>
            {:else}
              <button
                type="button"
                onclick={handleAdvance}
                class="duo-btn {checkStatus === 'correct' ? 'duo-green' : 'duo-dark'} w-full sm:min-w-[150px] px-5 py-2 text-xs sm:text-sm"
              >
                {currentIdx < questions.length - 1 ? 'LANJUTKAN' : 'LIHAT HASIL'}
              </button>
            {/if}
          </div>
        </div>
      </div>
    </div>
  {/if}
</div>

{#if showStartPopup}
  <div class="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4">
    <div class="duo-card max-w-sm w-full p-5 bg-white space-y-4 animate-pop" role="dialog" aria-modal="true" aria-labelledby="start-quiz-title">
      <div class="flex items-start gap-3">
        <div class="w-12 h-12 rounded-2xl bg-amber-50 border-2 border-amber-200 border-b-4 flex items-center justify-center p-1 shrink-0">
          <img src={momoImg} alt="Momo" class="w-full h-full object-contain" />
        </div>
        <div class="min-w-0">
          <h3 id="start-quiz-title" class="text-base font-black text-gray-800">
            Siap Mulai Latihan?
          </h3>
          <p class="text-xs font-bold text-gray-500 mt-0.5 truncate">
            {lesson.title}
          </p>
        </div>
      </div>

      <div class="p-3.5 rounded-2xl bg-emerald-50 border-2 border-emerald-200 flex items-center justify-between gap-3">
        <p class="text-xs font-bold text-gray-700 leading-relaxed">
          Dapatkan hingga <strong class="text-[#58a700]">+45 EXP</strong> jika semua jawaban benar (setiap jawaban salah mengurangi 5% EXP).
        </p>
        <div class="px-3 py-1.5 rounded-xl bg-white border-2 border-[#58cc02] text-center shrink-0">
          <p class="text-base font-black text-[#58cc02] leading-none">+45</p>
          <p class="text-[10px] font-black text-gray-400">EXP</p>
        </div>
      </div>

      <div class="flex items-center justify-end gap-2 pt-0.5">
        <button
          type="button"
          onclick={() => {
            showStartPopup = false;
            if (!materialData) onExit();
          }}
          class="duo-btn duo-outline px-4 py-2 text-xs"
        >
          Batal
        </button>
        <button
          type="button"
          onclick={startQuizFromMaterial}
          class="duo-btn duo-green px-5 py-2 text-xs"
        >
          Lanjutkan →
        </button>
      </div>
    </div>
  </div>
{/if}

{#if phase === 'quiz' && !showStartPopup && checkStatus === 'idle' && energy <= 0}
  <div class="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4">
    <div class="duo-card max-w-sm w-full p-5 bg-white space-y-4 animate-pop" role="dialog" aria-modal="true" aria-labelledby="energy-empty-title">
      <div class="flex items-start gap-3">
        <div class="w-11 h-11 rounded-2xl bg-amber-50 border-2 border-amber-300 flex items-center justify-center text-amber-500 shrink-0">
          <svg class="w-6 h-6" viewBox="0 0 24 24" fill="currentColor">
            <path d="M16 7H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-6a2 2 0 0 0-2-2zm4 3v4h1a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1h-1zm-9.5-1.5L7.5 13H10l-.5 3.5 3-4.5H10l.5-3.5z" />
          </svg>
        </div>
        <div>
          <h3 id="energy-empty-title" class="text-base font-black text-gray-800">
            Batre Energi Habis!
          </h3>
          {#if xp >= 250 && onRefillEnergyWithDiamond}
            <p class="text-xs font-bold text-gray-600 mt-1 leading-relaxed">
              Gunakan <strong>250 Diamond</strong> untuk langsung refill <strong>25 Batre Energi</strong>. (Tersedia: {xp})
            </p>
          {:else}
            <p class="text-xs font-bold text-rose-600 mt-1 leading-relaxed">
              Diamond kamu tidak mencukupi untuk refill (butuh 250, tersedia {xp}). Kamu harus keluar dari sesi latihan.
            </p>
          {/if}
        </div>
      </div>

      <div class="flex items-center justify-end gap-2 pt-0.5">
        {#if xp >= 250 && onRefillEnergyWithDiamond}
          <button
            type="button"
            onclick={onExit}
            class="duo-btn duo-outline px-4 py-2 text-xs text-rose-600! border-rose-200!"
          >
            Keluar
          </button>
          <button
            type="button"
            onclick={() => onRefillEnergyWithDiamond?.()}
            class="duo-btn duo-blue px-4 py-2 text-xs gap-1.5"
          >
            <FlatIcon name="bolt" sizeClass="w-3.5 h-3.5" />
            <span>Refill 25 Energi (-250)</span>
          </button>
        {:else}
          <button
            type="button"
            onclick={onExit}
            class="duo-btn duo-outline w-full py-2.5 text-xs text-rose-600! border-rose-200! bg-rose-50!"
          >
            Keluar dari Latihan
          </button>
        {/if}
      </div>
    </div>
  </div>
{/if}

{#if showExitConfirm}
  <div class="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4">
    <div class="duo-card max-w-sm w-full p-5 bg-white space-y-3.5 animate-pop" role="dialog" aria-modal="true" aria-labelledby="exit-quiz-title">
      <div class="flex items-start gap-3">
        <div class="w-10 h-10 rounded-xl bg-rose-50 border-2 border-rose-200 text-rose-500 flex items-center justify-center shrink-0">
          <FlatIcon name="alert" sizeClass="w-5 h-5" />
        </div>
        <div>
          <h3 id="exit-quiz-title" class="text-sm font-black text-gray-800">
            Yakin ingin keluar?
          </h3>
          <p class="text-xs font-bold text-gray-500 mt-1">
            Progres soal, Batre Energi, dan Nyawa yang terpakai akan hilang.
          </p>
        </div>
      </div>

      <div class="flex items-center justify-end gap-2 pt-0.5">
        <button
          type="button"
          onclick={() => (showExitConfirm = false)}
          class="duo-btn duo-green px-4 py-2 text-xs"
        >
          Batal
        </button>
        <button
          type="button"
          onclick={() => {
            showExitConfirm = false;
            onExit();
          }}
          class="duo-btn duo-outline px-4 py-2 text-xs text-rose-600! border-rose-200!"
        >
          Keluar
        </button>
      </div>
    </div>
  </div>
{/if}
