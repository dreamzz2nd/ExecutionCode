<script lang="ts">
  import { onMount, tick, untrack } from 'svelte';
  import LandingPage from './lib/components/LandingPage.svelte';
  import OnboardingWizard from './lib/components/OnboardingWizard.svelte';
  import LearnHome, { type HomeTab } from './lib/components/LearnHome.svelte';
  import Header from './lib/components/Header.svelte';
  import CodeViewer from './lib/components/CodeViewer.svelte';
  import OneCompilerConsole from './lib/components/OneCompilerConsole.svelte';
  import BottomBar from './lib/components/BottomBar.svelte';
  import momoImg from './assets/momo.png';

  import { SAMPLE_CODES } from './lib/data';
  import { buildUniversalTrace } from './lib/engine';
  import { sound } from './lib/audio';
  import {
    analyzeCodeWithGemini,
    computeProjectLogicFingerprint,
    computeSingleFileFingerprint,
    explainBlocksWithGemini,
    type AiAnalysisResult
  } from './lib/ai';
  import { validateAndReadFileList, type ValidatedLocalFile } from './lib/fileValidation';
  import { fetchGithubAuthStatus, type GithubUser, type ImportedRepoFile } from './lib/github';
  import {
    subscribeAuthState,
    loginWithGoogle,
    loginWithGithubFirebase,
    logoutAllAuth,
    formatFirebaseAuthError,
    loadAccountWorkspaceFromCloud,
    saveAccountWorkspaceToCloud,
    type AppAuthUser
  } from './lib/firebase';
  import {
    detectLanguage,
    detectLanguageFromFileName,
    getLanguageById,
    LANGUAGE_OPTIONS,
    type LanguageId
  } from './lib/languages';
  import { fetchAdminRoleStatus, type UserRole } from './lib/admin';
  import {
    resolvePreferredLanguageId,
    type UserOnboardingProfile
  } from './lib/onboarding';
  import {
    createEmptyLearningProgress,
    type ActivePathLesson,
    type LearningProgressState
  } from './lib/curriculum';
  import {
    createEmptyDailyActivityStats,
    DAILY_BONUS_CHEST_REQUIRED_CLAIMS,
    DAILY_BONUS_CHEST_REWARD,
    getLocalDateKey,
    normalizeDailyActivityStats,
    type DailyActivityStats,
    type DailyQuestReward
  } from './lib/quests';
  import {
    loadStoredProfileTheme,
    normalizeProfileTheme,
    saveStoredProfileTheme,
    type ProfileThemeConfig
  } from './lib/profileThemes';
  import { markUserOffline } from './lib/friends';
  import { getWeekKey } from './lib/leaderboard';
  import {
    getHyperPlanById,
    HYPER_FAMILY_MAX_MEMBERS,
    HYPER_WEEKLY_DIAMOND_REWARD,
    isOwnHyperSubscriptionActive,
    loadStoredHyperSubscription,
    normalizeHyperSubscription,
    resolveHyperFamilyMembership,
    saveStoredHyperSubscription,
    subscribeHyperFamilyRealtime,
    syncHyperFamilyToServers,
    type HyperFamilyMember,
    type HyperFamilyRecord,
    type HyperPlanId,
    type HyperSubscriptionState
  } from './lib/subscription';
  import type { ExCodeProject, ExecutionStep, WorkspaceNode } from './lib/types';

  const NAV_STORAGE_KEY = 'excode_nav_state_v1';
  const PROJECTS_STORAGE_PREFIX = 'excode_projects_v2:';
  const AI_STORAGE_PREFIX = 'excode_ai_analysis_v2:';
  const AI_BLOCKS_STORAGE_KEY = 'excode_ai_blocks_v1';
  const ONBOARDING_STORAGE_PREFIX = 'excode_onboarding_v1:';
  const PROGRESS_STORAGE_PREFIX = 'excode_progress_v1:';
  const STATS_STORAGE_PREFIX = 'excode_stats_v1:';
  const DAILY_STORAGE_PREFIX = 'excode_daily_v1:';
  const LAST_ACCOUNT_SCOPE_KEY = 'excode_last_account_scope_v1';

  interface NavState {
    activeView: 'landing' | 'onboarding' | 'home' | 'lesson' | 'challenge';
    homeTab: HomeTab;
    activeProjectId: string | null;
    consolePanelTab?: 'terminal' | 'ai';
  }

  function loadNavState(): NavState {
    try {
      const raw = sessionStorage.getItem(NAV_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<NavState>;
        if (
          parsed.activeView === 'home' ||
          parsed.activeView === 'lesson' ||
          parsed.activeView === 'onboarding' ||
          parsed.activeView === 'landing'
        ) {
          return {
            activeView: parsed.activeView,
            homeTab: parsed.homeTab || 'learn',
            activeProjectId: parsed.activeProjectId ?? null,
            consolePanelTab: parsed.consolePanelTab === 'ai' ? 'ai' : 'terminal'
          };
        }
      }
    } catch {
      // Abaikan jika sessionStorage tidak tersedia
    }
    return { activeView: 'landing', homeTab: 'learn', activeProjectId: null };
  }

  function createDefaultProject(): ExCodeProject {
    return {
      id: 'proj:starter-checkout',
      name: 'checkoutController.js',
      source: 'local',
      nodes: [
        {
          id: 'file:checkoutController.js',
          name: 'checkoutController.js',
          path: 'checkoutController.js',
          type: 'file',
          parentId: null,
          content: SAMPLE_CODES.js.code
        }
      ],
      openTabIds: ['file:checkoutController.js'],
      activeFileId: 'file:checkoutController.js',
      updatedAt: Date.now()
    };
  }

  function getLastAccountScope(): string {
    try {
      return localStorage.getItem(LAST_ACCOUNT_SCOPE_KEY) || 'guest';
    } catch {
      return 'guest';
    }
  }

  function resolveAccountScope(user: AppAuthUser | null, ghUser: GithubUser | null): string {
    if (user?.uid) return `uid:${user.uid}`;
    if (ghUser?.login) return `gh:${ghUser.login.toLowerCase()}`;
    return 'guest';
  }

  function loadStoredProjectsForScope(scope: string): ExCodeProject[] {
    try {
      const raw = localStorage.getItem(`${PROJECTS_STORAGE_PREFIX}${scope}`);
      if (raw) {
        const parsed = JSON.parse(raw) as ExCodeProject[];
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // Abaikan jika localStorage tidak tersedia
    }
    return scope === 'guest' ? [createDefaultProject()] : [];
  }

  function loadStoredAiAnalysesForScope(scope: string): Record<string, AiAnalysisResult> {
    try {
      const raw = localStorage.getItem(`${AI_STORAGE_PREFIX}${scope}`);
      if (raw) {
        const parsed = JSON.parse(raw) as Record<string, AiAnalysisResult>;
        if (parsed && typeof parsed === 'object') return parsed;
      }
    } catch {
      // Abaikan jika localStorage tidak tersedia
    }
    return {};
  }

  function loadStoredAiBlockCache(): Record<string, Record<number, string>> {
    try {
      const raw = localStorage.getItem(AI_BLOCKS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Record<string, Record<number, string>>;
        if (parsed && typeof parsed === 'object') return parsed;
      }
    } catch {
      // Abaikan jika localStorage tidak tersedia
    }
    return {};
  }

  function loadStoredOnboardingForScope(scope: string): UserOnboardingProfile | null {
    try {
      const raw = localStorage.getItem(`${ONBOARDING_STORAGE_PREFIX}${scope}`);
      if (raw) {
        const parsed = JSON.parse(raw) as UserOnboardingProfile;
        if (parsed && parsed.favoriteLanguage && parsed.experienceLevel) {
          return parsed;
        }
      }
    } catch {
      // Abaikan jika localStorage tidak tersedia
    }
    return null;
  }

  function loadStoredProgressForScope(scope: string): LearningProgressState {
    try {
      const raw = localStorage.getItem(`${PROGRESS_STORAGE_PREFIX}${scope}`);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<LearningProgressState>;
        return {
          completedNodesByLang: parsed.completedNodesByLang ?? {},
          chestClaimedByLang: parsed.chestClaimedByLang ?? {},
          jumpUnlockedByLang: parsed.jumpUnlockedByLang ?? {}
        };
      }
    } catch {
      // Abaikan jika localStorage tidak tersedia
    }
    return createEmptyLearningProgress();
  }

  const STATS_DEFAULTS_VERSION = 3;

  interface StoredGamificationStats {
    statsVersion?: number;
    lastRefillDate?: string;
    lastStudyDate?: string;
    xp: number;
    weeklyXp?: number;
    weeklyXpWeekKey?: string;
    hearts: number;
    streak: number;
    energy: number;
    completedLessons: number;
    correctQuizzes: number;
  }

  function getPreviousLocalDateKey(dateKey: string): string {
    const parts = dateKey.split('-').map((n) => Number(n));
    if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return '';
    const d = new Date(parts[0], parts[1] - 1, parts[2]);
    d.setDate(d.getDate() - 1);
    return getLocalDateKey(d);
  }

  function loadStoredStatsForScope(scope: string): StoredGamificationStats {
    const todayKey = getLocalDateKey();
    const yesterdayKey = getPreviousLocalDateKey(todayKey);
    const currentWeekKey = getWeekKey();
    try {
      const raw = localStorage.getItem(`${STATS_STORAGE_PREFIX}${scope}`);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<StoredGamificationStats>;
        const isV3 = parsed.statsVersion === STATS_DEFAULTS_VERSION;
        const migratedV2OrNewer =
          parsed.statsVersion === 2 || parsed.statsVersion === STATS_DEFAULTS_VERSION;
        const storedDate = typeof parsed.lastRefillDate === 'string' ? parsed.lastRefillDate : '';
        const needsDailyRefill = migratedV2OrNewer && storedDate !== '' && storedDate !== todayKey;
        const baseHearts = Math.min(5, Math.max(0, migratedV2OrNewer && typeof parsed.hearts === 'number' ? parsed.hearts : 5));
        const baseEnergy = Math.min(25, Math.max(0, migratedV2OrNewer && typeof parsed.energy === 'number' ? parsed.energy : 25));
        const completedCount = typeof parsed.completedLessons === 'number' ? parsed.completedLessons : 0;
        const correctCount = typeof parsed.correctQuizzes === 'number' ? parsed.correctQuizzes : 0;

        const storedDaily = loadStoredDailyStatsForScope(scope);
        const hasHyperWeekly = Boolean(loadStoredHyperSubscription(scope).lastWeeklyRewardWeekKey);
        const hasProgressOrReward =
          completedCount > 0 ||
          correctCount > 0 ||
          storedDaily.claimedQuestIds.length > 0 ||
          hasHyperWeekly;

        let parsedXp = typeof parsed.xp === 'number' ? Math.max(0, parsed.xp) : 0;
        if (!hasProgressOrReward) {
          parsedXp = 0;
        }

        let resolvedStreak = 0;
        let resolvedStudyDate = '';
        if (isV3) {
          const storedStudy = typeof parsed.lastStudyDate === 'string' ? parsed.lastStudyDate : '';
          if (storedStudy && (storedStudy === todayKey || storedStudy === yesterdayKey)) {
            resolvedStreak = Math.max(0, Number(parsed.streak) || 0);
            resolvedStudyDate = storedStudy;
          }
        }

        const storedWeekKey = typeof parsed.weeklyXpWeekKey === 'string' ? parsed.weeklyXpWeekKey : '';
        let resolvedWeeklyXp = 0;
        if (!hasProgressOrReward) {
          resolvedWeeklyXp = 0;
        } else if (storedWeekKey === currentWeekKey && typeof parsed.weeklyXp === 'number') {
          resolvedWeeklyXp = Math.max(0, parsed.weeklyXp);
        } else if (!storedWeekKey && parsedXp > 0 && (completedCount > 0 || correctCount > 0)) {
          resolvedWeeklyXp = parsedXp;
        }
        return {
          statsVersion: STATS_DEFAULTS_VERSION,
          lastRefillDate: todayKey,
          lastStudyDate: resolvedStudyDate,
          xp: parsedXp,
          weeklyXp: resolvedWeeklyXp,
          weeklyXpWeekKey: currentWeekKey,
          hearts: needsDailyRefill ? 5 : baseHearts,
          streak: resolvedStreak,
          energy: needsDailyRefill ? 25 : baseEnergy,
          completedLessons: completedCount,
          correctQuizzes: correctCount
        };
      }
    } catch {
      // Abaikan jika localStorage tidak tersedia
    }
    return {
      statsVersion: STATS_DEFAULTS_VERSION,
      lastRefillDate: todayKey,
      lastStudyDate: '',
      xp: 0,
      weeklyXp: 0,
      weeklyXpWeekKey: currentWeekKey,
      hearts: 5,
      streak: 0,
      energy: 25,
      completedLessons: 0,
      correctQuizzes: 0
    };
  }

  function loadStoredDailyStatsForScope(scope: string): DailyActivityStats {
    try {
      const raw = localStorage.getItem(`${DAILY_STORAGE_PREFIX}${scope}`);
      if (raw) {
        return normalizeDailyActivityStats(JSON.parse(raw) as Partial<DailyActivityStats>);
      }
    } catch {
      // Abaikan jika localStorage tidak tersedia
    }
    return createEmptyDailyActivityStats();
  }

  const initialScope = getLastAccountScope();
  const initialNav = loadNavState();
  const initialOnboarding = loadStoredOnboardingForScope(initialScope);
  const initialProgress = loadStoredProgressForScope(initialScope);
  const initialStats = loadStoredStatsForScope(initialScope);
  const initialDailyStats = loadStoredDailyStatsForScope(initialScope);
  const initialProfileTheme = loadStoredProfileTheme(initialScope);
  const initialHyperSub = loadStoredHyperSubscription(initialScope);
  const initialProjects = loadStoredProjectsForScope(initialScope);
  const initialActiveProjectId =
    initialNav.activeProjectId && initialProjects.some((p) => p.id === initialNav.activeProjectId && !p.trashed)
      ? initialNav.activeProjectId
      : (initialProjects.find((p) => !p.trashed)?.id ?? initialProjects[0]?.id ?? null);
  const initialActiveProject =
    initialProjects.find((p) => p.id === initialActiveProjectId) ?? initialProjects[0] ?? null;
  const initialActiveFile =
    initialActiveProject?.nodes.find((n) => n.id === initialActiveProject.activeFileId && n.type === 'file') ??
    initialActiveProject?.nodes.find((n) => n.type === 'file') ??
    null;
  const initialDetectedLang = initialActiveFile ? detectLanguageFromFileName(initialActiveFile.name) : null;

  // State Utama Aplikasi (Svelte 5 Runes)
  let currentAccountScope = $state<string>(initialScope);
  let projects = $state<ExCodeProject[]>(initialProjects);
  let activeProjectId = $state<string | null>(initialActiveProjectId);
  let activeRepoLabel = $state(initialActiveProject?.repoFullName || initialActiveProject?.name || 'Pilih Repo GitHub');
  let fileName = $state(initialActiveFile?.name ?? '');
  let fileBadge = $state(initialDetectedLang?.label || (initialActiveFile ? 'JavaScript' : 'Proyek Kosong'));
  let rawCode = $state(initialActiveFile?.content ?? '');

  let workspaceNodes = $state<WorkspaceNode[]>(initialActiveProject?.nodes ?? []);
  let openTabIds = $state<string[]>(
    initialActiveProject && initialActiveProject.openTabIds.length > 0
      ? initialActiveProject.openTabIds
      : initialActiveFile
        ? [initialActiveFile.id]
        : []
  );
  let recentFileIds = $state<string[]>(
    initialActiveFile ? [initialActiveFile.id] : []
  );
  let activeFileId = $state<string | null>(initialActiveFile?.id ?? null);
  let onboardingProfile = $state<UserOnboardingProfile | null>(initialOnboarding);
  let learningProgress = $state<LearningProgressState>(initialProgress);
  let activeTrackLang = $state<LanguageId>(resolvePreferredLanguageId(initialOnboarding));
  let canCancelOnboarding = $state(false);
  let selectedLanguageId = $state<LanguageId>(
    initialDetectedLang?.id ?? resolvePreferredLanguageId(initialOnboarding)
  );
  let consoleAutoRunSignal = $state(0);
  let isConsoleOpen = $state(true);
  let consolePanelTab = $state<'terminal' | 'ai'>(initialNav.consolePanelTab ?? 'terminal');
  let consoleWidth = $state(370);
  let isResizingConsole = $state(false);
  let aiAnalysisByProject = $state<Record<string, AiAnalysisResult>>(loadStoredAiAnalysesForScope(initialScope));
  let aiBlockCache = $state<Record<string, Record<number, string>>>(loadStoredAiBlockCache());
  const inFlightAiBlocks = new Set<string>();
  let isExplainingBlocks = $state(false);
  let aiLoading = $state(false);
  let aiError = $state('');

  let currentProjectFingerprint = $derived.by(() => computeProjectLogicFingerprint(workspaceNodes));
  let currentProjectAiResult = $derived(
    activeProjectId ? (aiAnalysisByProject[activeProjectId] ?? null) : null
  );
  let canReanalyzeProject = $derived.by(() => {
    if (aiError) return true;
    if (!currentProjectAiResult) return true;
    if (!currentProjectAiResult.analyzed_fingerprint) return false;
    return currentProjectFingerprint !== currentProjectAiResult.analyzed_fingerprint;
  });

  let activeLanguage = $derived.by(() =>
    detectLanguage(fileName, rawCode, selectedLanguageId)
  );

  let rawLines = $derived(rawCode.split('\n'));
  let executionTrace: ExecutionStep[] = $state([]);
  let currentStep = $state(-1);

  // Tampilan Awal: Landing (belum login) -> Onboarding -> Peta Belajar -> Editor / Challenge
  let activeView = $state<'landing' | 'onboarding' | 'home' | 'lesson' | 'challenge'>(
    initialNav.activeView === 'lesson' && !initialActiveProject
      ? 'home'
      : initialNav.activeView === 'challenge'
        ? 'home'
        : initialNav.activeView
  );
  let homeTab = $state<HomeTab>(
    initialNav.activeView === 'lesson' && !initialActiveProject ? 'workspace' : initialNav.homeTab
  );
  let activeSampleKey = $state<'js' | 'php' | 'python' | null>('js');

  // Gamifikasi (digunakan di Peta Belajar, Misi Harian & Profil)
  let xp = $state(initialStats.xp);
  let weeklyXp = $state(initialStats.weeklyXp ?? 0);
  let weeklyXpWeekKey = $state(initialStats.weeklyXpWeekKey || getWeekKey());
  let hearts = $state(initialStats.hearts);
  let streak = $state(initialStats.streak);
  let lastStudyDate = $state(initialStats.lastStudyDate || '');
  let energy = $state(initialStats.energy);
  let lastRefillDate = $state(initialStats.lastRefillDate || getLocalDateKey());
  let debugDayOffset = $state(0);
  let dailyStats = $state<DailyActivityStats>(initialDailyStats);
  let profileTheme = $state<ProfileThemeConfig>(initialProfileTheme);
  let hyperSubscription = $state<HyperSubscriptionState>(initialHyperSub);
  let receivedFamilyRecord = $state<HyperFamilyRecord | null>(null);
  let hyperWeeklyNotice = $state('');
  let showNewAccountWelcomeModal = $state(false);
  let nowHyperTickMs = $state(Date.now());
  let isHyperOwnActive = $derived(isOwnHyperSubscriptionActive(hyperSubscription, nowHyperTickMs));
  let isHyperFamilyMember = $derived(
    !isHyperOwnActive &&
      Boolean(receivedFamilyRecord && receivedFamilyRecord.expiresAt > nowHyperTickMs)
  );
  let isHyperCodeActive = $derived(isHyperOwnActive || isHyperFamilyMember);
  let isFinished = $state(false);
  let completedLessons = $state(initialStats.completedLessons);
  let correctQuizzes = $state(initialStats.correctQuizzes);
  let completedSamples = $state<string[]>([]);
  let chestClaimed = $state(false);

  const CACHED_APP_USER_KEY = 'excode_cached_app_user_v1';

  function loadCachedAppUser(): AppAuthUser | null {
    try {
      const raw = localStorage.getItem(CACHED_APP_USER_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as AppAuthUser;
      return parsed && typeof parsed.uid === 'string' ? parsed : null;
    } catch {
      return null;
    }
  }

  function saveCachedAppUser(user: AppAuthUser | null): void {
    try {
      if (!user) {
        localStorage.removeItem(CACHED_APP_USER_KEY);
      } else {
        localStorage.setItem(CACHED_APP_USER_KEY, JSON.stringify(user));
      }
    } catch {
      // abaikan
    }
  }

  function loadCachedGithubUser(): GithubUser | null {
    try {
      const raw = localStorage.getItem('excode_gh_user');
      if (!raw) return null;
      const parsed = JSON.parse(raw) as GithubUser;
      return parsed && typeof parsed.login === 'string' ? parsed : null;
    } catch {
      return null;
    }
  }

  // Auth (Firebase Google/GitHub + Backend GitHub Session)
  let appUser: AppAuthUser | null = $state(loadCachedAppUser());
  let githubUser: GithubUser | null = $state(loadCachedGithubUser());
  let githubAuthError = $state('');
  let userRole = $state<UserRole>('user');
  let landingAuthLoading: 'google' | 'github' | null = $state(null);
  let landingAuthError = $state('');
  let importLoadingState = $state<{
    projectName: string;
    fileCount: number;
    stageLabel: string;
    progressPercent: number;
  } | null>(null);

  // Evaluasi Step Aktif
  let activeStepData = $derived(
    currentStep >= 0 && currentStep < executionTrace.length
      ? executionTrace[currentStep]
      : null
  );

  let currentLineIndex = $derived(
    activeStepData ? activeStepData.lineIndex : -1
  );

  let currentEndLineIndex = $derived(
    activeStepData ? (activeStepData.endLineIndex ?? activeStepData.lineIndex) : -1
  );

  let currentFileFingerprint = $derived.by(() =>
    computeSingleFileFingerprint(fileName || 'untitled', rawCode)
  );

  let explanationTitle = $derived.by(() => {
    if (isFinished) return 'SELESAI DIBEDAH!';
    if (!activeStepData) return 'SIAP MEMBEDAH KODE!';
    if (activeStepData.blockTitle) return activeStepData.blockTitle;
    if (activeStepData.type === 'assign') return 'OPERASI VARIABEL';
    if (activeStepData.type === 'condition') return 'PERCABANGAN IF';
    if (activeStepData.type === 'output') return 'OUTPUT KONSOL';
    return 'EKSEKUSI BLOK';
  });

  let explanationText = $derived.by(() => {
    if (isFinished) return 'Mantap! Semua fungsi & blok kode di file ini sudah selesai dibedah!';
    if (!activeStepData) {
      return 'Klik tombol hijau di kanan untuk membedah alur kode per fungsi & blok (penjelasan AI otomatis di-cache agar hemat token).';
    }
    const cachedBlock = aiBlockCache[currentFileFingerprint]?.[currentStep];
    if (cachedBlock) return cachedBlock;

    if (currentProjectAiResult?.functions?.length && activeStepData.blockTitle) {
      const titleLower = activeStepData.blockTitle.toLowerCase();
      const matchedFn = currentProjectAiResult.functions.find((fn) =>
        titleLower.includes(fn.name.toLowerCase())
      );
      if (matchedFn) {
        return matchedFn.runs_with ? `${matchedFn.role} (${matchedFn.runs_with})` : matchedFn.role;
      }
    }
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
    executionTrace = buildUniversalTrace(codeText.split('\n'), targetName);
    consoleAutoRunSignal += 1;
    resetVisualizer();
  }

  function resetVisualizer() {
    currentStep = -1;
    isFinished = false;
  }

  function startResizeConsole(event: PointerEvent) {
    event.preventDefault();
    const startX = event.clientX;
    const startWidth = consoleWidth;
    isResizingConsole = true;

    function onMove(ev: PointerEvent) {
      const next = Math.max(260, Math.min(720, startWidth + (startX - ev.clientX)));
      consoleWidth = next;
    }

    function onUp() {
      isResizingConsole = false;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    }

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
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

  function handleRenameWorkspaceNode(nodeId: string, rawNewName: string): string | null {
    const newName = rawNewName.trim();
    if (!newName) return 'Nama tidak boleh kosong';
    if (/[\\/]/.test(newName)) return 'Nama tidak boleh mengandung / atau \\';

    const target = workspaceNodes.find((n) => n.id === nodeId);
    if (!target) return 'Item tidak ditemukan';
    if (newName === target.name) return null;

    const duplicate = workspaceNodes.some(
      (n) =>
        n.id !== nodeId &&
        n.parentId === target.parentId &&
        n.name.toLowerCase() === newName.toLowerCase()
    );
    if (duplicate) return 'Nama sudah digunakan di folder ini';

    const oldPath = target.path;
    const slashIdx = oldPath.lastIndexOf('/');
    const parentPrefix = slashIdx >= 0 ? oldPath.slice(0, slashIdx + 1) : '';
    const newPath = `${parentPrefix}${newName}`;

    workspaceNodes = workspaceNodes.map((n) => {
      if (n.id === nodeId) {
        return { ...n, name: newName, path: newPath };
      }
      if (target.type === 'folder' && n.path.startsWith(`${oldPath}/`)) {
        const suffix = n.path.slice(oldPath.length);
        return { ...n, path: `${newPath}${suffix}` };
      }
      return n;
    });

    if (activeFileId) {
      const updatedActive = workspaceNodes.find((n) => n.id === activeFileId);
      if (updatedActive) {
        fileName = updatedActive.path;
        const detected = detectLanguageFromFileName(updatedActive.name);
        if (detected) selectedLanguageId = detected.id;
      }
    }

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
    const fileArray = Array.from(files);
    if (fileArray.length === 0) return;

    const rawEntries = fileArray.map((file) => ({
      file,
      path: (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name
    }));

    const firstRel = rawEntries[0]?.path || '';
    const inferredRoot = firstRel.includes('/') ? firstRel.split('/')[0] : null;
    const { accepted, rejected, rootFolderName } = await validateAndReadFileList(rawEntries, inferredRoot);

    if (rejected.length > 0) {
      const preview = rejected
        .slice(0, 4)
        .map((r) => `• ${r.path} (${r.reason})`)
        .join('\n');
      const more = rejected.length > 4 ? `\n...dan ${rejected.length - 4} file lainnya.` : '';
      window.alert(
        `${rejected.length} file ditolak karena bukan file kode/teks yang aman:\n${preview}${more}`
      );
    }

    if (accepted.length === 0) return;
    handleImportLocalProject(accepted, rootFolderName || undefined);
  }

  function handleOpenProject(projectId: string, navigateToEditor = true) {
    const proj = projects.find((p) => p.id === projectId);
    if (!proj) return;
    activeProjectId = proj.id;
    workspaceNodes = proj.nodes.map((n) => ({ ...n }));
    openTabIds = [...proj.openTabIds];

    const fileNodes = workspaceNodes.filter((n) => n.type === 'file');
    const targetFile =
      fileNodes.find((f) => f.id === proj.activeFileId) || fileNodes[0] || null;

    activeFileId = targetFile?.id ?? null;
    recentFileIds = targetFile ? [targetFile.id] : [];
    activeRepoLabel = proj.repoFullName || proj.name;
    fileBadge = targetFile ? (proj.source === 'github' ? 'GitHub Repo' : 'Lokal') : 'Proyek Kosong';
    fileName = targetFile?.path ?? '';
    rawCode = targetFile?.content ?? '';
    activeSampleKey = null;

    if (targetFile) {
      const detected = detectLanguageFromFileName(targetFile.name);
      if (detected) selectedLanguageId = detected.id;
    }

    executionTrace = buildUniversalTrace(rawCode.split('\n'), fileName);
    consoleAutoRunSignal += 1;
    resetVisualizer();
    if (navigateToEditor) {
      activeView = 'lesson';
    }
  }

  function handleCreateProject(rawName: string, langId: LanguageId, withFolder = true) {
    const cleanInput = rawName.trim().replace(/[\\/]+/g, '-');
    const lang = getLanguageById(langId);
    const cleanName = cleanInput || `proyek-${lang.id}`;
    const nodes: WorkspaceNode[] = [];

    if (withFolder) {
      nodes.push({
        id: `folder:${cleanName}`,
        name: cleanName,
        path: cleanName,
        type: 'folder',
        parentId: null,
        isExpanded: true
      });
    }

    const newProj: ExCodeProject = {
      id: `proj:local:${Date.now()}`,
      name: cleanName,
      source: 'local',
      nodes,
      openTabIds: [],
      activeFileId: null,
      updatedAt: Date.now()
    };

    projects = [newProj, ...projects];
    handleOpenProject(newProj.id);
  }

  function handleMoveToTrash(projectId: string) {
    projects = projects.map((p) => (p.id === projectId ? { ...p, trashed: true } : p));
  }

  function handleRestoreProject(projectId: string) {
    projects = projects.map((p) => (p.id === projectId ? { ...p, trashed: false } : p));
  }

  function handleDeleteForever(projectId: string) {
    projects = projects.filter((p) => p.id !== projectId);
    if (aiAnalysisByProject[projectId]) {
      const { [projectId]: _, ...rest } = aiAnalysisByProject;
      aiAnalysisByProject = rest;
    }
    if (activeProjectId === projectId) {
      activeProjectId = null;
    }
  }

  function handleUpdateWorkspaceCode(newCode: string) {
    rawCode = newCode;
    if (activeFileId) {
      workspaceNodes = workspaceNodes.map((n) =>
        n.id === activeFileId ? { ...n, content: newCode } : n
      );
    }
    const nextTrace = buildUniversalTrace(newCode.split('\n'), fileName);
    if (currentStep >= nextTrace.length) {
      currentStep = nextTrace.length - 1;
    }
    isFinished = false;
  }

  function markUnitNodeCompleted(langId: LanguageId, nodeId: string) {
    const existing = learningProgress.completedNodesByLang[langId] ?? [];
    if (existing.includes(nodeId)) return;
    learningProgress = {
      ...learningProgress,
      completedNodesByLang: {
        ...learningProgress.completedNodesByLang,
        [langId]: [...existing, nodeId]
      }
    };
  }

  function getEffectiveDateObj(): Date {
    if (debugDayOffset === 0) return new Date();
    return new Date(Date.now() + debugDayOffset * 86_400_000);
  }

  function getEffectiveDateKey(): string {
    return getLocalDateKey(getEffectiveDateObj());
  }

  function getEffectiveWeekKey(): string {
    return getWeekKey(getEffectiveDateObj());
  }

  function applyWeeklyResetForWeek(targetWeekKey: string): boolean {
    let changed = false;
    if (weeklyXpWeekKey !== targetWeekKey) {
      weeklyXpWeekKey = targetWeekKey;
      weeklyXp = 0;
      changed = true;
    }
    if (reconcileHyperWeeklyReward(targetWeekKey)) {
      changed = true;
    }
    return changed;
  }

  function reconcileHyperWeeklyReward(targetWeekKey = getEffectiveWeekKey()): boolean {
    const nowMs = Date.now() + debugDayOffset * 86_400_000;
    const ownActive = isOwnHyperSubscriptionActive(hyperSubscription, nowMs);
    const familyActive = Boolean(receivedFamilyRecord && receivedFamilyRecord.expiresAt > nowMs);
    if (!ownActive && !familyActive) return false;
    if (hyperSubscription.lastWeeklyRewardWeekKey === targetWeekKey) return false;
    xp += HYPER_WEEKLY_DIAMOND_REWARD;
    hyperSubscription = {
      ...hyperSubscription,
      lastWeeklyRewardWeekKey: targetWeekKey
    };
    hyperWeeklyNotice = `Reward Mingguan Hyper Code: +${HYPER_WEEKLY_DIAMOND_REWARD} Diamond ditambahkan ke akunmu!`;
    return true;
  }

  function addWeeklyXp(amount: number) {
    if (amount <= 0) return;
    applyWeeklyResetForWeek(getEffectiveWeekKey());
    weeklyXp += amount;
  }

  function reconcileStreakForDate(todayKey: string) {
    if (!lastStudyDate) return;
    const yesterdayKey = getPreviousLocalDateKey(todayKey);
    if (lastStudyDate !== todayKey && lastStudyDate !== yesterdayKey) {
      streak = 0;
      lastStudyDate = '';
    }
  }

  function recordDailyLearningStreak() {
    const todayKey = getEffectiveDateKey();
    const yesterdayKey = getPreviousLocalDateKey(todayKey);
    if (lastStudyDate === todayKey) return;
    if (lastStudyDate === yesterdayKey) {
      streak += 1;
    } else {
      streak = 1;
    }
    lastStudyDate = todayKey;
  }

  function applyDailyResetForDate(targetDateKey: string): boolean {
    applyWeeklyResetForWeek(getEffectiveWeekKey());
    reconcileStreakForDate(targetDateKey);
    if (lastRefillDate === targetDateKey) return false;
    lastRefillDate = targetDateKey;
    energy = 25;
    hearts = 5;
    dailyStats = createEmptyDailyActivityStats(targetDateKey);
    return true;
  }

  function handleDebugAdvanceDay(): { dateKey: string; energy: number; hearts: number } {
    debugDayOffset += 1;
    const nextDateKey = getEffectiveDateKey();
    applyDailyResetForDate(nextDateKey);
    sound.playSuccess();
    return { dateKey: nextDateKey, energy, hearts };
  }

  function handlePathAnswerOutcome(correct: boolean, _isWarmupUnit1: boolean) {
    energy = Math.max(0, energy - 1);
    if (correct) {
      correctQuizzes += 1;
      const norm = normalizeDailyActivityStats(dailyStats, getEffectiveDateKey());
      dailyStats = {
        ...norm,
        correctQuizzesToday: norm.correctQuizzesToday + 1
      };
    } else {
      hearts = Math.max(0, hearts - 1);
    }
  }

  function handleCompletePathLesson(
    lesson: ActivePathLesson,
    result: {
      passed: boolean;
      correctCount: number;
      totalCount: number;
      xpEarned: number;
    }
  ) {
    xp += result.xpEarned;
    addWeeklyXp(result.xpEarned);
    completedLessons += 1;
    recordDailyLearningStreak();
    const norm = normalizeDailyActivityStats(dailyStats, getEffectiveDateKey());
    dailyStats = {
      ...norm,
      xpEarnedToday: norm.xpEarnedToday + result.xpEarned,
      lessonsCompletedToday: norm.lessonsCompletedToday + 1
    };

    if (result.passed) {
      if (lesson.nodeId === 'jump-gate') {
        learningProgress = {
          ...learningProgress,
          jumpUnlockedByLang: {
            ...learningProgress.jumpUnlockedByLang,
            [activeTrackLang]: true
          }
        };
      } else {
        markUnitNodeCompleted(activeTrackLang, lesson.nodeId);
      }
    }
  }

  function handleClaimUnitChest(langId: LanguageId) {
    if (learningProgress.chestClaimedByLang[langId]) return;
    learningProgress = {
      ...learningProgress,
      chestClaimedByLang: {
        ...learningProgress.chestClaimedByLang,
        [langId]: true
      }
    };
    xp += 25;
    addWeeklyXp(25);
    const norm = normalizeDailyActivityStats(dailyStats, getEffectiveDateKey());
    dailyStats = {
      ...norm,
      xpEarnedToday: norm.xpEarnedToday + 25
    };
    sound.playFanfare();
  }

  function handleUseEnergyForHearts(): boolean {
    if (energy <= 0 || hearts >= 5) return false;
    energy -= 1;
    hearts = Math.min(5, hearts + 2);
    sound.playSuccess();
    return true;
  }

  function buildCurrentOwnerIdentity() {
    return {
      ownerId: currentAccountScope,
      ownerName:
        onboardingProfile?.nickname?.trim() ||
        appUser?.displayName ||
        (githubUser ? `@${githubUser.login}` : 'Member ExCode'),
      ownerUsername:
        githubUser?.login ||
        appUser?.email?.split('@')[0] ||
        '',
    };
  }

  async function handleActivateHyperPlan(planId: HyperPlanId): Promise<{ ok: boolean; error?: string }> {
    const plan = getHyperPlanById(planId);
    if (!plan) return { ok: false, error: 'Paket berlangganan tidak ditemukan.' };
    if (planId === 'trial' && hyperSubscription.hasUsedTrial) {
      return {
        ok: false,
        error: 'Paket Uji Coba Rp 5.000 hanya berlaku 1 kali per akun. Pilih Paket 1 Bulan atau 1 Tahun.'
      };
    }
    const now = Date.now();
    nowHyperTickMs = now;
    const durationMs = plan.durationDays * 86_400_000;
    const baseExpiry = isOwnHyperSubscriptionActive(hyperSubscription, now) ? hyperSubscription.expiresAt : now;
    const nextSub: HyperSubscriptionState = {
      ...hyperSubscription,
      planId,
      startedAt: isOwnHyperSubscriptionActive(hyperSubscription, now) && hyperSubscription.startedAt > 0
        ? hyperSubscription.startedAt
        : now,
      expiresAt: baseExpiry + durationMs,
      hasUsedTrial: hyperSubscription.hasUsedTrial || planId === 'trial'
    };
    hyperSubscription = nextSub;
    reconcileHyperWeeklyReward(getEffectiveWeekKey());
    if (nextSub.familyMembers.length > 0 && currentAccountScope !== 'guest') {
      const owner = buildCurrentOwnerIdentity();
      await syncHyperFamilyToServers(
        {
          ownerId: owner.ownerId,
          ownerName: owner.ownerName,
          ownerUsername: owner.ownerUsername,
          planId: nextSub.planId ?? planId,
          expiresAt: nextSub.expiresAt,
          memberIds: nextSub.familyMembers.map((m) => m.id),
          members: nextSub.familyMembers,
          updatedAt: now
        },
        Boolean(appUser?.uid)
      );
    }
    sound.playFanfare();
    return { ok: true };
  }

  async function handleUpdateHyperFamilyMembers(members: HyperFamilyMember[]): Promise<void> {
    const unique: HyperFamilyMember[] = [];
    const seen = new Set<string>();
    for (const m of members) {
      if (!m?.id || m.id === currentAccountScope || seen.has(m.id)) continue;
      seen.add(m.id);
      unique.push(m);
      if (unique.length >= HYPER_FAMILY_MAX_MEMBERS) break;
    }
    const nextSub: HyperSubscriptionState = {
      ...hyperSubscription,
      familyMembers: unique
    };
    hyperSubscription = nextSub;
    if (currentAccountScope !== 'guest') {
      const owner = buildCurrentOwnerIdentity();
      await syncHyperFamilyToServers(
        {
          ownerId: owner.ownerId,
          ownerName: owner.ownerName,
          ownerUsername: owner.ownerUsername,
          planId: nextSub.planId ?? 'monthly',
          expiresAt: nextSub.expiresAt,
          memberIds: unique.map((m) => m.id),
          members: unique,
          updatedAt: Date.now()
        },
        Boolean(appUser?.uid)
      );
    }
    sound.playSuccess();
  }

  function handleRefillEnergyWithDiamond(): boolean {
    if (xp < 250) return false;
    xp -= 250;
    energy = 25;
    sound.playSuccess();
    return true;
  }

  function handleCompleteDailyChallenge(questId: string, passed: boolean) {
    if (!passed) return;
    const norm = normalizeDailyActivityStats(dailyStats, getEffectiveDateKey());
    if (norm.completedChallengeIds.includes(questId)) return;
    dailyStats = {
      ...norm,
      completedChallengeIds: [...norm.completedChallengeIds, questId]
    };
  }

  function applyQuestReward(reward: DailyQuestReward) {
    if (reward.energy) energy = Math.min(25, energy + reward.energy);
    if (reward.hearts) hearts = Math.min(5, hearts + reward.hearts);
    if (reward.xp) {
      xp += reward.xp;
      addWeeklyXp(reward.xp);
    }
  }

  function handleClaimQuestReward(questId: string, reward: DailyQuestReward) {
    const norm = normalizeDailyActivityStats(dailyStats, getEffectiveDateKey());
    if (norm.claimedQuestIds.includes(questId)) return;
    applyQuestReward(reward);
    dailyStats = {
      ...norm,
      xpEarnedToday: norm.xpEarnedToday + (reward.xp ?? 0),
      claimedQuestIds: [...norm.claimedQuestIds, questId]
    };
    sound.playFanfare();
  }

  function handleClaimDailyBonusChest() {
    const norm = normalizeDailyActivityStats(dailyStats, getEffectiveDateKey());
    if (norm.bonusChestClaimed || norm.claimedQuestIds.length < DAILY_BONUS_CHEST_REQUIRED_CLAIMS) {
      return;
    }
    applyQuestReward(DAILY_BONUS_CHEST_REWARD);
    dailyStats = {
      ...norm,
      xpEarnedToday: norm.xpEarnedToday + (DAILY_BONUS_CHEST_REWARD.xp ?? 0),
      bonusChestClaimed: true
    };
    sound.playFanfare();
  }

  // Load Preset (tetap dipertahankan sebagai utilitas internal)
  function handleLoadSample(key: 'js' | 'php' | 'python', customPath?: string) {
    const s = SAMPLE_CODES[key];
    if (!s) return;
    activeSampleKey = key;
    initCode(s.code, customPath || s.filename, s.lang);
  }

  async function ensureAiBlocksAroundStep(targetStep: number) {
    if (!fileName || executionTrace.length === 0) return;
    const key = currentFileFingerprint;
    const windowSize = 10;
    const windowStart = Math.max(0, Math.floor(targetStep / windowSize) * windowSize);
    const windowEnd = Math.min(executionTrace.length, windowStart + windowSize);
    const windowKey = `${key}:${windowStart}`;

    const existing = aiBlockCache[key] ?? {};
    const missingIndices: number[] = [];
    for (let idx = windowStart; idx < windowEnd; idx++) {
      if (!existing[idx]) missingIndices.push(idx);
    }
    if (missingIndices.length === 0 || inFlightAiBlocks.has(windowKey)) return;

    inFlightAiBlocks.add(windowKey);
    isExplainingBlocks = true;
    try {
      const lines = rawCode.split('\n');
      const blocks = missingIndices.map((idx) => {
        const step = executionTrace[idx];
        const end = step.endLineIndex ?? step.lineIndex;
        const snippet = lines.slice(step.lineIndex, Math.min(end + 1, step.lineIndex + 16)).join('\n').trim();
        return {
          index: idx,
          title: step.blockTitle || `Blok ${idx + 1}`,
          preview: snippet.slice(0, 500)
        };
      });
      const explained = await explainBlocksWithGemini(fileName, blocks, {
        experience_level: onboardingProfile?.experienceLevel,
        explanation_style: onboardingProfile?.explanationStyle
      });
      if (Object.keys(explained).length > 0) {
        aiBlockCache = {
          ...aiBlockCache,
          [key]: {
            ...(aiBlockCache[key] ?? {}),
            ...explained
          }
        };
      }
    } catch {
      // Fallback mulus ke penjelasan lokal bila API key belum ada / limit habis
    } finally {
      inFlightAiBlocks.delete(windowKey);
      isExplainingBlocks = inFlightAiBlocks.size > 0;
    }
  }

  // Navigasi Step
  function handleNextStep() {
    if (isFinished) {
      resetVisualizer();
      return;
    }

    const nextIdx = currentStep + 1;
    if (nextIdx < executionTrace.length) {
      void ensureAiBlocksAroundStep(nextIdx);
    }

    if (currentStep < executionTrace.length - 1) {
      currentStep = currentStep + 1;
      const norm = normalizeDailyActivityStats(dailyStats);
      dailyStats = {
        ...norm,
        codeStepsToday: norm.codeStepsToday + 1
      };
      sound.playStep();
    } else {
      isFinished = true;
      xp += 20;
      addWeeklyXp(20);
      completedLessons += 1;
      const norm = normalizeDailyActivityStats(dailyStats);
      dailyStats = {
        ...norm,
        xpEarnedToday: norm.xpEarnedToday + 20,
        lessonsCompletedToday: norm.lessonsCompletedToday + 1,
        codeStepsToday: norm.codeStepsToday + 1
      };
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
    const cleanPath = filePath.replace(/\\/g, '/').replace(/^\/+|\/+$/g, '');
    const fileNameOnly = cleanPath.split('/').pop() || cleanPath;
    const fileId = `file:${cleanPath}`;
    const newProj: ExCodeProject = {
      id: `proj:gh:${fullName}:${cleanPath}`,
      name: `${fullName.split('/').pop() || fullName}/${fileNameOnly}`,
      source: 'github',
      repoFullName: fullName,
      nodes: [
        {
          id: fileId,
          name: fileNameOnly,
          path: cleanPath,
          type: 'file',
          parentId: null,
          content: code
        }
      ],
      openTabIds: [fileId],
      activeFileId: fileId,
      updatedAt: Date.now()
    };

    projects = [newProj, ...projects.filter((p) => p.id !== newProj.id)];
    handleOpenProject(newProj.id);
  }

  function buildTreeNodesFromFiles(files: Array<{ path: string; content: string }>): {
    nodes: WorkspaceNode[];
    entryNode: WorkspaceNode;
  } | null {
    if (files.length === 0) return null;

    const nodes: WorkspaceNode[] = [];
    const seenFolders = new Set<string>();

    const sorted = [...files].sort((a, b) => a.path.localeCompare(b.path));
    for (const file of sorted) {
      const cleanPath = file.path.replace(/\\/g, '/').replace(/^\/+|\/+$/g, '');
      if (!cleanPath) continue;
      const parts = cleanPath.split('/').filter(Boolean);
      const name = parts[parts.length - 1];
      let parentId: string | null = null;
      let builtPath = '';

      for (let i = 0; i < parts.length - 1; i++) {
        const seg = parts[i];
        builtPath = builtPath ? `${builtPath}/${seg}` : seg;
        const folderId = `folder:${builtPath}`;
        if (!seenFolders.has(folderId)) {
          seenFolders.add(folderId);
          nodes.push({
            id: folderId,
            name: seg,
            path: builtPath,
            type: 'folder',
            parentId,
            isExpanded: i === 0
          });
        }
        parentId = folderId;
      }

      nodes.push({
        id: `file:${cleanPath}`,
        name,
        path: cleanPath,
        type: 'file',
        parentId,
        content: file.content
      });
    }

    const fileNodes = nodes.filter((n) => n.type === 'file');
    if (fileNodes.length === 0) return null;

    const preferredNames = [
      'src/app.svelte',
      'src/main.ts',
      'src/index.ts',
      'src/index.js',
      'main.go',
      'index.html',
      'index.js',
      'app.py',
      'main.py',
      'index.php',
      'readme.md'
    ];
    const entryNode =
      fileNodes.find((n) => preferredNames.includes(n.path.toLowerCase())) ||
      fileNodes.find((n) => /\.(js|ts|py|php|go|java|cpp|svelte|html)$/i.test(n.name)) ||
      fileNodes[0];

    let cursorParent = entryNode.parentId;
    while (cursorParent) {
      const parentFolder = nodes.find((n) => n.id === cursorParent);
      if (!parentFolder) break;
      parentFolder.isExpanded = true;
      cursorParent = parentFolder.parentId;
    }

    return { nodes, entryNode };
  }

  async function runAiAnalysis(mode: 'repo' | 'file', targetProject?: ExCodeProject) {
    const proj = targetProject ?? projects.find((p) => p.id === activeProjectId) ?? null;
    const projId = proj?.id ?? 'default';
    const targetNodes = proj?.nodes ?? workspaceNodes;
    const targetFingerprint = computeProjectLogicFingerprint(targetNodes);
    aiLoading = true;
    aiError = '';
    try {
      const files = targetNodes
        .filter((n) => n.type === 'file' && (n.content ?? '').trim() !== '')
        .map((n) => ({ path: n.path, content: n.content ?? '' }));

      const result = await analyzeCodeWithGemini({
        mode,
        project_name: proj?.name || activeRepoLabel || 'ExCode Project',
        active_file: fileName,
        code: mode === 'file' ? rawCode : undefined,
        files: mode === 'repo' ? files : files.slice(0, 8),
        experience_level: onboardingProfile?.experienceLevel,
        explanation_style: onboardingProfile?.explanationStyle
      });
      aiAnalysisByProject = {
        ...aiAnalysisByProject,
        [projId]: {
          ...result,
          analyzed_fingerprint:
            mode === 'repo'
              ? targetFingerprint
              : (aiAnalysisByProject[projId]?.analyzed_fingerprint ?? targetFingerprint)
        }
      };
    } catch (err) {
      aiError = err instanceof Error ? err.message : String(err);
    } finally {
      aiLoading = false;
    }
  }

  async function prepareImportedProjectWithAi(newProj: ExCodeProject, shouldAnalyzeProject: boolean) {
    const fileCount = newProj.nodes.filter((n) => n.type === 'file').length;

    importLoadingState = {
      projectName: newProj.name,
      fileCount,
      stageLabel: 'Menyiapkan struktur file & workspace...',
      progressPercent: 25
    };

    // Buka state proyek di memori terlebih dahulu agar rawCode & executionTrace siap, tanpa langsung pindah view
    handleOpenProject(newProj.id, false);
    await tick();
    consolePanelTab = 'ai';
    isConsoleOpen = true;

    const targetFingerprint = computeProjectLogicFingerprint(newProj.nodes);
    const alreadyAnalyzed = aiAnalysisByProject[newProj.id]?.analyzed_fingerprint === targetFingerprint;

    importLoadingState = {
      projectName: newProj.name,
      fileCount,
      stageLabel: 'Momo & Gemini AI sedang membedah arsitektur proyek & blok kode...',
      progressPercent: 65
    };

    // Jalankan analisis proyek & pre-warm blok kode file utama secara paralel (tetap hemat token via cache & fingerprint)
    const tasks: Promise<unknown>[] = [ensureAiBlocksAroundStep(0)];
    if (shouldAnalyzeProject && !alreadyAnalyzed) {
      tasks.push(runAiAnalysis('repo', newProj));
    }

    await Promise.race([
      Promise.allSettled(tasks),
      new Promise<void>((resolve) => setTimeout(resolve, 18000))
    ]);

    importLoadingState = {
      projectName: newProj.name,
      fileCount,
      stageLabel: 'Selesai! Membuka editor Bedah Kode...',
      progressPercent: 100
    };

    activeView = 'lesson';
    importLoadingState = null;
  }

  function handleImportLocalProject(files: ValidatedLocalFile[], projectName?: string) {
    const built = buildTreeNodesFromFiles(files);
    if (!built) return;

    const fileCount = built.nodes.filter((n) => n.type === 'file').length;
    const fallbackName =
      fileCount === 1 ? built.entryNode.name : `${built.entryNode.name} (+${fileCount - 1})`;

    const newProj: ExCodeProject = {
      id: `proj:local:${Date.now()}`,
      name: projectName || fallbackName,
      source: 'local',
      nodes: built.nodes,
      openTabIds: [built.entryNode.id],
      activeFileId: built.entryNode.id,
      updatedAt: Date.now()
    };

    projects = [newProj, ...projects];
    void prepareImportedProjectWithAi(newProj, fileCount > 1);
  }

  function handleImportFullRepo(fullName: string, files: ImportedRepoFile[]) {
    const built = buildTreeNodesFromFiles(files);
    if (!built) return;

    const repoShortName = fullName.split('/').pop() || fullName;
    const newProj: ExCodeProject = {
      id: `proj:gh:${fullName}`,
      name: repoShortName,
      source: 'github',
      repoFullName: fullName,
      nodes: built.nodes,
      openTabIds: [built.entryNode.id],
      activeFileId: built.entryNode.id,
      updatedAt: Date.now()
    };

    projects = [newProj, ...projects.filter((p) => p.id !== newProj.id)];
    void prepareImportedProjectWithAi(newProj, true);
  }

  function formatAuthError(code: string): string {
    if (code === 'oauth_not_configured') {
      return 'GITHUB_CLIENT_ID / GITHUB_CLIENT_SECRET belum diisi di server (.env). Isi dulu atau coba lewat Demo Repo / Cari Username Publik.';
    }
    return `Login GitHub gagal (${code}). Silakan coba lagi.`;
  }

  function ensureNewAccountZeroDiamond() {
    const normDaily = normalizeDailyActivityStats(dailyStats, getEffectiveDateKey());
    const hasHyperWeekly = Boolean(hyperSubscription.lastWeeklyRewardWeekKey);
    if (
      completedLessons === 0 &&
      correctQuizzes === 0 &&
      normDaily.claimedQuestIds.length === 0 &&
      !hasHyperWeekly
    ) {
      xp = 0;
      weeklyXp = 0;
    }
  }

  async function startOnboardingAfterLogin(targetUser?: AppAuthUser | null, targetGh?: GithubUser | null) {
    const scope = resolveAccountScope(targetUser ?? appUser, targetGh ?? githubUser);
    if (scope !== currentAccountScope) {
      applyAccountWorkspace(scope);
    }
    const localExisting = loadStoredOnboardingForScope(scope);
    if (localExisting) {
      onboardingProfile = localExisting;
      selectedLanguageId = resolvePreferredLanguageId(localExisting);
      activeTrackLang = localExisting.favoriteLanguage;
      ensureNewAccountZeroDiamond();
      canCancelOnboarding = false;
      activeView = 'home';
      return;
    }

    const uid = (targetUser ?? appUser)?.uid;
    if (uid) {
      try {
        const cloud = await Promise.race([
          loadAccountWorkspaceFromCloud(uid),
          new Promise<null>((resolve) => setTimeout(() => resolve(null), 2500))
        ]);
        if (cloud?.onboardingProfile) {
          const cloudProfile = cloud.onboardingProfile as UserOnboardingProfile;
          onboardingProfile = cloudProfile;
          selectedLanguageId = resolvePreferredLanguageId(cloudProfile);
          activeTrackLang = cloudProfile.favoriteLanguage;
          ensureNewAccountZeroDiamond();
          try {
            localStorage.setItem(`${ONBOARDING_STORAGE_PREFIX}${scope}`, JSON.stringify(cloudProfile));
          } catch {
            // abaikan
          }
          canCancelOnboarding = false;
          activeView = 'home';
          return;
        }
      } catch {
        // lanjut ke onboarding jika gagal memuat cloud
      }
    }

    // Validasi akun baru: Diamond awal wajib 0
    ensureNewAccountZeroDiamond();
    canCancelOnboarding = false;
    activeView = 'onboarding';
  }

  function handleUpdateProfileNickname(nickname: string, updatedAt: number) {
    const cleanNick = nickname.trim().slice(0, 24);
    if (!cleanNick) return;
    const nextProfile: UserOnboardingProfile = onboardingProfile
      ? {
          ...onboardingProfile,
          nickname: cleanNick,
          nicknameUpdatedAt: updatedAt
        }
      : {
          experienceLevel: 'dasar',
          usedLanguages: [activeTrackLang],
          favoriteLanguage: activeTrackLang,
          mainGoal: 'paham_alur',
          explanationStyle: 'santai_analogi',
          nickname: cleanNick,
          nicknameUpdatedAt: updatedAt,
          avatarMode: appUser?.provider === 'google' ? 'google' : 'default',
          avatarUrl: '',
          completedAt: Date.now()
        };
    onboardingProfile = nextProfile;
    try {
      localStorage.setItem(`${ONBOARDING_STORAGE_PREFIX}${currentAccountScope}`, JSON.stringify(nextProfile));
    } catch {
      // abaikan
    }
  }

  function handleUpdateProfileAvatar(mode: 'upload' | 'default', avatarUrl: string) {
    const fallbackNickname =
      onboardingProfile?.nickname ||
      appUser?.displayName ||
      (githubUser?.login ? `@${githubUser.login}` : 'Pembelajar ExCode');
    const nextProfile: UserOnboardingProfile = onboardingProfile
      ? {
          ...onboardingProfile,
          avatarMode: mode,
          avatarUrl: mode === 'upload' ? avatarUrl : ''
        }
      : {
          experienceLevel: 'dasar',
          usedLanguages: [activeTrackLang],
          favoriteLanguage: activeTrackLang,
          mainGoal: 'paham_alur',
          explanationStyle: 'santai_analogi',
          nickname: fallbackNickname,
          avatarMode: mode,
          avatarUrl: mode === 'upload' ? avatarUrl : '',
          completedAt: Date.now()
        };
    onboardingProfile = nextProfile;
    try {
      localStorage.setItem(`${ONBOARDING_STORAGE_PREFIX}${currentAccountScope}`, JSON.stringify(nextProfile));
    } catch {
      // abaikan
    }
  }

  function handleCompleteOnboarding(profile: UserOnboardingProfile) {
    const isNewAccountSetup = !onboardingProfile;
    onboardingProfile = profile;
    try {
      localStorage.setItem(`${ONBOARDING_STORAGE_PREFIX}${currentAccountScope}`, JSON.stringify(profile));
    } catch {
      // abaikan
    }
    if (isNewAccountSetup) {
      ensureNewAccountZeroDiamond();
      energy = 25;
      hearts = 5;
      showNewAccountWelcomeModal = true;
    }
    selectedLanguageId = profile.favoriteLanguage;
    activeTrackLang = profile.favoriteLanguage;
    canCancelOnboarding = false;

    const activeProjects = projects.filter((p) => !p.trashed);
    if (activeProjects.length === 0) {
      const lang = getLanguageById(profile.favoriteLanguage);
      const fileId = `file:${lang.defaultFileName}`;
      const starterProj: ExCodeProject = {
        id: `proj:starter-${lang.id}-${Date.now()}`,
        name: lang.defaultFileName,
        source: 'local',
        nodes: [
          {
            id: fileId,
            name: lang.defaultFileName,
            path: lang.defaultFileName,
            type: 'file',
            parentId: null,
            content: lang.starterCode
          }
        ],
        openTabIds: [fileId],
        activeFileId: fileId,
        updatedAt: Date.now()
      };
      projects = [starterProj, ...projects];
      handleOpenProject(starterProj.id, false);
    }

    homeTab = isNewAccountSetup ? 'learn' : (profile.mainGoal === 'bedah_repo' ? 'workspace' : 'learn');
    activeView = 'home';
  }

  function handleOpenPreferredLanguage(langId: LanguageId) {
    const lang = getLanguageById(langId);
    const activeProjects = projects.filter((p) => !p.trashed);
    const matchingProj = activeProjects.find((p) =>
      p.nodes.some((n) => n.type === 'file' && detectLanguageFromFileName(n.name)?.id === lang.id)
    );
    if (matchingProj) {
      handleOpenProject(matchingProj.id, true);
      return;
    }

    const fileId = `file:${lang.defaultFileName}`;
    const newProj: ExCodeProject = {
      id: `proj:starter-${lang.id}-${Date.now()}`,
      name: lang.defaultFileName,
      source: 'local',
      nodes: [
        {
          id: fileId,
          name: lang.defaultFileName,
          path: lang.defaultFileName,
          type: 'file',
          parentId: null,
          content: lang.starterCode
        }
      ],
      openTabIds: [fileId],
      activeFileId: fileId,
      updatedAt: Date.now()
    };
    projects = [newProj, ...projects];
    handleOpenProject(newProj.id, true);
  }

  async function handleLandingGoogleLogin() {
    landingAuthLoading = 'google';
    landingAuthError = '';
    try {
      const loggedInUser = await loginWithGoogle();
      appUser = loggedInUser;
      saveCachedAppUser(loggedInUser);
      await startOnboardingAfterLogin(loggedInUser, githubUser);
    } catch (err: any) {
      landingAuthError = formatFirebaseAuthError(err);
    } finally {
      landingAuthLoading = null;
    }
  }

  async function handleLandingGithubLogin() {
    landingAuthLoading = 'github';
    landingAuthError = '';
    try {
      const res = await loginWithGithubFirebase();
      appUser = res.appUser;
      saveCachedAppUser(res.appUser);
      if (res.githubUser) {
        githubUser = res.githubUser;
      }
      await startOnboardingAfterLogin(res.appUser, res.githubUser || githubUser);
    } catch (err: any) {
      landingAuthError = formatFirebaseAuthError(err);
    } finally {
      landingAuthLoading = null;
    }
  }

  async function handleLogoutAll() {
    const scopeToMarkOffline = currentAccountScope;
    const hasFirebaseAuth = Boolean(appUser?.uid);

    // Bersihkan state & cache lokal langsung agar UI tidak tertahan jika Firestore/backend lambat atau offline
    saveCachedAppUser(null);
    appUser = null;
    githubUser = null;
    githubAuthError = '';
    canCancelOnboarding = false;
    homeTab = 'learn';
    activeView = 'landing';

    if (scopeToMarkOffline !== 'guest') {
      void Promise.race([
        markUserOffline(scopeToMarkOffline, hasFirebaseAuth),
        new Promise<void>((resolve) => setTimeout(resolve, 1500))
      ]).catch(() => {});
    }

    await Promise.race([
      logoutAllAuth(),
      new Promise<void>((resolve) => setTimeout(resolve, 2000))
    ]).catch(() => {});
  }

  // Lifecycle
  onMount(() => {
    if (activeView === 'lesson' && activeProjectId) {
      handleOpenProject(activeProjectId);
    }

    const unsubscribe = subscribeAuthState((user) => {
      appUser = user;
      saveCachedAppUser(user);
      if (user && activeView === 'landing' && !landingAuthLoading) {
        activeView = 'home';
      }
    });

    (async () => {
      const params = new URLSearchParams(window.location.search);
      const connected = params.get('github_connected') === '1';
      const authErr = params.get('github_auth_error');

      if (connected || authErr) {
        window.history.replaceState({}, '', window.location.pathname);
      }

      if (authErr) {
        githubAuthError = formatAuthError(authErr);
        activeView = 'home';
        homeTab = 'repos';
      }

      try {
        githubUser = await fetchGithubAuthStatus();
        if (githubUser && activeView === 'landing') {
          activeView = 'home';
        }
        if (connected && githubUser) {
          githubAuthError = '';
          homeTab = 'repos';
          void startOnboardingAfterLogin(appUser, githubUser);
        }
      } catch {
        githubUser = null;
      }
    })();

    const checkMidnightRefill = () => {
      nowHyperTickMs = Date.now();
      const currentDayKey = getEffectiveDateKey();
      const currentWeekKey = getEffectiveWeekKey();
      if (currentDayKey !== lastRefillDate) {
        applyDailyResetForDate(currentDayKey);
      } else if (currentWeekKey !== weeklyXpWeekKey) {
        applyWeeklyResetForWeek(currentWeekKey);
      } else {
        reconcileHyperWeeklyReward(currentWeekKey);
      }
    };
    const midnightTimer = setInterval(checkMidnightRefill, 30_000);
    window.addEventListener('focus', checkMidnightRefill);

    return () => {
      clearInterval(midnightTimer);
      window.removeEventListener('focus', checkMidnightRefill);
      unsubscribe();
    };
  });

  let cloudSyncTimer: ReturnType<typeof setTimeout> | null = null;

  function applyAccountWorkspace(nextScope: string) {
    currentAccountScope = nextScope;
    try {
      localStorage.setItem(LAST_ACCOUNT_SCOPE_KEY, nextScope);
    } catch {
      // abaikan
    }
    const nextProjects = loadStoredProjectsForScope(nextScope);
    const nextAi = loadStoredAiAnalysesForScope(nextScope);
    const nextOnboarding = loadStoredOnboardingForScope(nextScope);
    const nextProgress = loadStoredProgressForScope(nextScope);
    const nextStats = loadStoredStatsForScope(nextScope);
    const nextDaily = loadStoredDailyStatsForScope(nextScope);
    const nextTheme = loadStoredProfileTheme(nextScope);
    const nextHyperSub = loadStoredHyperSubscription(nextScope);
    projects = nextProjects;
    aiAnalysisByProject = nextAi;
    onboardingProfile = nextOnboarding;
    learningProgress = nextProgress;
    xp = nextStats.xp;
    weeklyXp = nextStats.weeklyXp ?? 0;
    weeklyXpWeekKey = nextStats.weeklyXpWeekKey || getEffectiveWeekKey();
    hearts = nextStats.hearts;
    streak = nextStats.streak;
    lastStudyDate = nextStats.lastStudyDate || '';
    energy = nextStats.energy;
    lastRefillDate = nextStats.lastRefillDate || getEffectiveDateKey();
    completedLessons = nextStats.completedLessons;
    correctQuizzes = nextStats.correctQuizzes;
    dailyStats = nextDaily;
    profileTheme = nextTheme;
    hyperSubscription = nextHyperSub;
    receivedFamilyRecord = null;
    hyperWeeklyNotice = '';
    showNewAccountWelcomeModal = false;
    if (nextOnboarding) {
      selectedLanguageId = resolvePreferredLanguageId(nextOnboarding);
      activeTrackLang = nextOnboarding.favoriteLanguage;
    }

    const firstActive = nextProjects.find((p) => !p.trashed) ?? nextProjects[0] ?? null;
    if (firstActive) {
      handleOpenProject(firstActive.id, false);
    } else {
      activeProjectId = null;
      workspaceNodes = [];
      openTabIds = [];
      recentFileIds = [];
      activeFileId = null;
      fileName = '';
      rawCode = '';
      if (activeView === 'lesson') {
        activeView = 'home';
        homeTab = 'workspace';
      }
    }
  }

  $effect(() => {
    const nextScope = resolveAccountScope(appUser, githubUser);
    if (nextScope !== currentAccountScope) {
      untrack(() => applyAccountWorkspace(nextScope));
    }

    const uid = appUser?.uid;
    if (!uid) return;

    let cancelled = false;
    void loadAccountWorkspaceFromCloud(uid).then((cloud) => {
      if (cancelled || !cloud) return;
      if (resolveAccountScope(appUser, githubUser) !== `uid:${uid}`) return;
      if (cloud.onboardingProfile && !onboardingProfile) {
        onboardingProfile = cloud.onboardingProfile as UserOnboardingProfile;
        selectedLanguageId = resolvePreferredLanguageId(onboardingProfile);
        activeTrackLang = onboardingProfile.favoriteLanguage;
      }
      if (cloud.learningProgress) {
        const lp = cloud.learningProgress as Partial<LearningProgressState>;
        learningProgress = {
          completedNodesByLang: { ...(lp.completedNodesByLang ?? {}), ...learningProgress.completedNodesByLang },
          chestClaimedByLang: { ...(lp.chestClaimedByLang ?? {}), ...learningProgress.chestClaimedByLang },
          jumpUnlockedByLang: { ...(lp.jumpUnlockedByLang ?? {}), ...learningProgress.jumpUnlockedByLang }
        };
      }
      if (cloud.gamification) {
        const g = cloud.gamification;
        const effectiveToday = getEffectiveDateKey();
        const effectiveYesterday = getPreviousLocalDateKey(effectiveToday);
        const effectiveWeekKey = getEffectiveWeekKey();
        const cloudCompleted = typeof g.completedLessons === 'number' ? g.completedLessons : 0;
        const cloudCorrect = typeof g.correctQuizzes === 'number' ? g.correctQuizzes : 0;
        const cloudClaimedCount = Array.isArray((g.dailyStats as any)?.claimedQuestIds)
          ? (g.dailyStats as any).claimedQuestIds.length
          : 0;
        const cloudHasHyperReward = Boolean((g.hyperSubscription as any)?.lastWeeklyRewardWeekKey);
        const cloudHasProgressOrReward =
          cloudCompleted > 0 || cloudCorrect > 0 || cloudClaimedCount > 0 || cloudHasHyperReward;
        const isCloudV3 = g.statsVersion === STATS_DEFAULTS_VERSION;
        const cloudEarnedXp =
          cloudHasProgressOrReward &&
          (isCloudV3 || cloudCompleted > 0 || cloudCorrect > 0 || (typeof g.xp === 'number' && g.xp > 120))
            ? (typeof g.xp === 'number' ? Math.max(0, g.xp) : 0)
            : 0;
        if (!cloudHasProgressOrReward && completedLessons === 0 && correctQuizzes === 0) {
          xp = 0;
        } else if (cloudEarnedXp > 0) {
          xp = Math.max(xp, cloudEarnedXp);
        }
        const cloudWeekKey = typeof g.weeklyXpWeekKey === 'string' ? g.weeklyXpWeekKey : '';
        if (!cloudHasProgressOrReward && completedLessons === 0 && correctQuizzes === 0) {
          weeklyXp = 0;
          weeklyXpWeekKey = effectiveWeekKey;
        } else if (cloudWeekKey === effectiveWeekKey && typeof g.weeklyXp === 'number') {
          if (weeklyXpWeekKey === effectiveWeekKey) {
            weeklyXp = Math.max(weeklyXp, Math.max(0, g.weeklyXp));
          } else {
            weeklyXp = Math.max(0, g.weeklyXp);
            weeklyXpWeekKey = effectiveWeekKey;
          }
        } else if (weeklyXpWeekKey !== effectiveWeekKey) {
          weeklyXp = 0;
          weeklyXpWeekKey = effectiveWeekKey;
        }
        if (g.statsVersion === 2 || isCloudV3) {
          const cloudDate = typeof g.lastRefillDate === 'string' ? g.lastRefillDate : '';
          if (cloudDate && cloudDate !== effectiveToday) {
            hearts = 5;
            energy = 25;
            lastRefillDate = effectiveToday;
          } else {
            if (typeof g.hearts === 'number') hearts = Math.min(5, Math.max(0, g.hearts));
            if (typeof g.energy === 'number') energy = Math.min(25, Math.max(0, g.energy));
          }
        } else {
          hearts = 5;
          energy = 25;
          lastRefillDate = effectiveToday;
        }
        if (isCloudV3) {
          const cloudStudyDate = typeof g.lastStudyDate === 'string' ? g.lastStudyDate : '';
          if (cloudStudyDate && (cloudStudyDate === effectiveToday || cloudStudyDate === effectiveYesterday)) {
            if (typeof g.streak === 'number' && g.streak >= streak) {
              streak = g.streak;
              lastStudyDate = cloudStudyDate;
            }
          }
        } else {
          streak = 0;
          lastStudyDate = '';
        }
        if (typeof g.completedLessons === 'number') completedLessons = Math.max(completedLessons, g.completedLessons);
        if (typeof g.correctQuizzes === 'number') correctQuizzes = Math.max(correctQuizzes, g.correctQuizzes);
        if (g.profileTheme && typeof g.profileTheme === 'object') {
          profileTheme = normalizeProfileTheme(g.profileTheme as Partial<ProfileThemeConfig>);
        }
        if (g.hyperSubscription && typeof g.hyperSubscription === 'object') {
          const cloudHyper = normalizeHyperSubscription(g.hyperSubscription);
          const mergedExpiresAt = Math.max(hyperSubscription.expiresAt, cloudHyper.expiresAt);
          hyperSubscription = {
            planId:
              cloudHyper.expiresAt > hyperSubscription.expiresAt
                ? cloudHyper.planId
                : (hyperSubscription.planId ?? cloudHyper.planId),
            startedAt:
              cloudHyper.expiresAt > hyperSubscription.expiresAt
                ? cloudHyper.startedAt
                : (hyperSubscription.startedAt || cloudHyper.startedAt),
            expiresAt: mergedExpiresAt,
            hasUsedTrial: hyperSubscription.hasUsedTrial || cloudHyper.hasUsedTrial,
            lastWeeklyRewardWeekKey:
              hyperSubscription.lastWeeklyRewardWeekKey || cloudHyper.lastWeeklyRewardWeekKey,
            familyMembers:
              hyperSubscription.familyMembers.length >= cloudHyper.familyMembers.length
                ? hyperSubscription.familyMembers
                : cloudHyper.familyMembers
          };
          reconcileHyperWeeklyReward(effectiveWeekKey);
        }
        if (g.dailyStats && typeof g.dailyStats === 'object') {
          const cloudDaily = normalizeDailyActivityStats(g.dailyStats as Partial<DailyActivityStats>);
          const localDaily = normalizeDailyActivityStats(dailyStats);
          if (cloudDaily.dateKey === localDaily.dateKey) {
            dailyStats = {
              dateKey: localDaily.dateKey,
              xpEarnedToday: Math.max(localDaily.xpEarnedToday, cloudDaily.xpEarnedToday),
              lessonsCompletedToday: Math.max(localDaily.lessonsCompletedToday, cloudDaily.lessonsCompletedToday),
              correctQuizzesToday: Math.max(localDaily.correctQuizzesToday, cloudDaily.correctQuizzesToday),
              codeStepsToday: Math.max(localDaily.codeStepsToday, cloudDaily.codeStepsToday),
              completedChallengeIds: Array.from(new Set([...localDaily.completedChallengeIds, ...cloudDaily.completedChallengeIds])),
              claimedQuestIds: Array.from(new Set([...localDaily.claimedQuestIds, ...cloudDaily.claimedQuestIds])),
              bonusChestClaimed: localDaily.bonusChestClaimed || cloudDaily.bonusChestClaimed
            };
          }
        }
      }
      if (cloud.projects.length > 0) {
        const mergedMap = new Map<string, ExCodeProject>();
        for (const lp of projects) {
          mergedMap.set(lp.id, lp);
        }
        for (const cp of cloud.projects as ExCodeProject[]) {
          const existing = mergedMap.get(cp.id);
          if (!existing || (cp.updatedAt || 0) > (existing.updatedAt || 0)) {
            mergedMap.set(cp.id, cp);
          }
        }
        projects = Array.from(mergedMap.values()).sort(
          (a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)
        );
        if (cloud.aiAnalyses) {
          aiAnalysisByProject = { ...cloud.aiAnalyses, ...aiAnalysisByProject };
        }
        const firstActive = projects.find((p) => !p.trashed) ?? projects[0] ?? null;
        if (firstActive && !activeProjectId) {
          handleOpenProject(firstActive.id, false);
        }
      }
    });

    return () => {
      cancelled = true;
    };
  });

  $effect(() => {
    const email = appUser?.email ?? null;
    const ghLogin = githubUser?.login ?? null;
    if (!email && !ghLogin) {
      userRole = 'user';
      if (homeTab === 'admin') homeTab = 'learn';
      return;
    }
    let cancelled = false;
    void fetchAdminRoleStatus(email, ghLogin).then((status) => {
      if (cancelled) return;
      userRole = status.role;
      if (userRole !== 'admin' && homeTab === 'admin') {
        homeTab = 'learn';
      }
    });
    return () => {
      cancelled = true;
    };
  });

  $effect(() => {
    executionTrace = buildUniversalTrace(rawLines, fileName);
  });

  $effect(() => {
    const projId = activeProjectId;
    if (!projId) return;
    const currentNodes = workspaceNodes;
    const currentTabs = openTabIds;
    const currentActive = activeFileId;
    untrack(() => {
      projects = projects.map((p) =>
        p.id === projId
          ? {
              ...p,
              nodes: currentNodes,
              openTabIds: currentTabs,
              activeFileId: currentActive,
              updatedAt: Date.now()
            }
          : p
      );
    });
  });

  $effect(() => {
    const scope = currentAccountScope;
    try {
      localStorage.setItem(`${PROJECTS_STORAGE_PREFIX}${scope}`, JSON.stringify(projects));
    } catch {
      // Abaikan jika melebihi kuota localStorage
    }
    const uid = appUser?.uid;
    if (uid && scope === `uid:${uid}`) {
      if (cloudSyncTimer) clearTimeout(cloudSyncTimer);
      const snapshotProjects = projects;
      const snapshotAi = aiAnalysisByProject;
      const snapshotOnboarding = onboardingProfile;
      const snapshotProgress = learningProgress;
      const snapshotGamification = {
        statsVersion: STATS_DEFAULTS_VERSION,
        lastRefillDate,
        lastStudyDate,
        xp,
        weeklyXp,
        weeklyXpWeekKey,
        hearts,
        streak,
        energy,
        completedLessons,
        correctQuizzes,
        dailyStats,
        profileTheme,
        hyperSubscription
      };
      cloudSyncTimer = setTimeout(() => {
        void saveAccountWorkspaceToCloud(
          uid,
          snapshotProjects,
          snapshotAi,
          snapshotOnboarding,
          snapshotProgress,
          snapshotGamification
        );
      }, 1200);
    }
  });

  $effect(() => {
    const scope = currentAccountScope;
    const statsSnapshot: StoredGamificationStats = {
      statsVersion: STATS_DEFAULTS_VERSION,
      lastRefillDate,
      lastStudyDate,
      xp,
      weeklyXp,
      weeklyXpWeekKey,
      hearts,
      streak,
      energy,
      completedLessons,
      correctQuizzes
    };
    try {
      localStorage.setItem(`${STATS_STORAGE_PREFIX}${scope}`, JSON.stringify(statsSnapshot));
    } catch {
      // Abaikan jika melebihi kuota localStorage
    }
  });

  $effect(() => {
    const scope = currentAccountScope;
    try {
      localStorage.setItem(`${DAILY_STORAGE_PREFIX}${scope}`, JSON.stringify(dailyStats));
    } catch {
      // Abaikan jika melebihi kuota localStorage
    }
  });

  $effect(() => {
    saveStoredProfileTheme(currentAccountScope, profileTheme);
  });

  $effect(() => {
    saveStoredHyperSubscription(currentAccountScope, hyperSubscription);
  });

  $effect(() => {
    const scope = currentAccountScope;
    const hasFirebaseAuth = Boolean(appUser?.uid);
    if (!scope || scope === 'guest') {
      receivedFamilyRecord = null;
      return;
    }
    let cancelled = false;
    void resolveHyperFamilyMembership(scope, hasFirebaseAuth).then((record) => {
      if (cancelled) return;
      receivedFamilyRecord = record;
      if (record) {
        untrack(() => reconcileHyperWeeklyReward(getEffectiveWeekKey()));
      }
    });
    const unsubscribe = subscribeHyperFamilyRealtime(scope, hasFirebaseAuth, (record) => {
      if (cancelled) return;
      receivedFamilyRecord = record;
      if (record) {
        untrack(() => reconcileHyperWeeklyReward(getEffectiveWeekKey()));
      }
    });
    return () => {
      cancelled = true;
      unsubscribe();
    };
  });

  $effect(() => {
    const scope = currentAccountScope;
    try {
      localStorage.setItem(`${PROGRESS_STORAGE_PREFIX}${scope}`, JSON.stringify(learningProgress));
    } catch {
      // Abaikan jika melebihi kuota localStorage
    }
  });

  $effect(() => {
    const scope = currentAccountScope;
    try {
      if (onboardingProfile) {
        localStorage.setItem(`${ONBOARDING_STORAGE_PREFIX}${scope}`, JSON.stringify(onboardingProfile));
      } else {
        localStorage.removeItem(`${ONBOARDING_STORAGE_PREFIX}${scope}`);
      }
    } catch {
      // Abaikan jika melebihi kuota localStorage
    }
  });

  $effect(() => {
    const scope = currentAccountScope;
    try {
      localStorage.setItem(`${AI_STORAGE_PREFIX}${scope}`, JSON.stringify(aiAnalysisByProject));
    } catch {
      // Abaikan jika melebihi kuota localStorage
    }
  });

  $effect(() => {
    try {
      localStorage.setItem(AI_BLOCKS_STORAGE_KEY, JSON.stringify(aiBlockCache));
    } catch {
      // Abaikan jika melebihi kuota localStorage
    }
  });

  $effect(() => {
    try {
      if (activeView === 'landing') {
        sessionStorage.removeItem(NAV_STORAGE_KEY);
      } else {
        sessionStorage.setItem(
          NAV_STORAGE_KEY,
          JSON.stringify({ activeView, homeTab, activeProjectId, consolePanelTab })
        );
      }
    } catch {
      // Abaikan jika sessionStorage tidak tersedia
    }
  });
</script>

{#if activeView === 'landing'}
  <LandingPage
    authLoading={landingAuthLoading}
    authError={landingAuthError}
    onGetStarted={() => {
      homeTab = 'learn';
      activeView = 'home';
    }}
    onLoginGoogle={handleLandingGoogleLogin}
    onLoginGithub={handleLandingGithubLogin}
    onOpenRepoModal={() => {
      githubAuthError = '';
      homeTab = 'repos';
      activeView = 'home';
    }}
  />
{:else if activeView === 'onboarding'}
  <OnboardingWizard
    userName={appUser?.displayName || (githubUser ? `@${githubUser.login}` : appUser?.email?.split('@')[0] || '')}
    googlePhotoUrl={appUser?.provider === 'google' ? appUser.photoURL : ''}
    initialProfile={onboardingProfile}
    onComplete={handleCompleteOnboarding}
    onCancel={canCancelOnboarding ? () => {
      canCancelOnboarding = false;
      activeView = 'home';
    } : undefined}
  />
{:else if activeView === 'home'}
  <LearnHome
    bind:activeTab={homeTab}
    accountScope={currentAccountScope}
    {activeRepoLabel}
    {fileName}
    fileBadge={activeLanguage.label}
    {appUser}
    {githubUser}
    {githubAuthError}
    {userRole}
    {onboardingProfile}
    {learningProgress}
    {activeTrackLang}
    supportedLanguageCount={LANGUAGE_OPTIONS.length}
    {xp}
    {weeklyXp}
    {weeklyXpWeekKey}
    {hearts}
    {streak}
    {energy}
    {debugDayOffset}
    {dailyStats}
    {profileTheme}
    hyperSubscription={hyperSubscription}
    hyperFamilyRecord={receivedFamilyRecord}
    {isHyperCodeActive}
    {isHyperOwnActive}
    {isHyperFamilyMember}
    {hyperWeeklyNotice}
    onDismissHyperWeeklyNotice={() => (hyperWeeklyNotice = '')}
    showNewAccountWelcomePopup={showNewAccountWelcomeModal}
    onDismissNewAccountWelcomePopup={() => (showNewAccountWelcomeModal = false)}
    onActivateHyperPlan={handleActivateHyperPlan}
    onUpdateHyperFamilyMembers={handleUpdateHyperFamilyMembers}
    {completedLessons}
    {correctQuizzes}
    {projects}
    {activeProjectId}
    onChangeTrackLang={(langId) => (activeTrackLang = langId)}
    onChangeProfileTheme={(nextTheme) => (profileTheme = normalizeProfileTheme(nextTheme))}
    onUpdateProfileAvatar={handleUpdateProfileAvatar}
    onUpdateProfileNickname={handleUpdateProfileNickname}
    onAnswerOutcome={handlePathAnswerOutcome}
    onRestoreHearts={() => (hearts = 5)}
    onRefillEnergyWithDiamond={handleRefillEnergyWithDiamond}
    onUseEnergyForHearts={handleUseEnergyForHearts}
    onDebugAdvanceDay={handleDebugAdvanceDay}
    onCompleteDailyChallenge={handleCompleteDailyChallenge}
    onClaimQuestReward={handleClaimQuestReward}
    onClaimDailyBonusChest={handleClaimDailyBonusChest}
    onCompletePathLesson={handleCompletePathLesson}
    onOpenVisualizer={() => {
      homeTab = 'workspace';
      activeView = 'home';
    }}
    onOpenProject={handleOpenProject}
    onCreateProject={handleCreateProject}
    onOpenLocalFiles={handleOpenLocalFiles}
    onImportLocalProject={handleImportLocalProject}
    onMoveToTrash={handleMoveToTrash}
    onRestoreProject={handleRestoreProject}
    onDeleteForever={handleDeleteForever}
    onAuthChange={async (user) => {
      githubUser = user;
      githubAuthError = '';
      if (!user) {
        if (appUser?.provider === 'github' || !appUser) {
          saveCachedAppUser(null);
          appUser = null;
          homeTab = 'learn';
          activeView = 'landing';
          await Promise.race([
            logoutAllAuth(),
            new Promise<void>((resolve) => setTimeout(resolve, 2000))
          ]).catch(() => {});
        }
      }
    }}
    onSelectFile={handleFileFromGithub}
    onImportFullRepo={handleImportFullRepo}
    onLoginGoogle={handleLandingGoogleLogin}
    onLoginGithub={handleLandingGithubLogin}
    onLogout={handleLogoutAll}
    onRetakeOnboarding={() => {
      canCancelOnboarding = true;
      activeView = 'onboarding';
    }}
    onOpenPreferredLanguage={handleOpenPreferredLanguage}
    onClaimUnitChest={handleClaimUnitChest}
    onClaimAdminReward={(grant) => {
      if (grant.reward_type === 'xp') {
        xp += grant.amount;
        addWeeklyXp(grant.amount);
      } else if (grant.reward_type === 'energy') {
        energy += grant.amount;
      } else if (grant.reward_type === 'hearts') {
        hearts += grant.amount;
      } else if (grant.reward_type === 'streak') {
        streak += grant.amount;
      }
    }}
  />
{:else}
  <div class="min-h-screen lg:h-screen flex flex-col justify-between bg-[#f8fafc] text-[#3c3c3c] lg:overflow-hidden {isResizingConsole ? 'select-none' : ''}">
    <!-- Header Bar -->
    <Header 
      {currentStep}
      totalSteps={executionTrace.length}
      onBackHub={() => {
        homeTab = 'workspace';
        activeView = 'home';
      }}
      onBackHome={() => {
        homeTab = 'learn';
        activeView = 'home';
      }}
      onReset={resetVisualizer}
    />

    <!-- Main Content: Editor Kiri + Divider Geser + Console Kanan (Full-Bleed) -->
    <main class="w-full flex-1 min-h-0 flex flex-col lg:flex-row gap-0 items-stretch lg:overflow-hidden bg-white">
      <div class="flex-1 min-w-0 min-h-0 flex flex-col">
        <CodeViewer 
          nodes={workspaceNodes}
          {openTabIds}
          {recentFileIds}
          {activeFileId}
          {rawLines}
          {currentLineIndex}
          {currentEndLineIndex}
          detectedLanguage={activeLanguage}
          {isConsoleOpen}
          onToggleConsole={() => (isConsoleOpen = !isConsoleOpen)}
          onSelectFile={handleSelectWorkspaceFile}
          onCloseTab={handleCloseWorkspaceTab}
          onToggleFolder={handleToggleWorkspaceFolder}
          onCreateFile={(name, parentId) => createWorkspaceEntry(name, parentId, 'file')}
          onCreateFolder={(name, parentId) => createWorkspaceEntry(name, parentId, 'folder')}
          onRenameNode={handleRenameWorkspaceNode}
          onDeleteNode={handleDeleteWorkspaceNode}
          onOpenLocalFiles={handleOpenLocalFiles}
          onUpdateCode={handleUpdateWorkspaceCode}
        />
      </div>

      {#if isConsoleOpen}
        <!-- Handle Tarik Lebar Console (Desktop) -->
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Ubah ukuran panel console"
          onpointerdown={startResizeConsole}
          title="Tarik kiri / kanan untuk memperbesar atau memperkecil Console"
          class="hidden lg:flex w-1.5 cursor-col-resize items-center justify-center shrink-0 border-x border-gray-200 transition-colors {isResizingConsole ? 'bg-[#ddf4ff]' : 'bg-gray-100 hover:bg-[#ddf4ff]'}"
        >
          <div class="w-0.5 h-10 rounded-full transition-colors {isResizingConsole ? 'bg-[#1cb0f6]' : 'bg-gray-300'}"></div>
        </div>

        <div
          class="w-full h-[55vh] lg:h-auto lg:w-(--console-w) shrink-0 min-w-0 min-h-0 flex flex-col border-t-2 lg:border-t-0 border-gray-200"
          style="--console-w: {consoleWidth}px;"
        >
          <OneCompilerConsole
            {fileName}
            code={rawCode}
            language={activeLanguage}
            autoRunSignal={consoleAutoRunSignal}
            bind:activePanelTab={consolePanelTab}
            aiResult={currentProjectAiResult}
            {aiLoading}
            {aiError}
            {canReanalyzeProject}
            onAnalyzeFile={() => void runAiAnalysis('file')}
            onAnalyzeProject={() => void runAiAnalysis('repo')}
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
      isExplaining={isExplainingBlocks && !aiBlockCache[currentFileFingerprint]?.[currentStep]}
      onPrev={handlePrevStep}
      onNext={handleNextStep}
    />
  </div>
{/if}

{#if importLoadingState}
  <div class="fixed inset-0 z-50 bg-white/95 backdrop-blur-xs flex items-center justify-center p-6">
    <div class="duo-card max-w-md w-full p-6 bg-white text-center space-y-4">
      <div class="w-20 h-20 mx-auto rounded-3xl bg-amber-50 border-2 border-amber-200 border-b-4 flex items-center justify-center p-2 animate-bounce">
        <img src={momoImg} alt="Momo membedah repo" class="w-full h-full object-contain select-none" />
      </div>

      <div class="space-y-1">
        <p class="text-[11px] font-black uppercase tracking-wider text-[#58cc02]">
          Menyiapkan Bedah Kode AI
        </p>
        <h2 class="text-lg font-black text-gray-800 truncate">
          {importLoadingState.projectName}
        </h2>
        <p class="text-xs font-bold text-gray-500">
          {importLoadingState.stageLabel}
        </p>
      </div>

      <div class="w-full h-3 bg-gray-200 rounded-full overflow-hidden">
        <div
          class="h-full bg-[#1cb0f6] rounded-full transition-all duration-500 ease-out"
          style="width: {importLoadingState.progressPercent}%"
        ></div>
      </div>

      <p class="text-[11px] font-bold text-gray-400">
        {importLoadingState.fileCount} file • Hasil AI otomatis di-cache agar ringan & hemat token
      </p>
    </div>
  </div>
{/if}
