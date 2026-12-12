<script lang="ts">
  import { onMount, untrack } from 'svelte';
  import momoImg from '../../assets/momo.png';
  import momoHyperImg from '../../assets/momo-hyper.png';
  import iconBook from '../../assets/icons/icon-1-book.png';
  import iconMedal from '../../assets/icons/icon-2-medal.png';
  import iconChecklist from '../../assets/icons/icon-4-checklist.png';
  import iconMountain from '../../assets/icons/icon-5-mountain.png';
  import iconProfile from '../../assets/icons/icon-6-profile.png';
  import iconFriends from '../../assets/icons/icon-7-friends.png';
  import iconAdmin from '../../assets/icons/icon-8-admin.png';
  import iconAwards from '../../assets/icons/icon-9-awards.png';
  import iconHypercode from '../../assets/icons/icon-10-hypercode.png';
  import ImportRepoPanel from './ImportRepoPanel.svelte';
  import WorkspaceHub from './WorkspaceHub.svelte';
  import AdminDashboard from './AdminDashboard.svelte';
  import ChallengePlayer from './ChallengePlayer.svelte';
  import DailyQuestsPanel from './DailyQuestsPanel.svelte';
  import FriendsPanel from './FriendsPanel.svelte';
  import SubscriptionPanel from './SubscriptionPanel.svelte';
  import AwardsPanel from './AwardsPanel.svelte';
  import QuestChestIcon from './QuestChestIcon.svelte';
  import UserAvatar from './UserAvatar.svelte';
  import TechIcon from './TechIcon.svelte';
  import FlatIcon from './FlatIcon.svelte';
  import type { GithubUser, ImportedRepoFile } from '../github';
  import type { AppAuthUser, CloudFriendshipRecord } from '../firebase';
  import type { ExCodeProject } from '../types';
  import type { ValidatedLocalFile } from '../fileValidation';
  import { getLanguageById, type LanguageId } from '../languages';
  import type { UserRole } from '../admin';
  import { sound } from '../audio';
  import {
    buildDailyQuests,
    DAILY_BONUS_CHEST_REQUIRED_CLAIMS,
    formatRewardParts,
    getResetCountdownLabel,
    normalizeDailyActivityStats,
    type DailyActivityStats,
    type DailyQuestReward
  } from '../quests';
  import {
    countLocalUnreadForUser,
    deriveDefaultUsername,
    fetchRealLeaderboardUsers,
    getUsernameChangeCooldown,
    loadUserProfileMeta,
    mapServerFriend,
    markFriendshipAcceptedLocally,
    purgeLegacyDummyFriends,
    registerAndHeartbeatUser,
    resolveFriendshipsSnapshot,
    respondRealFriendRequest,
    saveLocalMessageForPair,
    saveSharedUser,
    saveUserProfileMeta,
    subscribeBackendFriendsStream,
    subscribeFriendshipsRealtime,
    subscribeLocalFriendsBroadcast,
    upsertLocalFriendshipRecord,
    type FriendProfile,
    type FriendRequestItem
  } from '../friends';
  import { makeFriendshipPairId } from '../firebase';
  import {
    buildWeeklyLeaderboardEntries,
    getNextWeekResetCountdownLabel,
    getWeekKey,
    getWeekRangeLabel,
    getWeekStartMs
  } from '../leaderboard';
  import {
    buildDiscordThemeStyles,
    DEFAULT_PROFILE_THEME,
    getThemePresetName,
    PROFILE_THEME_PRESETS,
    type ProfileThemeConfig
  } from '../profileThemes';
  import {
    getCurriculumForLanguage,
    isNodeCompleted,
    isUnit2Unlocked,
    type ActivePathLesson,
    type LearningProgressState
  } from '../curriculum';
  import { evaluateUserAwards, syncAdminAwardsFromServer } from '../awards';
  import {
    claimUserRewardGrant,
    fetchPendingUserRewards,
    type UserRewardGrant
  } from '../adminRewards';
  import { syncCustomQuestionsFromRemote } from '../customCurriculum';
  import {
    getExperienceLabel,
    getExplanationStyleLabel,
    getGoalLabel,
    getLanguageLabel,
    resizeAvatarToDataUrl,
    resolvePreferredLanguageId,
    type UserOnboardingProfile
  } from '../onboarding';

  import {
    createEmptyHyperSubscription,
    type HyperFamilyMember,
    type HyperFamilyRecord,
    type HyperPlanId,
    type HyperSubscriptionState
  } from '../subscription';

  export type HomeTab = 'learn' | 'workspace' | 'repos' | 'leaderboard' | 'quests' | 'awards' | 'friends' | 'subscription' | 'profile' | 'admin';

  interface Props {
    activeTab?: HomeTab;
    accountScope?: string;
    activeRepoLabel: string;
    fileName: string;
    fileBadge: string;
    appUser?: AppAuthUser | null;
    githubUser: GithubUser | null;
    githubAuthError?: string;
    userRole?: UserRole;
    onboardingProfile?: UserOnboardingProfile | null;
    learningProgress: LearningProgressState;
    activeTrackLang: LanguageId;
    supportedLanguageCount?: number;
    xp: number;
    weeklyXp?: number;
    weeklyXpWeekKey?: string;
    hearts: number;
    streak: number;
    energy: number;
    debugDayOffset?: number;
    dailyStats: DailyActivityStats;
    profileTheme?: ProfileThemeConfig;
    hyperSubscription?: HyperSubscriptionState;
    hyperFamilyRecord?: HyperFamilyRecord | null;
    isHyperCodeActive?: boolean;
    isHyperOwnActive?: boolean;
    isHyperFamilyMember?: boolean;
    hyperWeeklyNotice?: string;
    onDismissHyperWeeklyNotice?: () => void;
    showNewAccountWelcomePopup?: boolean;
    onDismissNewAccountWelcomePopup?: () => void;
    onActivateHyperPlan?: (planId: HyperPlanId) => Promise<{ ok: boolean; error?: string }> | void;
    onUpdateHyperFamilyMembers?: (members: HyperFamilyMember[]) => Promise<void> | void;
    completedLessons: number;
    correctQuizzes: number;
    projects: ExCodeProject[];
    activeProjectId: string | null;
    onChangeTrackLang: (langId: LanguageId) => void;
    onChangeProfileTheme?: (theme: ProfileThemeConfig) => void;
    onUpdateProfileAvatar?: (mode: 'upload' | 'default', avatarUrl: string) => void;
    onUpdateProfileNickname?: (nickname: string, updatedAt: number) => void;
    onAnswerOutcome: (correct: boolean, isWarmupUnit1: boolean) => void;
    onRestoreHearts: () => void;
    onRefillEnergyWithDiamond?: () => boolean;
    onUseEnergyForHearts: () => boolean;
    onDebugAdvanceDay?: () => { dateKey: string; energy: number; hearts: number };
    onCompleteDailyChallenge: (questId: string, passed: boolean) => void;
    onClaimQuestReward: (questId: string, reward: DailyQuestReward) => void;
    onClaimDailyBonusChest: () => void;
    onCompletePathLesson: (
      lesson: ActivePathLesson,
      result: { passed: boolean; correctCount: number; totalCount: number; xpEarned: number }
    ) => void;
    onOpenVisualizer: () => void;
    onOpenProject: (projectId: string) => void;
    onCreateProject: (name: string, langId: LanguageId, withFolder?: boolean) => void;
    onOpenLocalFiles: (files: FileList) => void;
    onImportLocalProject?: (files: ValidatedLocalFile[], projectName?: string) => void;
    onMoveToTrash: (projectId: string) => void;
    onRestoreProject: (projectId: string) => void;
    onDeleteForever: (projectId: string) => void;
    onAuthChange: (user: GithubUser | null) => void;
    onSelectFile: (repoName: string, filePath: string, code: string) => void;
    onImportFullRepo: (repoName: string, files: ImportedRepoFile[]) => void;
    onLoginGoogle?: () => void;
    onLoginGithub?: () => void;
    onLogout?: () => void;
    onRetakeOnboarding?: () => void;
    onOpenPreferredLanguage?: (langId: LanguageId) => void;
    onClaimUnitChest: (langId: LanguageId) => void;
    onClaimAdminReward?: (grant: UserRewardGrant) => void;
  }

  let {
    activeTab = $bindable<HomeTab>('learn'),
    accountScope = 'guest',
    activeRepoLabel,
    fileName,
    fileBadge,
    appUser = null,
    githubUser,
    githubAuthError = '',
    userRole = 'user',
    onboardingProfile = null,
    learningProgress,
    activeTrackLang,
    supportedLanguageCount = 20,
    xp,
    weeklyXp = 0,
    weeklyXpWeekKey = getWeekKey(),
    hearts,
    streak,
    energy,
    debugDayOffset = 0,
    dailyStats,
    profileTheme = DEFAULT_PROFILE_THEME,
    hyperSubscription = createEmptyHyperSubscription(),
    hyperFamilyRecord = null,
    isHyperCodeActive = false,
    isHyperOwnActive = false,
    isHyperFamilyMember = false,
    hyperWeeklyNotice = '',
    onDismissHyperWeeklyNotice,
    showNewAccountWelcomePopup = false,
    onDismissNewAccountWelcomePopup,
    onActivateHyperPlan,
    onUpdateHyperFamilyMembers,
    completedLessons,
    correctQuizzes,
    projects,
    activeProjectId,
    onChangeTrackLang,
    onChangeProfileTheme,
    onUpdateProfileAvatar,
    onUpdateProfileNickname,
    onAnswerOutcome,
    onRestoreHearts,
    onRefillEnergyWithDiamond,
    onUseEnergyForHearts,
    onDebugAdvanceDay,
    onCompleteDailyChallenge,
    onClaimQuestReward,
    onClaimDailyBonusChest,
    onCompletePathLesson,
    onOpenVisualizer,
    onOpenProject,
    onCreateProject,
    onOpenLocalFiles,
    onImportLocalProject,
    onMoveToTrash,
    onRestoreProject,
    onDeleteForever,
    onAuthChange,
    onSelectFile,
    onImportFullRepo,
    onLoginGoogle,
    onLoginGithub,
    onLogout,
    onRetakeOnboarding,
    onOpenPreferredLanguage,
    onClaimUnitChest,
    onClaimAdminReward
  }: Props = $props();

  let isImportRepoView = $state(false);
  let activePathLesson = $state<ActivePathLesson | null>(null);
  let unreadFriendMessages = $state(0);
  let debugResetNotice = $state('');
  let sidebarQuestNotice = $state('');

  let friendsList = $state<FriendProfile[]>([]);
  let incomingFriendRequests = $state<FriendRequestItem[]>([]);
  let outgoingFriendRequests = $state<FriendRequestItem[]>([]);
  let cloudFriendshipRecords = $state<CloudFriendshipRecord[] | null>(null);
  let cloudRuleWarning = $state(false);
  let openFriendRequestsSignal = $state(0);
  let incomingMessageSignal = $state(0);
  let popupFriendRequest = $state<FriendRequestItem | null>(null);
  let leaderboardScope = $state<'global' | 'friends'>('global');
  let leaderboardDirectory = $state<FriendProfile[]>([]);
  let leaderboardLoading = $state(false);
  let leaderboardCloudAvailable = $state<boolean | null>(null);
  const seenPopupPairIds = new Set<string>();
  let friendshipResolveSeq = 0;

  let profileAvatarInputEl: HTMLInputElement | undefined = $state();
  let profileAvatarUploading = $state(false);
  let profileAvatarError = $state('');
  let pendingAvatarChange = $state<{
    mode: 'upload' | 'default';
    avatarUrl: string;
    label: string;
  } | null>(null);
  let profileMetaTick = $state(0);
  let showEditNicknameModal = $state(false);
  let nicknameInput = $state('');
  let nicknameError = $state('');
  let nicknameSuccessNotice = $state('');

  const currentProfileMeta = $derived.by(() => {
    void profileMetaTick;
    return loadUserProfileMeta(accountScope);
  });

  const currentProfileNickname = $derived(
    onboardingProfile?.nickname?.trim() ||
      appUser?.displayName ||
      (githubUser ? `@${githubUser.login}` : 'Pembelajar ExCode')
  );

  const effectiveNowMs = $derived.by(() => {
    void debugDayOffset;
    void profileMetaTick;
    return Date.now() + debugDayOffset * 86_400_000;
  });

  const nicknameCooldown = $derived(
    getUsernameChangeCooldown(
      onboardingProfile?.nicknameUpdatedAt ?? currentProfileMeta.nicknameUpdatedAt,
      effectiveNowMs
    )
  );

  function openEditNicknameModal() {
    nicknameError = '';
    nicknameSuccessNotice = '';
    nicknameInput = onboardingProfile?.nickname?.trim() || currentProfileNickname;
    showEditNicknameModal = true;
    sound.playStep();
  }

  function handleSaveNicknameChange() {
    if (!isLoggedIn || accountScope === 'guest') return;
    const latestMeta = loadUserProfileMeta(accountScope);
    const nowMs = Date.now() + debugDayOffset * 86_400_000;
    const lastChangedAt = onboardingProfile?.nicknameUpdatedAt ?? latestMeta.nicknameUpdatedAt;
    const cooldown = getUsernameChangeCooldown(lastChangedAt, nowMs);
    if (!cooldown.canChange) {
      nicknameError = `Nickname hanya dapat diubah 1 minggu sekali. Coba lagi dalam ${cooldown.remainingLabel}.`;
      sound.playError();
      return;
    }

    const trimmed = nicknameInput.trim();
    if (!trimmed) {
      nicknameError = 'Nickname wajib diisi ya!';
      sound.playError();
      return;
    }
    if (trimmed.length < 3) {
      nicknameError = 'Nickname minimal 3 karakter.';
      sound.playError();
      return;
    }
    if (trimmed.length > 24) {
      nicknameError = 'Nickname maksimal 24 karakter.';
      sound.playError();
      return;
    }
    if (trimmed === currentProfileNickname) {
      nicknameError = 'Masukkan nickname baru yang berbeda dari nickname saat ini.';
      sound.playError();
      return;
    }

    onUpdateProfileNickname?.(trimmed, nowMs);
    saveUserProfileMeta(accountScope, {
      ...latestMeta,
      nicknameUpdatedAt: nowMs
    });
    profileMetaTick += 1;
    showEditNicknameModal = false;
    nicknameSuccessNotice = `Nickname berhasil diubah menjadi "${trimmed}". Perubahan berikutnya tersedia 7 hari lagi.`;
    sound.playSuccess();
    void syncPresenceHeartbeat();
  }

  async function handleOwnProfileAvatarUpload(event: Event) {
    const input = event.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;

    profileAvatarError = '';
    if (!file.type.startsWith('image/')) {
      profileAvatarError = 'File harus berupa gambar (PNG, JPG, WEBP, atau GIF).';
      sound.playError();
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      profileAvatarError = 'Ukuran foto maksimal 5MB.';
      sound.playError();
      return;
    }

    profileAvatarUploading = true;
    try {
      const dataUrl = await resizeAvatarToDataUrl(file);
      pendingAvatarChange = {
        mode: 'upload',
        avatarUrl: dataUrl,
        label: file.name || 'Foto Profil Baru'
      };
      sound.playStep();
    } catch (err: any) {
      profileAvatarError = err?.message || 'Gagal memproses foto profil.';
      sound.playError();
    } finally {
      profileAvatarUploading = false;
    }
  }

  function confirmPendingAvatarChange() {
    if (!pendingAvatarChange) return;
    profileAvatarError = '';
    onUpdateProfileAvatar?.(pendingAvatarChange.mode, pendingAvatarChange.avatarUrl);
    pendingAvatarChange = null;
    sound.playSuccess();
  }

  function triggerDebugNextDay() {
    if (!onDebugAdvanceDay) return;
    const res = onDebugAdvanceDay();
    sidebarQuestNotice = '';
    debugResetNotice = `Simulasi ganti hari (${res.dateKey} 00:00): Energi ${res.energy}, Nyawa ${res.hearts}, Misi Harian diganti!`;
  }

  const normalizedDailyStats = $derived(
    normalizeDailyActivityStats(dailyStats, dailyStats.dateKey || undefined)
  );
  const dailyQuestsList = $derived(buildDailyQuests(normalizedDailyStats));
  const claimableQuestsCount = $derived.by(() => {
    return dailyQuestsList.filter((q) => q.category === 'progress' && q.isCompleted && !q.isClaimed).length;
  });

  let awardsVersion = $state(0);
  let pendingAdminRewards = $state<UserRewardGrant[]>([]);
  const activeAdminReward = $derived(pendingAdminRewards[0] ?? null);

  const userAwards = $derived.by(() => {
    awardsVersion;
    return evaluateUserAwards({
      xp,
      streak,
      completedLessons,
      correctQuizzes,
      hasGithub: Boolean(githubUser?.login),
      codeStepsToday: normalizedDailyStats.codeStepsToday
    });
  });

  $effect(() => {
    void syncAdminAwardsFromServer().then(() => {
      awardsVersion += 1;
    });
  });

  $effect(() => {
    if (!isLoggedIn || accountScope === 'guest') {
      pendingAdminRewards = [];
      return;
    }
    void fetchPendingUserRewards(accountScope).then((list) => {
      pendingAdminRewards = list;
    });
  });

  async function handleClaimActiveAdminReward() {
    if (!activeAdminReward) return;
    const grant = activeAdminReward;
    pendingAdminRewards = pendingAdminRewards.filter((g) => g.id !== grant.id);
    sound.playFanfare();
    onClaimAdminReward?.(grant);
    await claimUserRewardGrant(accountScope, grant.id);
  }

  function updateIncomingPopupAndBadge(
    friends: FriendProfile[],
    incoming: FriendRequestItem[],
    scope: string
  ) {
    const unreadMap = countLocalUnreadForUser(
      scope,
      friends.map((f) => f.id)
    );
    const msgUnread = Object.values(unreadMap).reduce((acc, n) => acc + n, 0);
    unreadFriendMessages = msgUnread + incoming.length;

    if (popupFriendRequest && !incoming.some((r) => r.pairId === popupFriendRequest!.pairId)) {
      popupFriendRequest = null;
    }

    const unseen = incoming.find((r) => !seenPopupPairIds.has(r.pairId));
    if (unseen) {
      seenPopupPairIds.add(unseen.pairId);
      popupFriendRequest = unseen;
      sound.playSuccess();
    }
  }

  function syncPresenceHeartbeat() {
    if (!isLoggedIn || accountScope === 'guest') {
      return Promise.resolve({ cloudOk: false, backendOk: false });
    }
    const meta = loadUserProfileMeta(accountScope);
    const displayName = primaryAccount?.name || 'Pengguna ExCode';
    const username =
      meta.username ||
      deriveDefaultUsername(displayName, appUser?.email || '', githubUser?.login || '', accountScope);
    const isFb = Boolean(appUser?.uid);

    const selectedLangs = (
      onboardingProfile?.usedLanguages && onboardingProfile.usedLanguages.length > 0
        ? onboardingProfile.usedLanguages
        : [activeTrackLang]
    ).filter((l) => l && l !== 'none');

    return registerAndHeartbeatUser({
      userId: accountScope,
      username,
      displayName,
      email: appUser?.email || '',
      avatarUrl: primaryAccount?.avatar || '',
      githubLogin: githubUser?.login || '',
      selectedLanguages: selectedLangs.length > 0 ? selectedLangs : [activeTrackLang],
      bio: meta.bio,
      profileTheme,
      stats: {
        xp,
        weeklyXp,
        weeklyXpWeekKey: weeklyXpWeekKey || getWeekKey(),
        streak: streak >= 3 ? streak : 0,
        energy,
        hearts,
        completedLessons,
        correctQuizzes,
        accuracyPercent: correctQuizzes > 0 ? Math.min(99, 75 + correctQuizzes) : 85,
        favoriteLanguage: activeTrackLang,
        rankTitle: xp >= 400 ? 'Arsitek Kode' : xp >= 200 ? 'Analis Alur' : 'Perintis Kode'
      },
      isFirebaseAuth: isFb
    });
  }

  async function refreshFriendshipsOnly(forceCloud = false) {
    const scope = accountScope;
    if (!isLoggedIn || scope === 'guest') {
      friendshipResolveSeq += 1;
      friendsList = [];
      incomingFriendRequests = [];
      outgoingFriendRequests = [];
      unreadFriendMessages = 0;
      popupFriendRequest = null;
      return;
    }

    const reqSeq = ++friendshipResolveSeq;
    const isFb = Boolean(appUser?.uid);
    const snapshotRecords = forceCloud ? null : untrack(() => cloudFriendshipRecords);
    const snap = await resolveFriendshipsSnapshot(
      scope,
      snapshotRecords,
      isFb,
      forceCloud
    );

    if (reqSeq !== friendshipResolveSeq || scope !== accountScope || !isLoggedIn) {
      return snap;
    }

    friendsList = snap.friends;
    incomingFriendRequests = snap.incomingRequests;
    outgoingFriendRequests = snap.outgoingRequests;
    updateIncomingPopupAndBadge(snap.friends, snap.incomingRequests, scope);
    return snap;
  }

  async function refreshFriendshipsAndPresence(forceCloud = false) {
    const scope = accountScope;
    if (!isLoggedIn || scope === 'guest') {
      friendshipResolveSeq += 1;
      friendsList = [];
      incomingFriendRequests = [];
      outgoingFriendRequests = [];
      unreadFriendMessages = 0;
      popupFriendRequest = null;
      return;
    }

    const reqSeq = ++friendshipResolveSeq;
    const isFb = Boolean(appUser?.uid);
    const snapshotRecords = forceCloud ? null : untrack(() => cloudFriendshipRecords);
    // Jalankan heartbeat & pengambilan daftar teman secara PARALEL (tidak saling memblokir)
    const [regRes, snap] = await Promise.all([
      syncPresenceHeartbeat(),
      resolveFriendshipsSnapshot(
        scope,
        snapshotRecords,
        isFb,
        forceCloud
      )
    ]);

    if (reqSeq !== friendshipResolveSeq || scope !== accountScope || !isLoggedIn) {
      return;
    }

    if (isFb && (!regRes.cloudOk || !snap.cloudOk) && !regRes.backendOk) {
      cloudRuleWarning = true;
    } else if ((regRes.cloudOk && snap.cloudOk) || regRes.backendOk) {
      cloudRuleWarning = false;
    }

    friendsList = snap.friends;
    incomingFriendRequests = snap.incomingRequests;
    outgoingFriendRequests = snap.outgoingRequests;
    updateIncomingPopupAndBadge(snap.friends, snap.incomingRequests, scope);
  }

  async function handleRespondFriendRequest(pairId: string, action: 'accept' | 'reject' | 'remove') {
    if (popupFriendRequest?.pairId === pairId) {
      popupFriendRequest = null;
    }
    if (action === 'accept') {
      sound.playFanfare();
    }
    await respondRealFriendRequest(accountScope, pairId, action, Boolean(appUser?.uid));
    await refreshFriendshipsOnly(false);
  }

  let lastFriendScope = '';
  $effect(() => {
    purgeLegacyDummyFriends(accountScope);
    if (accountScope !== lastFriendScope) {
      lastFriendScope = accountScope;
      seenPopupPairIds.clear();
      popupFriendRequest = null;
      cloudFriendshipRecords = null;
    }
    if (!isLoggedIn || accountScope === 'guest') {
      friendsList = [];
      incomingFriendRequests = [];
      outgoingFriendRequests = [];
      unreadFriendMessages = 0;
      return;
    }
    profileTheme;
    onboardingProfile;
    githubUser;
    xp;
    weeklyXp;
    weeklyXpWeekKey;
    streak;
    energy;
    void refreshFriendshipsAndPresence(false);
  });

  const activeLeaderboardWeekKey = $derived(weeklyXpWeekKey || getWeekKey());
  const activeLeaderboardWeekStartMs = $derived(getWeekStartMs(activeLeaderboardWeekKey));

  async function refreshLeaderboardUsers(showSpinner = false) {
    if (!isLoggedIn || accountScope === 'guest') {
      leaderboardDirectory = [];
      leaderboardCloudAvailable = null;
      return;
    }
    if (showSpinner) {
      leaderboardLoading = true;
    }
    try {
      const res = await fetchRealLeaderboardUsers(accountScope, activeLeaderboardWeekKey);
      leaderboardDirectory = res.users;
      leaderboardCloudAvailable = res.cloudAvailable;
    } finally {
      leaderboardLoading = false;
    }
  }

  $effect(() => {
    if (!isLoggedIn || accountScope === 'guest') {
      leaderboardDirectory = [];
      return;
    }
    if (activeTab === 'leaderboard') {
      void refreshLeaderboardUsers(leaderboardDirectory.length === 0);
    }
  });

  $effect(() => {
    if (!isLoggedIn || accountScope === 'guest') return;
    const isFb = Boolean(appUser?.uid);
    const unsubCloud = subscribeFriendshipsRealtime(
      accountScope,
      isFb,
      (records) => {
        const scope = accountScope;
        cloudFriendshipRecords = records;
        const reqSeq = ++friendshipResolveSeq;
        void resolveFriendshipsSnapshot(scope, records, isFb, false).then((snap) => {
          if (reqSeq !== friendshipResolveSeq || scope !== accountScope || !isLoggedIn) return;
          friendsList = snap.friends;
          incomingFriendRequests = snap.incomingRequests;
          outgoingFriendRequests = snap.outgoingRequests;
          updateIncomingPopupAndBadge(snap.friends, snap.incomingRequests, scope);
        });
      },
      () => {
        // Ignore rule error if backend relay works; tracked via snap.cloudOk
      }
    );

    const unsubSSE = subscribeBackendFriendsStream(accountScope, (ev) => {
      if (ev.type === 'friend_request') {
        if (ev.from_profile) {
          const sender = mapServerFriend(ev.from_profile);
          const createdAt = Number(ev.created_at) || Date.now();
          const canonicalPairId = makeFriendshipPairId(accountScope, sender.id);
          saveSharedUser(sender);
          upsertLocalFriendshipRecord({
            id: canonicalPairId,
            fromUserId: sender.id,
            toUserId: accountScope,
            participants: [accountScope, sender.id].sort(),
            status: 'pending',
            createdAt,
            updatedAt: Date.now()
          });
          if (!incomingFriendRequests.some((r) => r.pairId === canonicalPairId || r.user.id === sender.id)) {
            incomingFriendRequests = [
              { pairId: canonicalPairId, createdAt, user: sender },
              ...incomingFriendRequests
            ];
          }
          updateIncomingPopupAndBadge(friendsList, incomingFriendRequests, accountScope);
        } else {
          void refreshFriendshipsOnly(false);
        }
      } else if (ev.type === 'friends_update') {
        if (ev.action === 'accept' && ev.peer_profile) {
          const peer = mapServerFriend(ev.peer_profile);
          markFriendshipAcceptedLocally(accountScope, peer.id, peer);
          incomingFriendRequests = incomingFriendRequests.filter((r) => r.pairId !== ev.pair_id);
          outgoingFriendRequests = outgoingFriendRequests.filter((r) => r.pairId !== ev.pair_id);
          if (!friendsList.some((f) => f.id === peer.id)) {
            friendsList = [peer, ...friendsList];
          }
          updateIncomingPopupAndBadge(friendsList, incomingFriendRequests, accountScope);
        } else if (ev.action === 'reject' || ev.action === 'remove') {
          incomingFriendRequests = incomingFriendRequests.filter((r) => r.pairId !== ev.pair_id);
          outgoingFriendRequests = outgoingFriendRequests.filter((r) => r.pairId !== ev.pair_id);
          updateIncomingPopupAndBadge(friendsList, incomingFriendRequests, accountScope);
        }
        void refreshFriendshipsOnly(false);
      } else if (ev.type === 'private_message' && ev.message) {
        const m = ev.message;
        saveLocalMessageForPair(accountScope, m.sender_id === accountScope ? m.receiver_id : m.sender_id, {
          id: String(m.id),
          senderId: String(m.sender_id),
          receiverId: String(m.receiver_id),
          text: String(m.text),
          createdAt: Number(m.created_at) || Date.now(),
          read: false
        });
        incomingMessageSignal += 1;
        updateIncomingPopupAndBadge(friendsList, incomingFriendRequests, accountScope);
      }
    });

    const unsubBroadcast = subscribeLocalFriendsBroadcast((ev) => {
      if (ev?.type === 'friend_request' || ev?.type === 'friends_update') {
        void refreshFriendshipsOnly(false);
      }
    });

    return () => {
      unsubCloud();
      unsubSSE();
      unsubBroadcast();
    };
  });

  onMount(() => {
    const poll = setInterval(() => {
      if (isLoggedIn && accountScope !== 'guest') {
        void refreshFriendshipsAndPresence(false);
      }
    }, 25_000);

    const onStorage = (e: StorageEvent) => {
      if (e.key === 'excode_shared_friendships_v1' || e.key === 'excode_shared_messages_v1') {
        void refreshFriendshipsOnly(false);
      }
    };
    window.addEventListener('storage', onStorage);

    return () => {
      clearInterval(poll);
      window.removeEventListener('storage', onStorage);
    };
  });

  function summarizeLevelPoint(title: string): string {
    const clean = title.split(':')[0].trim();
    const parts = clean.split(/\s*[&→/]\s*/).filter(Boolean);
    const primary = (parts.length > 1 && clean.length > 20 ? parts[0] : clean).trim();
    const words = primary.split(/\s+/);
    return words.length > 3 ? words.slice(0, 3).join(' ') : primary;
  }

  function openPathLesson(lesson: ActivePathLesson) {
    activePathLesson = lesson;
  }

  function confirmLeaveActiveLesson(): boolean {
    if (!activePathLesson) return true;
    return window.confirm(
      'Yakin ingin keluar? Progres pertanyaan, Batre Energi, dan Nyawa yang terpakai akan hilang.'
    );
  }

  let mobileMenuOpen = $state(false);

  const isSecondaryMobileTab = $derived(
    activeTab === 'leaderboard' ||
      activeTab === 'awards' ||
      activeTab === 'subscription' ||
      activeTab === 'profile' ||
      activeTab === 'admin'
  );

  function switchMainTab(
    nextTab: 'learn' | 'workspace' | 'leaderboard' | 'quests' | 'awards' | 'friends' | 'subscription' | 'profile' | 'admin',
    importRepo: boolean = false
  ) {
    if (activePathLesson && !confirmLeaveActiveLesson()) {
      return;
    }
    if (nextTab === 'workspace') {
      isImportRepoView = importRepo;
    }
    mobileMenuOpen = false;
    activePathLesson = null;
    activeTab = nextTab;
  }

  function openWorkspaceImportRepo() {
    switchMainTab('workspace', true);
  }

  $effect(() => {
    if (activeTab !== 'learn' && activePathLesson) {
      activePathLesson = null;
    }
    if (activeTab === 'repos') {
      isImportRepoView = true;
      activeTab = 'workspace';
    }
  });

  const isLoggedIn = $derived(Boolean(appUser || githubUser));
  const preferredLanguageId = $derived(resolvePreferredLanguageId(onboardingProfile));

  const availableTrackLangs = $derived.by((): LanguageId[] => {
    const picked = (onboardingProfile?.usedLanguages ?? []).filter(
      (id): id is LanguageId => id !== 'none'
    );
    const set = new Set<LanguageId>(picked);
    set.add(preferredLanguageId);
    set.add(activeTrackLang);
    return Array.from(set);
  });

  let customQuestionsVersion = $state(0);
  const curriculum = $derived.by(() => {
    customQuestionsVersion;
    return getCurriculumForLanguage(activeTrackLang);
  });

  $effect(() => {
    void syncCustomQuestionsFromRemote().then(() => {
      customQuestionsVersion += 1;
    });
  });
  const u1l1Done = $derived(isNodeCompleted(learningProgress, activeTrackLang, 'u1-l1'));
  const u1l2Done = $derived(isNodeCompleted(learningProgress, activeTrackLang, 'u1-l2'));
  const u1l3Done = $derived(isNodeCompleted(learningProgress, activeTrackLang, 'u1-l3'));
  const unit1AllDone = $derived(u1l1Done && u1l2Done && u1l3Done);
  const trackChestClaimed = $derived(Boolean(learningProgress.chestClaimedByLang[activeTrackLang]));
  const jumpUnlocked = $derived(Boolean(learningProgress.jumpUnlockedByLang[activeTrackLang]));
  const unit2Unlocked = $derived(isUnit2Unlocked(learningProgress, activeTrackLang));
  const u2l1Done = $derived(isNodeCompleted(learningProgress, activeTrackLang, 'u2-l1'));
  const u2l2Done = $derived(isNodeCompleted(learningProgress, activeTrackLang, 'u2-l2'));
  const unit3Unlocked = $derived(u2l2Done);
  const u3l1Done = $derived(isNodeCompleted(learningProgress, activeTrackLang, 'u3-l1'));
  const isExperiencedUser = $derived(
    onboardingProfile?.experienceLevel === 'menengah' || onboardingProfile?.experienceLevel === 'mahir'
  );

  const u1l1Unlocked = $derived(isLoggedIn);
  const u1l2Unlocked = $derived(isLoggedIn && (u1l1Done || jumpUnlocked));
  const u1l3Unlocked = $derived(isLoggedIn && (u1l2Done || jumpUnlocked));
  const chestUnlocked = $derived(isLoggedIn && unit1AllDone && !trackChestClaimed);
  const u2l1Unlocked = $derived(isLoggedIn && unit2Unlocked);
  const u2l2Unlocked = $derived(isLoggedIn && u2l1Done);
  const u3l1Unlocked = $derived(isLoggedIn && unit3Unlocked);
  const u3RepoUnlocked = $derived(isLoggedIn && u3l1Done);

  const nextActiveNodeId = $derived.by(() => {
    if (!isLoggedIn) return null;
    if (!u1l1Done) return 'u1-l1';
    if (!u1l2Done) return 'u1-l2';
    if (!u1l3Done) return 'u1-l3';
    if (!trackChestClaimed && !jumpUnlocked) return 'u1-chest';
    if (!u2l1Done) return 'u2-l1';
    if (!u2l2Done) return 'u2-l2';
    if (!u3l1Done) return 'u3-l1';
    return 'u3-repo';
  });

  const primaryAccount = $derived.by(() => {
    const customNick = onboardingProfile?.nickname?.trim() || '';
    const customAvatar =
      onboardingProfile?.avatarMode === 'upload' && onboardingProfile?.avatarUrl
        ? onboardingProfile.avatarUrl
        : onboardingProfile?.avatarMode === 'default'
          ? onboardingProfile?.avatarUrl || ''
          : null;

    if (appUser) {
      return {
        name: customNick || appUser.displayName,
        subLabel:
          appUser.provider === 'google'
            ? appUser.email || 'Akun Google'
            : githubUser
              ? `@${githubUser.login}`
              : 'Akun GitHub',
        avatar:
          customAvatar !== null
            ? customAvatar
            : appUser.photoURL || (appUser.provider === 'github' ? githubUser?.avatar_url : '') || ''
      };
    }
    if (githubUser) {
      return {
        name: customNick || `@${githubUser.login}`,
        subLabel: 'Akun GitHub',
        avatar: customAvatar !== null ? customAvatar : githubUser.avatar_url || ''
      };
    }
    return null;
  });

  const leaderboardEntries = $derived.by(() => {
    const mergedMap = new Map<string, FriendProfile>();
    for (const u of leaderboardDirectory) {
      mergedMap.set(u.id, u);
    }
    for (const f of friendsList) {
      const prev = mergedMap.get(f.id);
      mergedMap.set(f.id, !prev || f.lastActiveAt >= prev.lastActiveAt ? f : prev);
    }

    if (isLoggedIn && accountScope !== 'guest') {
      const meta = loadUserProfileMeta(accountScope);
      const displayName = primaryAccount?.name || 'Pengguna ExCode';
      const username =
        meta.username ||
        deriveDefaultUsername(displayName, appUser?.email || '', githubUser?.login || '', accountScope);
      mergedMap.set(accountScope, {
        id: accountScope,
        username,
        displayName,
        email: appUser?.email || '',
        avatarUrl: primaryAccount?.avatar || '',
        status: 'online',
        lastActiveAt: Date.now(),
        bio: meta.bio || 'Aktif belajar di ExCode.',
        badges: ['Pembelajar ExCode'],
        profileTheme,
        stats: {
          xp,
          weeklyXp,
          weeklyXpWeekKey: activeLeaderboardWeekKey,
          streak,
          energy,
          hearts,
          completedLessons,
          correctQuizzes,
          accuracyPercent: correctQuizzes > 0 ? Math.min(99, 75 + correctQuizzes) : 85,
          favoriteLanguage: activeTrackLang,
          rankTitle: xp >= 400 ? 'Arsitek Kode' : xp >= 200 ? 'Analis Alur' : 'Perintis Kode'
        }
      });
    }

    return buildWeeklyLeaderboardEntries({
      users: Array.from(mergedMap.values()),
      currentUserId: accountScope,
      friendIds: new Set(friendsList.map((f) => f.id)),
      activeWeekKey: activeLeaderboardWeekKey,
      activeWeekStartMs: activeLeaderboardWeekStartMs,
      scope: leaderboardScope
    });
  });
</script>

<div class="min-h-screen w-full overflow-x-clip bg-white text-[#3c3c3c] flex flex-col md:flex-row {activeTab === 'subscription' ? 'pb-0' : 'pb-24 md:pb-0'}">
  {#if activeTab !== 'subscription'}
  <!-- ================= LEFT SIDEBAR ================= -->
  <aside class="hidden md:flex md:w-64 lg:w-[272px] shrink-0 flex-col border-r-2 border-gray-200 bg-white sticky top-0 h-screen px-3.5 py-4">
    <div class="px-2 mb-3 flex items-center gap-2.5 shrink-0">
      <img src={momoImg} alt="ExCode" class="w-8 h-8 object-contain" />
      <span class="font-black text-2xl lg:text-[26px] text-[#58cc02] tracking-tight">excode</span>
    </div>

    <nav class="flex flex-col gap-0.5 flex-1 min-h-0 overflow-y-auto pr-0.5">
      <button
        onclick={() => switchMainTab('learn')}
        class="flex items-center gap-3 px-3 py-[clamp(0.45rem,1vh,0.65rem)] rounded-xl font-black text-sm tracking-wide uppercase transition-all cursor-pointer border-2 shrink-0 {activeTab === 'learn'
          ? 'bg-[#ddf4ff] border-[#84d8ff] text-[#1cb0f6]'
          : 'bg-white border-transparent text-gray-500 hover:bg-gray-100'}"
      >
        <img src={iconBook} alt="" class="w-[clamp(1.625rem,3.3vh,2rem)] h-[clamp(1.625rem,3.3vh,2rem)] object-contain shrink-0" />
        <span>Belajar</span>
      </button>

      <button
        onclick={() => switchMainTab('workspace', false)}
        class="flex items-center gap-3 px-3 py-[clamp(0.45rem,1vh,0.65rem)] rounded-xl font-black text-sm tracking-wide uppercase transition-all cursor-pointer border-2 shrink-0 {activeTab === 'workspace'
          ? 'bg-[#ddf4ff] border-[#84d8ff] text-[#1cb0f6]'
          : 'bg-white border-transparent text-gray-500 hover:bg-gray-100'}"
      >
        <img src={iconChecklist} alt="" class="w-[clamp(1.625rem,3.3vh,2rem)] h-[clamp(1.625rem,3.3vh,2rem)] object-contain shrink-0" />
        <span>Bedah Kode</span>
      </button>

      {#if isLoggedIn}
        <button
          onclick={() => switchMainTab('leaderboard')}
          class="flex items-center gap-3 px-3 py-[clamp(0.45rem,1vh,0.65rem)] rounded-xl font-black text-sm tracking-wide uppercase transition-all cursor-pointer border-2 shrink-0 {activeTab === 'leaderboard'
            ? 'bg-[#ddf4ff] border-[#84d8ff] text-[#1cb0f6]'
            : 'bg-white border-transparent text-gray-500 hover:bg-gray-100'}"
        >
          <img src={iconMedal} alt="" class="w-[clamp(1.625rem,3.3vh,2rem)] h-[clamp(1.625rem,3.3vh,2rem)] object-contain shrink-0" />
          <span>Papan Skor</span>
        </button>
      {/if}

      <button
        onclick={() => switchMainTab('quests')}
        class="flex items-center justify-between gap-2 px-3 py-[clamp(0.45rem,1vh,0.65rem)] rounded-xl font-black text-sm tracking-wide uppercase transition-all cursor-pointer border-2 shrink-0 {activeTab === 'quests'
          ? 'bg-[#ddf4ff] border-[#84d8ff] text-[#1cb0f6]'
          : 'bg-white border-transparent text-gray-500 hover:bg-gray-100'}"
      >
        <span class="flex items-center gap-3 min-w-0">
          <img src={iconMountain} alt="" class="w-[clamp(1.625rem,3.3vh,2rem)] h-[clamp(1.625rem,3.3vh,2rem)] object-contain shrink-0" />
          <span>Misi</span>
        </span>
        {#if claimableQuestsCount > 0}
          <span class="px-2 py-0.5 rounded-full bg-[#58cc02] text-white text-[10px] font-black leading-none">
            {claimableQuestsCount}
          </span>
        {/if}
      </button>

      <button
        onclick={() => switchMainTab('awards')}
        class="flex items-center justify-between gap-2 px-3 py-[clamp(0.45rem,1vh,0.65rem)] rounded-xl font-black text-sm tracking-wide uppercase transition-all cursor-pointer border-2 shrink-0 {activeTab === 'awards'
          ? 'bg-[#ddf4ff] border-[#84d8ff] text-[#1cb0f6]'
          : 'bg-white border-transparent text-gray-500 hover:bg-gray-100'}"
      >
        <span class="flex items-center gap-3 min-w-0">
          <img src={iconAwards} alt="" class="w-[clamp(1.625rem,3.3vh,2rem)] h-[clamp(1.625rem,3.3vh,2rem)] object-contain shrink-0" />
          <span class="truncate">Penghargaan</span>
        </span>
        <span class="px-2 py-0.5 rounded-full bg-gray-100 text-gray-600 text-[10px] font-black leading-none shrink-0">
          {userAwards.filter((a) => a.unlocked).length}/{userAwards.length}
        </span>
      </button>

      <button
        onclick={() => switchMainTab('friends')}
        class="flex items-center justify-between gap-2 px-3 py-[clamp(0.45rem,1vh,0.65rem)] rounded-xl font-black text-sm tracking-wide uppercase transition-all cursor-pointer border-2 shrink-0 {activeTab === 'friends'
          ? 'bg-[#ddf4ff] border-[#84d8ff] text-[#1cb0f6]'
          : 'bg-white border-transparent text-gray-500 hover:bg-gray-100'}"
      >
        <span class="flex items-center gap-3 min-w-0">
          <span class="relative shrink-0">
            <img src={iconFriends} alt="" class="w-[clamp(1.625rem,3.3vh,2rem)] h-[clamp(1.625rem,3.3vh,2rem)] object-contain shrink-0" />
            {#if incomingFriendRequests.length > 0}
              <span class="absolute -top-0.5 -right-0.5 flex h-2.5 w-2.5" aria-hidden="true">
                <span class="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
                <span class="relative inline-flex rounded-full h-2.5 w-2.5 bg-rose-500 border border-white"></span>
              </span>
            {/if}
          </span>
          <span>Teman</span>
        </span>
        {#if unreadFriendMessages > 0}
          <span class="px-2 py-0.5 rounded-full bg-rose-500 text-white text-[10px] font-black leading-none">
            {unreadFriendMessages}
          </span>
        {/if}
      </button>

      <button
        onclick={() => switchMainTab('profile')}
        class="flex items-center gap-3 px-3 py-[clamp(0.45rem,1vh,0.65rem)] rounded-xl font-black text-sm tracking-wide uppercase transition-all cursor-pointer border-2 shrink-0 {activeTab === 'profile'
          ? 'bg-[#ddf4ff] border-[#84d8ff] text-[#1cb0f6]'
          : 'bg-white border-transparent text-gray-500 hover:bg-gray-100'}"
      >
        <img src={iconProfile} alt="" class="w-[clamp(1.625rem,3.3vh,2rem)] h-[clamp(1.625rem,3.3vh,2rem)] object-contain shrink-0" />
        <span>Profil</span>
      </button>

      {#if userRole === 'admin'}
        <button
          onclick={() => switchMainTab('admin')}
          class="flex items-center gap-3 px-3 py-[clamp(0.45rem,1vh,0.65rem)] rounded-xl font-black text-sm tracking-wide uppercase transition-all cursor-pointer border-2 shrink-0 {activeTab === 'admin'
            ? 'bg-[#ddf4ff] border-[#84d8ff] text-[#1cb0f6]'
            : 'bg-white border-transparent text-gray-500 hover:bg-gray-100'}"
        >
          <img src={iconAdmin} alt="" class="w-[clamp(1.625rem,3.3vh,2rem)] h-[clamp(1.625rem,3.3vh,2rem)] object-contain shrink-0" />
          <span>Admin</span>
        </button>
      {/if}
    </nav>

    <!-- Primary Account Card (Google avatar stays Google like Vercel) -->
    <div class="pt-3 mt-3 border-t-2 border-gray-100 px-1 shrink-0">
      <button
        onclick={() => {
          if (primaryAccount) switchMainTab('profile');
          else openWorkspaceImportRepo();
        }}
        class="w-full flex items-center gap-3 p-2.5 rounded-xl bg-gray-50 hover:bg-gray-100 border-2 border-gray-200 transition-colors cursor-pointer text-left"
      >
        {#if primaryAccount}
          <UserAvatar
            src={primaryAccount.avatar}
            alt={primaryAccount.name}
            sizeClass="w-8 h-8"
            borderClass="border border-sky-300"
          />
          <div class="min-w-0">
            <p class="text-xs font-black text-gray-800 truncate">{primaryAccount.name}</p>
            <p class="text-[10px] font-bold text-gray-500 truncate">{primaryAccount.subLabel}</p>
          </div>
        {:else}
          <UserAvatar alt="ExCode" sizeClass="w-8 h-8" borderClass="border border-amber-200" />
          <div class="min-w-0">
            <p class="text-xs font-black text-gray-700 truncate">Mode Tamu</p>
            <p class="text-[10px] font-bold text-gray-400">Hubungkan akun</p>
          </div>
        {/if}
      </button>
    </div>
  </aside>

  <!-- ================= MOBILE TOP HEADER ================= -->
  <div class="flex md:hidden items-center justify-between gap-2 px-3 py-2.5 border-b-2 border-gray-200 bg-white sticky top-0 z-20">
    <div class="flex items-center gap-1.5 shrink-0">
      <img src={momoImg} alt="ExCode" class="w-7 h-7 object-contain" />
      <span class="font-black text-lg sm:text-xl text-[#58cc02] tracking-tight">excode</span>
    </div>
    <div class="flex items-center gap-2 sm:gap-3 text-xs sm:text-sm font-black min-w-0 overflow-x-auto no-scrollbar">
      {#if streak >= 3}
        <span class="inline-flex items-center gap-0.5 text-orange-500 animate-pop shrink-0" title="Streak Belajar Konsisten ({streak} Hari)">
          <svg class="w-3.5 h-3.5 sm:w-4 sm:h-4" viewBox="0 0 24 24" fill="currentColor"><path d="M13.5 2.2c.3 2.5-.8 4.4-2.1 5.9C9.8 9.9 9 11.4 9 13.5a3 3 0 0 0 6 0c0-1.1-.4-2.2-1.1-3.1 2.7 1.1 4.6 3.7 4.6 6.8a6.5 6.5 0 1 1-13 0c0-4.2 3.1-7.8 5.2-10.3 1.1-1.3 2.1-2.8 2.8-4.7z"/></svg>
          {streak}
        </span>
      {/if}
      <span class="inline-flex items-center gap-0.5 text-amber-500 shrink-0" title="Batre Energi (Maks. 25, refill tiap ganti hari)">
        <svg class="w-3.5 h-3.5 sm:w-4 sm:h-4" viewBox="0 0 24 24" fill="currentColor"><path d="M16 7H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-6a2 2 0 0 0-2-2zm4 3v4h1a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1h-1zm-9.5-1.5L7.5 13H10l-.5 3.5 3-4.5H10l.5-3.5z"/></svg>
        {energy}
      </span>
      <span class="inline-flex items-center gap-0.5 text-sky-500 shrink-0" title="Total Diamond / EXP">
        <svg class="w-3.5 h-3.5 sm:w-4 sm:h-4" viewBox="0 0 24 24" fill="currentColor"><path d="M6 3h12l4 6-10 12L2 9l4-6z"/></svg>
        {xp}
      </span>
      <span class="inline-flex items-center gap-0.5 text-red-500 shrink-0" title="Nyawa (Maks. 5, refill tiap ganti hari)">
        <svg class="w-3.5 h-3.5 sm:w-4 sm:h-4" viewBox="0 0 24 24" fill="currentColor"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>
        {hearts}
      </span>
      {#if onDebugAdvanceDay}
        <button
          type="button"
          onclick={triggerDebugNextDay}
          class="px-1.5 py-0.5 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-800 text-[10px] font-black cursor-pointer inline-flex items-center gap-0.5 shrink-0"
          title="Debug: Simulasi ganti hari (00:00) untuk uji refill Energi & Nyawa"
        >
          <FlatIcon name="flask" sizeClass="w-3 h-3" />
          <span>+1H</span>
        </button>
      {/if}
    </div>
  </div>
  {/if}

  <!-- ================= CENTER MAIN CONTENT ================= -->
  <main class="flex-1 min-w-0 {activeTab === 'subscription' ? 'p-0' : `px-3 sm:px-6 lg:px-8 ${activeTab === 'learn' && activePathLesson ? 'py-3' : 'py-4 sm:py-6'}`} flex justify-center">
    <div class="w-full min-w-0 {activeTab === 'subscription' ? 'max-w-none' : activeTab === 'workspace' ? (isImportRepoView ? 'max-w-[760px]' : 'max-w-5xl') : activeTab === 'admin' || activeTab === 'friends' || activeTab === 'profile' || activeTab === 'awards' ? 'max-w-5xl' : activeTab === 'quests' ? 'max-w-2xl' : activeTab === 'learn' && activePathLesson ? 'max-w-3xl' : 'max-w-[580px]'}">
      {#if activeTab === 'learn'}
        {#if activePathLesson}
          <ChallengePlayer
            lesson={activePathLesson}
            languageLabel={curriculum.languageLabel}
            {hearts}
            {energy}
            {xp}
            {onAnswerOutcome}
            {onRestoreHearts}
            {onRefillEnergyWithDiamond}
            {onUseEnergyForHearts}
            onComplete={(result) => {
              const finishedLesson = activePathLesson!;
              activePathLesson = null;
              onCompletePathLesson(finishedLesson, result);
            }}
            onExit={() => (activePathLesson = null)}
          />
        {:else}
        <!-- Course Language Switcher (dari maksimal 3 bahasa pilihan user) -->
        {#if isLoggedIn && availableTrackLangs.length > 1}
          <div class="flex flex-wrap items-center gap-2 mb-4">
            <span class="text-[11px] font-black uppercase tracking-wider text-gray-400 mr-1">Track Bahasa:</span>
            {#each availableTrackLangs as langId}
              {@const langInfo = getLanguageById(langId)}
              {@const isActiveTrack = langId === activeTrackLang}
              <button
                type="button"
                onclick={() => onChangeTrackLang(langId)}
                class="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border-2 text-xs font-black transition-all cursor-pointer {isActiveTrack
                  ? 'bg-[#ddf4ff] border-[#84d8ff] text-[#1899d6]'
                  : 'bg-white border-gray-200 text-gray-500 hover:bg-gray-50'}"
              >
                <TechIcon name={langInfo.defaultFileName} sizeClass="w-4 h-4" />
                <span>{getLanguageLabel(langId)}</span>
                {#if langId === preferredLanguageId}
                  <span class="text-[9px] uppercase px-1.5 py-0.2 rounded-full bg-amber-100 text-amber-700">Favorit</span>
                {/if}
              </button>
            {/each}
          </div>
        {/if}

        {#if hyperWeeklyNotice}
          <div class="duo-card p-3.5 mb-5 bg-gradient-to-r from-amber-50 to-yellow-50 border-amber-300 flex items-center justify-between gap-3 animate-pop">
            <div class="flex items-center gap-2.5 min-w-0">
              <span class="w-8 h-8 rounded-xl bg-amber-400 text-white flex items-center justify-center shrink-0">
                <FlatIcon name="diamond" sizeClass="w-4 h-4" />
              </span>
              <p class="text-xs font-black text-amber-800">{hyperWeeklyNotice}</p>
            </div>
            <button
              type="button"
              onclick={() => onDismissHyperWeeklyNotice?.()}
              class="text-xs font-black text-amber-700 hover:underline cursor-pointer shrink-0"
            >
              Tutup
            </button>
          </div>
        {/if}

        {#if !isHyperCodeActive}
          <div class="duo-card p-3.5 mb-5 bg-gradient-to-r from-slate-50 via-amber-50/70 to-sky-50 border-amber-200 flex flex-wrap items-center justify-between gap-3">
            <div class="flex items-center gap-3 min-w-[200px] flex-1">
              <span class="px-2 py-0.5 rounded-md bg-amber-200 text-amber-900 text-[9px] font-black uppercase tracking-wider shrink-0">
                IKLAN
              </span>
              <div class="min-w-0">
                <p class="text-xs font-black text-gray-800 leading-snug">
                  Belajar Tanpa Iklan &amp; Benefit Eksklusif Hyper Code!
                </p>
                <p class="text-[11px] font-bold text-gray-500">
                  Coba <strong class="text-amber-700">Hyper Code Rp 5.000</strong> bulan pertama (+25 Diamond/minggu &amp; Family 3 teman).
                </p>
              </div>
            </div>
            <button
              type="button"
              onclick={() => switchMainTab('subscription')}
              class="duo-btn duo-blue px-3.5 py-1.5 text-[11px] shrink-0"
            >
              Upgrade Hyper →
            </button>
          </div>
        {/if}

        <!-- ================= UNIT 1: LEVEL PERMULAAN (PEMANASAN) ================= -->
        {@const unit1DoneCount = (u1l1Done ? 1 : 0) + (u1l2Done ? 1 : 0) + (u1l3Done ? 1 : 0)}
        <div class="{isLoggedIn ? 'bg-[#58cc02] border-b-4 border-[#58a700] text-white' : 'bg-gray-200 border-b-4 border-gray-300 text-gray-500'} rounded-2xl px-5 sm:px-6 py-4 sm:py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 {onboardingProfile ? 'mb-4' : 'mb-6'} shadow-xs">
          <div class="min-w-0 space-y-1">
            <div class="flex flex-wrap items-center gap-2 text-[11px] font-black uppercase tracking-wider">
              <span class="px-2.5 py-0.5 rounded-full {isLoggedIn ? 'bg-black/15 text-white' : 'bg-gray-300 text-gray-600'}">
                UNIT 1 • PERMULAAN
              </span>
              <span class="{isLoggedIn ? 'text-white/90' : 'text-gray-500'}">{curriculum.languageLabel}</span>
              <span class="px-2 py-0.5 rounded-full {isLoggedIn ? 'bg-white/20 text-white' : 'bg-gray-300/70 text-gray-600'}">
                {unit1DoneCount}/3 Level
              </span>
            </div>
            <h1 class="text-lg sm:text-xl font-black leading-snug">
              {curriculum.unit1Title}
            </h1>
            <p class="text-xs font-bold {isLoggedIn ? 'text-white/85' : 'text-gray-500'}">
              Pemanasan sintaks inti, percabangan, &amp; alur kode {curriculum.languageLabel}.
            </p>
          </div>

          <button
            type="button"
            onclick={onOpenVisualizer}
            class="{isLoggedIn
              ? 'bg-white hover:bg-emerald-50 border-emerald-700/20 text-[#58a700]'
              : 'bg-gray-100 hover:bg-white border-gray-300 text-gray-600'} border-2 border-b-4 rounded-2xl px-4 py-2.5 text-xs font-black uppercase tracking-wide flex items-center justify-center gap-2 shrink-0 cursor-pointer active:translate-y-0.5 transition-all"
          >
            <FlatIcon name="terminal" sizeClass="w-4 h-4" />
            <span>Editor Bebas</span>
          </button>
        </div>

        {#if isLoggedIn && onboardingProfile}
          <div class="duo-card p-3.5 mb-5 flex flex-wrap items-center justify-between gap-3 bg-[#f7feff] border-[#bfe8ff]">
            <div class="flex items-center gap-3 min-w-0">
              <img src={momoImg} alt="Momo" class="w-10 h-10 object-contain shrink-0" />
              <div class="min-w-0">
                <p class="text-[11px] font-black uppercase tracking-wider text-[#1899d6]">
                  Rekomendasi Momo • {getLanguageLabel(onboardingProfile.favoriteLanguage)}
                </p>
                <p class="text-xs font-bold text-gray-600 truncate">
                  {getGoalLabel(onboardingProfile.mainGoal)} • Gaya: {getExplanationStyleLabel(onboardingProfile.explanationStyle)}
                </p>
              </div>
            </div>
            {#if onOpenPreferredLanguage}
              <button
                type="button"
                onclick={() => onOpenPreferredLanguage(onboardingProfile.favoriteLanguage)}
                class="duo-btn duo-blue px-3.5 py-2 text-xs shrink-0"
              >
                Buka {getLanguageLabel(onboardingProfile.favoriteLanguage)}
              </button>
            {/if}
          </div>
        {/if}

        <!-- Peta Belajar Unit 1 (Level 1 -> Level 2 -> Level 3 -> Peti Bonus) -->
        <div class="relative w-full overflow-x-clip flex flex-col items-center gap-6 py-3">
          <!-- Level 1 -->
          <div class="relative flex flex-col items-center">
            {#if !isLoggedIn}
              <div class="mb-2.5 bg-gray-100 border-2 border-gray-200 rounded-xl px-3.5 py-1 text-[11px] font-black uppercase tracking-wider text-gray-400">
                Login untuk mulai
              </div>
            {:else if nextActiveNodeId === 'u1-l1'}
              <div class="mb-2.5 bg-white border-2 border-gray-200 shadow-xs rounded-xl px-4 py-1.5 text-xs font-black uppercase tracking-wider text-[#58cc02] animate-bounce relative">
                MULAI LEVEL 1
                <span class="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-3 h-3 bg-white border-r-2 border-b-2 border-gray-200 rotate-45"></span>
              </div>
            {/if}

            <button
              onclick={() => u1l1Unlocked && openPathLesson(curriculum.unit1[0])}
              disabled={!u1l1Unlocked}
              title="{curriculum.unit1[0].title} — {curriculum.unit1[0].subtitle}"
              class="w-20 h-20 rounded-full border-b-[6px] flex items-center justify-center transition-all shadow-sm {u1l1Unlocked
                ? 'bg-[#58cc02] hover:bg-[#61e002] border-[#46a302] text-white cursor-pointer active:translate-y-1 active:border-b-0'
                : 'bg-[#e5e5e5] border-[#cfcfcf] text-gray-400 cursor-not-allowed'}"
            >
              {#if u1l1Done}
                <svg class="w-9 h-9" fill="none" stroke="currentColor" stroke-width="3" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" />
                </svg>
              {:else}
                <svg class="w-9 h-9" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M12 2.5l2.9 6.26L21.8 9.6l-5 4.87L18 21.3 12 18l-6 3.3 1.2-6.83-5-4.87 6.9-.84L12 2.5z" />
                </svg>
              {/if}
            </button>
            <span class="mt-2 px-2 py-0.5 text-xs font-black text-center leading-tight max-w-[160px] sm:max-w-[185px] {u1l1Unlocked ? 'text-gray-700' : 'text-gray-400'}">
              Lvl 1 • {summarizeLevelPoint(curriculum.unit1[0].title)}
            </span>
          </div>

          <!-- Level 2 -->
          <div class="flex flex-col items-center -translate-x-6 sm:-translate-x-10">
            {#if nextActiveNodeId === 'u1-l2'}
              <div class="mb-2 bg-white border-2 border-gray-200 shadow-xs rounded-xl px-3.5 py-1 text-[11px] font-black uppercase tracking-wider text-[#58cc02] animate-bounce">
                LANJUT
              </div>
            {/if}
            <button
              onclick={() => u1l2Unlocked && openPathLesson(curriculum.unit1[1])}
              disabled={!u1l2Unlocked}
              title={u1l2Unlocked ? `${curriculum.unit1[1].title} — ${curriculum.unit1[1].subtitle}` : 'Selesaikan Level 1 dulu'}
              class="w-[74px] h-[74px] rounded-full flex items-center justify-center border-b-[6px] transition-all {u1l2Unlocked
                ? 'bg-[#58cc02] hover:bg-[#61e002] border-[#46a302] text-white cursor-pointer active:translate-y-1 active:border-b-0'
                : 'bg-[#e5e5e5] border-[#cfcfcf] text-gray-400 cursor-not-allowed'}"
            >
              {#if u1l2Done}
                <svg class="w-8 h-8" fill="none" stroke="currentColor" stroke-width="3" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" />
                </svg>
              {:else if u1l2Unlocked}
                <svg class="w-8 h-8" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M12 2.5l2.9 6.26L21.8 9.6l-5 4.87L18 21.3 12 18l-6 3.3 1.2-6.83-5-4.87 6.9-.84L12 2.5z" />
                </svg>
              {:else}
                <svg class="w-7 h-7" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M17 10h-1V7a4 4 0 0 0-8 0v3H7a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7a2 2 0 0 0-2-2zm-7-3a2 2 0 0 1 4 0v3h-4V7z" />
                </svg>
              {/if}
            </button>
            <span class="mt-2 px-2 py-0.5 text-xs font-extrabold text-center leading-tight max-w-[150px] sm:max-w-[175px] {u1l2Unlocked ? 'text-gray-700' : 'text-gray-400'}">
              Lvl 2 • {summarizeLevelPoint(curriculum.unit1[1].title)}
            </span>
          </div>

          <!-- Level 3 -->
          <div class="flex flex-col items-center translate-x-6 sm:translate-x-10">
            {#if nextActiveNodeId === 'u1-l3'}
              <div class="mb-2 bg-white border-2 border-gray-200 shadow-xs rounded-xl px-3.5 py-1 text-[11px] font-black uppercase tracking-wider text-[#58cc02] animate-bounce">
                LANJUT
              </div>
            {/if}
            <button
              onclick={() => u1l3Unlocked && openPathLesson(curriculum.unit1[2])}
              disabled={!u1l3Unlocked}
              title={u1l3Unlocked ? `${curriculum.unit1[2].title} — ${curriculum.unit1[2].subtitle}` : 'Selesaikan Level 2 dulu'}
              class="w-[74px] h-[74px] rounded-full flex items-center justify-center border-b-[6px] transition-all {u1l3Unlocked
                ? 'bg-[#58cc02] hover:bg-[#61e002] border-[#46a302] text-white cursor-pointer active:translate-y-1 active:border-b-0'
                : 'bg-[#e5e5e5] border-[#cfcfcf] text-gray-400 cursor-not-allowed'}"
            >
              {#if u1l3Done}
                <svg class="w-8 h-8" fill="none" stroke="currentColor" stroke-width="3" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" />
                </svg>
              {:else if u1l3Unlocked}
                <svg class="w-8 h-8" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M12 2.5l2.9 6.26L21.8 9.6l-5 4.87L18 21.3 12 18l-6 3.3 1.2-6.83-5-4.87 6.9-.84L12 2.5z" />
                </svg>
              {:else}
                <svg class="w-7 h-7" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M17 10h-1V7a4 4 0 0 0-8 0v3H7a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7a2 2 0 0 0-2-2zm-7-3a2 2 0 0 1 4 0v3h-4V7z" />
                </svg>
              {/if}
            </button>
            <span class="mt-2 px-2 py-0.5 text-xs font-extrabold text-center leading-tight max-w-[150px] sm:max-w-[175px] {u1l3Unlocked ? 'text-gray-700' : 'text-gray-400'}">
              Lvl 3 • {summarizeLevelPoint(curriculum.unit1[2].title)}
            </span>
          </div>

          <!-- Peti Bonus + Buka Gembok Unit 2 -->
          <div class="flex flex-col items-center">
            {#if nextActiveNodeId === 'u1-chest'}
              <div class="mb-2 bg-amber-50 border-2 border-amber-300 rounded-xl px-3.5 py-1 text-[11px] font-black uppercase tracking-wider text-amber-700 animate-bounce">
                BUKA UNIT 2!
              </div>
            {/if}
            <button
              onclick={() => chestUnlocked && onClaimUnitChest(activeTrackLang)}
              disabled={!chestUnlocked}
              title={trackChestClaimed
                ? 'Peti Unit 1 sudah diklaim!'
                : unit1AllDone
                  ? 'Klaim +25 XP & buka Unit 2 (Level Sungguhan)!'
                  : 'Selesaikan Level 1–3 untuk membuka peti & Unit 2'}
              class="w-[78px] h-[68px] rounded-2xl flex items-center justify-center transition-all {trackChestClaimed
                ? 'bg-emerald-50 border-2 border-emerald-200 text-[#58cc02] cursor-default'
                : chestUnlocked
                  ? 'bg-[#ffc800] hover:bg-[#ffd433] border-b-[6px] border-[#e5a400] text-white cursor-pointer active:translate-y-1 active:border-b-0'
                  : 'bg-[#e5e5e5] border-b-[6px] border-[#cfcfcf] text-gray-400 cursor-not-allowed'}"
            >
              {#if trackChestClaimed}
                <svg class="w-8 h-8" fill="none" stroke="currentColor" stroke-width="2.8" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" />
                </svg>
              {:else}
                <svg class="w-8 h-8" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M20 7h-2.18A3 3 0 0 0 12 5.35 3 3 0 0 0 6.18 7H4a2 2 0 0 0-2 2v3h9V9h2v3h9V9a2 2 0 0 0-2-2zM8.5 7A1.5 1.5 0 1 1 10 5.5 1.5 1.5 0 0 1 8.5 7zm7 0A1.5 1.5 0 1 1 17 5.5 1.5 1.5 0 0 1 15.5 7zM3 14v5a2 2 0 0 0 2 2h6v-7H3zm10 0v7h6a2 2 0 0 0 2-2v-5h-8z" />
                </svg>
              {/if}
            </button>
            <span class="mt-1.5 text-[11px] font-black text-center leading-tight max-w-[165px] {trackChestClaimed ? 'text-[#58cc02]' : chestUnlocked ? 'text-amber-600' : 'text-gray-400'}">
              {trackChestClaimed ? 'Unit 2 Terbuka' : unit1AllDone ? 'Klaim Peti (+25 XP)' : 'Peti Bonus Unit 1'}
            </span>
          </div>
        </div>

        <!-- ================= GERBANG LOMPAT LEVEL (KHUSUS MENENGAH / PRO) ================= -->
        {#if isLoggedIn && !unit2Unlocked && isExperiencedUser}
          <div class="duo-card my-6 p-5 sm:p-6 border-sky-200 bg-white space-y-4 shadow-xs">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-sky-50 border border-sky-200 text-[#1899d6] text-[11px] font-black uppercase tracking-wider">
                <FlatIcon name="bolt" sizeClass="w-3.5 h-3.5" />
                <span>Jalur Cepat • {getExperienceLabel(onboardingProfile!.experienceLevel)}</span>
              </span>
              <span class="text-[11px] font-extrabold text-gray-400 uppercase tracking-wide">
                Unit 1 → Unit 2
              </span>
            </div>

            <div class="flex items-center gap-4">
              <div class="w-14 h-14 rounded-2xl bg-[#f0faff] border-2 border-sky-200 flex items-center justify-center p-2 shrink-0">
                <img src={momoImg} alt="Momo" class="w-full h-full object-contain" />
              </div>
              <div class="min-w-0 flex-1 space-y-1">
                <h3 class="text-base font-black text-gray-800 leading-snug">
                  Lewati Pemanasan &amp; Langsung ke Unit 2
                </h3>
                <p class="text-xs font-bold text-gray-500 leading-relaxed">
                  {curriculum.jumpQuiz.subtitle}
                </p>
              </div>
            </div>

            <div class="pt-3 border-t border-gray-100 flex flex-wrap items-center justify-between gap-3">
              <p class="text-[11px] font-bold text-gray-400">
                Selesaikan tes singkat untuk langsung membuka Unit 2
              </p>
              <button
                type="button"
                onclick={() => openPathLesson(curriculum.jumpQuiz)}
                class="duo-btn duo-blue px-5 py-2.5 text-xs gap-1.5 shrink-0"
              >
                <FlatIcon name="bolt" sizeClass="w-3.5 h-3.5" />
                <span>Mulai Tes Lompat</span>
              </button>
            </div>
          </div>
        {/if}

        <!-- ================= UNIT 2: LEVEL SUNGGUHAN (FITUR NYATA + TEBAK ALUR & CARI BUG) ================= -->
        <div class="mt-6 {unit2Unlocked && isLoggedIn ? 'bg-[#1cb0f6] border-b-4 border-[#1899d6] text-white' : 'bg-gray-200 border-b-4 border-gray-300 text-gray-500'} rounded-2xl px-6 py-5 flex items-center justify-between gap-4 mb-6 shadow-xs">
          <div class="min-w-0">
            <p class="text-xs font-black uppercase tracking-wider {unit2Unlocked && isLoggedIn ? 'text-white/85' : 'text-gray-400'} mb-1">
              UNIT 2 • LEVEL SUNGGUHAN ({curriculum.languageLabel})
            </p>
            <h2 class="text-xl font-black leading-tight">
              {curriculum.unit2Title}
            </h2>
          </div>
          <span class="px-3 py-1 rounded-xl text-[11px] font-black uppercase shrink-0 {unit2Unlocked && isLoggedIn ? 'bg-white/20 text-white' : 'bg-gray-300/70 text-gray-500'}">
            {unit2Unlocked && isLoggedIn ? 'Terbuka' : 'Terkunci'}
          </span>
        </div>

        <div class="w-full overflow-x-clip flex flex-col items-center gap-6 py-2">
          <!-- Unit 2 Level 1 -->
          <div class="flex flex-col items-center -translate-x-6 sm:-translate-x-10">
            {#if nextActiveNodeId === 'u2-l1'}
              <div class="mb-2 bg-white border-2 border-sky-200 shadow-xs rounded-xl px-4 py-1 text-[11px] font-black uppercase tracking-wider text-[#1899d6] animate-bounce">
                MULAI UNIT 2
              </div>
            {/if}
            <button
              onclick={() => u2l1Unlocked && openPathLesson(curriculum.unit2[0])}
              disabled={!u2l1Unlocked}
              title={u2l1Unlocked ? `${curriculum.unit2[0].title} — ${curriculum.unit2[0].subtitle}` : 'Buka Unit 2 via Peti Unit 1 atau Kuis Lompat'}
              class="w-20 h-20 rounded-full border-b-[6px] flex items-center justify-center transition-all shadow-sm {u2l1Unlocked
                ? u2l1Done
                  ? 'bg-[#58cc02] hover:bg-[#61e002] border-[#46a302] text-white cursor-pointer active:translate-y-1 active:border-b-0'
                  : 'bg-[#1cb0f6] hover:bg-[#2fc0ff] border-[#1899d6] text-white cursor-pointer active:translate-y-1 active:border-b-0'
                : 'bg-[#e5e5e5] border-[#cfcfcf] text-gray-400 cursor-not-allowed'}"
            >
              {#if u2l1Done}
                <svg class="w-9 h-9" fill="none" stroke="currentColor" stroke-width="3" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" />
                </svg>
              {:else if u2l1Unlocked}
                <svg class="w-9 h-9" fill="none" stroke="currentColor" stroke-width="2.4" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
                </svg>
              {:else}
                <svg class="w-7 h-7" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M17 10h-1V7a4 4 0 0 0-8 0v3H7a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7a2 2 0 0 0-2-2zm-7-3a2 2 0 0 1 4 0v3h-4V7z" />
                </svg>
              {/if}
            </button>
            <span class="mt-2 px-2 py-0.5 text-xs font-black text-center leading-tight max-w-[150px] sm:max-w-[175px] {u2l1Unlocked ? 'text-gray-700' : 'text-gray-400'}">
              Lvl 4 • {summarizeLevelPoint(curriculum.unit2[0].title)}
            </span>
          </div>

          <!-- Unit 2 Level 2 -->
          <div class="flex flex-col items-center translate-x-6 sm:translate-x-10">
            {#if nextActiveNodeId === 'u2-l2'}
              <div class="mb-2 bg-white border-2 border-sky-200 shadow-xs rounded-xl px-4 py-1 text-[11px] font-black uppercase tracking-wider text-[#1899d6] animate-bounce">
                LANJUT
              </div>
            {/if}
            <button
              onclick={() => u2l2Unlocked && openPathLesson(curriculum.unit2[1])}
              disabled={!u2l2Unlocked}
              title={u2l2Unlocked ? `${curriculum.unit2[1].title} — ${curriculum.unit2[1].subtitle}` : 'Selesaikan Level 4 dulu'}
              class="w-[76px] h-[76px] rounded-full border-b-[6px] flex items-center justify-center transition-all shadow-sm {u2l2Unlocked
                ? u2l2Done
                  ? 'bg-[#58cc02] hover:bg-[#61e002] border-[#46a302] text-white cursor-pointer active:translate-y-1 active:border-b-0'
                  : 'bg-[#1cb0f6] hover:bg-[#2fc0ff] border-[#1899d6] text-white cursor-pointer active:translate-y-1 active:border-b-0'
                : 'bg-[#e5e5e5] border-[#cfcfcf] text-gray-400 cursor-not-allowed'}"
            >
              {#if u2l2Done}
                <svg class="w-8 h-8" fill="none" stroke="currentColor" stroke-width="3" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" />
                </svg>
              {:else if u2l2Unlocked}
                <svg class="w-8 h-8" fill="none" stroke="currentColor" stroke-width="2.4" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M12 8v4m0 4h.01M9.2 4.6l-6.1 10.6A2 2 0 004.8 18h14.4a2 2 0 001.7-2.8L14.8 4.6a2 2 0 00-3.5 0z" />
                </svg>
              {:else}
                <svg class="w-7 h-7" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M17 10h-1V7a4 4 0 0 0-8 0v3H7a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7a2 2 0 0 0-2-2zm-7-3a2 2 0 0 1 4 0v3h-4V7z" />
                </svg>
              {/if}
            </button>
            <span class="mt-2 px-2 py-0.5 text-xs font-black text-center leading-tight max-w-[150px] sm:max-w-[175px] {u2l2Unlocked ? 'text-gray-700' : 'text-gray-400'}">
              Lvl 5 • {summarizeLevelPoint(curriculum.unit2[1].title)}
            </span>
          </div>
        </div>

        <!-- ================= UNIT 3: BEDAH MULTI-FILE & REPO GITHUB ================= -->
        <div class="mt-6 {unit3Unlocked && isLoggedIn ? 'bg-[#7c3aed] border-b-4 border-[#5b21b6] text-white' : 'bg-gray-200 border-b-4 border-gray-300 text-gray-500'} rounded-2xl px-6 py-5 flex items-center justify-between gap-4 mb-6 shadow-xs">
          <div class="min-w-0">
            <p class="text-xs font-black uppercase tracking-wider {unit3Unlocked && isLoggedIn ? 'text-white/85' : 'text-gray-400'} mb-1">
              UNIT 3 • PROYEK NYATA ({curriculum.languageLabel})
            </p>
            <h2 class="text-xl font-black leading-tight">
              {curriculum.unit3Title}
            </h2>
          </div>
          <span class="px-3 py-1 rounded-xl text-[11px] font-black uppercase shrink-0 {unit3Unlocked && isLoggedIn ? 'bg-white/20 text-white' : 'bg-gray-300/70 text-gray-500'}">
            {unit3Unlocked && isLoggedIn ? 'Terbuka' : 'Terkunci'}
          </span>
        </div>

        <div class="w-full overflow-x-clip flex flex-col items-center gap-6 py-2 pb-6">
          <!-- Unit 3: Bedah Multi-File -->
          <div class="flex flex-col items-center -translate-x-5 sm:-translate-x-8">
            {#if nextActiveNodeId === 'u3-l1'}
              <div class="mb-2 bg-white border-2 border-purple-200 shadow-xs rounded-xl px-4 py-1 text-[11px] font-black uppercase tracking-wider text-purple-600 animate-bounce">
                BEDAH MULTI-FILE
              </div>
            {/if}
            <button
              onclick={() => u3l1Unlocked && openPathLesson(curriculum.unit3)}
              disabled={!u3l1Unlocked}
              title={u3l1Unlocked ? `${curriculum.unit3.title} — ${curriculum.unit3.subtitle}` : 'Selesaikan Unit 2 dulu'}
              class="w-20 h-20 rounded-full border-b-[6px] flex items-center justify-center transition-all shadow-sm {u3l1Unlocked
                ? u3l1Done
                  ? 'bg-[#58cc02] hover:bg-[#61e002] border-[#46a302] text-white cursor-pointer active:translate-y-1 active:border-b-0'
                  : 'bg-[#7c3aed] hover:bg-[#8b5cf6] border-[#5b21b6] text-white cursor-pointer active:translate-y-1 active:border-b-0'
                : 'bg-[#e5e5e5] border-[#cfcfcf] text-gray-400 cursor-not-allowed'}"
            >
              {#if u3l1Done}
                <svg class="w-9 h-9" fill="none" stroke="currentColor" stroke-width="3" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" />
                </svg>
              {:else if u3l1Unlocked}
                <svg class="w-9 h-9" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
                </svg>
              {:else}
                <svg class="w-7 h-7" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M17 10h-1V7a4 4 0 0 0-8 0v3H7a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7a2 2 0 0 0-2-2zm-7-3a2 2 0 0 1 4 0v3h-4V7z" />
                </svg>
              {/if}
            </button>
            <span class="mt-2 px-2 py-0.5 text-xs font-black text-center leading-tight max-w-[150px] sm:max-w-[175px] {u3l1Unlocked ? 'text-gray-700' : 'text-gray-400'}">
              Lvl 6 • {summarizeLevelPoint(curriculum.unit3.title)}
            </span>
          </div>

          <!-- Gerbang Akhir: Bedah Repo GitHub Kamu -->
          <div class="flex flex-col items-center">
            {#if nextActiveNodeId === 'u3-repo'}
              <div class="mb-2 bg-white border-2 border-sky-200 shadow-xs rounded-xl px-4 py-1 text-[11px] font-black uppercase tracking-wider text-[#1899d6] animate-bounce">
                SIAP BEDAH REPO!
              </div>
            {/if}
            <button
              onclick={() => u3RepoUnlocked && openWorkspaceImportRepo()}
              disabled={!u3RepoUnlocked}
              title={u3RepoUnlocked ? 'Bedah Repo GitHub Sendiri (Public / Private)' : 'Selesaikan Level 6 (Bedah Multi-File) dulu'}
              class="w-20 h-20 rounded-full border-b-[6px] flex items-center justify-center transition-all shadow-sm {u3RepoUnlocked
                ? 'bg-[#1cb0f6] hover:bg-[#2fc0ff] border-[#1899d6] text-white cursor-pointer active:translate-y-1 active:border-b-0'
                : 'bg-[#e5e5e5] border-[#cfcfcf] text-gray-400 cursor-not-allowed'}"
            >
              <svg class="w-9 h-9" fill="currentColor" viewBox="0 0 24 24">
                <path fill-rule="evenodd" clip-rule="evenodd" d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z" />
              </svg>
            </button>
            <span class="mt-2 px-2 py-0.5 text-xs font-black text-center leading-tight max-w-[165px] {u3RepoUnlocked ? 'text-[#1cb0f6]' : 'text-gray-400'}">
              Bedah Repo GitHub
            </span>
          </div>
        </div>
        {/if}
      {:else if activeTab === 'workspace'}
        {#if isImportRepoView}
          <div class="space-y-4">
            <button
              type="button"
              onclick={() => (isImportRepoView = false)}
              class="duo-btn duo-outline px-3.5 py-2 text-xs bg-white!"
            >
              ← Kembali ke Workspace Bedah Kode
            </button>
            <ImportRepoPanel
              {githubUser}
              authError={githubAuthError}
              {onAuthChange}
              onSelectFile={(repoName, filePath, code) => {
                isImportRepoView = false;
                onSelectFile(repoName, filePath, code);
              }}
              onImportFullRepo={(repoName, files) => {
                isImportRepoView = false;
                onImportFullRepo(repoName, files);
              }}
            />
          </div>
        {:else}
          <WorkspaceHub
            {projects}
            {activeProjectId}
            {githubUser}
            {preferredLanguageId}
            {onOpenProject}
            {onCreateProject}
            onOpenImportRepo={() => (isImportRepoView = true)}
            {onImportFullRepo}
            {onOpenLocalFiles}
            {onImportLocalProject}
            {onMoveToTrash}
            {onRestoreProject}
            {onDeleteForever}
          />
        {/if}
      {:else if activeTab === 'leaderboard'}
        {#if !isLoggedIn}
          <div class="duo-card p-8 text-center space-y-3 bg-white">
            <img src={iconMedal} alt="" class="w-12 h-12 object-contain mx-auto" />
            <h2 class="text-lg font-black text-gray-800">Papan Skor Khusus Pengguna Login</h2>
            <p class="text-xs font-bold text-gray-400 max-w-sm mx-auto">
              Masuk dengan akun Google atau GitHub terlebih dahulu untuk menyimpan XP dan tampil di papan skor mingguan.
            </p>
            <div class="pt-1">
              <button
                type="button"
                onclick={openWorkspaceImportRepo}
                class="duo-btn duo-blue px-5 py-2.5 text-xs"
              >
                Hubungkan Akun
              </button>
            </div>
          </div>
        {:else}
        <div class="duo-card p-6 bg-white space-y-5">
          <div class="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div class="flex flex-wrap items-center gap-2">
                <h2 class="text-2xl font-black text-gray-800">Papan Skor Mingguan</h2>
                <span class="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-700 text-[11px] font-black">
                  Reset {getNextWeekResetCountdownLabel()}
                </span>
              </div>
              <p class="text-xs font-bold text-gray-400 mt-1">
                Periode {getWeekRangeLabel(activeLeaderboardWeekKey)} • Diurutkan dari EXP mingguan terbesar (reset tiap Senin 00:00).
              </p>
            </div>
            <div class="flex items-center gap-2">
              <button
                type="button"
                onclick={() => refreshLeaderboardUsers(true)}
                disabled={leaderboardLoading}
                class="duo-btn duo-outline px-3 py-1.5 text-xs bg-white!"
              >
                {leaderboardLoading ? 'Memuat...' : 'Segarkan'}
              </button>
              <img src={iconMedal} alt="" class="w-10 h-10 object-contain shrink-0" />
            </div>
          </div>

          <!-- Switcher Global vs Teman -->
          <div class="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-gray-100 border-2 border-gray-200">
            <button
              type="button"
              onclick={() => (leaderboardScope = 'global')}
              class="py-2 px-3 rounded-xl text-xs font-black transition-all cursor-pointer inline-flex items-center justify-center gap-1.5 {leaderboardScope === 'global'
                ? 'bg-white text-[#1899d6] shadow-xs border border-sky-200'
                : 'text-gray-500 hover:text-gray-700'}"
            >
              <FlatIcon name="globe" sizeClass="w-3.5 h-3.5" />
              <span>Global ({leaderboardScope === 'global' ? leaderboardEntries.length : Math.max(1, leaderboardDirectory.length)})</span>
            </button>
            <button
              type="button"
              onclick={() => (leaderboardScope = 'friends')}
              class="py-2 px-3 rounded-xl text-xs font-black transition-all cursor-pointer inline-flex items-center justify-center gap-1.5 {leaderboardScope === 'friends'
                ? 'bg-white text-[#58a700] shadow-xs border border-emerald-200'
                : 'text-gray-500 hover:text-gray-700'}"
            >
              <FlatIcon name="users" sizeClass="w-3.5 h-3.5" />
              <span>Teman ({friendsList.length + (isLoggedIn ? 1 : 0)})</span>
            </button>
          </div>

          {#if leaderboardScope === 'global' && leaderboardCloudAvailable === false}
            <div class="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-[11px] font-bold text-amber-800">
              Menampilkan daftar pengguna yang terhubung di server lokal/perangkat ini. Login dengan Google/GitHub Firebase agar seluruh pengguna di excode.biz.id tersinkronisasi penuh.
            </div>
          {/if}

          {#if leaderboardLoading && leaderboardEntries.length <= 1}
            <div class="py-8 text-center text-xs font-bold text-gray-400">
              Mengambil peringkat pengguna nyata dari ExCode...
            </div>
          {:else}
            <div class="space-y-3">
              {#each leaderboardEntries as entry, i}
                <div class="flex items-center justify-between gap-3 p-3.5 rounded-2xl border-2 {entry.isMe ? 'bg-[#ddf4ff] border-[#84d8ff]' : i === 0 && entry.weeklyXp > 0 ? 'bg-amber-50/70 border-amber-300' : 'bg-white border-gray-200'}">
                  <div class="flex items-center gap-3 min-w-0">
                    <span class="w-8 flex items-center justify-center font-black text-sm shrink-0 {i === 0 ? 'text-amber-500' : i === 1 ? 'text-slate-400' : i === 2 ? 'text-orange-500' : 'text-gray-400'}">
                      {#if i < 3}
                        <FlatIcon name="medal" sizeClass="w-5 h-5" />
                      {:else}
                        #{i + 1}
                      {/if}
                    </span>
                    <UserAvatar
                      src={entry.avatarUrl || undefined}
                      alt={entry.name}
                      sizeClass="w-9 h-9"
                      borderClass={entry.isMe ? 'border-2 border-sky-400' : 'border border-gray-200'}
                    />
                    <div class="min-w-0">
                      <div class="flex items-center gap-1.5 flex-wrap">
                        <span class="font-black text-sm text-gray-800 truncate">{entry.name}</span>
                        {#if entry.isMe}
                          <span class="px-1.5 py-0.5 rounded-full bg-sky-200/80 text-[#1899d6] text-[10px] font-black">Kamu</span>
                        {:else if entry.isFriend}
                          <span class="px-1.5 py-0.5 rounded-full bg-emerald-100 text-[#58a700] text-[10px] font-black">Teman</span>
                        {/if}
                      </div>
                      <p class="text-[11px] font-bold text-gray-400 truncate">
                        {#if entry.username}@{entry.username} • {/if}{entry.rankTitle}
                      </p>
                    </div>
                  </div>
                  <div class="text-right shrink-0">
                    <p class="font-black text-sm text-sky-600">{entry.weeklyXp} EXP</p>
                    <p class="text-[10px] font-bold text-gray-400">Total {entry.totalXp} EXP</p>
                  </div>
                </div>
              {/each}
            </div>
          {/if}

          {#if leaderboardScope === 'friends' && friendsList.length === 0}
            <div class="p-4 rounded-2xl bg-gray-50 border-2 border-dashed border-gray-200 flex flex-wrap items-center justify-between gap-3">
              <p class="text-xs font-bold text-gray-500">
                Belum ada teman ditambahkan. Tambahkan teman untuk bersaing di papan skor mingguan khusus teman!
              </p>
              <button
                type="button"
                onclick={() => (activeTab = 'friends')}
                class="duo-btn duo-green px-4 py-2 text-xs shrink-0"
              >
                Cari Teman →
              </button>
            </div>
          {/if}
        </div>
        {/if}
      {:else if activeTab === 'quests'}
        <DailyQuestsPanel
          {xp}
          {hearts}
          {energy}
          dailyStats={normalizedDailyStats}
          {onUseEnergyForHearts}
          {onClaimQuestReward}
          onNavigateTab={(tab) => (activeTab = tab)}
        />
      {:else if activeTab === 'friends'}
        <FriendsPanel
          {accountScope}
          {isLoggedIn}
          isFirebaseAuth={Boolean(appUser?.uid)}
          currentUserName={primaryAccount ? primaryAccount.name : 'Pembelajar ExCode'}
          currentUserEmail={appUser?.email || ''}
          currentGithubLogin={githubUser?.login || ''}
          currentUserAvatar={primaryAccount?.avatar || ''}
          myProfileTheme={profileTheme}
          myXp={xp}
          myStreak={streak >= 3 ? streak : 0}
          myEnergy={energy}
          myHearts={hearts}
          myCompletedLessons={completedLessons}
          myCorrectQuizzes={correctQuizzes}
          myFavoriteLang={activeTrackLang}
          friends={friendsList}
          incomingRequests={incomingFriendRequests}
          outgoingRequests={outgoingFriendRequests}
          {cloudRuleWarning}
          openRequestsSignal={openFriendRequestsSignal}
          {incomingMessageSignal}
          onRefreshFriendships={refreshFriendshipsAndPresence}
          onCheckFriendRequests={refreshFriendshipsOnly}
          onRespondFriendRequest={handleRespondFriendRequest}
          {onLoginGoogle}
          {onLoginGithub}
          onUnreadCountChange={(count) => (unreadFriendMessages = count)}
        />
      {:else if activeTab === 'awards'}
        <AwardsPanel
          awards={userAwards}
          onNavigateTab={(tab) => switchMainTab(tab)}
        />
      {:else if activeTab === 'subscription'}
        <SubscriptionPanel
          {isLoggedIn}
          {xp}
          effectiveWeekKey={weeklyXpWeekKey}
          subscription={hyperSubscription}
          familyMembership={hyperFamilyRecord}
          {friendsList}
          onActivatePlan={(planId) => {
            void onActivateHyperPlan?.(planId);
          }}
          onUpdateFamilyMembers={(members) => onUpdateHyperFamilyMembers?.(members)}
          onNavigateTab={(tab) => switchMainTab(tab)}
          {onLoginGoogle}
          {onLoginGithub}
        />
      {:else if activeTab === 'profile'}
        {@const myTheme = buildDiscordThemeStyles(profileTheme)}
        <div
          class="duo-card overflow-hidden space-y-0"
          style="background: {myTheme.cardSurfaceBg}; border-color: {myTheme.cardBorderColor};"
        >
          <!-- Banner Tema Profil (ala Discord) -->
          <div class="h-24 sm:h-28 px-6 pt-4 flex items-start justify-between relative" style="background: {myTheme.bannerGradient};">
            <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/20 text-white text-[10px] font-black uppercase tracking-wider">
              <FlatIcon name="palette" sizeClass="w-3 h-3" />
              <span>{getThemePresetName(myTheme.theme)}</span>
            </span>
            {#if isLoggedIn}
              <span class="px-2.5 py-1 rounded-full bg-white/90 text-[#58a700] text-[10px] font-black uppercase">
                ● Online
              </span>
            {/if}
          </div>

          <div class="px-6 pb-6 space-y-5">
          <input
            bind:this={profileAvatarInputEl}
            type="file"
            accept="image/*"
            class="hidden"
            onchange={handleOwnProfileAvatarUpload}
          />
          <div class="flex flex-wrap items-end justify-between gap-4">
            <div class="flex flex-wrap items-end gap-4">
              <div class="-mt-10 relative z-10 shrink-0">
                <UserAvatar
                  src={primaryAccount?.avatar}
                  alt={primaryAccount ? primaryAccount.name : 'Momo'}
                  sizeClass="w-20 h-20"
                  borderClass="border-4 border-white shadow-sm"
                />
              </div>
              <div class="pt-2 space-y-1.5">
                <div class="flex items-center gap-2 flex-wrap">
                  <h2 class="text-xl font-black text-gray-800">
                    {primaryAccount ? primaryAccount.name : 'Pembelajar ExCode'}
                  </h2>
                  {#if isLoggedIn}
                    <span class="px-2 py-0.5 rounded-full text-[10px] font-black uppercase {userRole === 'admin' ? 'bg-purple-100 text-purple-700' : 'bg-sky-100 text-[#1899d6]'}">
                      {userRole}
                    </span>
                  {/if}
                </div>
                {#if primaryAccount?.subLabel}
                  <p class="text-xs font-bold text-gray-500">
                    {primaryAccount.subLabel}
                  </p>
                {/if}
                {#if isLoggedIn && onUpdateProfileAvatar}
                  <div class="flex flex-wrap items-center gap-2 pt-0.5">
                    <button
                      type="button"
                      disabled={profileAvatarUploading}
                      onclick={() => profileAvatarInputEl?.click()}
                      class="px-3 py-1 rounded-xl border-2 border-[#1cb0f6] bg-sky-50 hover:bg-sky-100 text-[#1899d6] text-[11px] font-black cursor-pointer transition-colors disabled:opacity-60 inline-flex items-center gap-1.5"
                    >
                      <FlatIcon name="camera" sizeClass="w-3.5 h-3.5" />
                      <span>{profileAvatarUploading ? 'Memproses...' : 'Ubah Foto Profil'}</span>
                    </button>
                    <button
                      type="button"
                      onclick={openEditNicknameModal}
                      class="px-3 py-1 rounded-xl border-2 border-gray-200 bg-white hover:bg-gray-100 text-gray-700 text-[11px] font-black cursor-pointer transition-colors inline-flex items-center gap-1.5"
                      title={nicknameCooldown.canChange
                        ? 'Ubah nickname (1 minggu sekali)'
                        : `Dapat diubah lagi dalam ${nicknameCooldown.remainingLabel}`}
                    >
                      <FlatIcon name="user" sizeClass="w-3.5 h-3.5 text-gray-500" />
                      <span>Ubah Nickname</span>
                    </button>
                    {#if onboardingProfile?.avatarMode === 'upload' && onboardingProfile?.avatarUrl}
                      <button
                        type="button"
                        onclick={() => {
                          profileAvatarError = '';
                          pendingAvatarChange = {
                            mode: 'default',
                            avatarUrl: '',
                            label: 'Foto Profil Default'
                          };
                          sound.playStep();
                        }}
                        class="px-2.5 py-1 rounded-xl border-2 border-gray-200 bg-white hover:bg-gray-100 text-gray-600 text-[11px] font-extrabold cursor-pointer transition-colors"
                      >
                        Pakai Default
                      </button>
                    {/if}
                  </div>
                  {#if profileAvatarError}
                    <p class="text-[11px] font-bold text-rose-500">{profileAvatarError}</p>
                  {/if}
                  {#if nicknameSuccessNotice}
                    <p class="text-[11px] font-bold text-[#58a700]">{nicknameSuccessNotice}</p>
                  {/if}
                {/if}
              </div>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              {#if !isLoggedIn}
                {#if onLoginGoogle}
                  <button
                    type="button"
                    onclick={onLoginGoogle}
                    class="duo-btn duo-outline px-3.5 py-2 text-xs gap-1.5 bg-white!"
                  >
                    <svg class="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                      <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z" />
                      <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z" />
                      <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z" />
                      <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z" />
                    </svg>
                    <span>Login Google</span>
                  </button>
                {/if}
              {:else}
                {#if githubUser}
                  <button onclick={openWorkspaceImportRepo} class="duo-btn duo-blue px-4 py-2 text-xs">
                    Kelola GitHub
                  </button>
                {/if}
                {#if onLogout}
                  <button type="button" onclick={onLogout} class="duo-btn duo-outline px-3 py-2 text-xs text-red-600 border-red-200">
                    Logout
                  </button>
                {/if}
              {/if}
            </div>
          </div>

          {#if githubUser}
            <!-- GitHub Integration Status inside Profile -->
            <div class="p-4 rounded-2xl border-2 border-gray-200 bg-gray-50/70 flex flex-wrap items-center justify-between gap-3">
              <div class="flex items-center gap-3">
                <UserAvatar src={githubUser.avatar_url} alt={githubUser.login} sizeClass="w-10 h-10" borderClass="border-2 border-[#58cc02]" />
                <div>
                  <p class="text-xs font-black text-gray-800">GitHub Terhubung: @{githubUser.login}</p>
                  <p class="text-[11px] font-bold text-emerald-600">Akses import repository Public & Private aktif</p>
                </div>
              </div>
              <button onclick={openWorkspaceImportRepo} class="duo-btn duo-outline px-3 py-1.5 text-xs bg-white">
                Buka Repo
              </button>
            </div>
          {/if}

          {#if isLoggedIn}
          {@const myDisplayedStreak = streak >= 3 ? streak : 0}
          {@const mySelectedLangs = (onboardingProfile?.usedLanguages && onboardingProfile.usedLanguages.length > 0 ? onboardingProfile.usedLanguages : [activeTrackLang]).filter((l) => l && l !== 'none')}
          {@const unlockedProfileAwards = userAwards.filter((a) => a.unlocked)}
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div class="p-3.5 rounded-2xl border-2 border-gray-200 text-center bg-white">
              <p class="text-xl font-black text-orange-500 flex items-center justify-center gap-1.5">
                <svg class="w-5 h-5" viewBox="0 0 24 24" fill="currentColor"><path d="M13.5 2.2c.3 2.5-.8 4.4-2.1 5.9C9.8 9.9 9 11.4 9 13.5a3 3 0 0 0 6 0c0-1.1-.4-2.2-1.1-3.1 2.7 1.1 4.6 3.7 4.6 6.8a6.5 6.5 0 1 1-13 0c0-4.2 3.1-7.8 5.2-10.3 1.1-1.3 2.1-2.8 2.8-4.7z"/></svg>
                {myDisplayedStreak} Hari
              </p>
              <p class="text-xs font-bold text-gray-400 mt-0.5">Streak Pengguna</p>
              {#if streak > 0 && streak < 3}
                <p class="text-[10px] font-extrabold text-amber-600 mt-0.5">Konsisten {streak}/3 hari</p>
              {/if}
            </div>
            <div class="p-3.5 rounded-2xl border-2 border-gray-200 text-center bg-white">
              <p class="text-xl font-black text-[#58a700]">{completedLessons}</p>
              <p class="text-xs font-bold text-gray-400 mt-0.5">Total Pelajaran</p>
            </div>
            <div class="p-3.5 rounded-2xl border-2 border-gray-200 text-center bg-white">
              <p class="text-xl font-black text-sky-500 flex items-center justify-center gap-1.5">
                <svg class="w-5 h-5" viewBox="0 0 24 24" fill="currentColor"><path d="M6 3h12l4 6-10 12L2 9l4-6z"/></svg>
                {xp}
              </p>
              <p class="text-xs font-bold text-gray-400 mt-0.5">Diamond / EXP</p>
            </div>
            <div class="p-3.5 rounded-2xl border-2 border-gray-200 text-center bg-white">
              <p class="text-xl font-black text-amber-500 flex items-center justify-center gap-1.5">
                <svg class="w-5 h-5" viewBox="0 0 24 24" fill="currentColor"><path d="M16 7H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-6a2 2 0 0 0-2-2zm4 3v4h1a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1h-1zm-9.5-1.5L7.5 13H10l-.5 3.5 3-4.5H10l.5-3.5z"/></svg>
                {energy}
              </p>
              <p class="text-xs font-bold text-gray-400 mt-0.5">Batre Energi</p>
            </div>
          </div>

          <!-- Bahasa Pemrograman yang Dipilih -->
          <div class="p-4 rounded-2xl border-2 border-gray-200 bg-white space-y-2.5">
            <h3 class="text-sm font-black text-gray-800">Bahasa Pemrograman yang Dipilih</h3>
            <div class="flex flex-wrap gap-2">
              {#each (mySelectedLangs.length > 0 ? mySelectedLangs : [activeTrackLang]) as langId}
                {@const info = getLanguageById(langId as LanguageId)}
                <span class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-50 border border-sky-200 text-xs font-black text-[#1899d6]">
                  <TechIcon name={info.defaultFileName} sizeClass="w-4 h-4" />
                  <span>{getLanguageLabel(langId)}</span>
                  {#if langId === (onboardingProfile?.favoriteLanguage ?? activeTrackLang)}
                    <span class="px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-700 text-[9px] font-black uppercase">Favorit</span>
                  {/if}
                </span>
              {/each}
            </div>
          </div>

          <!-- Penghargaan yang Didapatkan Pengguna -->
          <div class="p-5 rounded-2xl border-2 border-gray-200 bg-white space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex items-center gap-2">
                <span class="w-8 h-8 rounded-xl bg-amber-100 text-amber-600 flex items-center justify-center shrink-0">
                  <FlatIcon name="medal" sizeClass="w-4 h-4" />
                </span>
                <h3 class="text-base font-black text-gray-800">Penghargaan</h3>
              </div>
              <div class="flex items-center gap-2">
                <span class="px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-xs font-black text-[#58a700]">
                  {unlockedProfileAwards.length} / {userAwards.length} Dicapai
                </span>
                <button
                  type="button"
                  onclick={() => switchMainTab('awards')}
                  class="text-xs font-black text-[#1cb0f6] hover:underline cursor-pointer"
                >
                  Lihat Semua →
                </button>
              </div>
            </div>

            {#if unlockedProfileAwards.length === 0}
              <div class="p-5 rounded-2xl border-2 border-dashed border-gray-200 bg-gray-50/70 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p class="text-xs font-black text-gray-700">Belum ada penghargaan yang dicapai.</p>
                  <p class="text-[11px] font-bold text-gray-400 mt-0.5">
                    Buka menu Penghargaan untuk melihat daftar target dan cara mendapatkannya.
                  </p>
                </div>
                <button
                  type="button"
                  onclick={() => switchMainTab('awards')}
                  class="duo-btn duo-blue px-4 py-2 text-xs shrink-0"
                >
                  Buka Penghargaan →
                </button>
              </div>
            {:else}
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {#each unlockedProfileAwards as award}
                  <div class="p-4 rounded-2xl border-2 border-[#58cc02] bg-[#f7ffe5] flex items-start gap-3.5">
                    <div class="w-11 h-11 rounded-xl bg-[#58cc02]/15 text-[#58a700] flex items-center justify-center shrink-0">
                      <FlatIcon name={award.icon} sizeClass="w-5 h-5" />
                    </div>
                    <div class="min-w-0 flex-1 space-y-1">
                      <div class="flex items-center justify-between gap-2">
                        <p class="text-sm font-black text-gray-800 leading-snug">{award.title}</p>
                        <span class="px-2 py-0.5 rounded-full bg-white border border-emerald-200 text-[10px] font-black text-[#58a700] shrink-0">
                          Tercapai ✓
                        </span>
                      </div>
                      <p class="text-xs font-bold text-gray-600 leading-snug">{award.summary}</p>
                    </div>
                  </div>
                {/each}
              </div>
            {/if}
          </div>

          <div class="p-4 rounded-2xl border-2 border-gray-200 bg-white space-y-3">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex items-center gap-2.5">
                <img src={momoImg} alt="Momo" class="w-8 h-8 object-contain" />
                <div>
                  <h3 class="text-sm font-black text-gray-800">Preferensi Belajar Momo</h3>
                  <p class="text-[11px] font-bold text-gray-400">Menyesuaikan default bahasa & gaya penjelasan kode</p>
                </div>
              </div>
              {#if onRetakeOnboarding}
                <button
                  type="button"
                  onclick={onRetakeOnboarding}
                  class="duo-btn duo-outline px-3 py-1.5 text-xs bg-white!"
                >
                  {onboardingProfile ? 'Ubah Preferensi' : 'Isi Kuesioner'}
                </button>
              {/if}
            </div>

            {#if onboardingProfile}
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                {#if onboardingProfile.nickname}
                  <div class="p-2.5 rounded-xl bg-gray-50 border border-gray-200 sm:col-span-2">
                    <p class="text-[10px] font-black uppercase text-gray-400">Nickname Profil</p>
                    <p class="font-black text-gray-800 mt-0.5">{onboardingProfile.nickname}</p>
                  </div>
                {/if}
                <div class="p-2.5 rounded-xl bg-gray-50 border border-gray-200">
                  <p class="text-[10px] font-black uppercase text-gray-400">Pengalaman</p>
                  <p class="font-black text-gray-700 mt-0.5">{getExperienceLabel(onboardingProfile.experienceLevel)}</p>
                </div>
                <div class="p-2.5 rounded-xl bg-gray-50 border border-gray-200">
                  <p class="text-[10px] font-black uppercase text-gray-400">Bahasa Favorit</p>
                  <p class="font-black text-[#1899d6] mt-0.5">{getLanguageLabel(onboardingProfile.favoriteLanguage)}</p>
                </div>
                <div class="p-2.5 rounded-xl bg-gray-50 border border-gray-200 sm:col-span-2">
                  <p class="text-[10px] font-black uppercase text-gray-400">Bahasa Pernah Dipakai (maks. 3)</p>
                  <p class="font-black text-gray-700 mt-0.5">
                    {onboardingProfile.usedLanguages.includes('none')
                      ? 'Baru mulai dari nol'
                      : onboardingProfile.usedLanguages.map(getLanguageLabel).join(', ')}
                  </p>
                </div>
                <div class="p-2.5 rounded-xl bg-gray-50 border border-gray-200">
                  <p class="text-[10px] font-black uppercase text-gray-400">Tujuan Utama</p>
                  <p class="font-black text-gray-700 mt-0.5">{getGoalLabel(onboardingProfile.mainGoal)}</p>
                </div>
                <div class="p-2.5 rounded-xl bg-gray-50 border border-gray-200">
                  <p class="text-[10px] font-black uppercase text-gray-400">Gaya Penjelasan</p>
                  <p class="font-black text-gray-700 mt-0.5">{getExplanationStyleLabel(onboardingProfile.explanationStyle)}</p>
                </div>
              </div>
            {:else}
              <p class="text-xs font-bold text-gray-400">
                Belum ada preferensi tersimpan. Klik tombol di kanan untuk menjawab 5 pertanyaan singkat bersama Momo.
              </p>
            {/if}
          </div>

          <!-- Kostumisasi Tema Profil (ala Discord, khusus saat sudah login) -->
          <div class="p-4 rounded-2xl border-2 border-gray-200 bg-white space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 class="text-sm font-black text-gray-800">Tema Profil (ala Discord)</h3>
                <p class="text-[11px] font-bold text-gray-400">
                  Pasang warna tema profilmu agar tampil unik di Profil & Daftar Teman!
                </p>
              </div>
              <button
                type="button"
                onclick={() => onChangeProfileTheme?.(DEFAULT_PROFILE_THEME)}
                class="duo-btn duo-outline px-3 py-1.5 text-[11px] bg-white!"
              >
                Reset Default
              </button>
            </div>

            <!-- Pilihan Preset Tema -->
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {#each PROFILE_THEME_PRESETS as preset}
                {@const isActivePreset =
                  profileTheme.presetId === preset.id &&
                  profileTheme.primaryColor.toLowerCase() === preset.primaryColor.toLowerCase() &&
                  profileTheme.accentColor.toLowerCase() === preset.accentColor.toLowerCase()}
                <button
                  type="button"
                  onclick={() =>
                    onChangeProfileTheme?.({
                      presetId: preset.id,
                      primaryColor: preset.primaryColor,
                      accentColor: preset.accentColor
                    })}
                  class="p-2.5 rounded-xl border-2 text-left transition-all cursor-pointer {isActivePreset
                    ? 'border-[#1cb0f6] bg-[#f0faff]'
                    : 'border-gray-200 bg-white hover:bg-gray-50'}"
                >
                  <div
                    class="h-6 w-full rounded-lg mb-1.5 border border-black/10"
                    style="background: linear-gradient(135deg, {preset.primaryColor}, {preset.accentColor});"
                  ></div>
                  <p class="text-[11px] font-black text-gray-800 truncate">{preset.name}</p>
                </button>
              {/each}
            </div>

            <!-- Pemilih Warna Kustom 2 Warna (Primary & Accent ala Discord) -->
            <div class="flex flex-wrap items-center gap-4 pt-2 border-t border-gray-100">
              <label class="flex items-center gap-2 text-xs font-black text-gray-700 cursor-pointer">
                <span>Warna Utama</span>
                <input
                  type="color"
                  value={profileTheme.primaryColor}
                  oninput={(e) =>
                    onChangeProfileTheme?.({
                      presetId: 'custom',
                      primaryColor: (e.currentTarget as HTMLInputElement).value,
                      accentColor: profileTheme.accentColor
                    })}
                  class="w-9 h-8 rounded-lg border-2 border-gray-200 cursor-pointer bg-white p-0.5"
                />
              </label>

              <label class="flex items-center gap-2 text-xs font-black text-gray-700 cursor-pointer">
                <span>Warna Aksen</span>
                <input
                  type="color"
                  value={profileTheme.accentColor}
                  oninput={(e) =>
                    onChangeProfileTheme?.({
                      presetId: 'custom',
                      primaryColor: profileTheme.primaryColor,
                      accentColor: (e.currentTarget as HTMLInputElement).value
                    })}
                  class="w-9 h-8 rounded-lg border-2 border-gray-200 cursor-pointer bg-white p-0.5"
                />
              </label>
            </div>
          </div>
          {:else}
          <div class="p-4 rounded-2xl border-2 border-dashed border-gray-300 bg-white/80 text-center space-y-1.5">
            <p class="text-xs font-black text-gray-700">Tema Profil Khusus Pengguna Login</p>
            <p class="text-[11px] font-bold text-gray-400">
              Login dengan Google atau GitHub di atas untuk memasang dan menyimpan tema profil ala Discord milikmu!
            </p>
          </div>
          {/if}
          </div>
        </div>
      {:else if activeTab === 'admin'}
        {#if userRole === 'admin'}
          <AdminDashboard
            {projects}
            currentUserId={appUser?.uid || (githubUser ? `gh:${githubUser.login}` : '')}
            currentUserName={primaryAccount?.name || 'Admin'}
            currentUserEmail={appUser?.email || ''}
            currentGithubLogin={githubUser?.login || ''}
            currentUserProvider={appUser?.provider === 'github' ? 'github' : appUser?.provider === 'google' ? 'google' : githubUser ? 'github' : 'google'}
            currentUserXp={xp}
            currentUserStreak={streak}
            {supportedLanguageCount}
            onQuestionsChanged={() => (customQuestionsVersion += 1)}
            onAwardsChanged={() => (awardsVersion += 1)}
          />
        {:else}
          <div class="duo-card p-8 text-center space-y-3 bg-white">
            <h2 class="text-lg font-black text-rose-600">Akses Ditolak</h2>
            <p class="text-xs font-bold text-gray-500">
              Halaman ini hanya dapat diakses oleh akun dengan role <strong>Admin</strong>.
            </p>
          </div>
        {/if}
      {/if}
    </div>
  </main>

  <!-- ================= RIGHT SIDEBAR (STATS, GITHUB CARD, DAILY QUESTS) ================= -->
  {#if activeTab !== 'workspace' && activeTab !== 'admin' && activeTab !== 'friends' && activeTab !== 'subscription' && activeTab !== 'profile' && activeTab !== 'awards' && !(activeTab === 'learn' && activePathLesson)}
  <aside class="hidden lg:flex lg:w-80 xl:w-96 shrink-0 flex-col gap-5 py-6 pr-4 xl:pr-6">
    <!-- Top Gamification Stats Row + Tombol Debug Ganti Hari -->
    <div class="space-y-2">
      <div class="flex items-center justify-end gap-4 px-2 py-1">
        {#if streak >= 3}
          <div class="flex items-center gap-1.5 font-black text-sm text-orange-500 animate-pop" title="Streak Belajar Konsisten ({streak} Hari)">
            <svg class="w-4 h-4" viewBox="0 0 24 24" fill="currentColor"><path d="M13.5 2.2c.3 2.5-.8 4.4-2.1 5.9C9.8 9.9 9 11.4 9 13.5a3 3 0 0 0 6 0c0-1.1-.4-2.2-1.1-3.1 2.7 1.1 4.6 3.7 4.6 6.8a6.5 6.5 0 1 1-13 0c0-4.2 3.1-7.8 5.2-10.3 1.1-1.3 2.1-2.8 2.8-4.7z"/></svg>
            <span>{streak}</span>
          </div>
        {/if}
        <div class="flex items-center gap-1.5 font-black text-sm text-amber-500" title="Batre Energi (Maks. 25, refill tiap ganti hari)">
          <svg class="w-4 h-4" viewBox="0 0 24 24" fill="currentColor"><path d="M16 7H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-6a2 2 0 0 0-2-2zm4 3v4h1a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1h-1zm-9.5-1.5L7.5 13H10l-.5 3.5 3-4.5H10l.5-3.5z"/></svg>
          <span>{energy}</span>
        </div>
        <div class="flex items-center gap-1.5 font-black text-sm text-sky-500" title="Total Diamond / EXP">
          <svg class="w-4 h-4" viewBox="0 0 24 24" fill="currentColor"><path d="M6 3h12l4 6-10 12L2 9l4-6z"/></svg>
          <span>{xp}</span>
        </div>
        <div class="flex items-center gap-1.5 font-black text-sm text-red-500" title="Nyawa (Maks. 5, refill tiap ganti hari)">
          <svg class="w-4 h-4" viewBox="0 0 24 24" fill="currentColor"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>
          <span>{hearts}</span>
        </div>
      </div>

      {#if onDebugAdvanceDay}
        <div class="flex flex-col items-end gap-1.5 px-2">
          <button
            type="button"
            onclick={triggerDebugNextDay}
            class="px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 border-2 border-amber-300 text-amber-800 text-[11px] font-black transition-colors cursor-pointer inline-flex items-center gap-1.5"
            title="Simulasi pergantian hari ke jam 00:00 untuk menguji refill Batre Energi & Nyawa"
          >
            <FlatIcon name="flask" sizeClass="w-3.5 h-3.5" />
            <span>Debug: Simulasi Ganti Hari (00:00)</span>
          </button>
          {#if debugResetNotice}
            <p class="text-[11px] font-bold text-[#58a700] bg-emerald-50 border border-emerald-200 rounded-lg px-2.5 py-1 text-right">
              {debugResetNotice}
            </p>
          {/if}
        </div>
      {/if}
    </div>

    <!-- Card 1: Hubungkan GitHub (menampilkan sapaan & foto dari profil singkat) -->
    <div class="duo-card p-5">
      <h3 class="font-black text-base text-gray-800 mb-3">
        {githubUser ? 'Akun GitHub Terhubung!' : primaryAccount ? `Halo, ${primaryAccount.name}!` : 'Import Repo GitHub!'}
      </h3>
      <div class="flex items-center gap-4 mb-4">
        {#if githubUser}
          <UserAvatar src={primaryAccount?.avatar ?? githubUser.avatar_url} alt={primaryAccount?.name || githubUser.login} sizeClass="w-12 h-12" borderClass="border-2 border-[#58cc02]" />
          <p class="text-xs font-bold text-gray-500 leading-relaxed">
            GitHub aktif sebagai <span class="text-gray-800 font-black">@{githubUser.login}</span>. Pilih repo Public atau Private untuk langsung dibedah!
          </p>
        {:else if appUser}
          <UserAvatar src={primaryAccount?.avatar ?? ''} alt={primaryAccount?.name || appUser.displayName} sizeClass="w-12 h-12" borderClass="border-2 border-[#1cb0f6]" />
          <p class="text-xs font-bold text-gray-500 leading-relaxed">
            Login Google aktif (<span class="text-gray-800 font-black">{primaryAccount?.name || appUser.displayName}</span>). Hubungkan GitHub untuk import repo Public & Private!
          </p>
        {:else}
          <div class="w-12 h-12 rounded-2xl bg-gray-900 text-white flex items-center justify-center shrink-0">
            <svg class="w-6 h-6" fill="currentColor" viewBox="0 0 24 24"><path fill-rule="evenodd" clip-rule="evenodd" d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"/></svg>
          </div>
          <p class="text-xs font-bold text-gray-500 leading-relaxed">
            Hubungkan akun GitHub untuk mengimpor repository Public & Private kamu langsung ke visualizer kode.
          </p>
        {/if}
      </div>
      <button onclick={openWorkspaceImportRepo} class="duo-btn duo-blue w-full py-2.5 text-xs">
        {githubUser ? 'Pilih Repo GitHub' : 'Login & Import Repo'}
      </button>
    </div>

      <!-- Card Promo Hyper Code (Tema Putih ExCode) -->
      <div class="duo-card bg-white p-4 space-y-3.5 relative overflow-hidden">
        <div class="flex items-start justify-between gap-2 relative z-10">
          <div class="space-y-1.5 min-w-0 flex-1">
            <span class="inline-block px-2.5 py-0.5 rounded-md bg-gradient-to-r from-[#2dd4bf] via-[#3b82f6] to-[#ec4899] text-white font-black italic text-[11px] tracking-wider uppercase shadow-xs">
              HYPER
            </span>
            <h3 class="text-base font-black text-gray-800 leading-tight pt-1">
              {isHyperCodeActive ? 'Hyper Code Aktif!' : 'Coba Hyper Code'}
            </h3>
            <p class="text-xs font-bold text-gray-500 leading-relaxed">
              {isHyperCodeActive
                ? 'Nikmati belajar bebas iklan, +25 Diamond mingguan, dan Family 3 teman.'
                : 'Bebas iklan, Hati & Energi tak terbatas, +25 Diamond/minggu, & Family!'}
            </p>
          </div>
          <div class="relative shrink-0 w-20 h-20 flex items-center justify-center">
            <div class="absolute inset-0 rounded-full bg-gradient-to-tr from-teal-200/60 via-sky-200/60 to-purple-200/60 blur-md"></div>
            <img src={momoHyperImg} alt="Hyper Momo" class="relative w-20 h-20 object-contain drop-shadow-sm" />
          </div>
        </div>

        <button
          type="button"
          onclick={() => switchMainTab('subscription')}
          class="w-full py-2.5 px-3 rounded-xl bg-[#4f46e5] hover:bg-[#4338ca] border-b-4 border-[#3730a3] active:border-b-0 active:translate-y-0.5 text-white font-black text-xs uppercase tracking-wider cursor-pointer transition-all"
        >
          {isHyperCodeActive ? 'KELOLA HYPER CODE' : 'MULAI SEBULAN GRATISKU'}
        </button>
      </div>

    {#if activeTab !== 'quests'}
    <!-- Card 2: Misi Harian (Tema aplikasi terang dengan tata letak Peti Misi Harian) -->
    <div class="duo-card p-5 bg-white">
      <div class="flex items-center justify-between mb-4">
        <span class="text-xs font-black tracking-wider uppercase text-gray-400">MISI HARIAN</span>
        <div class="flex items-center gap-3">
          <span class="inline-flex items-center gap-1 text-xs font-black text-gray-400">
            <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24">
              <circle cx="12" cy="12" r="9" />
              <path stroke-linecap="round" d="M12 7v5l3 2" />
            </svg>
            {getResetCountdownLabel()}
          </span>
          <button
            onclick={() => (activeTab = 'quests')}
            class="text-[11px] font-black text-[#1cb0f6] hover:underline uppercase cursor-pointer"
          >
            Semua
          </button>
        </div>
      </div>

      <div class="space-y-4">
        {#each dailyQuestsList.slice(0, 3) as quest, idx}
          {@const pct = Math.min(100, Math.round((quest.progress / quest.target) * 100))}
          {@const variant = idx === 0 ? 'blue' : idx === 1 ? 'purple' : 'red'}
          {@const readyToClaim = quest.isCompleted && !quest.isClaimed}
          <button
            type="button"
            onclick={() => {
              if (readyToClaim) {
                onClaimQuestReward(quest.id, quest.reward);
                sidebarQuestNotice = `Hadiah "${quest.title}" diklaim: ${formatRewardParts(quest.reward).join(', ')}!`;
              } else {
                activeTab = 'quests';
              }
            }}
            class="w-full text-left flex items-center justify-between gap-3 group cursor-pointer bg-transparent border-0 p-0"
          >
            <div class="flex-1 min-w-0 space-y-1.5">
              <div class="space-y-0.5">
                <p class="text-sm font-black text-gray-800 truncate group-hover:text-[#1899d6] transition-colors">
                  {quest.title}
                </p>
                <p class="text-[10px] font-extrabold text-amber-600 leading-tight truncate">
                  {formatRewardParts(quest.reward).join(' • ')}
                </p>
              </div>
              <div class="relative w-full h-5 bg-gray-200 rounded-full overflow-hidden">
                <div
                  class="h-full {quest.isCompleted
                    ? 'bg-[#58cc02]'
                    : variant === 'purple'
                      ? 'bg-[#a855f7]'
                      : variant === 'red'
                        ? 'bg-[#ff4b4b]'
                        : 'bg-[#1cb0f6]'} rounded-full transition-all"
                  style="width: {pct}%"
                ></div>
                <span class="absolute inset-0 flex items-center justify-center text-[11px] font-black {pct >= 55 ? 'text-white' : 'text-gray-600'}">
                  {quest.isClaimed ? 'Diklaim ✓' : readyToClaim ? 'Klaim!' : `${quest.progress} / ${quest.target}`}
                </span>
              </div>
            </div>
            <QuestChestIcon
              {variant}
              isOpen={quest.isClaimed}
              isReady={readyToClaim}
              sizeClass="w-12 h-11"
            />
          </button>
        {/each}
      </div>

      {#if sidebarQuestNotice}
        <p class="mt-3 text-[11px] font-black text-[#468700] bg-[#d7ffb8] border border-[#58cc02] rounded-xl px-2.5 py-1.5">
          {sidebarQuestNotice}
        </p>
      {/if}

      <button
        type="button"
        onclick={() => (activeTab = 'quests')}
        class="duo-btn duo-outline w-full py-2 text-xs mt-4 bg-white!"
      >
        {claimableQuestsCount > 0 ? `Klaim ${claimableQuestsCount} Hadiah Misi!` : 'Buka Menu Misi Harian'}
      </button>
    </div>
    {/if}
  </aside>
  {/if}

  {#if activeTab !== 'subscription'}
  <!-- ================= MOBILE "LAINNYA" BOTTOM SHEET ================= -->
  {#if mobileMenuOpen}
    <div
      role="presentation"
      onclick={() => (mobileMenuOpen = false)}
      class="md:hidden fixed inset-0 z-30 bg-black/35 backdrop-blur-[1px]"
    ></div>
    <div class="md:hidden fixed inset-x-0 bottom-[64px] z-30 bg-white border-t-2 border-gray-200 rounded-t-3xl shadow-2xl p-4 space-y-3 animate-pop max-h-[75vh] overflow-y-auto">
      <div class="flex items-center justify-between gap-2">
        <button
          type="button"
          onclick={() => {
            if (primaryAccount) switchMainTab('profile');
            else {
              mobileMenuOpen = false;
              openWorkspaceImportRepo();
            }
          }}
          class="flex-1 min-w-0 flex items-center gap-3 p-2.5 rounded-2xl bg-gray-50 border-2 border-gray-200 text-left cursor-pointer"
        >
          {#if primaryAccount}
            <UserAvatar
              src={primaryAccount.avatar}
              alt={primaryAccount.name}
              sizeClass="w-9 h-9"
              borderClass="border border-sky-300"
            />
            <div class="min-w-0">
              <p class="text-xs font-black text-gray-800 truncate">{primaryAccount.name}</p>
              <p class="text-[10px] font-bold text-gray-500 truncate">{primaryAccount.subLabel}</p>
            </div>
          {:else}
            <UserAvatar alt="ExCode" sizeClass="w-9 h-9" borderClass="border border-amber-200" />
            <div class="min-w-0">
              <p class="text-xs font-black text-gray-700 truncate">Mode Tamu</p>
              <p class="text-[10px] font-bold text-gray-400">Ketuk untuk hubungkan akun</p>
            </div>
          {/if}
        </button>
        <button
          type="button"
          onclick={() => (mobileMenuOpen = false)}
          aria-label="Tutup menu"
          class="w-9 h-9 rounded-xl border-2 border-gray-200 text-gray-500 font-black text-sm flex items-center justify-center shrink-0 cursor-pointer"
        >
          ✕
        </button>
      </div>

      <div class="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onclick={() => switchMainTab('profile')}
          class="flex items-center gap-2.5 p-3 rounded-2xl border-2 text-left cursor-pointer transition-colors {activeTab === 'profile'
            ? 'bg-[#ddf4ff] border-[#84d8ff] text-[#1899d6]'
            : 'bg-white border-gray-200 text-gray-700 hover:bg-gray-50'}"
        >
          <img src={iconProfile} alt="" class="w-7 h-7 object-contain shrink-0" />
          <span class="text-xs font-black uppercase tracking-wide">Profil</span>
        </button>

        {#if isLoggedIn}
          <button
            type="button"
            onclick={() => switchMainTab('leaderboard')}
            class="flex items-center gap-2.5 p-3 rounded-2xl border-2 text-left cursor-pointer transition-colors {activeTab === 'leaderboard'
              ? 'bg-[#ddf4ff] border-[#84d8ff] text-[#1899d6]'
              : 'bg-white border-gray-200 text-gray-700 hover:bg-gray-50'}"
          >
            <img src={iconMedal} alt="" class="w-7 h-7 object-contain shrink-0" />
            <span class="text-xs font-black uppercase tracking-wide">Papan Skor</span>
          </button>
        {/if}

        <button
          type="button"
          onclick={() => switchMainTab('awards')}
          class="flex items-center justify-between gap-2 p-3 rounded-2xl border-2 text-left cursor-pointer transition-colors {activeTab === 'awards'
            ? 'bg-[#ddf4ff] border-[#84d8ff] text-[#1899d6]'
            : 'bg-white border-gray-200 text-gray-700 hover:bg-gray-50'}"
        >
          <span class="flex items-center gap-2 min-w-0">
            <img src={iconAwards} alt="" class="w-7 h-7 object-contain shrink-0" />
            <span class="text-xs font-black uppercase tracking-wide truncate">Award</span>
          </span>
          <span class="px-1.5 py-0.5 rounded-full bg-gray-100 text-gray-600 text-[10px] font-black shrink-0">
            {userAwards.filter((a) => a.unlocked).length}/{userAwards.length}
          </span>
        </button>

        <button
          type="button"
          onclick={() => switchMainTab('subscription')}
          class="flex items-center justify-between gap-2 p-3 rounded-2xl border-2 text-left cursor-pointer transition-colors {isHyperCodeActive
            ? 'bg-amber-50/60 border-amber-200 text-amber-700'
            : 'bg-white border-gray-200 text-gray-700 hover:bg-gray-50'}"
        >
          <span class="flex items-center gap-2 min-w-0">
            <img src={iconHypercode} alt="" class="w-7 h-7 object-contain shrink-0" />
            <span class="text-xs font-black uppercase tracking-wide truncate">Hyper</span>
          </span>
          {#if isHyperCodeActive}
            <span class="px-1.5 py-0.5 rounded-full bg-amber-400 text-white text-[9px] font-black shrink-0">
              {isHyperOwnActive ? 'AKTIF' : isHyperFamilyMember ? 'FAM' : 'AKTIF'}
            </span>
          {/if}
        </button>

        {#if userRole === 'admin'}
          <button
            type="button"
            onclick={() => switchMainTab('admin')}
            class="col-span-2 flex items-center gap-2.5 p-3 rounded-2xl border-2 text-left cursor-pointer transition-colors {activeTab === 'admin'
              ? 'bg-[#ddf4ff] border-[#84d8ff] text-[#1899d6]'
              : 'bg-purple-50/50 border-purple-200 text-purple-800 hover:bg-purple-50'}"
          >
            <img src={iconAdmin} alt="" class="w-7 h-7 object-contain shrink-0" />
            <div>
              <p class="text-xs font-black uppercase tracking-wide">Panel Admin</p>
              <p class="text-[10px] font-bold text-purple-600">Kelola pengguna, soal, reward & AI</p>
            </div>
          </button>
        {/if}
      </div>
    </div>
  {/if}

  <!-- ================= MOBILE BOTTOM NAVIGATION (5 TABS CLEAN) ================= -->
  <nav class="flex md:hidden fixed bottom-0 inset-x-0 bg-white border-t-2 border-gray-200 px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] justify-around items-center gap-1 z-40">
    <button
      type="button"
      onclick={() => switchMainTab('learn')}
      class="flex-1 min-w-0 flex flex-col items-center gap-0.5 py-1 rounded-xl text-[10px] font-black transition-colors cursor-pointer {activeTab === 'learn' && !mobileMenuOpen ? 'bg-[#ddf4ff] text-[#1899d6]' : 'text-gray-400'}"
    >
      <img src={iconBook} alt="" class="w-6 h-6 object-contain" />
      <span class="truncate">Belajar</span>
    </button>
    <button
      type="button"
      onclick={() => switchMainTab('workspace', false)}
      class="flex-1 min-w-0 flex flex-col items-center gap-0.5 py-1 rounded-xl text-[10px] font-black transition-colors cursor-pointer {activeTab === 'workspace' && !mobileMenuOpen ? 'bg-[#ddf4ff] text-[#1899d6]' : 'text-gray-400'}"
    >
      <img src={iconChecklist} alt="" class="w-6 h-6 object-contain" />
      <span class="truncate">Bedah</span>
    </button>
    <button
      type="button"
      onclick={() => switchMainTab('quests')}
      class="relative flex-1 min-w-0 flex flex-col items-center gap-0.5 py-1 rounded-xl text-[10px] font-black transition-colors cursor-pointer {activeTab === 'quests' && !mobileMenuOpen ? 'bg-[#ddf4ff] text-[#1899d6]' : 'text-gray-400'}"
    >
      <img src={iconMountain} alt="" class="w-6 h-6 object-contain" />
      <span class="truncate">Misi</span>
      {#if claimableQuestsCount > 0}
        <span class="absolute top-0.5 right-2 px-1.5 rounded-full bg-[#58cc02] text-white text-[9px] font-black leading-tight">
          {claimableQuestsCount}
        </span>
      {/if}
    </button>
    <button
      type="button"
      onclick={() => switchMainTab('friends')}
      class="relative flex-1 min-w-0 flex flex-col items-center gap-0.5 py-1 rounded-xl text-[10px] font-black transition-colors cursor-pointer {activeTab === 'friends' && !mobileMenuOpen ? 'bg-[#ddf4ff] text-[#1899d6]' : 'text-gray-400'}"
    >
      <img src={iconFriends} alt="" class="w-6 h-6 object-contain" />
      <span class="truncate">Teman</span>
      {#if unreadFriendMessages > 0}
        <span class="absolute top-0.5 right-2 px-1.5 rounded-full bg-rose-500 text-white text-[9px] font-black leading-tight">
          {unreadFriendMessages}
        </span>
      {:else if incomingFriendRequests.length > 0}
        <span class="absolute top-1 right-3 w-2.5 h-2.5 rounded-full bg-rose-500 border border-white"></span>
      {/if}
    </button>
    <button
      type="button"
      onclick={() => (mobileMenuOpen = !mobileMenuOpen)}
      class="relative flex-1 min-w-0 flex flex-col items-center gap-0.5 py-1 rounded-xl text-[10px] font-black transition-colors cursor-pointer {mobileMenuOpen || isSecondaryMobileTab ? 'bg-[#ddf4ff] text-[#1899d6]' : 'text-gray-400'}"
    >
      <svg class="w-6 h-6" viewBox="0 0 24 24" fill="currentColor">
        <rect x="3" y="3" width="8" height="8" rx="2.5" />
        <rect x="13" y="3" width="8" height="8" rx="2.5" />
        <rect x="3" y="13" width="8" height="8" rx="2.5" />
        <rect x="13" y="13" width="8" height="8" rx="2.5" />
      </svg>
      <span class="truncate">Lainnya</span>
      {#if isHyperCodeActive}
        <span class="absolute top-1 right-3 w-2 h-2 rounded-full bg-amber-400 border border-white"></span>
      {/if}
    </button>
  </nav>
  {/if}

  <!-- ================= POP-UP NOTIFIKASI PERMINTAAN PERTEMANAN ALA ML (POJOK KANAN BAWAH) ================= -->
  {#if popupFriendRequest}
    {@const req = popupFriendRequest}
    {@const reqTheme = buildDiscordThemeStyles(req.user.profileTheme)}
    <div
      role="status"
      aria-live="polite"
      style="background: {reqTheme.cardSurfaceBg}; border-color: {reqTheme.cardBorderColor};"
      class="fixed bottom-20 md:bottom-5 right-4 z-50 w-[335px] max-w-[calc(100vw-2rem)] rounded-2xl border-2 border-b-4 shadow-xl overflow-hidden animate-pop"
    >
      <div class="h-1.5 w-full" style="background: {reqTheme.bannerGradient};"></div>
      <div class="p-3.5 space-y-3">
        <div class="flex items-center justify-between gap-2">
          <span class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-amber-100 text-amber-700 text-[10px] font-black uppercase tracking-wider">
            <span class="w-2 h-2 rounded-full bg-amber-500 animate-ping"></span>
            Permintaan Pertemanan
          </span>
          <button
            type="button"
            onclick={() => (popupFriendRequest = null)}
            aria-label="Tutup notifikasi"
            class="w-6 h-6 rounded-full hover:bg-gray-200/70 text-gray-500 font-black text-xs flex items-center justify-center cursor-pointer"
          >
            ✕
          </button>
        </div>

        <div class="flex items-center gap-3">
          <div class="relative shrink-0">
            <UserAvatar
              src={req.user.avatarUrl}
              alt={req.user.displayName}
              sizeClass="w-11 h-11"
              borderClass="border-2 border-white shadow-2xs"
            />
            <span
              class="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full border-2 border-white {req.user.status === 'online'
                ? 'bg-[#58cc02]'
                : 'bg-gray-400'}"
            ></span>
          </div>
          <div class="min-w-0 flex-1">
            <p class="text-sm font-black text-gray-800 truncate">{req.user.displayName}</p>
            <p class="text-[11px] font-bold text-gray-500 truncate">
              @{req.user.username} ingin berteman ({req.user.stats.xp} EXP)
            </p>
          </div>
        </div>

        <div class="flex items-center gap-2">
          <button
            type="button"
            onclick={() => void handleRespondFriendRequest(req.pairId, 'accept')}
            class="duo-btn duo-green flex-1 py-2 text-[11px]"
          >
            Terima ✓
          </button>
          <button
            type="button"
            onclick={() => void handleRespondFriendRequest(req.pairId, 'reject')}
            class="duo-btn duo-outline px-3 py-2 text-[11px] bg-white!"
          >
            Tolak
          </button>
          <button
            type="button"
            onclick={() => {
              popupFriendRequest = null;
              activeTab = 'friends';
              openFriendRequestsSignal += 1;
            }}
            class="duo-btn duo-blue px-3 py-2 text-[11px]"
          >
            Cek
          </button>
        </div>
      </div>
    </div>
  {/if}

  <!-- ================= POP-UP KONFIRMASI GANTI FOTO PROFIL ================= -->
  {#if pendingAvatarChange}
    {@const previewSrc =
      pendingAvatarChange.mode === 'upload'
        ? pendingAvatarChange.avatarUrl
        : appUser?.photoURL || githubUser?.avatar_url || ''}
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-avatar-title"
      class="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4"
    >
      <div class="duo-card max-w-sm w-full p-5 bg-white space-y-4 animate-pop">
        <div class="flex items-start justify-between gap-3">
          <div class="flex items-center gap-2.5">
            <span class="w-9 h-9 rounded-xl bg-sky-100 text-[#1899d6] flex items-center justify-center shrink-0">
              <FlatIcon name="camera" sizeClass="w-4 h-4" />
            </span>
            <div>
              <h3 id="confirm-avatar-title" class="text-sm font-black text-gray-800">
                Konfirmasi Ganti Foto Profil
              </h3>
              <p class="text-[11px] font-bold text-gray-400 truncate max-w-[210px]">
                {pendingAvatarChange.label}
              </p>
            </div>
          </div>
          <button
            type="button"
            onclick={() => (pendingAvatarChange = null)}
            aria-label="Tutup konfirmasi ganti foto"
            class="w-7 h-7 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-500 font-black text-xs flex items-center justify-center cursor-pointer"
          >
            ✕
          </button>
        </div>

        <div class="p-4 rounded-2xl bg-sky-50/70 border-2 border-sky-100 flex flex-col items-center gap-2.5 text-center">
          <UserAvatar
            src={previewSrc}
            alt="Preview foto profil baru"
            sizeClass="w-20 h-20"
            borderClass="border-4 border-white shadow-sm"
          />
          <p class="text-xs font-bold text-gray-600 leading-relaxed">
            {pendingAvatarChange.mode === 'upload'
              ? 'Yakin ingin mengganti foto profil kamu dengan gambar ini?'
              : 'Yakin ingin mengembalikan foto profil ke gambar default?'}
          </p>
        </div>

        <div class="flex items-center justify-end gap-2 pt-0.5">
          <button
            type="button"
            onclick={() => (pendingAvatarChange = null)}
            class="duo-btn duo-outline px-4 py-2 text-xs bg-white!"
          >
            Batal
          </button>
          <button
            type="button"
            onclick={confirmPendingAvatarChange}
            class="duo-btn duo-green px-4 py-2 text-xs"
          >
            Ya, Ganti Foto
          </button>
        </div>
      </div>
    </div>
  {/if}

  <!-- ================= POP-UP UBAH NICKNAME (1 MINGGU SEKALI) ================= -->
  {#if showEditNicknameModal}
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-nickname-title"
      class="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4"
    >
      <div class="duo-card max-w-sm w-full p-5 bg-white space-y-4 animate-pop">
        <div class="flex items-start justify-between gap-3">
          <div class="flex items-center gap-2.5">
            <span class="w-9 h-9 rounded-xl bg-sky-100 text-[#1899d6] flex items-center justify-center shrink-0">
              <FlatIcon name="user" sizeClass="w-4 h-4" />
            </span>
            <div>
              <h3 id="edit-nickname-title" class="text-sm font-black text-gray-800">
                Ubah Nickname
              </h3>
              <p class="text-[11px] font-bold text-gray-400">
                Saat ini: {currentProfileNickname}
              </p>
            </div>
          </div>
          <button
            type="button"
            onclick={() => (showEditNicknameModal = false)}
            aria-label="Tutup ubah nickname"
            class="w-7 h-7 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-500 font-black text-xs flex items-center justify-center cursor-pointer"
          >
            ✕
          </button>
        </div>

        <div class="p-3 rounded-xl bg-amber-50 border border-amber-200 text-[11px] font-bold text-amber-800 leading-relaxed">
          {#if nicknameCooldown.canChange}
            Nickname hanya dapat diubah <strong>1 minggu sekali</strong> (setiap 7 hari).
          {:else}
            Kamu sudah mengubah nickname minggu ini. Dapat diubah lagi dalam <strong>{nicknameCooldown.remainingLabel}</strong>.
          {/if}
        </div>

        <div class="space-y-1.5">
          <label for="profile-nickname-input" class="block text-xs font-black text-gray-700">
            Nickname Baru
          </label>
          <input
            id="profile-nickname-input"
            type="text"
            bind:value={nicknameInput}
            disabled={!nicknameCooldown.canChange}
            maxlength="24"
            placeholder="contoh: Rafi Pratama"
            class="w-full px-3.5 py-2.5 rounded-xl border-2 border-gray-200 bg-gray-50 text-sm font-bold text-gray-800 focus:outline-none focus:border-[#1cb0f6] focus:bg-white disabled:opacity-60"
          />
          <p class="text-[11px] font-bold text-gray-400">
            Panjang 3–24 karakter.
          </p>
          {#if nicknameError}
            <p class="text-xs font-bold text-rose-500">{nicknameError}</p>
          {/if}
        </div>

        <div class="flex items-center justify-end gap-2 pt-0.5">
          <button
            type="button"
            onclick={() => (showEditNicknameModal = false)}
            class="duo-btn duo-outline px-4 py-2 text-xs bg-white!"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={!nicknameCooldown.canChange}
            onclick={handleSaveNicknameChange}
            class="duo-btn duo-blue px-4 py-2 text-xs"
          >
            Simpan Nickname
          </button>
        </div>
      </div>
    </div>
  {/if}

  <!-- ================= POP-UP SELAMAT DATANG AKUN BARU (25 BATRE + 5 NYAWA) ================= -->
  {#if showNewAccountWelcomePopup}
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-account-welcome-title"
      class="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4"
    >
      <div class="duo-card max-w-sm w-full p-6 bg-white text-center space-y-5 animate-pop">
        <div class="w-20 h-20 mx-auto rounded-3xl bg-[#f0faff] border-2 border-sky-200 border-b-4 flex items-center justify-center p-2">
          <img src={momoImg} alt="Momo" class="w-full h-full object-contain" />
        </div>

        <div class="space-y-1.5">
          <h3 id="new-account-welcome-title" class="text-xl font-black text-gray-800">
            Selamat Datang di ExCode!
          </h3>
          <p class="text-xs sm:text-sm font-bold text-gray-500 leading-relaxed">
            Hai {primaryAccount ? primaryAccount.name : 'Pembelajar'}! Kamu mendapatkan bekal awal untuk memulai petualangan belajarmu. Gunakan dengan bijak ya!
          </p>
        </div>

        <!-- Kedua item: hanya icon dan angka tanpa teks tambahan -->
        <div class="grid grid-cols-2 gap-3">
          <div
            class="p-4 rounded-2xl border-2 border-amber-200 bg-amber-50/80 flex items-center justify-center gap-2.5"
            title="25 Batre Energi"
          >
            <div class="w-10 h-10 rounded-xl bg-amber-100 text-amber-600 flex items-center justify-center shrink-0">
              <svg class="w-6 h-6" viewBox="0 0 24 24" fill="currentColor">
                <path d="M16 7H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-6a2 2 0 0 0-2-2zm4 3v4h1a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1h-1zm-9.5-1.5L7.5 13H10l-.5 3.5 3-4.5H10l.5-3.5z" />
              </svg>
            </div>
            <span class="text-2xl font-black text-amber-600 tabular-nums leading-none">25</span>
          </div>

          <div
            class="p-4 rounded-2xl border-2 border-rose-200 bg-rose-50/80 flex items-center justify-center gap-2.5"
            title="5 Nyawa"
          >
            <div class="w-10 h-10 rounded-xl bg-rose-100 text-rose-500 flex items-center justify-center shrink-0">
              <svg class="w-6 h-6" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
              </svg>
            </div>
            <span class="text-2xl font-black text-rose-600 tabular-nums leading-none">5</span>
          </div>
        </div>

        <button
          type="button"
          onclick={() => {
            sound.playSuccess();
            onDismissNewAccountWelcomePopup?.();
          }}
          class="duo-btn duo-green w-full py-3 text-sm"
        >
          Mulai Belajar!
        </button>
      </div>
    </div>
  {/if}

  {#if activeAdminReward}
    <div class="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4">
      <div class="duo-card max-w-sm w-full p-6 bg-white text-center space-y-4">
        <div class="w-16 h-16 mx-auto rounded-2xl bg-amber-100 border-2 border-amber-300 flex items-center justify-center text-3xl">
          🎁
        </div>
        <div class="space-y-1">
          <p class="text-[11px] font-black uppercase tracking-wider text-amber-600">
            Hadiah Acak dari Admin
          </p>
          <h3 class="text-lg font-black text-gray-800">{activeAdminReward.title}</h3>
          {#if activeAdminReward.description}
            <p class="text-xs font-bold text-gray-500">{activeAdminReward.description}</p>
          {/if}
        </div>
        <div class="py-2.5 px-4 rounded-2xl bg-emerald-50 border-2 border-emerald-200 text-sm font-black text-[#58a700]">
          +{activeAdminReward.amount}{' '}
          {activeAdminReward.reward_type === 'xp'
            ? 'Diamond / EXP'
            : activeAdminReward.reward_type === 'energy'
              ? 'Batre Energi'
              : activeAdminReward.reward_type === 'hearts'
                ? 'Nyawa'
                : 'Streak Hari'}
        </div>
        <button
          type="button"
          onclick={() => void handleClaimActiveAdminReward()}
          class="duo-btn duo-green w-full py-3 text-sm"
        >
          Klaim Hadiah!
        </button>
      </div>
    </div>
  {/if}
</div>
