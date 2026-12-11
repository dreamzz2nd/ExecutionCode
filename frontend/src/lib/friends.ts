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
  githubLogin?: string;
  selectedLanguages?: string[];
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

export const USERNAME_CHANGE_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000;

export interface UserProfileMeta {
  username?: string;
  bio?: string;
  usernameUpdatedAt?: number;
}

export function loadUserProfileMeta(scope: string): UserProfileMeta {
  try {
    const raw = localStorage.getItem(`${CUSTOM_PROFILE_META_PREFIX}${scope}`);
    if (raw) return JSON.parse(raw) as UserProfileMeta;
  } catch {
    // ignore
  }
  return {};
}

export function saveUserProfileMeta(scope: string, meta: UserProfileMeta): void {
  try {
    localStorage.setItem(`${CUSTOM_PROFILE_META_PREFIX}${scope}`, JSON.stringify(meta));
  } catch {
    // ignore
  }
}

export function getUsernameChangeCooldown(
  usernameUpdatedAt?: number,
  nowMs = Date.now()
): { canChange: boolean; remainingMs: number; remainingLabel: string } {
  if (!usernameUpdatedAt || usernameUpdatedAt <= 0) {
    return { canChange: true, remainingMs: 0, remainingLabel: '' };
  }
  const elapsed = Math.max(0, nowMs - usernameUpdatedAt);
  if (elapsed >= USERNAME_CHANGE_COOLDOWN_MS) {
    return { canChange: true, remainingMs: 0, remainingLabel: '' };
  }
  const remainingMs = USERNAME_CHANGE_COOLDOWN_MS - elapsed;
  const totalHours = Math.ceil(remainingMs / 3_600_000);
  const days = Math.floor(totalHours / 24);
  const hours = totalHours % 24;
  const remainingLabel =
    days > 0
      ? hours > 0
        ? `${days} hari ${hours} jam`
        : `${days} hari`
      : totalHours >= 1
        ? `${totalHours} jam`
        : `${Math.max(1, Math.ceil(remainingMs / 60_000))} menit`;
  return { canChange: false, remainingMs, remainingLabel };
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

const inMemoryDirectoryCache = new Map<string, FriendProfile>();
let inMemoryDirectoryHydrated = false;
let lastDirectoryNetworkFetchAt = 0;

function compactAvatarForStorage(avatarUrl?: string, maxDataUrlLen = 8192): string {
  if (!avatarUrl) return '';
  if (avatarUrl.startsWith('data:') && avatarUrl.length > maxDataUrlLen) {
    return '';
  }
  return avatarUrl;
}

function compactProfileForStorage(profile: FriendProfile): FriendProfile {
  return {
    ...profile,
    avatarUrl: compactAvatarForStorage(profile.avatarUrl)
  };
}

function hydrateDirectoryCacheOnce(): void {
  if (inMemoryDirectoryHydrated) return;
  inMemoryDirectoryHydrated = true;
  for (const u of Object.values(loadSharedUsers())) {
    if (u && u.id && !inMemoryDirectoryCache.has(u.id)) {
      inMemoryDirectoryCache.set(u.id, u);
    }
  }
}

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

export function saveSharedUser(profile: FriendProfile): void {
  if (!profile.id) return;
  const prev = inMemoryDirectoryCache.get(profile.id);
  const fullProfile: FriendProfile = {
    ...profile,
    avatarUrl: profile.avatarUrl || prev?.avatarUrl || ''
  };
  inMemoryDirectoryCache.set(profile.id, fullProfile);
  try {
    const all = loadSharedUsers();
    all[profile.id] = compactProfileForStorage(fullProfile);
    localStorage.setItem(SHARED_USERS_KEY, JSON.stringify(all));
  } catch {
    // ignore
  }
}

function saveSharedUsersBatch(profiles: FriendProfile[]): void {
  if (profiles.length === 0) return;
  for (const p of profiles) {
    if (!p.id) continue;
    const prev = inMemoryDirectoryCache.get(p.id);
    inMemoryDirectoryCache.set(p.id, {
      ...p,
      avatarUrl: p.avatarUrl || prev?.avatarUrl || ''
    });
  }
  try {
    const all = loadSharedUsers();
    for (const p of profiles) {
      if (p.id) {
        const mem = inMemoryDirectoryCache.get(p.id) ?? p;
        all[p.id] = compactProfileForStorage(mem);
      }
    }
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

export function upsertLocalFriendshipRecord(record: CloudFriendshipRecord): void {
  const canonicalId = makeFriendshipPairId(record.fromUserId, record.toUserId);
  const map = loadSharedFriendships();
  const prev = map[canonicalId];
  const nextStatus =
    prev?.status === 'accepted' && record.status === 'pending' ? 'accepted' : record.status;
  map[canonicalId] = {
    ...record,
    id: canonicalId,
    status: nextStatus
  };
  saveSharedFriendships(map);
}

const recentPairOverrides = new Map<string, { status: 'accepted' | 'removed'; ts: number }>();
const RECENT_PAIR_OVERRIDE_TTL_MS = 30_000;

function getRecentPairOverride(pairId: string): 'accepted' | 'removed' | null {
  const entry = recentPairOverrides.get(pairId);
  if (!entry) return null;
  if (Date.now() - entry.ts > RECENT_PAIR_OVERRIDE_TTL_MS) {
    recentPairOverrides.delete(pairId);
    return null;
  }
  return entry.status;
}

export function markFriendshipAcceptedLocally(
  currentUserId: string,
  peerId: string,
  peerProfile?: FriendProfile
): void {
  if (!currentUserId || !peerId) return;
  if (peerProfile) {
    saveSharedUser(peerProfile);
    inMemoryDirectoryCache.set(peerProfile.id, peerProfile);
  }
  const canonicalId = makeFriendshipPairId(currentUserId, peerId);
  recentPairOverrides.set(canonicalId, { status: 'accepted', ts: Date.now() });
  const map = loadSharedFriendships();
  const existing = map[canonicalId];
  const now = Date.now();
  map[canonicalId] = {
    id: canonicalId,
    fromUserId: existing?.fromUserId || peerId,
    toUserId: existing?.toUserId || currentUserId,
    participants: [currentUserId, peerId].sort(),
    status: 'accepted',
    ...(peerProfile ? { fromProfile: toCloudRecord(peerProfile) } : {}),
    createdAt: existing?.createdAt || now,
    updatedAt: now
  };
  saveSharedFriendships(map);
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
  const fav = (u.stats?.favoriteLanguage || 'javascript') as LanguageId;
  const langs = Array.isArray(u.selectedLanguages) && u.selectedLanguages.length > 0
    ? u.selectedLanguages.map(String)
    : [fav];
  return {
    id: u.id,
    username: u.username,
    displayName: u.displayName,
    email: u.email,
    avatarUrl: u.avatarUrl,
    githubLogin: u.githubLogin ? String(u.githubLogin) : undefined,
    selectedLanguages: langs,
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
      favoriteLanguage: fav,
      rankTitle: u.stats?.rankTitle || 'Pembelajar Aktif'
    }
  };
}

export function mapServerFriend(raw: any): FriendProfile {
  const rawTheme = raw.profile_theme;
  const lastActive = Number(raw.last_active_at) || Date.now();
  const fav = (raw.stats?.favorite_language || 'javascript') as LanguageId;
  const langs = Array.isArray(raw.selected_languages) && raw.selected_languages.length > 0
    ? raw.selected_languages.map(String)
    : [fav];
  return {
    id: String(raw.id || ''),
    username: String(raw.username || ''),
    displayName: String(raw.display_name || raw.username || 'Pengguna ExCode'),
    email: raw.email ? String(raw.email) : undefined,
    avatarUrl: raw.avatar_url ? String(raw.avatar_url) : undefined,
    githubLogin: raw.github_login ? String(raw.github_login) : undefined,
    selectedLanguages: langs,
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
      favoriteLanguage: fav,
      rankTitle: String(raw.stats?.rank_title || 'Pembelajar Aktif')
    }
  };
}

// ================= PRESENCE & USER REGISTRATION =================

function toCloudRecord(p: FriendProfile, compactAvatar = false): CloudUserRecord {
  const theme = normalizeProfileTheme(p.profileTheme);
  return {
    id: p.id,
    username: p.username,
    displayName: p.displayName,
    email: p.email || '',
    avatarUrl: compactAvatar ? compactAvatarForStorage(p.avatarUrl, 4096) : p.avatarUrl || '',
    ...(p.githubLogin ? { githubLogin: p.githubLogin } : {}),
    ...(p.selectedLanguages && p.selectedLanguages.length > 0
      ? { selectedLanguages: p.selectedLanguages }
      : {}),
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
    github_login: p.githubLogin || '',
    selected_languages: p.selectedLanguages ?? [],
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

async function fetchWithTimeout(input: RequestInfo | URL, init?: RequestInit, ms = 1500): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    return await fetch(input, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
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
  githubLogin?: string;
  selectedLanguages?: string[];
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
    githubLogin: payload.githubLogin || '',
    selectedLanguages:
      payload.selectedLanguages && payload.selectedLanguages.length > 0
        ? payload.selectedLanguages
        : [payload.stats.favoriteLanguage],
    status: 'online',
    lastActiveAt: now,
    bio: payload.bio?.trim() || 'Aktif belajar & bedah kode di ExCode.',
    badges: ['Pembelajar ExCode'],
    profileTheme: theme,
    stats: payload.stats
  };

  saveSharedUser(profile);

  const cloudPromise = payload.isFirebaseAuth
    ? withTimeout(upsertCloudUserProfile(toCloudRecord(profile)), 4500, false)
    : Promise.resolve(false);

  const backendPromise = fetchWithTimeout(
    '/api/friends/heartbeat',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        user_id: profile.id,
        username: profile.username,
        display_name: profile.displayName,
        email: profile.email,
        avatar_url: profile.avatarUrl,
        github_login: profile.githubLogin || '',
        selected_languages: profile.selectedLanguages ?? [],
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
    },
    1500
  )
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

function filterAndSortUsers(users: Iterable<FriendProfile>, currentUserId: string, q: string): FriendProfile[] {
  const cleanQ = q.trim().toLowerCase().replace(/^@+/, '');
  const list: FriendProfile[] = [];
  for (const u of users) {
    if (!u.id || u.id === currentUserId) continue;
    if (cleanQ) {
      const match =
        u.username.toLowerCase().includes(cleanQ) ||
        u.displayName.toLowerCase().includes(cleanQ) ||
        (u.email ? u.email.toLowerCase().includes(cleanQ) : false);
      if (!match) continue;
    }
    list.push({
      ...u,
      status: computeFriendStatus(u.lastActiveAt, u.status),
      profileTheme: normalizeProfileTheme(u.profileTheme)
    });
  }
  return list
    .sort((a, b) => {
      if (a.status !== b.status) return a.status === 'online' ? -1 : 1;
      return b.stats.xp - a.stats.xp;
    })
    .slice(0, 30);
}

export function getCachedRegisteredUsers(currentUserId: string, queryText: string): FriendProfile[] {
  hydrateDirectoryCacheOnce();
  return filterAndSortUsers(inMemoryDirectoryCache.values(), currentUserId, queryText);
}

export async function searchRegisteredUsers(
  currentUserId: string,
  queryText: string,
  isFirebaseAuth: boolean,
  options?: {
    forceCloud?: boolean;
    onPartial?: (users: FriendProfile[]) => void;
  }
): Promise<FriendProfile[]> {
  const q = queryText.trim().toLowerCase().replace(/^@+/, '');
  hydrateDirectoryCacheOnce();
  const merged = new Map<string, FriendProfile>();

  // 1. Data memori instan (0 ms, tanpa re-parse localStorage)
  for (const [id, u] of inMemoryDirectoryCache.entries()) {
    if (id !== currentUserId) {
      merged.set(id, u);
    }
  }
  if (merged.size > 0 && options?.onPartial) {
    options.onPartial(filterAndSortUsers(merged.values(), currentUserId, q));
  }

  // Jika cache jaringan baru saja disegarkan (< 15 detik) dan bukan paksa refresh, hindari query berat berulang saat mengetik
  if (!options?.forceCloud && merged.size > 0 && Date.now() - lastDirectoryNetworkFetchAt < 15_000) {
    return filterAndSortUsers(merged.values(), currentUserId, q);
  }

  const newlyFetched: FriendProfile[] = [];
  lastDirectoryNetworkFetchAt = Date.now();

  // 2. Jalankan relay backend & Cloud Firestore secara PARALEL (timeout ringkas agar UI responsif)
  const backendPromise = fetchWithTimeout(
    `/api/friends/search?user_id=${encodeURIComponent(currentUserId)}&q=${encodeURIComponent(q)}`,
    undefined,
    1200
  )
    .then(async (res) => {
      if (!res.ok) return;
      const json = await res.json().catch(() => null);
      if (json?.success && Array.isArray(json.data?.users)) {
        for (const raw of json.data.users) {
          const mapped = mapServerFriend(raw);
          if (mapped.id && mapped.id !== currentUserId) {
            inMemoryDirectoryCache.set(mapped.id, mapped);
            newlyFetched.push(mapped);
            merged.set(mapped.id, pickFresherUserProfile(merged.get(mapped.id), mapped));
          }
        }
        options?.onPartial?.(filterAndSortUsers(merged.values(), currentUserId, q));
      }
    })
    .catch(() => {
      // ignore if backend not available
    });

  const cloudPromise = isFirebaseAuth
    ? withTimeout(listCloudRegisteredUsers(currentUserId, Boolean(options?.forceCloud)), 1000, null).then(
        (cloudUsers) => {
          if (!cloudUsers) return;
          for (const cu of cloudUsers) {
            const mapped = mapCloudUserToFriend(cu);
            inMemoryDirectoryCache.set(mapped.id, mapped);
            newlyFetched.push(mapped);
            merged.set(mapped.id, pickFresherUserProfile(merged.get(mapped.id), mapped));
          }
          options?.onPartial?.(filterAndSortUsers(merged.values(), currentUserId, q));
        }
      )
    : Promise.resolve();

  // Prioritaskan backend aaPanel MySQL; tunggu cloud maksimal 1 detik hanya jika backend belum memberi hasil
  const backendDone = await backendPromise.then(() => merged.size > 0);
  if (!backendDone) {
    await cloudPromise;
  } else {
    void cloudPromise;
  }

  if (newlyFetched.length > 0) {
    saveSharedUsersBatch(newlyFetched);
  }

  return filterAndSortUsers(merged.values(), currentUserId, q);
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

  // 2. Prioritaskan Go Backend aaPanel + MySQL (/api/leaderboard), jalankan paralel dengan cloud timeout singkat (1.2s)
  let cloudAvailable = false;
  let loadedFromBackend = false;

  const backendLeaderboardPromise = fetchWithTimeout(
    `/api/leaderboard?week_key=${encodeURIComponent(activeWeekKey)}`,
    undefined,
    2500
  )
    .then(async (res) => {
      if (!res.ok) return false;
      const json = await res.json().catch(() => null);
      if (json?.success && Array.isArray(json.data?.users)) {
        for (const raw of json.data.users) {
          const mapped = mapServerFriend(raw);
          if (mapped.id) {
            saveSharedUser(mapped);
            merged.set(mapped.id, pickFresherUserProfile(merged.get(mapped.id), mapped));
          }
        }
        return true;
      }
      return false;
    })
    .catch(() => false);

  const cloudPromise = withTimeout(listCloudLeaderboardUsers(), 1200, null)
    .then((cloudUsers) => {
      if (!cloudUsers) return;
      cloudAvailable = true;
      for (const cu of cloudUsers) {
        const mapped = mapCloudUserToFriend(cu);
        saveSharedUser(mapped);
        merged.set(mapped.id, pickFresherUserProfile(merged.get(mapped.id), mapped));
      }
    })
    .catch(() => {});

  const [backendOk] = await Promise.all([backendLeaderboardPromise, cloudPromise]);
  loadedFromBackend = backendOk;
  if (loadedFromBackend) {
    cloudAvailable = true;
  }

  if (!loadedFromBackend && currentUserId) {
    try {
      const res = await fetchWithTimeout(
        `/api/friends/search?user_id=${encodeURIComponent(currentUserId)}&q=`,
        undefined,
        2000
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

  const upsertCombined = (rec: CloudFriendshipRecord) => {
    const peerId = rec.fromUserId === currentUserId ? rec.toUserId : rec.fromUserId;
    if (!peerId || peerId === currentUserId) return;
    const canonicalId = makeFriendshipPairId(currentUserId, peerId);
    const override = getRecentPairOverride(canonicalId);
    if (override === 'removed') return;

    let normalizedStatus = rec.status;
    if (override === 'accepted' && normalizedStatus === 'pending') {
      normalizedStatus = 'accepted';
    }

    const prev = combined.get(canonicalId);
    if (prev) {
      // Jangan pernah menurunkan status 'accepted' kembali ke 'pending' karena data cache/server yang tertinggal
      if (prev.status === 'accepted' && normalizedStatus === 'pending') {
        return;
      }
      if (prev.status === normalizedStatus && prev.updatedAt > (rec.updatedAt || 0)) {
        return;
      }
    }

    combined.set(canonicalId, {
      ...rec,
      id: canonicalId,
      participants: [currentUserId, peerId].sort(),
      status: normalizedStatus,
      fromProfile: rec.fromProfile ?? prev?.fromProfile,
      toProfile: rec.toProfile ?? prev?.toProfile
    });
  };

  for (const v of Object.values(localMap)) {
    if (v && Array.isArray(v.participants) && v.participants.includes(currentUserId)) {
      upsertCombined(v);
    }
  }

  let cloudOk = !isFirebaseAuth;
  let effectiveCloud = cloudRecords;

  // Prioritaskan Backend aaPanel MySQL (/api/friends/list); jalankan Cloud Firestore paralel tanpa menahan lama
  const cloudFetchPromise =
    isFirebaseAuth && (forceFetchCloud || effectiveCloud === null)
      ? withTimeout(fetchCloudFriendshipsOnce(currentUserId), 1200, null)
      : Promise.resolve(effectiveCloud);

  const backendListPromise = fetchWithTimeout(
    `/api/friends/list?user_id=${encodeURIComponent(currentUserId)}`,
    undefined,
    2500
  )
    .then(async (res) => (res.ok ? await res.json().catch(() => null) : null))
    .catch(() => null);

  const backendJson = await backendListPromise;
  const fetchedCloud = backendJson?.success
    ? await withTimeout(cloudFetchPromise, 400, null)
    : await cloudFetchPromise;
  if (backendJson?.success) {
    cloudOk = true;
  }

  if (fetchedCloud !== null) {
    effectiveCloud = fetchedCloud;
    cloudOk = true;
  } else if (cloudRecords !== null) {
    cloudOk = true;
  }

  const cloudCanonicalMap = new Map<string, CloudFriendshipRecord>();
  if (effectiveCloud) {
    for (const r of effectiveCloud) {
      const peerId = r.fromUserId === currentUserId ? r.toUserId : r.fromUserId;
      if (!peerId) continue;
      const canonicalId = makeFriendshipPairId(currentUserId, peerId);
      const tagged = { ...r, id: canonicalId, fromCloud: true } as CloudFriendshipRecord & { fromCloud?: boolean };
      cloudCanonicalMap.set(canonicalId, tagged);
      upsertCombined(tagged);
    }
  }

  hydrateDirectoryCacheOnce();
  const profilesById = new Map<string, FriendProfile>();
  const sharedUsers = loadSharedUsers();
  const newlyFetchedUsers: FriendProfile[] = [];

  for (const rec of combined.values()) {
    const peerId = rec.fromUserId === currentUserId ? rec.toUserId : rec.fromUserId;
    if (!peerId) continue;
    const cachedPeer = inMemoryDirectoryCache.get(peerId) ?? sharedUsers[peerId];
    if (cachedPeer && !profilesById.has(peerId)) {
      profilesById.set(peerId, {
        ...cachedPeer,
        status: computeFriendStatus(cachedPeer.lastActiveAt, cachedPeer.status)
      });
    }
    const embedded = rec.fromUserId === currentUserId ? rec.toProfile : rec.fromProfile;
    if (embedded && !profilesById.has(peerId)) {
      const mapped = mapCloudUserToFriend(embedded);
      profilesById.set(peerId, mapped);
      newlyFetchedUsers.push(mapped);
    }
  }

  const backendAcceptedIds = new Set<string>();
  // Merge data dari backend / relay terlebih dahulu agar peer yang sudah ada tidak perlu lookup Firestore tambahan
  if (backendJson?.success && backendJson.data) {
    if (Array.isArray(backendJson.data.friends)) {
      for (const raw of backendJson.data.friends) {
        const p = mapServerFriend(raw);
        newlyFetchedUsers.push(p);
        profilesById.set(p.id, p);
        const pairId = makeFriendshipPairId(currentUserId, p.id);
        backendAcceptedIds.add(pairId);
        upsertCombined({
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
    if (Array.isArray(backendJson.data.incoming_requests)) {
      for (const item of backendJson.data.incoming_requests) {
        const p = mapServerFriend(item.user);
        newlyFetchedUsers.push(p);
        profilesById.set(p.id, p);
        const pairId = makeFriendshipPairId(currentUserId, p.id);
        upsertCombined({
          id: pairId,
          fromUserId: p.id,
          toUserId: currentUserId,
          participants: [currentUserId, p.id].sort(),
          status: 'pending',
          createdAt: Number(item.created_at) || Date.now(),
          updatedAt: Date.now()
        });
      }
    }
    if (Array.isArray(backendJson.data.outgoing_requests)) {
      for (const item of backendJson.data.outgoing_requests) {
        const p = mapServerFriend(item.user);
        newlyFetchedUsers.push(p);
        profilesById.set(p.id, p);
        const pairId = makeFriendshipPairId(currentUserId, p.id);
        upsertCombined({
          id: pairId,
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

  // Hanya hapus record jika benar-benar pernah tersimpan di Cloud dan tidak ada lagi di Cloud (mis. teman menghapus),
  // JANGAN pernah menghapus pertemanan accepted yang bersumber dari backend/lokal akibat cold-start atau cache sementara.
  if (isFirebaseAuth && cloudOk && effectiveCloud !== null) {
    const now = Date.now();
    for (const [cid, rec] of Array.from(combined.entries())) {
      if (cloudCanonicalMap.has(cid)) continue;
      if (backendAcceptedIds.has(cid)) continue;
      if (getRecentPairOverride(cid) === 'accepted') continue;
      if (rec.status === 'accepted' && !(rec as CloudFriendshipRecord & { fromCloud?: boolean }).fromCloud) {
        continue;
      }
      if (now - (rec.updatedAt || rec.createdAt || 0) < RECENT_PAIR_OVERRIDE_TTL_MS) continue;
      combined.delete(cid);
    }
  }

  // Sinkronkan localMap hanya dengan record canonical terbaru agar tidak memicu glitch bolak-balik
  const nextLocalMap: Record<string, CloudFriendshipRecord> = {};
  for (const [k, v] of Object.entries(localMap)) {
    if (v && Array.isArray(v.participants) && !v.participants.includes(currentUserId)) {
      nextLocalMap[k] = v;
    }
  }
  for (const [cid, rec] of combined.entries()) {
    nextLocalMap[cid] = rec;
  }
  saveSharedFriendships(nextLocalMap);

  // Hanya fetch Cloud profil untuk peerId yang belum punya profil sama sekali
  const missingPeerIds = Array.from(
    new Set(
      Array.from(combined.values())
        .map((r) => (r.fromUserId === currentUserId ? r.toUserId : r.fromUserId))
        .filter((pid) => Boolean(pid) && !profilesById.has(pid))
    )
  );

  if (isFirebaseAuth && missingPeerIds.length > 0) {
    const cloudProfiles = await withTimeout(fetchCloudUsersByIds(missingPeerIds), 2500, {});
    for (const [pid, cu] of Object.entries(cloudProfiles)) {
      const mapped = mapCloudUserToFriend(cu);
      newlyFetchedUsers.push(mapped);
      profilesById.set(pid, mapped);
    }
  }

  if (newlyFetchedUsers.length > 0) {
    saveSharedUsersBatch(newlyFetchedUsers);
  }

  const friends: FriendProfile[] = [];
  const incomingRequests: FriendRequestItem[] = [];
  const outgoingRequests: FriendRequestItem[] = [];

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
          xp: 0,
          streak: 0,
          energy: 25,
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
      fromProfile: toCloudRecord(fromProfile, true),
      toProfile: toCloudRecord(targetUser, true),
      createdAt: now,
      updatedAt: now
    };
  }
  saveSharedFriendships(localMap);
  broadcastFriendsEvent('friend_request', { toUserId: targetUser.id, fromUserId });

  // Jalankan pengiriman ke Cloud Firestore dan Backend Relay (SSE push) secara PARALEL dengan payload ringkas
  const cloudPromise: Promise<{ status: 'accepted' | 'pending' | null; error?: string }> = isFirebaseAuth
    ? withTimeout(
        sendCloudFriendRequest(
          fromUserId,
          targetUser.id,
          toCloudRecord(fromProfile, true),
          toCloudRecord(targetUser, true)
        ),
        2500,
        { status: null, error: 'timeout' }
      )
    : Promise.resolve({ status: null });

  const backendPromise = fetchWithTimeout(
    '/api/friends/add',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        user_id: fromUserId,
        target_user_id: targetUser.id,
        friend_username: targetUser.username,
        from_profile: toRelayUserPayload(fromProfile),
        target_profile: toRelayUserPayload(targetUser)
      })
    },
    2000
  )
    .then(async (res) => {
      if (!res.ok) return { ok: false, accepted: false };
      const json = await res.json().catch(() => null);
      return { ok: true, accepted: json?.data?.friendship?.status === 'accepted' };
    })
    .catch(() => ({ ok: false, accepted: false }));

  // Prioritaskan Backend aaPanel MySQL (/api/friends/add) agar instan; Firestore tetap disinkronkan di background
  const backendRes = await backendPromise;
  if (backendRes.ok) {
    void cloudPromise;
    return {
      status: backendRes.accepted ? 'accepted' : status,
      cloudSaved: false,
      backendSaved: true
    };
  }

  const cloudRes = await cloudPromise;

  let cloudSaved = false;
  let cloudError: string | undefined;
  if (cloudRes.status) {
    status = cloudRes.status;
    cloudSaved = true;
  } else {
    cloudError = cloudRes.error;
  }

  const backendSaved = backendRes.ok;
  if (backendRes.accepted) {
    status = 'accepted';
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
  const altKey = pairId.includes('__')
    ? pairId.replace('__', '::')
    : pairId.includes('::')
      ? pairId.replace('::', '__')
      : '';
  const canonicalId = pairId.includes('::') ? pairId.replace('::', '__') : pairId;

  if (action === 'accept') {
    recentPairOverrides.set(canonicalId, { status: 'accepted', ts: Date.now() });
    const existing = localMap[canonicalId] ?? (altKey ? localMap[altKey] : undefined);
    if (existing) {
      localMap[canonicalId] = { ...existing, id: canonicalId, status: 'accepted', updatedAt: Date.now() };
      if (altKey && altKey !== canonicalId) delete localMap[altKey];
      saveSharedFriendships(localMap);
    }
  } else {
    recentPairOverrides.set(canonicalId, { status: 'removed', ts: Date.now() });
    delete localMap[pairId];
    delete localMap[canonicalId];
    if (altKey) delete localMap[altKey];
    saveSharedFriendships(localMap);
  }
  broadcastFriendsEvent('friends_update', { pairId: canonicalId, action });

  const cloudPromise = isFirebaseAuth
    ? withTimeout(respondCloudFriendRequest(canonicalId, action), 1500, false)
    : Promise.resolve(false);

  const backendPromise = fetchWithTimeout(
    '/api/friends/respond',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ user_id: currentUserId, pair_id: canonicalId, action })
    },
    1500
  ).catch(() => null);

  await Promise.all([cloudPromise, backendPromise]);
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

export function createClientPrivateMessage(
  senderId: string,
  receiverId: string,
  text: string
): PrivateMessage {
  return {
    id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    senderId,
    receiverId,
    text,
    createdAt: Date.now(),
    read: false
  };
}

export async function sendRealPrivateMessage(
  senderId: string,
  receiverId: string,
  text: string,
  isFirebaseAuth: boolean,
  existingMsg?: PrivateMessage
): Promise<PrivateMessage> {
  const msg = existingMsg ?? createClientPrivateMessage(senderId, receiverId, text);

  saveLocalMessageForPair(senderId, receiverId, msg);

  const cloudSendPromise = isFirebaseAuth
    ? withTimeout(sendCloudChatMessage(msg), 3500, false)
    : Promise.resolve(false);

  const backendSendPromise = fetchWithTimeout(
    '/api/friends/messages',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: msg.id, sender_id: senderId, receiver_id: receiverId, text })
    },
    3000
  ).catch(() => null);

  await Promise.all([cloudSendPromise, backendSendPromise]);
  return msg;
}
