import type { LanguageId } from './languages';
import {
  normalizeProfileTheme,
  PROFILE_THEME_PRESETS,
  type ProfileThemeConfig
} from './profileThemes';

export type FriendStatus = 'online' | 'offline';

export interface FriendStats {
  xp: number;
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
  avatarUrl?: string;
  status: FriendStatus;
  lastActiveAt: number;
  bio: string;
  badges: string[];
  profileTheme?: ProfileThemeConfig;
  stats: FriendStats;
}

export interface PrivateMessage {
  id: string;
  senderId: string;
  receiverId: string;
  text: string;
  createdAt: number;
  read: boolean;
}

const FRIENDS_STORAGE_PREFIX = 'excode_friends_v1:';
const MESSAGES_STORAGE_PREFIX = 'excode_friend_msgs_v1:';

export function createSeedFriends(now = Date.now()): FriendProfile[] {
  return [
    {
      id: 'friend:raka',
      username: 'rakapratama',
      displayName: 'Raka Pratama',
      status: 'online',
      lastActiveAt: now - 30_000,
      bio: 'Sedang bedah alur async JavaScript & Node.js.',
      badges: ['Penjelajah JS', 'Streak 7 Hari', 'Bug Hunter'],
      profileTheme: {
        presetId: 'sunset-amber',
        primaryColor: '#f59e0b',
        accentColor: '#ef4444'
      },
      stats: {
        xp: 480,
        streak: 7,
        energy: 8,
        hearts: 5,
        completedLessons: 14,
        correctQuizzes: 42,
        accuracyPercent: 92,
        favoriteLanguage: 'javascript',
        rankTitle: 'Arsitek Kode'
      }
    },
    {
      id: 'friend:sinta',
      username: 'sintawijaya',
      displayName: 'Sinta Wijaya',
      status: 'online',
      lastActiveAt: now - 45_000,
      bio: 'Fokus latihan Python & struktur data harian.',
      badges: ['Master Python', 'Rajin Misi'],
      profileTheme: {
        presetId: 'ocean-pulse',
        primaryColor: '#0ea5e9',
        accentColor: '#6366f1'
      },
      stats: {
        xp: 340,
        streak: 5,
        energy: 6,
        hearts: 5,
        completedLessons: 11,
        correctQuizzes: 31,
        accuracyPercent: 89,
        favoriteLanguage: 'python',
        rankTitle: 'Analis Alur'
      }
    },
    {
      id: 'friend:nadia',
      username: 'nadiakusuma',
      displayName: 'Nadia Kusuma',
      status: 'online',
      lastActiveAt: now - 15_000,
      bio: 'Suka tantangan cari bug PHP & TypeScript.',
      badges: ['Detektif Bug', 'Teman Aktif'],
      profileTheme: {
        presetId: 'berry-violet',
        primaryColor: '#8b5cf6',
        accentColor: '#ec4899'
      },
      stats: {
        xp: 290,
        streak: 6,
        energy: 7,
        hearts: 5,
        completedLessons: 9,
        correctQuizzes: 27,
        accuracyPercent: 90,
        favoriteLanguage: 'typescript',
        rankTitle: 'Pemburu Bug'
      }
    },
    {
      id: 'friend:bima',
      username: 'bimasaputra',
      displayName: 'Bima Saputra',
      status: 'offline',
      lastActiveAt: now - 42 * 60_000,
      bio: 'Lagi eksplorasi backend Go & REST API.',
      badges: ['Gopher Pemula'],
      profileTheme: {
        presetId: 'cyber-teal',
        primaryColor: '#14b8a6',
        accentColor: '#0284c7'
      },
      stats: {
        xp: 195,
        streak: 3,
        energy: 4,
        hearts: 4,
        completedLessons: 6,
        correctQuizzes: 18,
        accuracyPercent: 84,
        favoriteLanguage: 'go',
        rankTitle: 'Perintis Kode'
      }
    }
  ];
}

export function createSeedMessages(userId: string, now = Date.now()): Record<string, PrivateMessage[]> {
  return {
    'friend:raka': [
      {
        id: 'seed-msg-raka-1',
        senderId: 'friend:raka',
        receiverId: userId,
        text: 'Halo! Sudah coba Tantangan Batre Energi di menu Misi Harian hari ini?',
        createdAt: now - 12 * 60_000,
        read: false
      }
    ],
    'friend:sinta': [
      {
        id: 'seed-msg-sinta-1',
        senderId: 'friend:sinta',
        receiverId: userId,
        text: 'Kalau lagi bedah repo Python, cek bagian percabangan if-else ya, seru banget!',
        createdAt: now - 35 * 60_000,
        read: true
      }
    ]
  };
}

export function pickThemeForSeedOrUsername(idOrUsername: string): ProfileThemeConfig {
  const seeds = createSeedFriends();
  const seedMatch = seeds.find((s) => s.id === idOrUsername || s.username === idOrUsername);
  if (seedMatch?.profileTheme) return seedMatch.profileTheme;
  let hash = 0;
  for (let i = 0; i < idOrUsername.length; i++) {
    hash = (hash * 31 + idOrUsername.charCodeAt(i)) >>> 0;
  }
  const preset = PROFILE_THEME_PRESETS[hash % PROFILE_THEME_PRESETS.length];
  return {
    presetId: preset.id,
    primaryColor: preset.primaryColor,
    accentColor: preset.accentColor
  };
}

export function loadStoredFriends(scope: string): FriendProfile[] {
  try {
    const raw = localStorage.getItem(`${FRIENDS_STORAGE_PREFIX}${scope}`);
    if (raw) {
      const parsed = JSON.parse(raw) as FriendProfile[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.map((f) => ({
          ...f,
          profileTheme: f.profileTheme
            ? normalizeProfileTheme(f.profileTheme)
            : pickThemeForSeedOrUsername(f.id || f.username)
        }));
      }
    }
  } catch {
    // ignore storage errors
  }
  return createSeedFriends();
}

export function saveStoredFriends(scope: string, friends: FriendProfile[]): void {
  try {
    localStorage.setItem(`${FRIENDS_STORAGE_PREFIX}${scope}`, JSON.stringify(friends));
  } catch {
    // ignore storage errors
  }
}

export function loadStoredMessages(scope: string, userId: string): Record<string, PrivateMessage[]> {
  try {
    const raw = localStorage.getItem(`${MESSAGES_STORAGE_PREFIX}${scope}`);
    if (raw) {
      const parsed = JSON.parse(raw) as Record<string, PrivateMessage[]>;
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return createSeedMessages(userId);
}

export function saveStoredMessages(scope: string, threads: Record<string, PrivateMessage[]>): void {
  try {
    localStorage.setItem(`${MESSAGES_STORAGE_PREFIX}${scope}`, JSON.stringify(threads));
  } catch {
    // ignore storage errors
  }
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

export function buildSeedReply(friend: FriendProfile, userText: string): string {
  const lower = userText.toLowerCase();
  if (lower.includes('misi') || lower.includes('energi') || lower.includes('nyawa')) {
    return `Mantap! Aku juga baru klaim hadiah Misi Harian hari ini, sekarang EXP-ku ${friend.stats.xp}. Semangat kejar targetnya!`;
  }
  if (lower.includes('bug') || lower.includes('error') || lower.includes('kode')) {
    return `Coba bedah baris demi baris lewat menu Bedah Kode ya — biasanya bug kelihatan di kondisi if atau nilai awal variabel!`;
  }
  if (lower.includes('halo') || lower.includes('hai') || lower.includes('apa kabar')) {
    return `Halo! Kabar baik nih, lagi lanjut streak ${friend.stats.streak} hari di track ${friend.stats.favoriteLanguage.toUpperCase()}. Kamu lagi belajar bahasa apa?`;
  }
  return `Siap, pesanmu sudah kubaca! Yuk lanjut bedah kode & kumpulkan EXP bareng hari ini.`;
}

function mapServerFriend(raw: any): FriendProfile {
  const id = String(raw.id || '');
  const username = String(raw.username || '');
  const rawTheme = raw.profile_theme;
  const profileTheme = rawTheme
    ? normalizeProfileTheme({
        presetId: rawTheme.preset_id,
        primaryColor: rawTheme.primary_color,
        accentColor: rawTheme.accent_color
      })
    : pickThemeForSeedOrUsername(id || username);

  return {
    id,
    username,
    displayName: String(raw.display_name || raw.username || 'Teman ExCode'),
    avatarUrl: raw.avatar_url ? String(raw.avatar_url) : undefined,
    status: raw.status === 'online' ? 'online' : 'offline',
    lastActiveAt: Number(raw.last_active_at) || Date.now(),
    bio: String(raw.bio || 'Pembelajar di ExCode.'),
    badges: Array.isArray(raw.badges) ? raw.badges.map(String) : [],
    profileTheme,
    stats: {
      xp: Number(raw.stats?.xp) || 0,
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

export async function sendFriendsHeartbeat(payload: {
  userId: string;
  username: string;
  displayName: string;
  avatarUrl?: string;
  profileTheme?: ProfileThemeConfig;
  stats: FriendStats;
}): Promise<boolean> {
  try {
    const theme = normalizeProfileTheme(payload.profileTheme);
    const res = await fetch('/api/friends/heartbeat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        user_id: payload.userId,
        username: payload.username,
        display_name: payload.displayName,
        avatar_url: payload.avatarUrl || '',
        profile_theme: {
          preset_id: theme.presetId,
          primary_color: theme.primaryColor,
          accent_color: theme.accentColor
        },
        stats: {
          xp: payload.stats.xp,
          streak: payload.stats.streak,
          energy: payload.stats.energy,
          hearts: payload.stats.hearts,
          completed_lessons: payload.stats.completedLessons,
          correct_quizzes: payload.stats.correctQuizzes,
          accuracy_percent: payload.stats.accuracyPercent,
          favorite_language: payload.stats.favoriteLanguage,
          rank_title: payload.stats.rankTitle
        }
      })
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function fetchFriendsFromBackend(userId: string): Promise<FriendProfile[] | null> {
  try {
    const res = await fetch(`/api/friends/list?user_id=${encodeURIComponent(userId)}`);
    if (!res.ok) return null;
    const json = await res.json().catch(() => null);
    if (!json?.success || !Array.isArray(json.data?.friends)) return null;
    return json.data.friends.map(mapServerFriend);
  } catch {
    return null;
  }
}

export async function addFriendRemote(userId: string, username: string): Promise<FriendProfile | null> {
  try {
    const res = await fetch('/api/friends/add', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ user_id: userId, friend_username: username })
    });
    if (!res.ok) return null;
    const json = await res.json().catch(() => null);
    if (!json?.success || !json.data?.friend) return null;
    return mapServerFriend(json.data.friend);
  } catch {
    return null;
  }
}

export async function fetchMessagesRemote(userId: string, peerId: string): Promise<PrivateMessage[] | null> {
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

export async function sendMessageRemote(
  senderId: string,
  receiverId: string,
  text: string
): Promise<PrivateMessage | null> {
  try {
    const res = await fetch('/api/friends/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sender_id: senderId, receiver_id: receiverId, text })
    });
    if (!res.ok) return null;
    const json = await res.json().catch(() => null);
    if (!json?.success || !json.data?.message) return null;
    const m = json.data.message;
    return {
      id: String(m.id),
      senderId: String(m.sender_id),
      receiverId: String(m.receiver_id),
      text: String(m.text),
      createdAt: Number(m.created_at) || Date.now(),
      read: Boolean(m.read)
    };
  } catch {
    return null;
  }
}
