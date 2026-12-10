import type { FriendProfile } from './friends';

export interface LeaderboardEntry {
  id: string;
  name: string;
  username: string;
  avatarUrl: string;
  rankTitle: string;
  weeklyXp: number;
  totalXp: number;
  isMe: boolean;
  isFriend: boolean;
  status: 'online' | 'offline';
}

/**
 * Mengembalikan tanggal hari Senin (awal minggu ISO) dalam format YYYY-MM-DD
 * berdasarkan waktu lokal pengguna. Setiap Senin pukul 00:00 weekKey berubah
 * sehingga papan skor Global dan Teman otomatis ter-reset.
 */
export function getWeekKey(date = new Date()): string {
  const local = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const day = local.getDay(); // 0 = Minggu, 1 = Senin, ..., 6 = Sabtu
  const diffToMonday = day === 0 ? -6 : 1 - day;
  local.setDate(local.getDate() + diffToMonday);
  const y = local.getFullYear();
  const m = String(local.getMonth() + 1).padStart(2, '0');
  const d = String(local.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getWeekStartMs(weekKeyOrDate: string | Date = new Date()): number {
  if (weekKeyOrDate instanceof Date) {
    const mondayKey = getWeekKey(weekKeyOrDate);
    return getWeekStartMs(mondayKey);
  }
  const parts = weekKeyOrDate.split('-').map((n) => Number(n));
  if (parts.length === 3 && parts.every((n) => Number.isFinite(n))) {
    return new Date(parts[0], parts[1] - 1, parts[2], 0, 0, 0, 0).getTime();
  }
  return getWeekStartMs(new Date());
}

export function getWeekRangeLabel(weekKey: string): string {
  const startMs = getWeekStartMs(weekKey);
  const start = new Date(startMs);
  const end = new Date(startMs);
  end.setDate(end.getDate() + 6);
  const fmt = (d: Date) =>
    d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
  return `${fmt(start)} – ${fmt(end)}`;
}

export function getNextWeekResetCountdownLabel(now = new Date()): string {
  const mondayMs = getWeekStartMs(now);
  const nextMonday = new Date(mondayMs);
  nextMonday.setDate(nextMonday.getDate() + 7);
  const diffMs = Math.max(60_000, nextMonday.getTime() - now.getTime());
  const days = Math.floor(diffMs / 86_400_000);
  const hours = Math.floor((diffMs % 86_400_000) / 3_600_000);
  if (days >= 1) return `${days}H ${hours}J`;
  if (hours >= 1) return `${hours}J`;
  const mins = Math.max(1, Math.floor(diffMs / 60_000));
  return `${mins}M`;
}

/**
 * Menghitung EXP mingguan efektif untuk satu pengguna.
 * - Jika pengguna memiliki weeklyXpWeekKey: cocok dengan minggu aktif -> weeklyXp, jika beda -> 0 (auto-reset).
 * - Jika data lama belum punya weeklyXpWeekKey: gunakan total xp hanya bila aktif di minggu berjalan,
 *   lalu otomatis 0 saat minggu berganti.
 */
export function resolveUserWeeklyXp(
  user: Pick<FriendProfile, 'lastActiveAt' | 'stats'>,
  activeWeekKey: string,
  activeWeekStartMs = getWeekStartMs(activeWeekKey)
): number {
  const st = user.stats;
  if (!st) return 0;

  if (st.weeklyXpWeekKey) {
    return st.weeklyXpWeekKey === activeWeekKey
      ? Math.max(0, Number(st.weeklyXp) || 0)
      : 0;
  }

  if ((Number(user.lastActiveAt) || 0) >= activeWeekStartMs) {
    return Math.max(0, Number(st.xp) || 0);
  }

  return 0;
}

export function buildWeeklyLeaderboardEntries(params: {
  users: FriendProfile[];
  currentUserId: string;
  friendIds: Set<string>;
  activeWeekKey: string;
  activeWeekStartMs?: number;
  scope: 'global' | 'friends';
}): LeaderboardEntry[] {
  const { users, currentUserId, friendIds, activeWeekKey, scope } = params;
  const weekStartMs = params.activeWeekStartMs ?? getWeekStartMs(activeWeekKey);

  const filtered =
    scope === 'friends'
      ? users.filter((u) => u.id === currentUserId || friendIds.has(u.id))
      : users;

  const entries: LeaderboardEntry[] = filtered.map((u) => {
    const isMe = u.id === currentUserId;
    return {
      id: u.id,
      name: u.displayName || u.username || 'Pengguna ExCode',
      username: u.username || '',
      avatarUrl: u.avatarUrl || '',
      rankTitle: u.stats?.rankTitle || 'Perintis Kode',
      weeklyXp: resolveUserWeeklyXp(u, activeWeekKey, weekStartMs),
      totalXp: Math.max(0, Number(u.stats?.xp) || 0),
      isMe,
      isFriend: !isMe && friendIds.has(u.id),
      status: u.status
    };
  });

  // Patokan peringkat papan skor: EXP terbesar berada di posisi teratas
  return entries.sort((a, b) => {
    if (b.weeklyXp !== a.weeklyXp) return b.weeklyXp - a.weeklyXp;
    if (b.totalXp !== a.totalXp) return b.totalXp - a.totalXp;
    if (a.isMe !== b.isMe) return a.isMe ? -1 : 1;
    return a.name.localeCompare(b.name, 'id');
  });
}
