import type { LanguageId } from './languages';
import {
  DEFAULT_PROFILE_THEME,
  normalizeProfileTheme,
  type ProfileThemeConfig
} from './profileThemes';
import {
  fetchCloudFriendshipsOnce,
  fetchCloudUsersByIds,
  listCloudLeaderboardUsers,
  listCloudRegisteredUsers,
  makeFriendshipPairId,
  markCloudUserOffline,
  respondCloudFriendRequest,
  sendCloudChatMessage,
  sendCloudFriendRequest,
  subscribeCloudChatMessages,
  subscribeCloudFriendships,
  upsertCloudUserProfile,
  type CloudChatMessage,
  type CloudFriendshipRecord,
  type CloudUserRecord
} from './firebase';

export type FriendStatus = 'online' | 'offline';

export interface FriendStats {
  xp: number;
  weeklyXp?: number;
  weeklyXpWeekKey?: string;
  streak: number;
  energy: number;
  hearts: number;
  completedLessons: number;
  correctQuizzes: number;
  accuracyPercent: number;
  favoriteLanguage: LanguageId;
  rankTitle: string;
}

export interface FriendProfile {
  id: string;
  username: string;
  displayName: string;
  email?: string;
  avatarUrl?: string;
  status: FriendStatus;
  lastActiveAt: number;
  bio: string;
  badges: string[];
  profileTheme?: ProfileThemeConfig;
  stats: FriendStats;
}

export interface FriendRequestItem {
  pairId: string;
  createdAt: number;
  user: FriendProfile;
}

export interface PrivateMessage {
  id: string;
  senderId: string;
  receiverId: string;
  text: string;
  createdAt: number;
  read: boolean;
}

const LEGACY_DUMMY_PREFIXES = ['friend:raka', 'friend:sinta', 'friend:nadia', 'friend:bima', 'friend:custom:'];
const LEGACY_FRIENDS_PREFIX = 'excode_friends_v1:';
const LEGACY_MSGS_PREFIX = 'excode_friend_msgs_v1:';

const SHARED_USERS_KEY = 'excode_shared_users_v1';
const SHARED_FRIENDSHIPS_KEY = 'excode_shared_friendships_v1';
const SHARED_MESSAGES_KEY = 'excode_shared_messages_v1';
const CUSTOM_PROFILE_META_PREFIX = 'excode_profile_meta_v1:';

export function purgeLegacyDummyFriends(scope: string): void {
  try {
    const rawF = localStorage.getItem(`${LEGACY_FRIENDS_PREFIX}${scope}`);
    if (rawF) {
      const parsed = JSON.parse(rawF) as Array<{ id?: string }>;
      if (Array.isArray(parsed) && parsed.some((f) => LEGACY_DUMMY_PREFIXES.some((p) => (f.id || '').startsWith(p)))) {
        localStorage.removeItem(`${LEGACY_FRIENDS_PREFIX}${scope}`);
      }
    }
    const rawM = localStorage.getItem(`${LEGACY_MSGS_PREFIX}${scope}`);
    if (rawM) {
      const parsed = JSON.parse(rawM) as Record<string, unknown>;
      if (parsed && Object.keys(parsed).some((k) => LEGACY_DUMMY_PREFIXES.some((p) => k.startsWith(p)))) {
        localStorage.removeItem(`${LEGACY_MSGS_PREFIX}${scope}`);
      }
    }
  } catch {
    // ignore storage errors
  }
}

export function sanitizeUsername(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/^@+/, '')
    .replace(/[^a-z0-9._-]/g, '')
    .slice(0, 28);
}

export function deriveDefaultUsername(displayName: string, email?: string, githubLogin?: string, scope?: string): string {
  if (githubLogin) {
    const clean = sanitizeUsername(githubLogin);
    if (clean) return clean;
  }
  if (email && email.includes('@')) {
    const clean = sanitizeUsername(email.split('@')[0]);
    if (clean) return clean;
  }
  const fromName = sanitizeUsername(displayName.replace(/\s+/g, '_'));
  if (fromName) return fromName;
  return sanitizeUsername(scope || 'excode_user') || 'excode_user';
}

export function loadUserProfileMeta(scope: string): { username?: string; bio?: string } {
  try {
    const raw = localStorage.getItem(`${CUSTOM_PROFILE_META_PREFIX}${scope}`);
    if (raw) return JSON.parse(raw) as { username?: string; bio?: string };
  } catch {
    // ignore
  }
  return {};
}

export function saveUserProfileMeta(scope: string, meta: { username?: string; bio?: string }): void {
  try {
    localStorage.setItem(`${CUSTOM_PROFILE_META_PREFIX}${scope}`, JSON.stringify(meta));
  } catch {
    // ignore
  }
}

export function computeFriendStatus(lastActiveAt: number, explicitStatus?: string): FriendStatus {
  if (explicitStatus === 'offline') return 'offline';
  if (Date.now() - lastActiveAt <= 2 * 60_000) return 'online';
  return 'offline';
}

export function formatLastSeen(lastActiveAt: number, status: FriendStatus): string {
  if (status === 'online') return 'Online sekarang';
  const diffMs = Math.max(0, Date.now() - lastActiveAt);
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 1) return 'Baru saja offline';
  if (mins < 60) return `Offline • ${mins} menit lalu`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `Offline • ${hours} jam lalu`;
  const days = Math.floor(hours / 24);
  return `Offline • ${days} hari lalu`;
}

export function formatMessageTime(ts: number): string {
  try {
    return new Date(ts).toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch {
    return '';
  }
}

// ================= SHARED LOCAL REGISTRY (REAL MULTI-ACCOUNT FALLBACK) =================

function loadSharedUsers(): Record<string, FriendProfile> {
  try {
    const raw = localStorage.getItem(SHARED_USERS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Record<string, FriendProfile>;
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch {
    // ignore
  }
  return {};
}

function saveSharedUser(profile: FriendProfile): void {
  try {
    const all = loadSharedUsers();
    all[profile.id] = profile;
    localStorage.setItem(SHARED_USERS_KEY, JSON.stringify(all));
  } catch {
    // ignore
  }
}

function loadSharedFriendships(): Record<string, CloudFriendshipRecord> {
  try {
    const raw = localStorage.getItem(SHARED_FRIENDSHIPS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Record<string, CloudFriendshipRecord>;
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch {
    // ignore
  }
  return {};
}

function saveSharedFriendships(map: Record<string, CloudFriendshipRecord>): void {
  try {
    localStorage.setItem(SHARED_FRIENDSHIPS_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}

function loadSharedMessagesMap(): Record<string, PrivateMessage[]> {
  try {
    const raw = localStorage.getItem(SHARED_MESSAGES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Record<string, PrivateMessage[]>;
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch {
    // ignore
  }
  return {};
}

function saveSharedMessagesMap(map: Record<string, PrivateMessage[]>): void {
  try {
    localStorage.setItem(SHARED_MESSAGES_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}

export function loadLocalMessagesForPair(userId: string, peerId: string): PrivateMessage[] {
  const pairId = makeFriendshipPairId(userId, peerId);
  const all = loadSharedMessagesMap();
  return all[pairId] ?? [];
}

export function saveLocalMessageForPair(userId: string, peerId: string, msg: PrivateMessage): void {
  const pairId = makeFriendshipPairId(userId, peerId);
  const all = loadSharedMessagesMap();
  const existing = all[pairId] ?? [];
  if (!existing.some((m) => m.id === msg.id)) {
    all[pairId] = [...existing, msg].slice(-200);
    saveSharedMessagesMap(all);
  }
}

export function markLocalThreadRead(userId: string, peerId: string): void {
  const pairId = makeFriendshipPairId(userId, peerId);
  const all = loadSharedMessagesMap();
  const list = all[pairId];
  if (!list || !list.some((m) => m.senderId === peerId && !m.read)) return;
  all[pairId] = list.map((m) => (m.senderId === peerId ? { ...m, read: true } : m));
  saveSharedMessagesMap(all);
}

export function countLocalUnreadForUser(userId: string, friendIds: string[]): Record<string, number> {
  const all = loadSharedMessagesMap();
  const counts: Record<string, number> = {};
  for (const peerId of friendIds) {
    const pairId = makeFriendshipPairId(userId, peerId);
    const msgs = all[pairId] ?? [];
    counts[peerId] = msgs.filter((m) => m.senderId === peerId && !m.read).length;
  }
  return counts;
}

// ================= MAPPERS =================

function mapCloudUserToFriend(u: CloudUserRecord): FriendProfile {
  return {
    id: u.id,
    username: u.username,
    displayName: u.displayName,
    email: u.email,
    avatarUrl: u.avatarUrl,
    status: computeFriendStatus(u.lastActiveAt, u.status),
    lastActiveAt: u.lastActiveAt,
    bio: u.bio || 'Pembelajar di ExCode.',
    badges: Array.isArray(u.badges) ? u.badges : ['Pembelajar ExCode'],
    profileTheme: normalizeProfileTheme(u.profileTheme ?? DEFAULT_PROFILE_THEME),
    stats: {
      xp: Number(u.stats?.xp) || 0,
      weeklyXp:
        typeof u.stats?.weeklyXp === 'number' ? Math.max(0, Number(u.stats.weeklyXp)) : undefined,
      weeklyXpWeekKey: u.stats?.weeklyXpWeekKey ? String(u.stats.weeklyXpWeekKey) : undefined,
      streak: Number(u.stats?.streak) || 0,
      energy: Number(u.stats?.energy) || 0,
      hearts: Number(u.stats?.hearts) || 5,
      completedLessons: Number(u.stats?.completedLessons) || 0,
      correctQuizzes: Number(u.stats?.correctQuizzes) || 0,
      accuracyPercent: Number(u.stats?.accuracyPercent) || 85,
      favoriteLanguage: (u.stats?.favoriteLanguage || 'javascript') as LanguageId,
      rankTitle: u.stats?.rankTitle || 'Pembelajar Aktif'
    }
  };
}

function mapServerFriend(raw: any): FriendProfile {
  const rawTheme = raw.profile_theme;
  const lastActive = Number(raw.last_active_at) || Date.now();
  return {
    id: String(raw.id || ''),
    username: String(raw.username || ''),
    displayName: String(raw.display_name || raw.username || 'Pengguna ExCode'),
    email: raw.email ? String(raw.email) : undefined,
    avatarUrl: raw.avatar_url ? String(raw.avatar_url) : undefined,
    status: computeFriendStatus(lastActive, raw.status),
    lastActiveAt: lastActive,
    bio: String(raw.bio || 'Pembelajar di ExCode.'),
    badges: Array.isArray(raw.badges) ? raw.badges.map(String) : ['Pembelajar ExCode'],
    profileTheme: rawTheme
      ? normalizeProfileTheme({
          presetId: rawTheme.preset_id,
          primaryColor: rawTheme.primary_color,
          accentColor: rawTheme.accent_color
        })
      : { ...DEFAULT_PROFILE_THEME },
    stats: {
      xp: Number(raw.stats?.xp) || 0,
      weeklyXp:
        typeof raw.stats?.weekly_xp === 'number'
          ? Math.max(0, Number(raw.stats.weekly_xp))
          : undefined,
      weeklyXpWeekKey: raw.stats?.weekly_xp_week_key
        ? String(raw.stats.weekly_xp_week_key)
        : undefined,
      streak: Number(raw.stats?.streak) || 0,
      energy: Number(raw.stats?.energy) || 0,
      hearts: Number(raw.stats?.hearts) || 5,
      completedLessons: Number(raw.stats?.completed_lessons) || 0,
      correctQuizzes: Number(raw.stats?.correct_quizzes) || 0,
      accuracyPercent: Number(raw.stats?.accuracy_percent) || 85,
      favoriteLanguage: (raw.stats?.favorite_language || 'javascript') as LanguageId,
      rankTitle: String(raw.stats?.rank_title || 'Pembelajar Aktif')
    }
  };
}

// ================= PRESENCE & USER REGISTRATION =================

function toCloudRecord(p: FriendProfile): CloudUserRecord {
  const theme = normalizeProfileTheme(p.profileTheme);
  return {
    id: p.id,
    username: p.username,
    displayName: p.displayName,
    email: p.email || '',
    avatarUrl: p.avatarUrl || '',
    status: p.status,
    lastActiveAt: p.lastActiveAt,
    bio: p.bio,
    badges: p.badges,
    profileTheme: theme,
    stats: p.stats
  };
}

function toRelayUserPayload(p: FriendProfile) {
  const theme = normalizeProfileTheme(p.profileTheme);
  return {
    id: p.id,
    username: p.username,
    display_name: p.displayName,
    email: p.email || '',
    avatar_url: p.avatarUrl || '',
    status: p.status,
    last_active_at: p.lastActiveAt,
    bio: p.bio,
    badges: p.badges,
    profile_theme: {
      preset_id: theme.presetId,
      primary_color: theme.primaryColor,
      accent_color: theme.accentColor
    },
    stats: {
      xp: p.stats.xp,
      streak: p.stats.streak,
      energy: p.stats.energy,
      hearts: p.stats.hearts,
      completed_lessons: p.stats.completedLessons,
      correct_quizzes: p.stats.correctQuizzes,
      accuracy_percent: p.stats.accuracyPercent,
      favorite_language: p.stats.favoriteLanguage,
      rank_title: p.stats.rankTitle
    }
  };
}

function withTimeout<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((resolve) => setTimeout(() => resolve(fallback), ms))
  ]);
}

function broadcastFriendsEvent(type: string, detail?: Record<string, any>) {
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel('excode_friends_sync');
      ch.postMessage({ type, ...detail, ts: Date.now() });
      ch.close();
    }
  } catch {
    // ignore
  }
}

export function subscribeLocalFriendsBroadcast(onEvent: (data: any) => void): () => void {
  try {
    if (typeof BroadcastChannel === 'undefined') return () => {};
    const ch = new BroadcastChannel('excode_friends_sync');
    ch.onmessage = (ev) => onEvent(ev.data);
    return () => ch.close();
  } catch {
    return () => {};
  }
}

export function subscribeBackendFriendsStream(
  userId: string,
  onEvent: (event: { type: string; [key: string]: any }) => void
): () => void {
  if (!userId || typeof EventSource === 'undefined') return () => {};
  let es: EventSource | null = null;
  let closed = false;

  const connect = () => {
    if (closed) return;
    try {
      es = new EventSource(`/api/friends/stream?user_id=${encodeURIComponent(userId)}`);
      es.onmessage = (ev) => {
        try {
          const parsed = JSON.parse(ev.data);
          if (parsed && parsed.type && parsed.type !== 'connected') {
            onEvent(parsed);
          }
        } catch {
          // ignore malformed keepalive
        }
      };
    } catch {
      // ignore if EventSource fails
    }
  };

  connect();

  return () => {
    closed = true;
    es?.close();
  };
}

export async function registerAndHeartbeatUser(payload: {
  userId: string;
  username: string;
  displayName: string;
  email?: string;
  avatarUrl?: string;
  bio?: string;
  profileTheme: ProfileThemeConfig;
  stats: FriendStats;
  isFirebaseAuth: boolean;
}): Promise<{ cloudOk: boolean; backendOk: boolean; profile: FriendProfile }> {
  const now = Date.now();
  const theme = normalizeProfileTheme(payload.profileTheme);
  const profile: FriendProfile = {
    id: payload.userId,
    username: sanitizeUsername(payload.username) || 'excode_user',
    displayName: payload.displayName.trim() || 'Pengguna ExCode',
    email: payload.email || '',
    avatarUrl: payload.avatarUrl || '',
    status: 'online',
    lastActiveAt: now,
    bio: payload.bio?.trim() || 'Aktif belajar & bedah kode di ExCode.',
    badges: ['Pembelajar ExCode'],
    profileTheme: theme,
    stats: payload.stats
  };

  saveSharedUser(profile);

  const cloudPromise = payload.isFirebaseAuth
    ? withTimeout(upsertCloudUserProfile(toCloudRecord(profile)), 4000, false)
    : Promise.resolve(false);

  const backendPromise = fetch('/api/friends/heartbeat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      user_id: profile.id,
      username: profile.username,
      display_name: profile.displayName,
      email: profile.email,
      avatar_url: profile.avatarUrl,
      bio: profile.bio,
      profile_theme: {
        preset_id: theme.presetId,
        primary_color: theme.primaryColor,
        accent_color: theme.accentColor
      },
      stats: {
        xp: profile.stats.xp,
        weekly_xp: profile.stats.weeklyXp ?? 0,
        weekly_xp_week_key: profile.stats.weeklyXpWeekKey ?? '',
        streak: profile.stats.streak,
        energy: profile.stats.energy,
        hearts: profile.stats.hearts,
        completed_lessons: profile.stats.completedLessons,
        correct_quizzes: profile.stats.correctQuizzes,
        accuracy_percent: profile.stats.accuracyPercent,
        favorite_language: profile.stats.favoriteLanguage,
        rank_title: profile.stats.rankTitle
      }
    })
  })
    .then((r) => r.ok)
    .catch(() => false);

  const [cloudOk, backendOk] = await Promise.all([cloudPromise, backendPromise]);
  return { cloudOk, backendOk, profile };
}

export async function markUserOffline(userId: string, isFirebaseAuth: boolean): Promise<void> {
  if (!userId) return;
  try {
    const all = loadSharedUsers();
    if (all[userId]) {
      all[userId] = { ...all[userId], status: 'offline', lastActiveAt: Date.now() };
      localStorage.setItem(SHARED_USERS_KEY, JSON.stringify(all));
    }
  } catch {
    // ignore
  }

  if (isFirebaseAuth) {
    await markCloudUserOffline(userId);
  }
}

// ================= SEARCH REGISTERED USERS =================

const DIRECTORY_CACHE_TTL_MS = 45_000;
let directoryCache: {
  userId: string;
  fetchedAt: number;
  users: FriendProfile[];
} | null = null;

function filterAndSortDirectory(users: FriendProfile[], q: string): FriendProfile[] {
  const list = users.filter((u) => {
    if (!q) return true;
    return (
      u.username.toLowerCase().includes(q) ||
      u.displayName.toLowerCase().includes(q) ||
      (u.email && u.email.toLowerCase().includes(q))
    );
  });

  return list.sort((a, b) => {
    if (a.status !== b.status) return a.status === 'online' ? -1 : 1;
    return b.stats.xp - a.stats.xp;
  });
}

export async function searchRegisteredUsers(
  currentUserId: string,
  queryText: string,
  isFirebaseAuth: boolean,
  options?: { forceRefresh?: boolean }
): Promise<FriendProfile[]> {
  const q = queryText.trim().toLowerCase().replace(/^@+/, '');

  // Return cached directory immediately if still fresh (< 45s)
  if (
    !options?.forceRefresh &&
    directoryCache &&
    directoryCache.userId === currentUserId &&
    Date.now() - directoryCache.fetchedAt < DIRECTORY_CACHE_TTL_MS
  ) {
    return filterAndSortDirectory(directoryCache.users, q);
  }

  const merged = new Map<string, FriendProfile>();

  // 1. Shared local registered accounts on this browser
  for (const u of Object.values(loadSharedUsers())) {
    if (u.id && u.id !== currentUserId) {
      merged.set(u.id, {
        ...u,
        status: computeFriendStatus(u.lastActiveAt, u.status),
        profileTheme: normalizeProfileTheme(u.profileTheme)
      });
    }
  }

  // 2 & 3. Jalankan Firestore & Backend secara paralel dengan batas waktu singkat
  const cloudPromise = isFirebaseAuth
    ? withTimeout(listCloudRegisteredUsers(currentUserId), 3000, null)
    : Promise.resolve(null);

  const backendPromise = (async () => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2500);
    try {
      const res = await fetch(
        `/api/friends/search?user_id=${encodeURIComponent(currentUserId)}&q=`,
        { signal: controller.signal }
      );
      if (!res.ok) return null;
      const json = await res.json().catch(() => null);
      return json?.success && Array.isArray(json.data?.users) ? json.data.users : null;
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  })();

  const [cloudUsers, backendUsers] = await Promise.all([cloudPromise, backendPromise]);

  if (cloudUsers) {
    for (const cu of cloudUsers) {
      const mapped = mapCloudUserToFriend(cu);
      saveSharedUser(mapped);
      merged.set(mapped.id, mapped);
    }
  }

  if (backendUsers) {
    for (const raw of backendUsers) {
      const mapped = mapServerFriend(raw);
      if (mapped.id && mapped.id !== currentUserId) {
        saveSharedUser(mapped);
        merged.set(mapped.id, mapped);
      }
    }
  }

  const allUsers = Array.from(merged.values());
  directoryCache = {
    userId: currentUserId,
    fetchedAt: Date.now(),
    users: allUsers
  };

  return filterAndSortDirectory(allUsers, q);
}

function pickFresherUserProfile(existing: FriendProfile | undefined, incoming: FriendProfile): FriendProfile {
  if (!existing) return incoming;
  return incoming.lastActiveAt >= existing.lastActiveAt ? incoming : existing;
}

export async function fetchRealLeaderboardUsers(
  currentUserId: string,
  activeWeekKey: string
): Promise<{ users: FriendProfile[]; cloudAvailable: boolean }> {
  const merged = new Map<string, FriendProfile>();

  // 1. Akun terdaftar lokal di browser (tanpa dummy)
  for (const u of Object.values(loadSharedUsers())) {
    if (u.id) {
      merged.set(u.id, {
        ...u,
        status: computeFriendStatus(u.lastActiveAt, u.status),
        profileTheme: normalizeProfileTheme(u.profileTheme)
      });
    }
  }

  // 2. Cloud Firestore (pengguna nyata yang terdaftar di web / https://www.excode.biz.id/)
  let cloudAvailable = false;
  const cloudUsers = await listCloudLeaderboardUsers();
  if (cloudUsers) {
    cloudAvailable = true;
    for (const cu of cloudUsers) {
      const mapped = mapCloudUserToFriend(cu);
      saveSharedUser(mapped);
      merged.set(mapped.id, pickFresherUserProfile(merged.get(mapped.id), mapped));
    }
  }

  // 3. Go Backend leaderboard / directory (jika aktif)
  let loadedFromLeaderboardApi = false;
  try {
    const res = await fetch(`/api/leaderboard?week_key=${encodeURIComponent(activeWeekKey)}`);
    if (res.ok) {
      const json = await res.json().catch(() => null);
      if (json?.success && Array.isArray(json.data?.users)) {
        loadedFromLeaderboardApi = true;
        for (const raw of json.data.users) {
          const mapped = mapServerFriend(raw);
          if (mapped.id) {
            saveSharedUser(mapped);
            merged.set(mapped.id, pickFresherUserProfile(merged.get(mapped.id), mapped));
          }
        }
      }
    }
  } catch {
    // abaikan jika backend offline
  }

  if (!loadedFromLeaderboardApi && currentUserId) {
    try {
      const res = await fetch(
        `/api/friends/search?user_id=${encodeURIComponent(currentUserId)}&q=`
      );
      if (res.ok) {
        const json = await res.json().catch(() => null);
        if (json?.success && Array.isArray(json.data?.users)) {
          for (const raw of json.data.users) {
            const mapped = mapServerFriend(raw);
            if (mapped.id) {
              saveSharedUser(mapped);
              merged.set(mapped.id, pickFresherUserProfile(merged.get(mapped.id), mapped));
            }
          }
        }
      }
    } catch {
      // abaikan
    }
  }

  return { users: Array.from(merged.values()), cloudAvailable };
}

// ================= FRIENDSHIPS & FRIEND REQUESTS =================

export interface RealFriendsSnapshot {
  friends: FriendProfile[];
  incomingRequests: FriendRequestItem[];
  outgoingRequests: FriendRequestItem[];
  cloudOk: boolean;
}

export async function resolveFriendshipsSnapshot(
  currentUserId: string,
  cloudRecords: CloudFriendshipRecord[] | null,
  isFirebaseAuth: boolean,
  forceFetchCloud = false
): Promise<RealFriendsSnapshot> {
  const localMap = loadSharedFriendships();
  const combined = new Map<string, CloudFriendshipRecord>();

  for (const [k, v] of Object.entries(localMap)) {
    if (v.participants.includes(currentUserId)) {
      combined.set(k, v);
    }
  }

  let cloudOk = !isFirebaseAuth;
  let effectiveCloud = cloudRecords;
  if (isFirebaseAuth && (forceFetchCloud || effectiveCloud === null)) {
    const fetched = await withTimeout(fetchCloudFriendshipsOnce(currentUserId), 4000, null);
    if (fetched !== null) {
      effectiveCloud = fetched;
      cloudOk = true;
    }
  } else if (effectiveCloud !== null) {
    cloudOk = true;
  }

  if (effectiveCloud) {
    for (const r of effectiveCloud) {
      combined.set(r.id, r);
      localMap[r.id] = r;
    }
    saveSharedFriendships(localMap);
  }

  // Fetch peer profiles
  const peerIds = Array.from(combined.values())
    .map((r) => (r.fromUserId === currentUserId ? r.toUserId : r.fromUserId))
    .filter(Boolean);

  const profilesById = new Map<string, FriendProfile>();
  const sharedUsers = loadSharedUsers();
  for (const pid of peerIds) {
    if (sharedUsers[pid]) {
      profilesById.set(pid, {
        ...sharedUsers[pid],
        status: computeFriendStatus(sharedUsers[pid].lastActiveAt, sharedUsers[pid].status)
      });
    }
  }

  // Gunakan snapshot profil yang tertanam di dokumen friendship jika ada
  for (const rec of combined.values()) {
    const peerId = rec.fromUserId === currentUserId ? rec.toUserId : rec.fromUserId;
    const embedded = rec.fromUserId === currentUserId ? rec.toProfile : rec.fromProfile;
    if (embedded && !profilesById.has(peerId)) {
      profilesById.set(peerId, mapCloudUserToFriend(embedded));
    }
  }

  if (isFirebaseAuth && peerIds.length > 0) {
    const cloudProfiles = await withTimeout(fetchCloudUsersByIds(peerIds), 4000, {});
    for (const [pid, cu] of Object.entries(cloudProfiles)) {
      const mapped = mapCloudUserToFriend(cu);
      saveSharedUser(mapped);
      profilesById.set(pid, mapped);
    }
  }

  // Also check Go backend / Dev relay list
  const friends: FriendProfile[] = [];
  const incomingRequests: FriendRequestItem[] = [];
  const outgoingRequests: FriendRequestItem[] = [];

  try {
    const res = await fetch(`/api/friends/list?user_id=${encodeURIComponent(currentUserId)}`);
    if (res.ok) {
      const json = await res.json().catch(() => null);
      if (json?.success && json.data) {
        if (Array.isArray(json.data.friends)) {
          for (const raw of json.data.friends) {
            const p = mapServerFriend(raw);
            saveSharedUser(p);
            profilesById.set(p.id, p);
            const pairId = makeFriendshipPairId(currentUserId, p.id);
            combined.set(pairId, {
              id: pairId,
              fromUserId: currentUserId,
              toUserId: p.id,
              participants: [currentUserId, p.id].sort(),
              status: 'accepted',
              createdAt: Date.now(),
              updatedAt: Date.now()
            });
          }
        }
        if (Array.isArray(json.data.incoming_requests)) {
          for (const item of json.data.incoming_requests) {
            const p = mapServerFriend(item.user);
            saveSharedUser(p);
            profilesById.set(p.id, p);
            combined.set(item.pair_id, {
              id: item.pair_id,
              fromUserId: p.id,
              toUserId: currentUserId,
              participants: [currentUserId, p.id].sort(),
              status: 'pending',
              createdAt: Number(item.created_at) || Date.now(),
              updatedAt: Date.now()
            });
          }
        }
        if (Array.isArray(json.data.outgoing_requests)) {
          for (const item of json.data.outgoing_requests) {
            const p = mapServerFriend(item.user);
            saveSharedUser(p);
            profilesById.set(p.id, p);
            combined.set(item.pair_id, {
              id: item.pair_id,
              fromUserId: currentUserId,
              toUserId: p.id,
              participants: [currentUserId, p.id].sort(),
              status: 'pending',
              createdAt: Number(item.created_at) || Date.now(),
              updatedAt: Date.now()
            });
          }
        }
      }
    }
  } catch {
    // ignore backend unavailability
  }

  for (const rec of combined.values()) {
    const peerId = rec.fromUserId === currentUserId ? rec.toUserId : rec.fromUserId;
    const peer =
      profilesById.get(peerId) ?? {
        id: peerId,
        username: peerId.replace(/^uid:/, '').slice(0, 12),
        displayName: 'Pengguna ExCode',
        status: 'offline' as const,
        lastActiveAt: rec.updatedAt || rec.createdAt || Date.now(),
        bio: 'Pengguna ExCode terdaftar.',
        badges: ['Pembelajar ExCode'],
        profileTheme: { ...DEFAULT_PROFILE_THEME },
        stats: {
          xp: 120,
          streak: 1,
          energy: 5,
          hearts: 5,
          completedLessons: 0,
          correctQuizzes: 0,
          accuracyPercent: 85,
          favoriteLanguage: 'javascript' as LanguageId,
          rankTitle: 'Perintis Kode'
        }
      };

    if (rec.status === 'accepted') {
      friends.push(peer);
    } else if (rec.toUserId === currentUserId) {
      incomingRequests.push({ pairId: rec.id, createdAt: rec.createdAt, user: peer });
    } else {
      outgoingRequests.push({ pairId: rec.id, createdAt: rec.createdAt, user: peer });
    }
  }

  friends.sort((a, b) => {
    if (a.status !== b.status) return a.status === 'online' ? -1 : 1;
    return b.stats.xp - a.stats.xp;
  });

  return { friends, incomingRequests, outgoingRequests, cloudOk };
}

export async function sendRealFriendRequest(
  fromProfile: FriendProfile,
  targetUser: FriendProfile,
  isFirebaseAuth: boolean
): Promise<{
  status: 'accepted' | 'pending';
  cloudSaved: boolean;
  backendSaved: boolean;
  cloudError?: string;
}> {
  const fromUserId = fromProfile.id;
  saveSharedUser(fromProfile);
  saveSharedUser(targetUser);

  const pairId = makeFriendshipPairId(fromUserId, targetUser.id);
  const localMap = loadSharedFriendships();
  const existing = localMap[pairId];
  const now = Date.now();

  let status: 'accepted' | 'pending' = 'pending';
  if (existing?.status === 'accepted') {
    status = 'accepted';
  } else if (existing && existing.fromUserId === targetUser.id && existing.toUserId === fromUserId) {
    status = 'accepted';
    localMap[pairId] = { ...existing, status: 'accepted', updatedAt: now };
  } else {
    localMap[pairId] = {
      id: pairId,
      fromUserId,
      toUserId: targetUser.id,
      participants: [fromUserId, targetUser.id].sort(),
      status: 'pending',
      fromProfile: toCloudRecord(fromProfile),
      toProfile: toCloudRecord(targetUser),
      createdAt: now,
      updatedAt: now
    };
  }
  saveSharedFriendships(localMap);
  broadcastFriendsEvent('friend_request', { toUserId: targetUser.id, fromUserId });

  let cloudSaved = false;
  let cloudError: string | undefined;
  if (isFirebaseAuth) {
    const cloudRes = await withTimeout(
      sendCloudFriendRequest(
        fromUserId,
        targetUser.id,
        toCloudRecord(fromProfile),
        toCloudRecord(targetUser)
      ),
      4000,
      { status: null, error: 'timeout' }
    );
    if (cloudRes.status) {
      status = cloudRes.status;
      cloudSaved = true;
    } else {
      cloudError = cloudRes.error;
    }
  }

  let backendSaved = false;
  try {
    const res = await fetch('/api/friends/add', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        user_id: fromUserId,
        target_user_id: targetUser.id,
        friend_username: targetUser.username,
        from_profile: toRelayUserPayload(fromProfile),
        target_profile: toRelayUserPayload(targetUser)
      })
    });
    if (res.ok) {
      backendSaved = true;
      const json = await res.json().catch(() => null);
      if (json?.data?.friendship?.status === 'accepted') {
        status = 'accepted';
      }
    }
  } catch {
    // ignore if backend not updated
  }

  return { status, cloudSaved, backendSaved, cloudError };
}

export async function respondRealFriendRequest(
  currentUserId: string,
  pairId: string,
  action: 'accept' | 'reject' | 'remove',
  isFirebaseAuth: boolean
): Promise<void> {
  const localMap = loadSharedFriendships();
  if (action === 'accept') {
    if (localMap[pairId]) {
      localMap[pairId] = { ...localMap[pairId], status: 'accepted', updatedAt: Date.now() };
      saveSharedFriendships(localMap);
    }
  } else {
    delete localMap[pairId];
    saveSharedFriendships(localMap);
  }
  broadcastFriendsEvent('friends_update', { pairId, action });

  if (isFirebaseAuth) {
    await withTimeout(respondCloudFriendRequest(pairId, action), 4000, false);
  }

  try {
    await fetch('/api/friends/respond', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ user_id: currentUserId, pair_id: pairId, action })
    });
  } catch {
    // ignore
  }
}

export function subscribeFriendshipsRealtime(
  currentUserId: string,
  isFirebaseAuth: boolean,
  onRecords: (records: CloudFriendshipRecord[]) => void,
  onError?: (err: unknown) => void
): () => void {
  if (!isFirebaseAuth) return () => {};
  return subscribeCloudFriendships(currentUserId, onRecords, onError);
}

// ================= PRIVATE MESSAGES =================

export function subscribeMessagesRealtime(
  userId: string,
  peerId: string,
  isFirebaseAuth: boolean,
  onMessages: (msgs: PrivateMessage[]) => void
): () => void {
  if (!isFirebaseAuth) return () => {};
  return subscribeCloudChatMessages(userId, peerId, (cloudMsgs: CloudChatMessage[]) => {
    for (const m of cloudMsgs) {
      saveLocalMessageForPair(userId, peerId, m);
    }
    onMessages(cloudMsgs);
  });
}

export async function fetchMessagesFromBackend(userId: string, peerId: string): Promise<PrivateMessage[] | null> {
  try {
    const res = await fetch(
      `/api/friends/messages?user_id=${encodeURIComponent(userId)}&peer_id=${encodeURIComponent(peerId)}`
    );
    if (!res.ok) return null;
    const json = await res.json().catch(() => null);
    if (!json?.success || !Array.isArray(json.data?.messages)) return null;
    return json.data.messages.map((m: any) => ({
      id: String(m.id),
      senderId: String(m.sender_id),
      receiverId: String(m.receiver_id),
      text: String(m.text),
      createdAt: Number(m.created_at) || Date.now(),
      read: Boolean(m.read)
    }));
  } catch {
    return null;
  }
}

export async function sendRealPrivateMessage(
  senderId: string,
  receiverId: string,
  text: string,
  isFirebaseAuth: boolean
): Promise<PrivateMessage> {
  const msg: PrivateMessage = {
    id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    senderId,
    receiverId,
    text,
    createdAt: Date.now(),
    read: false
  };

  saveLocalMessageForPair(senderId, receiverId, msg);

  if (isFirebaseAuth) {
    await sendCloudChatMessage(msg);
  }

  try {
    const res = await fetch('/api/friends/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sender_id: senderId, receiver_id: receiverId, text })
    });
    if (res.ok) {
      const json = await res.json().catch(() => null);
      if (json?.success && json.data?.message) {
        return {
          id: String(json.data.message.id),
          senderId: String(json.data.message.sender_id),
          receiverId: String(json.data.message.receiver_id),
          text: String(json.data.message.text),
          createdAt: Number(json.data.message.created_at) || msg.createdAt,
          read: Boolean(json.data.message.read)
        };
      }
    }
  } catch {
    // ignore backend unavailability
  }

  return msg;
}
