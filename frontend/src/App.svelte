<script lang="ts">
  import { onMount } from 'svelte';
  import LandingPage from './lib/components/LandingPage.svelte';
  import LearnHome from './lib/components/LearnHome.svelte';
  import Header from './lib/components/Header.svelte';
  import CodeViewer from './lib/components/CodeViewer.svelte';
  import OneCompilerConsole from './lib/components/OneCompilerConsole.svelte';
  import BottomBar from './lib/components/BottomBar.svelte';
  import GithubModal from './lib/components/GithubModal.svelte';

  import { SAMPLE_CODES } from './lib/data';
  import { buildUniversalTrace } from './lib/engine';
  import { sound } from './lib/audio';
  import { fetchGithubAuthStatus, getGithubLoginUrl, type GithubUser } from './lib/github';
  import {
    detectLanguageFromFileName,
    getLanguageById,
    type LanguageId
  } from './lib/languages';
  import type { ExecutionStep, WorkspaceNode } from './lib/types';

  // State Utama Aplikasi (Svelte 5 Runes)
  let activeRepoLabel = $state('Pilih Repo GitHub');
  let fileName = $state('checkoutController.js');
  let fileBadge = $state('JavaScript');
  let rawCode = $state(SAMPLE_CODES.js.code);

  let workspaceNodes = $state<WorkspaceNode[]>([
    {
      id: 'file:checkoutController.js',
      name: 'checkoutController.js',
      path: 'checkoutController.js',
      type: 'file',
      parentId: null,
      content: SAMPLE_CODES.js.code
    }
  ]);
  let openTabIds = $state<string[]>(['file:checkoutController.js']);
  let recentFileIds = $state<string[]>(['file:checkoutController.js']);
  let activeFileId = $state<string | null>('file:checkoutController.js');
  let selectedLanguageId = $state<LanguageId>('javascript');
  let consoleAutoRunSignal = $state(0);
  let isConsoleOpen = $state(true);

  let activeLanguage = $derived.by(
    () => (fileName ? detectLanguageFromFileName(fileName) : null) ?? getLanguageById(selectedLanguageId)
  );

  let rawLines = $derived(rawCode.split('\n'));
  let executionTrace: ExecutionStep[] = $state([]);
  let currentStep = $state(-1);

  // Tampilan Awal: Landing (belum login) -> Peta Belajar Putih -> Visualizer Bedah Kode
  let activeView = $state<'landing' | 'home' | 'lesson'>('landing');
  let activeSampleKey = $state<'js' | 'php' | 'python' | null>('js');

  // Gamifikasi (digunakan di Peta Belajar)
  let xp = $state(120);
  let hearts = $state(5);
  let streak = $state(5);
  let isFinished = $state(false);
  let completedLessons = $state(0);
  let correctQuizzes = $state(0);
  let completedSamples = $state<string[]>([]);
  let chestClaimed = $state(false);

  // Modal & GitHub OAuth
  let isGithubModalOpen = $state(false);
  let githubUser: GithubUser | null = $state(null);
  let githubAuthError = $state('');

  // Evaluasi Step Aktif
  let activeStepData = $derived(
    currentStep >= 0 && currentStep < executionTrace.length
      ? executionTrace[currentStep]
      : null
  );

  let currentLineIndex = $derived(
    activeStepData ? activeStepData.lineIndex : -1
  );

  let explanationTitle = $derived.by(() => {
    if (isFinished) return 'SELESAI DIEKSEKUSI!';
    if (!activeStepData) return 'SIAP MEMBEDAH KODE!';
    if (activeStepData.type === 'assign') return 'OPERASI VARIABEL';
    if (activeStepData.type === 'condition') return 'PERCABANGAN IF';
    if (activeStepData.type === 'output') return 'OUTPUT KONSOL';
    return 'EKSEKUSI BARIS';
  });

  let explanationText = $derived.by(() => {
    if (isFinished) return 'Keren banget! Semua baris kode telah berhasil diproses sampai akhir! 🏆';
    if (!activeStepData) return 'Klik tombol hijau di kanan untuk melihat bagaimana kodinganmu dieksekusi baris demi baris!';
    return activeStepData.explanation;
  });

  function pushTabHistory(fileId: string) {
    if (!openTabIds.includes(fileId)) {
      openTabIds = [...openTabIds, fileId];
    }
    recentFileIds = [fileId, ...recentFileIds.filter((id) => id !== fileId)].slice(0, 20);
  }

  function ensureFolderChain(segments: string[]): string | null {
    let parentId: string | null = null;
    let builtPath = '';
    const nextNodes = [...workspaceNodes];

    for (const seg of segments) {
      builtPath = builtPath ? `${builtPath}/${seg}` : seg;
      const folderId = `folder:${builtPath}`;
      const existing = nextNodes.find((n) => n.id === folderId);
      if (existing) {
        existing.isExpanded = true;
      } else {
        nextNodes.push({
          id: folderId,
          name: seg,
          path: builtPath,
          type: 'folder',
          parentId,
          isExpanded: true
        });
      }
      parentId = folderId;
    }

    workspaceNodes = nextNodes;
    return parentId;
  }

  function upsertWorkspaceFile(rawPath: string, code: string) {
    const cleanPath = rawPath.replace(/\\/g, '/').replace(/^\/+|\/+$/g, '') || 'untitled.js';
    const parts = cleanPath.split('/').filter(Boolean);
    const name = parts[parts.length - 1] || 'untitled.js';
    const folderSegments = parts.slice(0, -1);
    const parentId = ensureFolderChain(folderSegments);
    const normalizedPath = parts.join('/');
    const fileId = `file:${normalizedPath}`;

    const existing = workspaceNodes.find((n) => n.id === fileId);
    if (existing) {
      workspaceNodes = workspaceNodes.map((n) =>
        n.id === fileId ? { ...n, content: code } : n
      );
    } else {
      workspaceNodes = [
        ...workspaceNodes,
        {
          id: fileId,
          name,
          path: normalizedPath,
          type: 'file',
          parentId,
          content: code
        }
      ];
    }

    activeFileId = fileId;
    const detected = detectLanguageFromFileName(normalizedPath);
    if (detected) {
      selectedLanguageId = detected.id;
    }
    pushTabHistory(fileId);
  }

  // Inisialisasi Kode
  function initCode(codeText: string, name?: string, badge?: string) {
    const targetName = name || fileName || 'untitled.js';
    rawCode = codeText;
    fileName = targetName;
    if (badge) fileBadge = badge;
    upsertWorkspaceFile(targetName, codeText);
    executionTrace = buildUniversalTrace(codeText.split('\n'));
    consoleAutoRunSignal += 1;
    resetVisualizer();
  }

  function resetVisualizer() {
    currentStep = -1;
    isFinished = false;
  }

  function handleSelectWorkspaceFile(fileId: string) {
    const node = workspaceNodes.find((n) => n.id === fileId && n.type === 'file');
    if (!node) return;
    activeFileId = fileId;
    pushTabHistory(fileId);
    fileName = node.path;
    rawCode = node.content ?? '';
    const detected = detectLanguageFromFileName(node.name);
    if (detected) {
      selectedLanguageId = detected.id;
    }
    consoleAutoRunSignal += 1;
    activeSampleKey = null;
    resetVisualizer();
  }

  function handleSelectLanguage(langId: LanguageId) {
    const lang = getLanguageById(langId);
    selectedLanguageId = lang.id;
    const targetFileId = `file:${lang.defaultFileName}`;
    const existing = workspaceNodes.find((n) => n.id === targetFileId && n.type === 'file');

    if (existing) {
      handleSelectWorkspaceFile(targetFileId);
    } else {
      activeSampleKey = null;
      initCode(lang.starterCode, lang.defaultFileName, lang.label);
    }

    if (lang.requiresThirdParty && lang.thirdPartyAlert) {
      queueMicrotask(() => window.alert(lang.thirdPartyAlert!));
    }
    isConsoleOpen = true;
  }

  function handleCloseWorkspaceTab(fileId: string) {
    const idx = openTabIds.indexOf(fileId);
    const remaining = openTabIds.filter((id) => id !== fileId);
    openTabIds = remaining;

    if (activeFileId !== fileId) return;

    if (remaining.length === 0) {
      activeFileId = null;
      fileName = '';
      rawCode = '';
      resetVisualizer();
      return;
    }

    const fallbackId = remaining[Math.min(idx, remaining.length - 1)];
    handleSelectWorkspaceFile(fallbackId);
  }

  function handleToggleWorkspaceFolder(folderId: string) {
    workspaceNodes = workspaceNodes.map((n) =>
      n.id === folderId && n.type === 'folder'
        ? { ...n, isExpanded: !n.isExpanded }
        : n
    );
  }

  function createWorkspaceEntry(
    rawInput: string,
    parentId: string | null,
    targetType: 'file' | 'folder'
  ): string | null {
    const segments = rawInput
      .replace(/\\/g, '/')
      .split('/')
      .map((s) => s.trim())
      .filter((s) => s && s !== '.' && s !== '..');

    if (segments.length === 0) {
      return targetType === 'file' ? 'Nama file tidak valid' : 'Nama folder tidak valid';
    }

    const parentNode = parentId ? workspaceNodes.find((n) => n.id === parentId && n.type === 'folder') : null;
    const baseSegments = parentNode ? parentNode.path.split('/').filter(Boolean) : [];
    const fullSegments = [...baseSegments, ...segments];
    const fullPath = fullSegments.join('/');

    if (targetType === 'folder') {
      const folderId = `folder:${fullPath}`;
      if (workspaceNodes.some((n) => n.id === folderId)) {
        return 'Folder sudah ada';
      }
      ensureFolderChain(fullSegments);
      return null;
    }

    const fileId = `file:${fullPath}`;
    if (workspaceNodes.some((n) => n.id === fileId)) {
      return 'File dengan nama tersebut sudah ada';
    }
    upsertWorkspaceFile(fullPath, '');
    fileName = fullPath;
    rawCode = '';
    activeSampleKey = null;
    resetVisualizer();
    return null;
  }

  function handleDeleteWorkspaceNode(nodeId: string) {
    const toRemove = new Set<string>([nodeId]);
    let added = true;
    while (added) {
      added = false;
      for (const n of workspaceNodes) {
        if (n.parentId && toRemove.has(n.parentId) && !toRemove.has(n.id)) {
          toRemove.add(n.id);
          added = true;
        }
      }
    }

    workspaceNodes = workspaceNodes.filter((n) => !toRemove.has(n.id));
    openTabIds = openTabIds.filter((id) => !toRemove.has(id));
    recentFileIds = recentFileIds.filter((id) => !toRemove.has(id));

    if (activeFileId && toRemove.has(activeFileId)) {
      if (openTabIds.length > 0) {
        handleSelectWorkspaceFile(openTabIds[0]);
      } else {
        activeFileId = null;
        fileName = '';
        rawCode = '';
        resetVisualizer();
      }
    }
  }

  async function handleOpenLocalFiles(files: FileList) {
    for (const file of Array.from(files)) {
      const content = await file.text();
      initCode(content, file.name, 'File Lokal');
    }
  }

  function handleUpdateWorkspaceCode(newCode: string) {
    rawCode = newCode;
    if (activeFileId) {
      workspaceNodes = workspaceNodes.map((n) =>
        n.id === activeFileId ? { ...n, content: newCode } : n
      );
    }
    const nextTrace = buildUniversalTrace(newCode.split('\n'));
    if (currentStep >= nextTrace.length) {
      currentStep = nextTrace.length - 1;
    }
    isFinished = false;
  }

  // Load Preset
  function handleLoadSample(key: 'js' | 'php' | 'python', customPath?: string) {
    const s = SAMPLE_CODES[key];
    if (!s) return;
    activeSampleKey = key;
    initCode(s.code, customPath || s.filename, s.lang);
  }

  function handleStartSampleLesson(key: 'js' | 'php' | 'python') {
    handleLoadSample(key);
    activeView = 'lesson';
  }

  function handleClaimChest() {
    if (chestClaimed) return;
    chestClaimed = true;
    xp += 25;
    sound.playFanfare();
  }

  // Navigasi Step
  function handleNextStep() {
    if (isFinished) {
      resetVisualizer();
      return;
    }

    if (currentStep < executionTrace.length - 1) {
      currentStep = currentStep + 1;
      sound.playStep();
    } else {
      isFinished = true;
      xp += 20;
      completedLessons += 1;
      if (activeSampleKey && !completedSamples.includes(activeSampleKey)) {
        completedSamples = [...completedSamples, activeSampleKey];
      }
      sound.playFanfare();
    }
  }

  function handlePrevStep() {
    if (currentStep > 0) {
      isFinished = false;
      currentStep--;
      sound.playStep();
    } else {
      resetVisualizer();
    }
  }

  function handleFileFromGithub(fullName: string, filePath: string, code: string) {
    activeRepoLabel = fullName;
    activeSampleKey = null;
    initCode(code, filePath, 'GitHub Repo');
    activeView = 'lesson';
  }

  function formatAuthError(code: string): string {
    if (code === 'oauth_not_configured') {
      return 'GITHUB_CLIENT_ID / GITHUB_CLIENT_SECRET belum diisi di server (.env). Isi dulu atau coba lewat Demo Repo / Cari Username Publik.';
    }
    return `Login GitHub gagal (${code}). Silakan coba lagi.`;
  }

  // Lifecycle
  onMount(async () => {
    const params = new URLSearchParams(window.location.search);
    const connected = params.get('github_connected') === '1';
    const authErr = params.get('github_auth_error');

    if (connected || authErr) {
      window.history.replaceState({}, '', window.location.pathname);
    }

    if (authErr) {
      githubAuthError = formatAuthError(authErr);
      isGithubModalOpen = true;
    }

    try {
      githubUser = await fetchGithubAuthStatus();
      if (githubUser) {
        activeView = 'home';
      }
      if (connected && githubUser) {
        githubAuthError = '';
        activeView = 'home';
        isGithubModalOpen = true;
      }
    } catch {
      githubUser = null;
    }
  });

  $effect(() => {
    executionTrace = buildUniversalTrace(rawLines);
  });
</script>

{#if activeView === 'landing'}
  <LandingPage
    onGetStarted={() => (activeView = 'home')}
    onLoginGithub={() => {
      window.location.href = getGithubLoginUrl();
    }}
    onOpenRepoModal={() => {
      githubAuthError = '';
      isGithubModalOpen = true;
    }}
  />
{:else if activeView === 'home'}
  <LearnHome
    {activeRepoLabel}
    {fileName}
    {fileBadge}
    {githubUser}
    {xp}
    {hearts}
    {streak}
    {completedLessons}
    {correctQuizzes}
    {completedSamples}
    {chestClaimed}
    onStartSample={handleStartSampleLesson}
    onOpenVisualizer={() => (activeView = 'lesson')}
    onOpenGithub={() => {
      githubAuthError = '';
      isGithubModalOpen = true;
    }}
    onClaimChest={handleClaimChest}
  />
{:else}
  <div class="min-h-screen flex flex-col justify-between bg-[#ffffff] text-[#3c3c3c]">
    <!-- Header Bar -->
    <Header 
      {currentStep}
      totalSteps={executionTrace.length}
      onBackHome={() => (activeView = 'home')}
      onReset={resetVisualizer}
    />

    <!-- Main Content: Editor Kiri (Diperbesar) + Console Kanan (Bisa Ditutup) -->
    <main class="max-w-[1600px] w-full mx-auto px-3 sm:px-5 py-3 flex-1 grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
      <div class="{isConsoleOpen ? 'lg:col-span-8' : 'lg:col-span-12'} flex flex-col min-w-0">
        <CodeViewer 
          nodes={workspaceNodes}
          {openTabIds}
          {recentFileIds}
          {activeFileId}
          {rawLines}
          {currentLineIndex}
          {selectedLanguageId}
          {isConsoleOpen}
          onToggleConsole={() => (isConsoleOpen = !isConsoleOpen)}
          onSelectLanguage={handleSelectLanguage}
          onSelectFile={handleSelectWorkspaceFile}
          onCloseTab={handleCloseWorkspaceTab}
          onToggleFolder={handleToggleWorkspaceFolder}
          onCreateFile={(name, parentId) => createWorkspaceEntry(name, parentId, 'file')}
          onCreateFolder={(name, parentId) => createWorkspaceEntry(name, parentId, 'folder')}
          onDeleteNode={handleDeleteWorkspaceNode}
          onOpenLocalFiles={handleOpenLocalFiles}
          onUpdateCode={handleUpdateWorkspaceCode}
        />
      </div>

      {#if isConsoleOpen}
        <div class="lg:col-span-4 flex flex-col min-w-0">
          <OneCompilerConsole
            {fileName}
            code={rawCode}
            language={activeLanguage}
            autoRunSignal={consoleAutoRunSignal}
            onClose={() => (isConsoleOpen = false)}
          />
        </div>
      {/if}
    </main>

    <!-- Bottom Navigation Action Bar -->
    <BottomBar 
      title={explanationTitle}
      explanation={explanationText}
      canGoPrev={currentStep >= 0}
      canGoNext={true}
      {isFinished}
      onPrev={handlePrevStep}
      onNext={handleNextStep}
    />
  </div>
{/if}

<!-- Modal Pilih GitHub Repo -->
<GithubModal 
  isOpen={isGithubModalOpen}
  {githubUser}
  authError={githubAuthError}
  onClose={() => isGithubModalOpen = false}
  onAuthChange={(user) => {
    githubUser = user;
    githubAuthError = '';
    if (!user) {
      activeView = 'landing';
    }
  }}
  onSelectFile={handleFileFromGithub}
  onSelectDemoSample={(key, path) => {
    handleLoadSample(key, path);
    activeView = 'lesson';
  }}
/>
