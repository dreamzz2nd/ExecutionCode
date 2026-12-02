<script lang="ts">
  import Header from './lib/components/Header.svelte';
  import CodeViewer from './lib/components/CodeViewer.svelte';
  import MemoryRack from './lib/components/MemoryRack.svelte';
  import OutputConsole from './lib/components/OutputConsole.svelte';
  import QuizCard from './lib/components/QuizCard.svelte';
  import BottomBar from './lib/components/BottomBar.svelte';
  import GithubModal from './lib/components/GithubModal.svelte';

  import { SAMPLE_CODES } from './lib/data';
  import { buildUniversalTrace } from './lib/engine';
  import { sound } from './lib/audio';
  import type { ExecutionStep, QuizChallenge } from './lib/types';

  // State Utama Aplikasi (Svelte 5 Runes)
  let activeRepoLabel = $state('Pilih Repo GitHub');
  let fileName = $state('checkoutController.js');
  let fileBadge = $state('JavaScript');
  let rawCode = $state(SAMPLE_CODES.js.code);
  let rawCodeInput = $state(SAMPLE_CODES.js.code);
  let isEditing = $state(false);

  let rawLines = $derived(rawCode.split('\n'));
  let executionTrace: ExecutionStep[] = $state([]);
  let currentStep = $state(-1);

  // Gamifikasi
  let quizMode = $state(true);
  let activeChallenge: QuizChallenge | null = $state(null);
  let xp = $state(120);
  let hearts = $state(5);
  let streak = $state(5);
  let isFinished = $state(false);

  // Modal
  let isGithubModalOpen = $state(false);

  // Evaluasi Step Aktif
  let activeStepData = $derived(
    currentStep >= 0 && currentStep < executionTrace.length
      ? executionTrace[currentStep]
      : null
  );

  let currentLineIndex = $derived(
    activeStepData ? activeStepData.lineIndex : -1
  );

  let currentMemory = $derived(
    activeStepData ? activeStepData.memory : {}
  );

  let currentLogs = $derived(
    activeStepData ? activeStepData.logs : []
  );

  let currentConditionExpr = $derived(
    activeStepData && activeStepData.type === 'condition'
      ? activeStepData.conditionExpr
      : undefined
  );

  let currentConditionResult = $derived(
    activeStepData && activeStepData.type === 'condition'
      ? activeStepData.conditionResult
      : undefined
  );

  let lastChangedVar = $derived(
    activeStepData && activeStepData.type === 'assign'
      ? activeStepData.changedVar
      : undefined
  );

  let explanationTitle = $derived.by(() => {
    if (isFinished) return 'SELESAI DIEKSEKUSI!';
    if (activeChallenge) return 'KUIS TANTANGAN!';
    if (!activeStepData) return 'SIAP MEMBEDAH KODE!';
    if (activeStepData.type === 'assign') return 'OPERASI VARIABEL';
    if (activeStepData.type === 'condition') return 'PERCABANGAN IF';
    if (activeStepData.type === 'output') return 'OUTPUT KONSOL';
    return 'EKSEKUSI BARIS';
  });

  let explanationText = $derived.by(() => {
    if (isFinished) return 'Keren banget! Semua baris kode telah berhasil diproses sampai akhir! 🏆';
    if (activeChallenge) return 'Jawab kuis di atas dulu untuk melanjutkan eksekusi kode!';
    if (!activeStepData) return 'Klik tombol hijau di kanan untuk melihat bagaimana kodinganmu dieksekusi baris demi baris!';
    return activeStepData.explanation;
  });

  // Inisialisasi Kode
  function initCode(codeText: string, name?: string, badge?: string) {
    rawCode = codeText;
    rawCodeInput = codeText;
    if (name) fileName = name;
    if (badge) fileBadge = badge;
    executionTrace = buildUniversalTrace(codeText.split('\n'));
    resetVisualizer();
  }

  function resetVisualizer() {
    currentStep = -1;
    activeChallenge = null;
    isFinished = false;
  }

  // Load Preset
  function handleLoadSample(key: 'js' | 'php' | 'python', customPath?: string) {
    const s = SAMPLE_CODES[key];
    if (!s) return;
    initCode(s.code, customPath || s.filename, s.lang);
  }

  // Navigasi Step
  function handleNextStep() {
    if (activeChallenge) return;

    if (isFinished) {
      resetVisualizer();
      return;
    }

    if (currentStep < executionTrace.length - 1) {
      const nextStepIndex = currentStep + 1;
      const stepData = executionTrace[nextStepIndex];

      // Jika Mode Tantangan ON dan baris berikutnya mengubah variabel angka, buat kuis
      if (quizMode && stepData.type === 'assign' && typeof stepData.newValue === 'number') {
        currentStep = nextStepIndex;
        sound.playStep();
        triggerQuiz(stepData);
        return;
      }

      currentStep = nextStepIndex;
      sound.playStep();
    } else {
      isFinished = true;
      xp += 20;
      sound.playFanfare();
    }
  }

  function handlePrevStep() {
    if (currentStep > 0) {
      activeChallenge = null;
      isFinished = false;
      currentStep--;
      sound.playStep();
    } else {
      resetVisualizer();
    }
  }

  function triggerQuiz(stepData: ExecutionStep) {
    const correct = stepData.newValue as number;
    const options = Array.from(
      new Set([
        correct,
        correct + 5000,
        Math.max(0, correct - 5000),
        correct * 2 + 10
      ])
    ).slice(0, 4);

    // Shuffle
    options.sort(() => Math.random() - 0.5);

    activeChallenge = {
      stepData,
      question: `Perhatikan baris ${stepData.lineIndex + 1}! Berapa nilai '${stepData.changedVar}' setelah baris ini jalan?`,
      options,
      correctAnswer: correct
    };
  }

  function handleAnswerQuiz(chosenOption: number | string) {
    if (!activeChallenge) return;

    if (chosenOption === activeChallenge.correctAnswer) {
      sound.playSuccess();
      xp += 15;
      activeChallenge = null;
    } else {
      sound.playError();
      if (hearts > 1) {
        hearts--;
      } else {
        hearts = 5; // Reset nyawa
        alert('❤️ Nyawa habis! Tapi jangan menyerah, nyawa sudah diisi ulang kembali.');
      }
    }
  }

  function handleApplyEditedCode(code: string) {
    isEditing = false;
    initCode(code, 'custom_script.js', 'Kustom');
  }

  function handleFileFromGithub(fullName: string, filePath: string, code: string) {
    activeRepoLabel = fullName;
    initCode(code, filePath, 'GitHub Repo');
  }

  // Lifecycle
  $effect(() => {
    executionTrace = buildUniversalTrace(rawLines);
  });
</script>

<div class="min-h-screen flex flex-col justify-between bg-[#f7f7f7] text-[#3c3c3c]">
  <!-- Header Bar -->
  <Header 
    {activeRepoLabel}
    {currentStep}
    totalSteps={executionTrace.length}
    {streak}
    {hearts}
    {xp}
    onOpenGithub={() => isGithubModalOpen = true}
    onReset={resetVisualizer}
  />

  <!-- Main Grid Content -->
  <main class="max-w-6xl w-full mx-auto px-6 py-6 flex-1 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
    <!-- Kolom Kiri: Code Viewer -->
    <CodeViewer 
      {fileName}
      {fileBadge}
      {rawLines}
      {currentLineIndex}
      {quizMode}
      bind:isEditing
      bind:rawCodeInput
      onToggleQuizMode={() => quizMode = !quizMode}
      onToggleEditMode={() => isEditing = !isEditing}
      onApplyEditedCode={handleApplyEditedCode}
      onLoadSample={(key) => handleLoadSample(key)}
    />

    <!-- Kolom Kanan: RAM Memori, Kuis, & Output Console -->
    <section class="lg:col-span-5 flex flex-col gap-5">
      {#if activeChallenge}
        <QuizCard 
          challenge={activeChallenge}
          onAnswer={handleAnswerQuiz}
        />
      {/if}

      <MemoryRack 
        memory={currentMemory}
        {lastChangedVar}
      />

      <OutputConsole 
        conditionExpr={currentConditionExpr}
        conditionResult={currentConditionResult}
        logs={currentLogs}
      />
    </section>
  </main>

  <!-- Bottom Navigation Action Bar -->
  <BottomBar 
    title={explanationTitle}
    explanation={explanationText}
    canGoPrev={currentStep >= 0}
    canGoNext={!activeChallenge}
    {isFinished}
    onPrev={handlePrevStep}
    onNext={handleNextStep}
  />

  <!-- Modal Pilih GitHub Repo -->
  <GithubModal 
    isOpen={isGithubModalOpen}
    onClose={() => isGithubModalOpen = false}
    onSelectFile={handleFileFromGithub}
    onSelectDemoSample={(key, path) => handleLoadSample(key, path)}
  />
</div>
