<script lang="ts">
  import { onMount, untrack } from 'svelte';
  import UserAvatar from './UserAvatar.svelte';
  import TechIcon from './TechIcon.svelte';
  import FlatIcon from './FlatIcon.svelte';
  import { getLanguageById, type LanguageId } from '../languages';
  import { computeUserAchievements } from '../achievements';
  import { getLanguageLabel } from '../onboarding';
  import { sound } from '../audio';
  import {
    buildDiscordThemeStyles,
    DEFAULT_PROFILE_THEME,
    getThemePresetName,
    type ProfileThemeConfig
  } from '../profileThemes';
  import {
    countLocalUnreadForUser,
    createClientPrivateMessage,
    deriveDefaultUsername,
    fetchMessagesFromBackend,
    formatLastSeen,
    formatMessageTime,
    getCachedRegisteredUsers,
    loadLocalMessagesForPair,
    loadUserProfileMeta,
    markLocalThreadRead,
    purgeLegacyDummyFriends,
    registerAndHeartbeatUser,
    sanitizeUsername,
    saveLocalMessageForPair,
    saveUserProfileMeta,
    searchRegisteredUsers,
    sendRealFriendRequest,
    sendRealPrivateMessage,
    subscribeMessagesRealtime,
    type FriendProfile,
    type FriendRequestItem,
    type PrivateMessage
  } from '../friends';
  import { makeFriendshipPairId } from '../firebase';

  interface Props {
    accountScope: string;
    isLoggedIn: boolean;
    isFirebaseAuth: boolean;
    currentUserName: string;
    currentUserEmail?: string;
    currentGithubLogin?: string;
    currentUserAvatar?: string;
    myProfileTheme?: ProfileThemeConfig;
    myXp: number;
    myStreak: number;
    myEnergy: number;
    myHearts: number;
    myCompletedLessons: number;
    myCorrectQuizzes: number;
    myFavoriteLang: LanguageId;
    friends?: FriendProfile[];
    incomingRequests?: FriendRequestItem[];
    outgoingRequests?: FriendRequestItem[];
    cloudRuleWarning?: boolean;
    openRequestsSignal?: number;
    incomingMessageSignal?: number;
    onRefreshFriendships?: (forceCloud?: boolean) => Promise<void>;
    onCheckFriendRequests?: (forceCloud?: boolean) => Promise<unknown>;
    onRespondFriendRequest?: (pairId: string, action: 'accept' | 'reject' | 'remove') => Promise<void>;
    onLoginGoogle?: () => void;
    onLoginGithub?: () => void;
    onUnreadCountChange?: (count: number) => void;
  }

  let {
    accountScope,
    isLoggedIn,
    isFirebaseAuth,
    currentUserName,
    currentUserEmail = '',
    currentGithubLogin = '',
    currentUserAvatar = '',
    myProfileTheme = DEFAULT_PROFILE_THEME,
    myXp,
    myStreak,
    myEnergy,
    myHearts,
    myCompletedLessons,
    myCorrectQuizzes,
    myFavoriteLang,
    friends = [],
    incomingRequests = [],
    outgoingRequests = [],
    cloudRuleWarning = false,
    openRequestsSignal = 0,
    incomingMessageSignal = 0,
    onRefreshFriendships,
    onCheckFriendRequests,
    onRespondFriendRequest,
    onLoginGoogle,
    onLoginGithub,
    onUnreadCountChange
  }: Props = $props();

  let messagesByPeer = $state<Record<string, PrivateMessage[]>>({});

  let selectedFriendId = $state<string>('');
  let detailTab = $state<'chat' | 'stats'>('chat');
  let statusFilter = $state<'all' | 'online' | 'offline'>('all');
  let searchQuery = $state('');

  // Tambah Teman (cari sesama user terdaftar)
  let showAddFriend = $state(false);
  let directorySearch = $state('');
  let directoryResults = $state<FriendProfile[]>([]);
  let isSearchingUsers = $state(false);
  let addFriendFeedback = $state('');
  let sentPendingIds = $state<string[]>([]);

  // Modal Cek Request Pertemanan
  let showRequestsModal = $state(false);
  let isCheckingRequests = $state(false);
  let lastCheckedLabel = $state('');

  // Pengaturan handle & bio sendiri
  let showHandleEditor = $state(false);
  let myUsername = $state('');
  let myBio = $state('');
  let handleSavedNotice = $state('');

  let draftMessage = $state('');
  let chatScrollEl = $state<HTMLDivElement | null>(null);
  let detailPaneEl = $state<HTMLDivElement | null>(null);
  let miniProfileFriend = $state<FriendProfile | null>(null);
  let viewingProfileFriend = $state<FriendProfile | null>(null);
  const activeViewingProfile = $derived(
    viewingProfileFriend
      ? (friends.find((f) => f.id === viewingProfileFriend!.id) ?? viewingProfileFriend)
      : null
  );

  // Muat meta profil (username/bio) per scope & bersihkan sisa data dummy lama
  let lastScope = '';
  $effect(() => {
    const scope = accountScope;
    if (scope !== lastScope) {
      lastScope = scope;
      purgeLegacyDummyFriends(scope);
      const meta = loadUserProfileMeta(scope);
      myUsername =
        meta.username ||
        deriveDefaultUsername(currentUserName, currentUserEmail, currentGithubLogin, scope);
      myBio = meta.bio || 'Aktif belajar & bedah kode di ExCode.';
      messagesByPeer = {};
      selectedFriendId = '';
      directoryResults = [];
      addFriendFeedback = '';
      sentPendingIds = [];
      showRequestsModal = false;
      viewingProfileFriend = null;
    }
  });

  $effect(() => {
    if (!selectedFriendId && friends.length > 0) {
      selectedFriendId = friends[0].id;
    }
  });

  let lastOpenSignal = 0;
  $effect(() => {
    if (openRequestsSignal > lastOpenSignal) {
      lastOpenSignal = openRequestsSignal;
      void openRequestsChecker();
    }
  });

  function buildMyStats() {
    return {
      xp: myXp,
      streak: myStreak,
      energy: myEnergy,
      hearts: myHearts,
      completedLessons: myCompletedLessons,
      correctQuizzes: myCorrectQuizzes,
      accuracyPercent: myCorrectQuizzes > 0 ? Math.min(99, 75 + myCorrectQuizzes) : 85,
      favoriteLanguage: myFavoriteLang,
      rankTitle: myXp >= 400 ? 'Arsitek Kode' : myXp >= 200 ? 'Analis Alur' : 'Perintis Kode'
    };
  }

  async function syncPresenceAndDirectory(forceCloud = false) {
    if (!isLoggedIn || accountScope === 'guest') return;
    if (onRefreshFriendships) {
      await onRefreshFriendships(forceCloud);
      return;
    }
    await registerAndHeartbeatUser({
      userId: accountScope,
      username: myUsername || deriveDefaultUsername(currentUserName, currentUserEmail, currentGithubLogin, accountScope),
      displayName: currentUserName,
      email: currentUserEmail,
      avatarUrl: currentUserAvatar,
      githubLogin: currentGithubLogin,
      selectedLanguages: [myFavoriteLang],
      bio: myBio,
      profileTheme: myProfileTheme,
      stats: buildMyStats(),
      isFirebaseAuth
    });
  }

  function buildMyProfile(): FriendProfile {
    return {
      id: accountScope,
      username: myUsername || deriveDefaultUsername(currentUserName, currentUserEmail, currentGithubLogin, accountScope),
      displayName: currentUserName,
      email: currentUserEmail,
      avatarUrl: currentUserAvatar,
      githubLogin: currentGithubLogin,
      selectedLanguages: [myFavoriteLang],
      status: 'online',
      lastActiveAt: Date.now(),
      bio: myBio,
      badges: [],
      profileTheme: myProfileTheme,
      stats: buildMyStats()
    };
  }

  async function openRequestsChecker(forceCloud = false) {
    showRequestsModal = true;
    isCheckingRequests = true;
    try {
      if (onCheckFriendRequests) {
        await onCheckFriendRequests(forceCloud);
      } else {
        await syncPresenceAndDirectory(forceCloud);
      }
      const now = new Date();
      lastCheckedLabel = `Terakhir dicek ${now.toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
      })}`;
    } finally {
      isCheckingRequests = false;
    }
  }

  onMount(() => {
    void syncPresenceAndDirectory(false);
  });

  const unreadByPeer = $derived.by(() => {
    if (!isLoggedIn || accountScope === 'guest') return {};
    const localCounts = countLocalUnreadForUser(
      accountScope,
      friends.map((f) => f.id)
    );
    for (const [peerId, msgs] of Object.entries(messagesByPeer)) {
      localCounts[peerId] = msgs.filter((m) => m.senderId === peerId && !m.read).length;
    }
    return localCounts;
  });

  const totalUnread = $derived(
    Object.values(unreadByPeer).reduce((acc, n) => acc + n, 0) + incomingRequests.length
  );

  let lastReportedUnread = -1;
  $effect(() => {
    if (totalUnread !== lastReportedUnread) {
      lastReportedUnread = totalUnread;
      onUnreadCountChange?.(totalUnread);
    }
  });

  const onlineCount = $derived(friends.filter((f) => f.status === 'online').length);
  const offlineCount = $derived(friends.filter((f) => f.status === 'offline').length);

  const filteredFriends = $derived.by(() => {
    const q = searchQuery.trim().toLowerCase();
    return friends
      .filter((f) => {
        if (statusFilter !== 'all' && f.status !== statusFilter) return false;
        if (!q) return true;
        return (
          f.displayName.toLowerCase().includes(q) ||
          f.username.toLowerCase().includes(q) ||
          f.stats.favoriteLanguage.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (a.status !== b.status) return a.status === 'online' ? -1 : 1;
        return b.stats.xp - a.stats.xp;
      });
  });

  const selectedFriend = $derived(
    friends.find((f) => f.id === selectedFriendId) ?? filteredFriends[0] ?? null
  );

  const activeThread = $derived(
    selectedFriend ? (messagesByPeer[selectedFriend.id] ?? loadLocalMessagesForPair(accountScope, selectedFriend.id)) : []
  );

  const xpDiff = $derived(selectedFriend ? myXp - selectedFriend.stats.xp : 0);

  function threadsEqual(a: PrivateMessage[], b: PrivateMessage[]): boolean {
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) {
      if (a[i].id !== b[i].id || a[i].read !== b[i].read) return false;
    }
    return true;
  }

  function mergeMessagesIntoPeer(peerId: string, incoming: PrivateMessage[], markIncomingRead: boolean): boolean {
    if (!peerId || incoming.length === 0) return false;
    const existing = untrack(() => messagesByPeer[peerId] ?? []);
    const byId = new Map(existing.map((m) => [m.id, m]));
    for (const cm of incoming) {
      const prev = byId.get(cm.id);
      const nextRead = Boolean(cm.read || prev?.read || (markIncomingRead && cm.senderId === peerId));
      byId.set(cm.id, { ...cm, read: nextRead });
    }
    const merged = Array.from(byId.values()).sort((a, b) => a.createdAt - b.createdAt);
    if (threadsEqual(existing, merged)) return false;
    const grew = merged.length > existing.length;
    messagesByPeer = {
      ...untrack(() => messagesByPeer),
      [peerId]: merged
    };
    return grew;
  }

  // Real-time chat subscription untuk teman terpilih (hanya bergantung pada peerId, status login & signal pesan)
  $effect(() => {
    const peerId = selectedFriend?.id ?? '';
    const scope = accountScope;
    const _signal = incomingMessageSignal;
    if (!isLoggedIn || !peerId || scope === 'guest') return;

    let cancelled = false;
    const initialLocal = loadLocalMessagesForPair(scope, peerId);
    if (initialLocal.length > 0) {
      const grew = mergeMessagesIntoPeer(peerId, initialLocal, untrack(() => detailTab === 'chat'));
      if (grew && untrack(() => detailTab === 'chat')) scrollChatToBottom();
    }

    const unsub = subscribeMessagesRealtime(scope, peerId, isFirebaseAuth, (cloudMsgs) => {
      if (cancelled) return;
      const isChat = untrack(() => detailTab === 'chat');
      const grew = mergeMessagesIntoPeer(peerId, cloudMsgs, isChat);
      if (grew && isChat) scrollChatToBottom();
    });

    void fetchMessagesFromBackend(scope, peerId).then((srvMsgs) => {
      if (cancelled || !srvMsgs || srvMsgs.length === 0) return;
      const isChat = untrack(() => detailTab === 'chat');
      const grew = mergeMessagesIntoPeer(peerId, srvMsgs, isChat);
      if (grew && isChat) scrollChatToBottom();
    });

    return () => {
      cancelled = true;
      unsub();
    };
  });

  function markThreadRead(peerId: string) {
    markLocalThreadRead(accountScope, peerId);
    const list = untrack(() => messagesByPeer[peerId]);
    if (!list || !list.some((m) => m.senderId === peerId && !m.read)) return;
    messagesByPeer = {
      ...untrack(() => messagesByPeer),
      [peerId]: list.map((m) => (m.senderId === peerId ? { ...m, read: true } : m))
    };
  }

  $effect(() => {
    const peerId = selectedFriend?.id ?? '';
    const isChat = detailTab === 'chat';
    if (!peerId || !isChat) return;
    // Pantau panjang thread saja, bukan mutasi object messagesByPeer secara langsung
    const msgCount = messagesByPeer[peerId]?.length ?? 0;
    if (msgCount >= 0) {
      markThreadRead(peerId);
    }
  });

  function scrollChatToBottom() {
    queueMicrotask(() => {
      if (chatScrollEl) {
        chatScrollEl.scrollTop = chatScrollEl.scrollHeight;
      }
    });
  }

  function openMiniProfile(friend: FriendProfile) {
    selectedFriendId = friend.id;
    miniProfileFriend = friend;
  }

  function openFriendFullProfile(friend: FriendProfile) {
    selectedFriendId = friend.id;
    viewingProfileFriend = friend;
    miniProfileFriend = null;
  }

  function selectFriend(friend: FriendProfile, tab?: 'chat' | 'stats') {
    selectedFriendId = friend.id;
    miniProfileFriend = null;
    viewingProfileFriend = null;
    if (tab) detailTab = tab;
    if (!tab || tab === 'chat') {
      markThreadRead(friend.id);
      scrollChatToBottom();
    }
    queueMicrotask(() => {
      detailPaneEl?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
  }

  let searchRequestToken = 0;
  let searchDebounceTimer: ReturnType<typeof setTimeout> | null = null;

  async function runUserSearch(forceCloud = false) {
    if (!isLoggedIn) return;
    const token = ++searchRequestToken;
    addFriendFeedback = '';

    // Tampilkan hasil cache / lokal secara instan (0 ms) sebelum query jaringan selesai
    const instant = getCachedRegisteredUsers(accountScope, directorySearch);
    if (instant.length > 0) {
      directoryResults = instant;
    }
    isSearchingUsers = instant.length === 0 || forceCloud;

    try {
      const results = await searchRegisteredUsers(accountScope, directorySearch, isFirebaseAuth, {
        forceCloud,
        onPartial: (partialUsers) => {
          if (token === searchRequestToken) {
            directoryResults = partialUsers;
            if (partialUsers.length > 0) isSearchingUsers = false;
          }
        }
      });
      if (token !== searchRequestToken) return;
      directoryResults = results;
      if (results.length === 0) {
        addFriendFeedback = directorySearch.trim()
          ? `Tidak ditemukan pengguna terdaftar dengan kata kunci "${directorySearch.trim()}".`
          : 'Belum ada pengguna lain yang terdaftar / online saat ini.';
      }
    } finally {
      if (token === searchRequestToken) {
        isSearchingUsers = false;
      }
    }
  }

  function handleDirectorySearchInput() {
    if (!isLoggedIn) return;
    addFriendFeedback = '';
    directoryResults = getCachedRegisteredUsers(accountScope, directorySearch);
    if (searchDebounceTimer) clearTimeout(searchDebounceTimer);
    searchDebounceTimer = setTimeout(() => {
      void runUserSearch(false);
    }, 280);
  }

  function toggleAddFriendPanel() {
    showAddFriend = !showAddFriend;
    addFriendFeedback = '';
    if (showAddFriend) {
      void runUserSearch(false);
    }
  }

  async function handleSendRequestToUser(targetUser: FriendProfile) {
    addFriendFeedback = '';
    const wasPending = sentPendingIds.includes(targetUser.id);
    if (!wasPending) {
      sentPendingIds = [...sentPendingIds, targetUser.id];
    }

    const res = await sendRealFriendRequest(buildMyProfile(), targetUser, isFirebaseAuth);
    if (!res.cloudSaved && !res.backendSaved) {
      if (!wasPending) {
        sentPendingIds = sentPendingIds.filter((id) => id !== targetUser.id);
      }
      addFriendFeedback = res.cloudError
        ? `Gagal mengirim ke server (${res.cloudError}). Pastikan aturan Firestore atau relay backend aktif.`
        : 'Permintaan hanya tersimpan di browser ini. Pastikan aturan Firestore/relay aktif agar akun tujuan menerimanya.';
      return;
    }
    if (res.status === 'accepted') {
      addFriendFeedback = `Kamu dan ${targetUser.displayName} sekarang berteman!`;
      sound.playFanfare();
    } else {
      addFriendFeedback = `Permintaan pertemanan terkirim ke ${targetUser.displayName} (@${targetUser.username}).`;
      sound.playSuccess();
    }
    if (onCheckFriendRequests) {
      void onCheckFriendRequests(false);
    } else {
      void syncPresenceAndDirectory(false);
    }
  }

  async function handleRespondRequest(pairId: string, action: 'accept' | 'reject' | 'remove') {
    if (onRespondFriendRequest) {
      await onRespondFriendRequest(pairId, action);
    }
    if (action === 'remove') {
      miniProfileFriend = null;
      if (selectedFriend && makeFriendshipPairId(accountScope, selectedFriend.id) === pairId) {
        selectedFriendId = '';
      }
    }
  }

  async function handleSaveMyHandle(e: SubmitEvent) {
    e.preventDefault();
    const clean = sanitizeUsername(myUsername);
    if (!clean || clean.length < 3) {
      handleSavedNotice = 'Username minimal 3 karakter (huruf, angka, titik, atau _).';
      return;
    }
    myUsername = clean;
    saveUserProfileMeta(accountScope, { username: clean, bio: myBio.trim() });
    showHandleEditor = false;
    handleSavedNotice = `Profil @${clean} diperbarui!`;
    sound.playSuccess();
    await syncPresenceAndDirectory();
  }

  function handleSendMessage(e: SubmitEvent) {
    e.preventDefault();
    const peer = selectedFriend;
    const text = draftMessage.trim();
    if (!peer || !text || !isLoggedIn) return;

    draftMessage = '';
    const optimisticMsg = createClientPrivateMessage(accountScope, peer.id, text);
    saveLocalMessageForPair(accountScope, peer.id, optimisticMsg);
    mergeMessagesIntoPeer(peer.id, [optimisticMsg], true);
    sound.playStep();
    scrollChatToBottom();

    void sendRealPrivateMessage(accountScope, peer.id, text, isFirebaseAuth, optimisticMsg);
  }

  function relationshipStatusForUser(userId: string): 'friend' | 'incoming' | 'outgoing' | 'none' {
    if (friends.some((f) => f.id === userId)) return 'friend';
    if (incomingRequests.some((r) => r.user.id === userId)) return 'incoming';
    if (outgoingRequests.some((r) => r.user.id === userId) || sentPendingIds.includes(userId)) {
      return 'outgoing';
    }
    return 'none';
  }
</script>

{#if !isLoggedIn}
  <!-- Guard: Wajib Login untuk Pertemanan Nyata -->
  <div class="duo-card p-8 bg-white text-center space-y-4 max-w-xl mx-auto">
    <div class="w-16 h-16 rounded-2xl bg-emerald-50 border-2 border-emerald-200 text-[#58a700] flex items-center justify-center mx-auto">
      <svg class="w-8 h-8" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" d="M17 20h5v-2a4 4 0 0 0-4-4h-1m-4 6H2v-2a4 4 0 0 1 4-4h7a4 4 0 0 1 4 4v2zm-4-10a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm7 2a3 3 0 1 0 0-6 3 3 0 0 0 0 6z" />
      </svg>
    </div>
    <h2 class="text-2xl font-black text-gray-800">Daftar Teman Pengguna ExCode</h2>
    <p class="text-xs sm:text-sm font-bold text-gray-500 max-w-md mx-auto leading-relaxed">
      Login dengan akun Google atau GitHub terlebih dahulu agar akunmu terdaftar, bisa mencari sesama pengguna ExCode, mengirim permintaan teman, dan bertukar pesan teks pribadi.
    </p>
    <div class="flex flex-wrap items-center justify-center gap-3 pt-2">
      {#if onLoginGoogle}
        <button type="button" onclick={onLoginGoogle} class="duo-btn duo-outline px-5 py-2.5 text-xs bg-white!">
          Login Google
        </button>
      {/if}
      {#if onLoginGithub}
        <button type="button" onclick={onLoginGithub} class="duo-btn duo-blue px-5 py-2.5 text-xs">
          Login GitHub
        </button>
      {/if}
    </div>
  </div>
{:else if activeViewingProfile}
{@const fp = activeViewingProfile}
{@const fpTheme = buildDiscordThemeStyles(fp.profileTheme)}
{@const fpLangs = (fp.selectedLanguages && fp.selectedLanguages.length > 0 ? fp.selectedLanguages : [fp.stats.favoriteLanguage]).filter((l) => l && l !== 'none')}
{@const fpAchievements = computeUserAchievements({
  xp: fp.stats.xp,
  streak: fp.stats.streak,
  completedLessons: fp.stats.completedLessons,
  correctQuizzes: fp.stats.correctQuizzes,
  hasGithub: Boolean(fp.githubLogin)
})}
{@const fpDisplayedStreak = fp.stats.streak >= 3 ? fp.stats.streak : 0}
<div class="space-y-4">
  <div class="flex flex-wrap items-center justify-between gap-2">
    <button
      type="button"
      onclick={() => (viewingProfileFriend = null)}
      class="duo-btn duo-outline px-4 py-2 text-xs bg-white!"
    >
      ← Kembali ke Daftar Teman
    </button>
    <button
      type="button"
      onclick={() => selectFriend(fp, 'chat')}
      class="duo-btn duo-blue px-4 py-2 text-xs gap-1.5"
    >
      <FlatIcon name="chat" sizeClass="w-3.5 h-3.5" />
      <span>Kirim Pesan</span>
    </button>
  </div>

  <div
    class="duo-card overflow-hidden space-y-0"
    style="background: {fpTheme.cardSurfaceBg}; border-color: {fpTheme.cardBorderColor};"
  >
    <div class="h-24 sm:h-28 px-6 pt-4 flex items-start justify-between relative" style="background: {fpTheme.bannerGradient};">
      <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/20 text-white text-[10px] font-black uppercase tracking-wider">
        <FlatIcon name="palette" sizeClass="w-3 h-3" />
        <span>{getThemePresetName(fpTheme.theme)}</span>
      </span>
      <span class="px-2.5 py-1 rounded-full text-[10px] font-black uppercase {fp.status === 'online' ? 'bg-white/95 text-[#58a700]' : 'bg-black/30 text-white'}">
        ● {fp.status === 'online' ? 'Online' : formatLastSeen(fp.lastActiveAt, fp.status)}
      </span>
    </div>

    <div class="px-6 pb-6 space-y-5">
      <div class="flex flex-wrap items-end justify-between gap-4">
        <div class="flex flex-wrap items-end gap-4">
          <div class="-mt-10 relative z-10 shrink-0">
            <UserAvatar
              src={fp.avatarUrl}
              alt={fp.displayName}
              sizeClass="w-20 h-20"
              borderClass="border-4 border-white shadow-sm"
            />
          </div>
          <div class="pt-2">
            <div class="flex items-center gap-2 flex-wrap">
              <h2 class="text-xl font-black text-gray-800">{fp.displayName}</h2>
              <span class="px-2 py-0.5 rounded-full bg-purple-100 text-purple-700 text-[10px] font-black uppercase">
                {fp.stats.rankTitle}
              </span>
            </div>
            <p class="text-xs font-bold text-gray-500">@{fp.username}</p>
            <p class="text-xs font-bold text-gray-600 mt-1">{fp.bio}</p>
          </div>
        </div>
      </div>

      <!-- Statistik Utama Pengguna -->
      <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div class="p-3.5 rounded-2xl border-2 border-orange-200 bg-white text-center">
          <p class="text-xl font-black text-orange-500 inline-flex items-center justify-center gap-1.5">
            <FlatIcon name="flame" sizeClass="w-5 h-5" />
            <span>{fpDisplayedStreak} Hari</span>
          </p>
          <p class="text-[11px] font-bold text-gray-400 mt-0.5">Streak Pengguna</p>
        </div>
        <div class="p-3.5 rounded-2xl border-2 border-emerald-200 bg-white text-center">
          <p class="text-xl font-black text-[#58a700]">{fp.stats.completedLessons}</p>
          <p class="text-[11px] font-bold text-gray-400 mt-0.5">Total Pelajaran</p>
        </div>
        <div class="p-3.5 rounded-2xl border-2 border-sky-200 bg-white text-center">
          <p class="text-xl font-black text-[#1899d6] inline-flex items-center justify-center gap-1.5">
            <FlatIcon name="diamond" sizeClass="w-5 h-5" />
            <span>{fp.stats.xp}</span>
          </p>
          <p class="text-[11px] font-bold text-gray-400 mt-0.5">Diamond / EXP</p>
        </div>
        <div class="p-3.5 rounded-2xl border-2 border-purple-200 bg-white text-center">
          <p class="text-xl font-black text-purple-600">{fp.stats.correctQuizzes}</p>
          <p class="text-[11px] font-bold text-gray-400 mt-0.5">Kuis Benar</p>
        </div>
      </div>

      <!-- Akun GitHub (jika menggunakan GitHub) -->
      {#if fp.githubLogin}
        <div class="p-4 rounded-2xl border-2 border-gray-200 bg-white flex flex-wrap items-center justify-between gap-3">
          <div class="flex items-center gap-3">
            <div class="w-10 h-10 rounded-full bg-gray-900 text-white flex items-center justify-center shrink-0">
              <svg class="w-5 h-5" fill="currentColor" viewBox="0 0 24 24"><path fill-rule="evenodd" clip-rule="evenodd" d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"/></svg>
            </div>
            <div>
              <p class="text-xs font-black text-gray-800">Akun GitHub: @{fp.githubLogin}</p>
              <p class="text-[11px] font-bold text-emerald-600">Terhubung dengan GitHub</p>
            </div>
          </div>
          <a
            href={`https://github.com/${encodeURIComponent(fp.githubLogin)}`}
            target="_blank"
            rel="noopener noreferrer"
            class="duo-btn duo-outline px-3 py-1.5 text-xs bg-white!"
          >
            Buka GitHub ↗
          </a>
        </div>
      {/if}

      <!-- Bahasa Pemrograman yang Dipilih -->
      <div class="p-4 rounded-2xl border-2 border-gray-200 bg-white space-y-2.5">
        <h3 class="text-sm font-black text-gray-800">Bahasa Pemrograman yang Dipilih</h3>
        <div class="flex flex-wrap gap-2">
          {#each fpLangs as langId}
            {@const info = getLanguageById(langId as LanguageId)}
            <span class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-50 border border-sky-200 text-xs font-black text-[#1899d6]">
              <TechIcon name={info.defaultFileName} sizeClass="w-4 h-4" />
              <span>{getLanguageLabel(langId)}</span>
              {#if langId === fp.stats.favoriteLanguage}
                <span class="px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-700 text-[9px] font-black uppercase">Favorit</span>
              {/if}
            </span>
          {/each}
        </div>
      </div>

      <!-- Achievement Pengguna -->
      <div class="p-4 rounded-2xl border-2 border-gray-200 bg-white space-y-3">
        <div class="flex items-center justify-between gap-2">
          <h3 class="text-sm font-black text-gray-800">Achievement</h3>
          <span class="text-xs font-black text-[#58a700]">
            {fpAchievements.filter((a) => a.unlocked).length} / {fpAchievements.length} Terbuka
          </span>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {#each fpAchievements as ach}
            <div class="p-3 rounded-2xl border-2 flex items-center gap-3 {ach.unlocked ? 'border-[#58cc02] bg-[#f7ffe5]' : 'border-gray-200 bg-gray-50 opacity-75'}">
              <div class="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 {ach.unlocked ? 'bg-[#58cc02]/15 text-[#58a700]' : 'bg-gray-200 text-gray-400'}">
                <FlatIcon name={ach.icon} sizeClass="w-5 h-5" />
              </div>
              <div class="min-w-0 flex-1">
                <div class="flex items-center justify-between gap-1">
                  <p class="text-xs font-black text-gray-800 truncate">{ach.title}</p>
                  <span class="text-[10px] font-black shrink-0 {ach.unlocked ? 'text-[#58a700]' : 'text-gray-400'}">
                    {ach.unlocked ? '✓' : ach.progressLabel}
                  </span>
                </div>
                <p class="text-[11px] font-bold text-gray-500 leading-snug">{ach.description}</p>
              </div>
            </div>
          {/each}
        </div>
      </div>
    </div>
  </div>
</div>
{:else}
<div class="space-y-5">
  <!-- Header Daftar Teman -->
  <div class="duo-card p-5 bg-white space-y-3">
    <div class="flex flex-wrap items-center justify-between gap-4">
      <div>
        <div class="flex flex-wrap items-center gap-2 mb-1">
          <span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-100 text-[#58a700] text-[10px] font-black uppercase tracking-wider">
            <span class="w-2 h-2 rounded-full bg-[#58cc02] animate-pulse"></span>
            {onlineCount} Online
          </span>
          <span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-gray-100 text-gray-500 text-[10px] font-black uppercase tracking-wider">
            {offlineCount} Offline
          </span>
          {#if incomingRequests.length > 0}
            <span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-700 text-[10px] font-black uppercase tracking-wider">
              {incomingRequests.length} Permintaan Masuk
            </span>
          {/if}
        </div>
        <h2 class="text-2xl font-black text-gray-800">Daftar Teman</h2>
        <p class="text-xs font-bold text-gray-500">
          Username kamu: <span class="text-[#1899d6] font-black">@{myUsername}</span>
          <button
            type="button"
            onclick={() => {
              showHandleEditor = !showHandleEditor;
              handleSavedNotice = '';
            }}
            class="ml-1.5 text-[11px] font-black text-gray-400 hover:text-[#1cb0f6] underline cursor-pointer"
          >
            {showHandleEditor ? 'Tutup' : 'Ubah username / bio'}
          </button>
        </p>
      </div>

      <div class="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onclick={() => void openRequestsChecker(true)}
          class="duo-btn duo-outline px-3.5 py-2.5 text-xs gap-1.5 bg-white! relative"
        >
          {#if incomingRequests.length > 0}
            <span class="absolute -top-1 -right-1 flex h-3 w-3" aria-hidden="true">
              <span class="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
              <span class="relative inline-flex rounded-full h-3 w-3 bg-rose-500 border border-white"></span>
            </span>
          {/if}
          <FlatIcon name="inbox" sizeClass="w-4 h-4 text-gray-600" />
          <span>Cek Request</span>
          {#if incomingRequests.length > 0}
            <span class="px-1.5 py-0.5 rounded-full bg-rose-500 text-white text-[10px] font-black leading-none">
              {incomingRequests.length}
            </span>
          {/if}
        </button>
        <button
          type="button"
          onclick={toggleAddFriendPanel}
          class="duo-btn duo-blue px-4 py-2.5 text-xs gap-1.5"
        >
          <span>+</span>
          <span>{showAddFriend ? 'Tutup Pencarian' : 'Tambah Teman'}</span>
        </button>
      </div>
    </div>

    {#if handleSavedNotice}
      <p class="text-xs font-black text-[#58a700]">{handleSavedNotice}</p>
    {/if}

    {#if showHandleEditor}
      <form onsubmit={handleSaveMyHandle} class="p-3.5 rounded-2xl bg-gray-50 border border-gray-200 space-y-2.5">
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div>
            <label for="my-handle-input" class="block text-[10px] font-black uppercase text-gray-400 mb-1">
              Username (untuk dicari teman)
            </label>
            <input
              id="my-handle-input"
              type="text"
              bind:value={myUsername}
              placeholder="contoh: zie_agatha"
              class="w-full px-3 py-2 rounded-xl border-2 border-gray-200 bg-white text-xs font-bold text-gray-700 focus:outline-none focus:border-[#1cb0f6]"
            />
          </div>
          <div>
            <label for="my-bio-input" class="block text-[10px] font-black uppercase text-gray-400 mb-1">
              Bio Singkat
            </label>
            <input
              id="my-bio-input"
              type="text"
              bind:value={myBio}
              placeholder="Ceritakan target belajarmu..."
              class="w-full px-3 py-2 rounded-xl border-2 border-gray-200 bg-white text-xs font-bold text-gray-700 focus:outline-none focus:border-[#1cb0f6]"
            />
          </div>
        </div>
        <div class="flex justify-end">
          <button type="submit" class="duo-btn duo-green px-4 py-2 text-xs">Simpan Identitas</button>
        </div>
      </form>
    {/if}
  </div>

  {#if cloudRuleWarning}
    <div class="duo-card p-3.5 bg-amber-50 border-amber-200 text-xs font-bold text-amber-800">
      Info sinkronisasi cloud: pastikan Firestore Security Rules mengizinkan akses baca/tulis untuk pengguna login pada koleksi <code class="font-black">excode_users</code>, <code class="font-black">excode_friendships</code>, dan <code class="font-black">excode_chats</code> agar sinkron antar perangkat.
    </div>
  {/if}

  <!-- Panel Cari & Tambah Teman Terdaftar -->
  {#if showAddFriend}
    <div class="duo-card p-5 bg-[#f7feff] border-[#84d8ff] space-y-4 animate-pop">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 class="text-sm font-black text-gray-800">Cari Pengguna ExCode Terdaftar</h3>
          <p class="text-[11px] font-bold text-gray-500">
            Ketik username, nama, atau email sesama pengguna untuk mengirim permintaan pertemanan.
          </p>
        </div>
        <button
          type="button"
          onclick={() => (showAddFriend = false)}
          class="text-xs font-black text-gray-400 hover:text-gray-600 cursor-pointer"
        >
          Tutup ✕
        </button>
      </div>

      <form
        onsubmit={(e) => {
          e.preventDefault();
          void runUserSearch(true);
        }}
        class="flex flex-col sm:flex-row gap-2"
      >
        <input
          type="text"
          bind:value={directorySearch}
          oninput={handleDirectorySearchInput}
          placeholder="Cari @username, nama, atau email..."
          class="flex-1 px-3.5 py-2.5 rounded-xl border-2 border-gray-200 bg-white text-xs sm:text-sm font-bold text-gray-700 focus:outline-none focus:border-[#1cb0f6]"
        />
        <button type="submit" disabled={isSearchingUsers} class="duo-btn duo-blue px-5 py-2.5 text-xs shrink-0">
          {isSearchingUsers ? 'Mencari...' : 'Cari Pengguna'}
        </button>
      </form>

      {#if addFriendFeedback}
        <p class="text-xs font-bold text-[#1899d6]">{addFriendFeedback}</p>
      {/if}

      {#if directoryResults.length > 0}
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-72 overflow-y-auto pr-0.5">
          {#each directoryResults as user}
            {@const rel = relationshipStatusForUser(user.id)}
            {@const uTheme = buildDiscordThemeStyles(user.profileTheme)}
            <div
              class="p-3 rounded-2xl border-2 flex items-center justify-between gap-2.5 relative overflow-hidden"
              style="background: {uTheme.softListBg}; border-color: {uTheme.cardBorderColor};"
            >
              <div class="absolute inset-x-0 top-0 h-1" style="background: {uTheme.bannerGradient};"></div>
              <div class="flex items-center gap-2.5 min-w-0 pt-0.5">
                <div class="relative shrink-0">
                  <UserAvatar
                    src={user.avatarUrl}
                    alt={user.displayName}
                    sizeClass="w-10 h-10"
                    borderClass="border-2 {user.status === 'online' ? 'border-[#58cc02]' : 'border-gray-300'}"
                  />
                  <span
                    class="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-white {user.status === 'online'
                      ? 'bg-[#58cc02]'
                      : 'bg-gray-400'}"
                  ></span>
                </div>
                <div class="min-w-0">
                  <p class="text-xs font-black text-gray-800 truncate">{user.displayName}</p>
                  <p class="text-[10px] font-bold text-gray-500 truncate">
                    @{user.username} • {user.stats.xp} EXP
                  </p>
                </div>
              </div>

              <div class="shrink-0">
                {#if rel === 'friend'}
                  <span class="px-2.5 py-1 rounded-xl bg-emerald-100 text-[#58a700] text-[10px] font-black">
                    Berteman ✓
                  </span>
                {:else if rel === 'outgoing'}
                  <span class="px-2.5 py-1 rounded-xl bg-amber-100 text-amber-700 text-[10px] font-black">
                    Menunggu
                  </span>
                {:else if rel === 'incoming'}
                  {@const reqItem = incomingRequests.find((r) => r.user.id === user.id)}
                  {#if reqItem}
                    <button
                      type="button"
                      onclick={() => void handleRespondRequest(reqItem.pairId, 'accept')}
                      class="duo-btn duo-green px-3 py-1.5 text-[10px]"
                    >
                      Terima
                    </button>
                  {/if}
                {:else}
                  <button
                    type="button"
                    onclick={() => void handleSendRequestToUser(user)}
                    class="duo-btn duo-blue px-3 py-1.5 text-[10px]"
                  >
                    + Tambah
                  </button>
                {/if}
              </div>
            </div>
          {/each}
        </div>
      {/if}
    </div>
  {/if}

  <!-- Permintaan Pertemanan Masuk & Keluar -->
  {#if incomingRequests.length > 0 || outgoingRequests.length > 0}
    <div class="duo-card p-4 bg-white space-y-3">
      {#if incomingRequests.length > 0}
        <div class="space-y-2">
          <p class="text-xs font-black uppercase tracking-wider text-amber-600">
            Permintaan Pertemanan Masuk ({incomingRequests.length})
          </p>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {#each incomingRequests as req}
              <div class="p-3 rounded-2xl border-2 border-amber-200 bg-amber-50/40 flex items-center justify-between gap-2.5">
                <div class="flex items-center gap-2.5 min-w-0">
                  <UserAvatar src={req.user.avatarUrl} alt={req.user.displayName} sizeClass="w-10 h-10" />
                  <div class="min-w-0">
                    <p class="text-xs font-black text-gray-800 truncate">{req.user.displayName}</p>
                    <p class="text-[10px] font-bold text-gray-500 truncate">@{req.user.username} • {req.user.stats.xp} EXP</p>
                  </div>
                </div>
                <div class="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onclick={() => void handleRespondRequest(req.pairId, 'accept')}
                    class="duo-btn duo-green px-2.5 py-1.5 text-[10px]"
                  >
                    Terima
                  </button>
                  <button
                    type="button"
                    onclick={() => void handleRespondRequest(req.pairId, 'reject')}
                    class="duo-btn duo-outline px-2.5 py-1.5 text-[10px] bg-white!"
                  >
                    Tolak
                  </button>
                </div>
              </div>
            {/each}
          </div>
        </div>
      {/if}

      {#if outgoingRequests.length > 0}
        <div class="space-y-2">
          <p class="text-[11px] font-black uppercase tracking-wider text-gray-400">
            Menunggu Konfirmasi ({outgoingRequests.length})
          </p>
          <div class="flex flex-wrap gap-2">
            {#each outgoingRequests as req}
              <div class="px-3 py-1.5 rounded-xl border border-gray-200 bg-gray-50 flex items-center gap-2 text-xs font-bold text-gray-600">
                <span>@{req.user.username}</span>
                <button
                  type="button"
                  onclick={() => void handleRespondRequest(req.pairId, 'reject')}
                  class="text-[10px] font-black text-rose-500 hover:underline cursor-pointer"
                >
                  Batalkan
                </button>
              </div>
            {/each}
          </div>
        </div>
      {/if}
    </div>
  {/if}

  <!-- Layout 2 Kolom: Daftar Teman (Kiri) + Chat / Statistik (Kanan) -->
  <div class="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
    <!-- Kolom Kiri: Pencarian, Filter Status, & List Teman -->
    <div class="lg:col-span-5 duo-card p-4 bg-white space-y-3.5">
      <input
        type="text"
        bind:value={searchQuery}
        placeholder="Cari teman atau bahasa..."
        class="w-full px-3.5 py-2 rounded-xl border-2 border-gray-200 bg-gray-50 text-xs font-bold text-gray-700 focus:outline-none focus:border-[#1cb0f6] focus:bg-white"
      />

      <!-- Filter Online / Offline -->
      <div class="grid grid-cols-3 gap-1.5 bg-gray-100 p-1 rounded-xl">
        <button
          type="button"
          onclick={() => (statusFilter = 'all')}
          class="py-1.5 rounded-lg text-[11px] font-black transition-colors cursor-pointer {statusFilter === 'all'
            ? 'bg-white text-gray-800 shadow-2xs'
            : 'text-gray-500 hover:text-gray-700'}"
        >
          Semua ({friends.length})
        </button>
        <button
          type="button"
          onclick={() => (statusFilter = 'online')}
          class="py-1.5 rounded-lg text-[11px] font-black transition-colors cursor-pointer {statusFilter === 'online'
            ? 'bg-white text-[#58a700] shadow-2xs'
            : 'text-gray-500 hover:text-gray-700'}"
        >
          Online ({onlineCount})
        </button>
        <button
          type="button"
          onclick={() => (statusFilter = 'offline')}
          class="py-1.5 rounded-lg text-[11px] font-black transition-colors cursor-pointer {statusFilter === 'offline'
            ? 'bg-white text-gray-700 shadow-2xs'
            : 'text-gray-500 hover:text-gray-700'}"
        >
          Offline ({offlineCount})
        </button>
      </div>

      <!-- List Teman Nyata -->
      <div class="space-y-2 max-h-[500px] overflow-y-auto pr-0.5">
        {#if friends.length === 0}
          <div class="py-10 px-4 text-center space-y-3">
            <p class="text-sm font-black text-gray-700">Belum Ada Teman</p>
            <p class="text-xs font-bold text-gray-400 leading-relaxed">
              Klik tombol <strong>+ Tambah Teman</strong> di atas untuk mencari dan berteman dengan sesama pengguna ExCode yang sudah terdaftar.
            </p>
            <button
              type="button"
              onclick={toggleAddFriendPanel}
              class="duo-btn duo-blue px-4 py-2 text-xs"
            >
              Cari Pengguna Terdaftar
            </button>
          </div>
        {:else if filteredFriends.length === 0}
          <div class="py-8 text-center text-xs font-bold text-gray-400">
            Tidak ada teman yang sesuai filter.
          </div>
        {:else}
          {#each filteredFriends as friend}
            {@const isSelected = selectedFriend?.id === friend.id}
            {@const unread = unreadByPeer[friend.id] ?? 0}
            {@const langInfo = getLanguageById(friend.stats.favoriteLanguage)}
            {@const fTheme = buildDiscordThemeStyles(friend.profileTheme)}
            <div
              role="button"
              tabindex="0"
              onclick={() => openMiniProfile(friend)}
              onkeydown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  openMiniProfile(friend);
                }
              }}
              style="background: {isSelected ? fTheme.selectedCardBg : fTheme.softListBg}; border-color: {isSelected ? fTheme.theme.primaryColor : fTheme.cardBorderColor};"
              class="w-full text-left p-3 rounded-2xl border-2 transition-all cursor-pointer overflow-hidden relative shadow-2xs hover:shadow-xs"
            >
              <!-- Garis Tema Profil Atas ala Discord -->
              <div class="absolute inset-x-0 top-0 h-1.5" style="background: {fTheme.bannerGradient};"></div>
              <div class="flex items-center justify-between gap-2.5 pt-1">
                <div class="flex items-center gap-3 min-w-0">
                  <div class="relative shrink-0">
                    <UserAvatar
                      src={friend.avatarUrl}
                      alt={friend.displayName}
                      sizeClass="w-11 h-11"
                      borderClass="border-2 {friend.status === 'online' ? 'border-[#58cc02]' : 'border-gray-300'}"
                    />
                    <span
                      title={friend.status === 'online' ? 'Online' : 'Offline'}
                      class="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full border-2 border-white {friend.status === 'online'
                        ? 'bg-[#58cc02]'
                        : 'bg-gray-400'}"
                    ></span>
                  </div>

                  <div class="min-w-0">
                    <div class="flex items-center gap-1.5">
                      <p class="text-sm font-black text-gray-800 truncate">{friend.displayName}</p>
                      {#if unread > 0}
                        <span class="px-1.5 py-0.5 rounded-full bg-rose-500 text-white text-[10px] font-black leading-none">
                          {unread}
                        </span>
                      {/if}
                    </div>
                    <p class="text-[11px] font-bold {friend.status === 'online' ? 'text-[#58a700]' : 'text-gray-400'} truncate">
                      {formatLastSeen(friend.lastActiveAt, friend.status)}
                    </p>
                  </div>
                </div>

                <div class="text-right shrink-0">
                  <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-sky-50 text-[#1899d6] text-[11px] font-black">
                    {friend.stats.xp} EXP
                  </span>
                  <div class="flex items-center justify-end gap-1 mt-1 text-[10px] font-extrabold text-gray-400">
                    <TechIcon name={langInfo.defaultFileName} sizeClass="w-3.5 h-3.5" />
                    <span>{langInfo.label}</span>
                  </div>
                </div>
              </div>

              <!-- Quick Action Pills -->
              <div class="flex items-center gap-2 mt-2.5 pt-2 border-t border-gray-200/70">
                <button
                  type="button"
                  onclick={(e) => {
                    e.stopPropagation();
                    openMiniProfile(friend);
                  }}
                  class="flex-1 py-1 rounded-xl text-[11px] font-black transition-colors cursor-pointer bg-gray-100 text-gray-700 hover:bg-gray-200 inline-flex items-center justify-center gap-1"
                >
                  <FlatIcon name="user" sizeClass="w-3 h-3" />
                  <span>Profil Singkat</span>
                </button>
                <button
                  type="button"
                  onclick={(e) => {
                    e.stopPropagation();
                    selectFriend(friend, 'chat');
                  }}
                  class="flex-1 py-1 rounded-xl text-[11px] font-black transition-colors cursor-pointer inline-flex items-center justify-center gap-1 {isSelected && detailTab === 'chat'
                    ? 'bg-[#1cb0f6] text-white'
                    : 'bg-sky-50 text-[#1899d6] hover:bg-sky-100'}"
                >
                  <FlatIcon name="chat" sizeClass="w-3 h-3" />
                  <span>Pesan</span>
                </button>
              </div>
            </div>
          {/each}
        {/if}
      </div>
    </div>

    <!-- Kolom Kanan: Pesan Teks Pribadi & Statistik Teman -->
    <div bind:this={detailPaneEl} class="lg:col-span-7 duo-card bg-white overflow-hidden flex flex-col min-h-[420px] lg:min-h-[540px]">
      {#if selectedFriend}
        {@const langInfo = getLanguageById(selectedFriend.stats.favoriteLanguage)}
        {@const selTheme = buildDiscordThemeStyles(selectedFriend.profileTheme)}
        <!-- Strip Tema Profil Teman -->
        <div class="h-2 w-full shrink-0" style="background: {selTheme.bannerGradient};"></div>
        <!-- Header Teman Terpilih (Klik untuk buka Profil Singkat) -->
        <div
          class="p-4 border-b-2 border-gray-100 flex flex-wrap items-center justify-between gap-3"
          style="background: {selTheme.softListBg};"
        >
          <button
            type="button"
            onclick={() => openMiniProfile(selectedFriend)}
            title="Lihat Profil Singkat"
            class="flex items-center gap-3 min-w-0 text-left cursor-pointer group bg-transparent border-0 p-0"
          >
            <div class="relative shrink-0">
              <UserAvatar
                src={selectedFriend.avatarUrl}
                alt={selectedFriend.displayName}
                sizeClass="w-11 h-11"
                borderClass="border-2 {selectedFriend.status === 'online' ? 'border-[#58cc02]' : 'border-gray-300'}"
              />
              <span
                class="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full border-2 border-white {selectedFriend.status === 'online'
                  ? 'bg-[#58cc02]'
                  : 'bg-gray-400'}"
              ></span>
            </div>
            <div class="min-w-0">
              <div class="flex items-center gap-2">
                <h3 class="text-base font-black text-gray-800 truncate">{selectedFriend.displayName}</h3>
                <span
                  class="px-2 py-0.5 rounded-full text-[10px] font-black uppercase {selectedFriend.status === 'online'
                    ? 'bg-emerald-100 text-[#58a700]'
                    : 'bg-gray-200 text-gray-600'}"
                >
                  {selectedFriend.status === 'online' ? 'Online' : 'Offline'}
                </span>
              </div>
              <p class="text-[11px] font-bold text-gray-500 truncate">
                @{selectedFriend.username} • {formatLastSeen(selectedFriend.lastActiveAt, selectedFriend.status)}
              </p>
            </div>
          </button>

          <div class="flex items-center gap-1.5 bg-gray-200/70 p-1 rounded-xl">
            <button
              type="button"
              onclick={() => (detailTab = 'chat')}
              class="px-3 py-1.5 rounded-lg text-xs font-black transition-colors cursor-pointer {detailTab === 'chat'
                ? 'bg-white text-[#1899d6] shadow-2xs'
                : 'text-gray-500 hover:text-gray-700'}"
            >
              Pesan Pribadi
            </button>
            <button
              type="button"
              onclick={() => (detailTab = 'stats')}
              class="px-3 py-1.5 rounded-lg text-xs font-black transition-colors cursor-pointer {detailTab === 'stats'
                ? 'bg-white text-[#58a700] shadow-2xs'
                : 'text-gray-500 hover:text-gray-700'}"
            >
              Statistik Teman
            </button>
          </div>
        </div>

        {#if detailTab === 'chat'}
          <!-- Tab Pesan Teks Pribadi -->
          <div class="flex-1 flex flex-col min-h-[440px]">
            {#if selectedFriend.status === 'offline'}
              <div class="px-4 py-2 bg-gray-100 border-b border-gray-200 text-[11px] font-bold text-gray-500 text-center">
                {selectedFriend.displayName} sedang offline — pesan teks tetap tersimpan dan dapat dibaca saat ia online kembali.
              </div>
            {/if}

            <div bind:this={chatScrollEl} class="flex-1 p-4 space-y-3 overflow-y-auto max-h-[380px] bg-[#fafafa]">
              {#if activeThread.length === 0}
                <div class="h-full min-h-[240px] flex flex-col items-center justify-center text-center px-6 space-y-2">
                  <p class="text-sm font-black text-gray-600">Belum ada pesan dengan {selectedFriend.displayName}</p>
                  <p class="text-xs font-bold text-gray-400">
                    Mulai obrolan pribadi untuk diskusi kode, bug, atau misi harian!
                  </p>
                </div>
              {:else}
                {#each activeThread as msg}
                  {@const isMine = msg.senderId === accountScope}
                  <div class="flex {isMine ? 'justify-end' : 'justify-start'}">
                    <div
                      class="max-w-[80%] rounded-2xl px-3.5 py-2.5 text-xs sm:text-sm font-bold shadow-2xs {isMine
                        ? 'bg-[#1cb0f6] text-white rounded-br-xs'
                        : 'bg-white border-2 border-gray-200 text-gray-700 rounded-bl-xs'}"
                    >
                      <p class="leading-relaxed whitespace-pre-wrap break-words">{msg.text}</p>
                      <p class="text-[10px] mt-1 {isMine ? 'text-white/80 text-right' : 'text-gray-400'}">
                        {formatMessageTime(msg.createdAt)} {isMine ? '✓✓' : ''}
                      </p>
                    </div>
                  </div>
                {/each}
              {/if}
            </div>

            <!-- Input Kirim Pesan Teks Pribadi -->
            <form onsubmit={handleSendMessage} class="p-3.5 border-t-2 border-gray-100 bg-white flex items-center gap-2">
              <input
                type="text"
                bind:value={draftMessage}
                placeholder="Tulis pesan pribadi ke {selectedFriend.displayName}..."
                class="flex-1 px-4 py-2.5 rounded-xl border-2 border-gray-200 bg-gray-50 text-xs sm:text-sm font-bold text-gray-700 focus:outline-none focus:border-[#1cb0f6] focus:bg-white"
              />
              <button
                type="submit"
                disabled={!draftMessage.trim()}
                class="duo-btn duo-blue px-4 py-2.5 text-xs gap-1.5 shrink-0"
              >
                <span>Kirim</span>
                <FlatIcon name="send" sizeClass="w-3.5 h-3.5" />
              </button>
            </form>
          </div>
        {:else}
          <!-- Tab Statistik Teman -->
          <div class="p-5 space-y-5 overflow-y-auto">
            <div class="p-4 rounded-2xl border-2 border-gray-200 bg-gray-50/70 space-y-2">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <span class="px-2.5 py-0.5 rounded-full bg-purple-100 text-purple-700 text-[10px] font-black uppercase">
                  Peringkat: {selectedFriend.stats.rankTitle}
                </span>
                <div class="flex items-center gap-1.5 text-xs font-black text-gray-600">
                  <TechIcon name={langInfo.defaultFileName} sizeClass="w-4 h-4" />
                  <span>Bahasa Andalan: {langInfo.label}</span>
                </div>
              </div>
              <p class="text-xs font-bold text-gray-600 leading-relaxed">{selectedFriend.bio}</p>
            </div>

            <!-- 4 Kartu Statistik Utama -->
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div class="p-3.5 rounded-2xl border-2 border-sky-200 bg-sky-50/50 text-center">
                <p class="text-xl font-black text-[#1899d6]">{selectedFriend.stats.xp}</p>
                <p class="text-[11px] font-extrabold text-gray-500 mt-0.5">Total EXP</p>
              </div>
              <div class="p-3.5 rounded-2xl border-2 border-orange-200 bg-orange-50/50 text-center">
                <p class="text-xl font-black text-orange-500">{selectedFriend.stats.streak} Hari</p>
                <p class="text-[11px] font-extrabold text-gray-500 mt-0.5">Streak Belajar</p>
              </div>
              <div class="p-3.5 rounded-2xl border-2 border-amber-200 bg-amber-50/50 text-center">
                <p class="text-xl font-black text-amber-600">{selectedFriend.stats.energy}</p>
                <p class="text-[11px] font-extrabold text-gray-500 mt-0.5">Batre Energi</p>
              </div>
              <div class="p-3.5 rounded-2xl border-2 border-emerald-200 bg-emerald-50/50 text-center">
                <p class="text-xl font-black text-[#58a700]">{selectedFriend.stats.completedLessons}</p>
                <p class="text-[11px] font-extrabold text-gray-500 mt-0.5">Pelajaran Selesai</p>
              </div>
            </div>

            <!-- Akurasi & Kuis Benar -->
            <div class="p-4 rounded-2xl border-2 border-gray-200 bg-white space-y-3">
              <div class="flex items-center justify-between text-xs font-black">
                <span class="text-gray-700">Akurasi Kuis ({selectedFriend.stats.correctQuizzes} jawaban benar)</span>
                <span class="text-[#58a700]">{selectedFriend.stats.accuracyPercent}%</span>
              </div>
              <div class="w-full h-3 bg-gray-200 rounded-full overflow-hidden">
                <div
                  class="h-full bg-[#58cc02] rounded-full transition-all"
                  style="width: {selectedFriend.stats.accuracyPercent}%"
                ></div>
              </div>

              <!-- Perbandingan vs Kamu -->
              <div class="pt-2 border-t border-gray-100 flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
                <span class="text-gray-500">Perbandingan EXP denganmu:</span>
                {#if xpDiff > 0}
                  <span class="text-[#58a700] font-black">Kamu unggul +{xpDiff} EXP!</span>
                {:else if xpDiff < 0}
                  <span class="text-[#1899d6] font-black">Selisih {Math.abs(xpDiff)} EXP untuk menyalip</span>
                {:else}
                  <span class="text-amber-600 font-black">EXP kalian seimbang!</span>
                {/if}
              </div>
            </div>

            <!-- Lencana & Opsi Hapus Teman -->
            <div class="flex flex-wrap items-center justify-between gap-3">
              {#if selectedFriend.badges.length > 0}
                <div class="flex flex-wrap gap-2">
                  {#each selectedFriend.badges as badge}
                    <span class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-700 text-xs font-black">
                      <FlatIcon name="medal" sizeClass="w-3.5 h-3.5 text-amber-500" />
                      <span>{badge}</span>
                    </span>
                  {/each}
                </div>
              {/if}
              <button
                type="button"
                onclick={() =>
                  void handleRespondRequest(
                    makeFriendshipPairId(accountScope, selectedFriend.id),
                    'remove'
                  )}
                class="text-xs font-black text-rose-500 hover:underline cursor-pointer"
              >
                Hapus dari Daftar Teman
              </button>
            </div>
          </div>
        {/if}
      {:else}
        <div class="flex-1 flex items-center justify-center p-8 text-center text-xs font-bold text-gray-400">
          {#if friends.length === 0}
            Tambahkan sesama pengguna ExCode terlebih dahulu untuk mulai berkirim pesan pribadi dan melihat statistiknya.
          {:else}
            Pilih teman di sebelah kiri untuk melihat status, mengirim pesan pribadi, atau memeriksa statistiknya.
          {/if}
        </div>
      {/if}
    </div>
  </div>
</div>
{/if}

<!-- ================= MODAL PROFIL SINGKAT ALA MOBILE LEGENDS + DISCORD PROFILE THEME ================= -->
{#if miniProfileFriend}
  {@const mp = miniProfileFriend}
  {@const mpLang = getLanguageById(mp.stats.favoriteLanguage)}
  {@const mpTheme = buildDiscordThemeStyles(mp.profileTheme)}
  <div
    role="dialog"
    aria-modal="true"
    aria-label="Profil Singkat {mp.displayName}"
    tabindex="-1"
    onkeydown={(e) => {
      if (e.key === 'Escape') miniProfileFriend = null;
    }}
    class="fixed inset-0 z-50 flex items-center justify-center p-4"
  >
    <button
      type="button"
      aria-label="Tutup modal profil singkat"
      onclick={() => (miniProfileFriend = null)}
      class="fixed inset-0 bg-black/50 backdrop-blur-[1px] border-0 cursor-default"
    ></button>
    <div
      style="background: {mpTheme.cardSurfaceBg}; border-color: {mpTheme.cardBorderColor};"
      class="relative z-10 w-full max-w-sm rounded-3xl overflow-hidden border-2 border-b-4 shadow-xl animate-pop"
    >
      <!-- Banner Atas Profil (Tema Profil Teman) -->
      <div
        class="relative px-5 pt-5 pb-10 text-white"
        style="background: {mpTheme.bannerGradient};"
      >
        <div class="flex items-center justify-between">
          <span
            class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase {mp.status === 'online'
              ? 'bg-white text-[#58a700]'
              : 'bg-black/30 text-white'}"
          >
            <span class="w-1.5 h-1.5 rounded-full {mp.status === 'online' ? 'bg-[#58cc02] animate-pulse' : 'bg-gray-300'}"></span>
            {mp.status === 'online' ? 'Online' : 'Offline'}
          </span>

          <button
            type="button"
            onclick={() => (miniProfileFriend = null)}
            aria-label="Tutup profil singkat"
            class="w-7 h-7 rounded-full bg-black/20 hover:bg-black/30 text-white font-black text-sm flex items-center justify-center cursor-pointer"
          >
            ✕
          </button>
        </div>

        <div class="mt-2 flex items-center justify-between gap-2">
          <p class="text-[11px] font-black uppercase tracking-wider text-white/95 drop-shadow-2xs">
            {mp.stats.rankTitle}
          </p>
          <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/20 text-[10px] font-black text-white">
            <FlatIcon name="palette" sizeClass="w-3 h-3" />
            <span>{getThemePresetName(mpTheme.theme)}</span>
          </span>
        </div>
      </div>

      <!-- Avatar & Identitas Singkat -->
      <div class="px-5 pb-5 -mt-8 space-y-4">
        <div class="flex items-end justify-between gap-3">
          <div class="relative shrink-0">
            <UserAvatar
              src={mp.avatarUrl}
              alt={mp.displayName}
              sizeClass="w-16 h-16"
              borderClass="border-4 border-white shadow-sm"
            />
            <span
              class="absolute bottom-0.5 right-0.5 w-4 h-4 rounded-full border-2 border-white {mp.status === 'online'
                ? 'bg-[#58cc02]'
                : 'bg-gray-400'}"
            ></span>
          </div>

          <div class="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-gray-100 border border-gray-200 text-xs font-black text-gray-700">
            <TechIcon name={mpLang.defaultFileName} sizeClass="w-4 h-4" />
            <span>{mpLang.label}</span>
          </div>
        </div>

        <div>
          <h3 class="text-lg font-black text-gray-800 leading-tight">{mp.displayName}</h3>
          <p class="text-xs font-bold text-gray-400">
            @{mp.username} • {formatLastSeen(mp.lastActiveAt, mp.status)}
          </p>
          <p class="text-xs font-bold text-gray-600 mt-2 leading-relaxed">{mp.bio}</p>
        </div>

        <!-- Ringkasan Statistik Cepat (Ala ML) -->
        <div class="grid grid-cols-3 gap-2">
          <div class="p-2.5 rounded-2xl bg-sky-50 border border-sky-200 text-center">
            <p class="text-base font-black text-[#1899d6]">{mp.stats.xp}</p>
            <p class="text-[10px] font-extrabold text-gray-500">EXP</p>
          </div>
          <div class="p-2.5 rounded-2xl bg-orange-50 border border-orange-200 text-center">
            <p class="text-base font-black text-orange-500">{mp.stats.streak >= 3 ? mp.stats.streak : 0}h</p>
            <p class="text-[10px] font-extrabold text-gray-500">Streak</p>
          </div>
          <div class="p-2.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-center">
            <p class="text-base font-black text-[#58a700]">{mp.stats.accuracyPercent}%</p>
            <p class="text-[10px] font-extrabold text-gray-500">Akurasi</p>
          </div>
        </div>

        <!-- Tombol Aksi: Detail Profil Lengkap & Pesan Pribadi -->
        <div class="grid grid-cols-2 gap-2.5 pt-1">
          <button
            type="button"
            onclick={() => openFriendFullProfile(mp)}
            class="duo-btn duo-green py-2.5 text-xs gap-1.5"
          >
            <FlatIcon name="chart" sizeClass="w-3.5 h-3.5" />
            <span>Detail</span>
          </button>
          <button
            type="button"
            onclick={() => selectFriend(mp, 'chat')}
            class="duo-btn duo-blue py-2.5 text-xs gap-1.5"
          >
            <FlatIcon name="chat" sizeClass="w-3.5 h-3.5" />
            <span>Pesan</span>
          </button>
        </div>
      </div>
    </div>
  </div>
{/if}

<!-- ================= MODAL CEK REQUEST PERTEMANAN ================= -->
{#if showRequestsModal}
  <div
    role="dialog"
    aria-modal="true"
    aria-label="Cek Request Pertemanan"
    tabindex="-1"
    onkeydown={(e) => {
      if (e.key === 'Escape') showRequestsModal = false;
    }}
    class="fixed inset-0 z-50 flex items-center justify-center p-4"
  >
    <button
      type="button"
      aria-label="Tutup modal cek request"
      onclick={() => (showRequestsModal = false)}
      class="fixed inset-0 bg-black/50 backdrop-blur-[1px] border-0 cursor-default"
    ></button>

    <div class="relative z-10 w-full max-w-lg rounded-3xl overflow-hidden bg-white border-2 border-gray-200 border-b-4 shadow-xl animate-pop">
      <div class="px-5 py-4 border-b-2 border-gray-100 flex items-center justify-between gap-3">
        <div>
          <h3 class="text-lg font-black text-gray-800">Cek Request Pertemanan</h3>
          <p class="text-[11px] font-bold text-gray-400">
            Periksa permintaan pertemanan yang masuk atau sedang menunggu konfirmasi.
          </p>
        </div>
        <button
          type="button"
          onclick={() => (showRequestsModal = false)}
          aria-label="Tutup"
          class="w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-500 font-black text-sm flex items-center justify-center cursor-pointer"
        >
          ✕
        </button>
      </div>

      <div class="p-5 space-y-5 max-h-[70vh] overflow-y-auto">
        <!-- Permintaan Masuk -->
        <div class="space-y-2.5">
          <div class="flex items-center justify-between gap-2">
            <div>
              <p class="text-xs font-black uppercase tracking-wider text-amber-600">
                Permintaan Masuk ({incomingRequests.length})
              </p>
              {#if lastCheckedLabel && !isCheckingRequests}
                <p class="text-[11px] font-bold text-gray-400">{lastCheckedLabel}</p>
              {/if}
            </div>
            <button
              type="button"
              disabled={isCheckingRequests}
              onclick={() => void openRequestsChecker(true)}
              class="text-xs font-black text-[#1cb0f6] hover:underline cursor-pointer disabled:opacity-50"
            >
              {isCheckingRequests ? 'Memeriksa...' : '↻ Periksa Ulang'}
            </button>
          </div>

          {#if incomingRequests.length === 0}
            <div class="p-4 rounded-2xl border-2 border-dashed border-gray-200 bg-gray-50 text-center text-xs font-bold text-gray-400">
              Belum ada permintaan pertemanan masuk saat ini.
            </div>
          {:else}
            <div class="space-y-2.5">
              {#each incomingRequests as req}
                {@const reqTheme = buildDiscordThemeStyles(req.user.profileTheme)}
                <div
                  class="p-3 rounded-2xl border-2 flex items-center justify-between gap-3 relative overflow-hidden"
                  style="background: {reqTheme.softListBg}; border-color: {reqTheme.cardBorderColor};"
                >
                  <div class="absolute inset-x-0 top-0 h-1" style="background: {reqTheme.bannerGradient};"></div>
                  <div class="flex items-center gap-3 min-w-0 pt-0.5">
                    <UserAvatar src={req.user.avatarUrl} alt={req.user.displayName} sizeClass="w-11 h-11" />
                    <div class="min-w-0">
                      <p class="text-sm font-black text-gray-800 truncate">{req.user.displayName}</p>
                      <p class="text-[11px] font-bold text-gray-500 truncate">
                        @{req.user.username} • {req.user.stats.xp} EXP
                      </p>
                    </div>
                  </div>
                  <div class="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onclick={() => void handleRespondRequest(req.pairId, 'accept')}
                      class="duo-btn duo-green px-3 py-1.5 text-[11px]"
                    >
                      Terima
                    </button>
                    <button
                      type="button"
                      onclick={() => void handleRespondRequest(req.pairId, 'reject')}
                      class="duo-btn duo-outline px-3 py-1.5 text-[11px] bg-white!"
                    >
                      Tolak
                    </button>
                  </div>
                </div>
              {/each}
            </div>
          {/if}
        </div>

        <!-- Permintaan Terkirim (Outgoing) -->
        <div class="space-y-2.5 pt-2 border-t border-gray-100">
          <p class="text-xs font-black uppercase tracking-wider text-gray-400">
            Menunggu Konfirmasi Teman ({outgoingRequests.length})
          </p>
          {#if outgoingRequests.length === 0}
            <p class="text-xs font-bold text-gray-400">Tidak ada permintaan keluar yang menunggu.</p>
          {:else}
            <div class="space-y-2">
              {#each outgoingRequests as req}
                <div class="p-3 rounded-2xl border border-gray-200 bg-gray-50 flex items-center justify-between gap-2.5">
                  <div class="flex items-center gap-2.5 min-w-0">
                    <UserAvatar src={req.user.avatarUrl} alt={req.user.displayName} sizeClass="w-9 h-9" />
                    <div class="min-w-0">
                      <p class="text-xs font-black text-gray-800 truncate">{req.user.displayName}</p>
                      <p class="text-[10px] font-bold text-gray-500 truncate">@{req.user.username}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onclick={() => void handleRespondRequest(req.pairId, 'reject')}
                    class="duo-btn duo-outline px-3 py-1 text-[10px] text-rose-500 bg-white! shrink-0"
                  >
                    Batalkan
                  </button>
                </div>
              {/each}
            </div>
          {/if}
        </div>
      </div>
    </div>
  </div>
{/if}
