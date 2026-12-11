import {
  fetchCloudHyperFamilyMembership,
  subscribeCloudHyperFamilyMembership,
  upsertCloudHyperFamily,
  type CloudHyperFamilyRecord
} from './firebase';

export type HyperPlanId = 'trial' | 'monthly' | 'yearly';

export interface HyperPlanSpec {
  id: HyperPlanId;
  name: string;
  priceIdr: number;
  durationDays: number;
  periodLabel: string;
  badge: string;
  description: string;
}

export interface HyperFamilyMember {
  id: string;
  username: string;
  displayName: string;
  avatarUrl?: string;
  addedAt: number;
}

export interface HyperSubscriptionState {
  planId: HyperPlanId | null;
  startedAt: number;
  expiresAt: number;
  hasUsedTrial: boolean;
  familyMembers: HyperFamilyMember[];
  lastWeeklyRewardWeekKey: string;
}

export type HyperFamilyRecord = CloudHyperFamilyRecord;

export const HYPER_FAMILY_MAX_MEMBERS = 3;
export const HYPER_WEEKLY_DIAMOND_REWARD = 25;

export const HYPER_PLANS: HyperPlanSpec[] = [
  {
    id: 'trial',
    name: 'Paket Uji Coba',
    priceIdr: 5000,
    durationDays: 30,
    periodLabel: '1 Bulan Pertama',
    badge: 'Uji Coba • Hemat 80%',
    description: 'Nikmati seluruh fitur Hyper Code selama 1 bulan hanya Rp 5.000 (1x per akun).'
  },
  {
    id: 'monthly',
    name: 'Paket 1 Bulan',
    priceIdr: 25000,
    durationDays: 30,
    periodLabel: 'Per Bulan',
    badge: 'Lanjutan Bulanan',
    description: 'Paket bulanan reguler setelah menggunakan paket uji coba.'
  },
  {
    id: 'yearly',
    name: 'Paket 1 Tahun',
    priceIdr: 110000,
    durationDays: 365,
    periodLabel: 'Per Tahun',
    badge: 'Terbaik • Hemat 63%',
    description: 'Berlangganan 1 tahun penuh Hyper Code dengan harga paling hemat.'
  }
];

export const HYPER_BENEFITS = [
  {
    icon: 'shield-off',
    title: 'Bebas Iklan',
    description: 'Belajar dan bedah kode tanpa gangguan banner iklan di aplikasi.'
  },
  {
    icon: 'battery',
    title: 'Batre Maks. 25 & Nyawa Maks. 5',
    description: 'Kapasitas 25 Batre Energi dan 5 Nyawa, terisi ulang penuh tiap pergantian hari.'
  },
  {
    icon: 'users',
    title: 'Family Hyper Code (3 Teman)',
    description: 'Undang hingga 3 teman agar mereka ikut menikmati status Hyper Code.'
  },
  {
    icon: 'diamond',
    title: 'Reward +25 Diamond / Minggu',
    description: 'Dapatkan bonus 25 Diamond otomatis setiap pergantian minggu.'
  }
];

const HYPER_SUB_STORAGE_PREFIX = 'excode_hyper_sub_v1:';
const SHARED_HYPER_FAMILIES_KEY = 'excode_shared_hyper_families_v1';

export function createEmptyHyperSubscription(): HyperSubscriptionState {
  return {
    planId: null,
    startedAt: 0,
    expiresAt: 0,
    hasUsedTrial: false,
    familyMembers: [],
    lastWeeklyRewardWeekKey: ''
  };
}

export function normalizeHyperSubscription(
  raw?: Partial<HyperSubscriptionState> | null
): HyperSubscriptionState {
  if (!raw || typeof raw !== 'object') return createEmptyHyperSubscription();
  const planId =
    raw.planId === 'trial' || raw.planId === 'monthly' || raw.planId === 'yearly'
      ? raw.planId
      : null;
  const members = Array.isArray(raw.familyMembers)
    ? raw.familyMembers
        .filter((m) => m && typeof m.id === 'string' && m.id)
        .slice(0, HYPER_FAMILY_MAX_MEMBERS)
        .map((m) => ({
          id: String(m.id),
          username: String(m.username || ''),
          displayName: String(m.displayName || m.username || 'Teman ExCode'),
          avatarUrl: m.avatarUrl ? String(m.avatarUrl) : '',
          addedAt: Number(m.addedAt) || Date.now()
        }))
    : [];
  return {
    planId,
    startedAt: Math.max(0, Number(raw.startedAt) || 0),
    expiresAt: Math.max(0, Number(raw.expiresAt) || 0),
    hasUsedTrial: Boolean(raw.hasUsedTrial || planId === 'trial'),
    familyMembers: members,
    lastWeeklyRewardWeekKey:
      typeof raw.lastWeeklyRewardWeekKey === 'string' ? raw.lastWeeklyRewardWeekKey : ''
  };
}

export function isOwnHyperSubscriptionActive(
  sub: HyperSubscriptionState | null | undefined,
  nowMs = Date.now()
): boolean {
  return Boolean(sub && sub.planId && sub.expiresAt > nowMs);
}

export function formatRupiah(amount: number): string {
  return `Rp ${Math.max(0, Math.round(amount)).toLocaleString('id-ID')}`;
}

export function getHyperPlanById(planId: HyperPlanId | null | undefined): HyperPlanSpec | null {
  if (!planId) return null;
  return HYPER_PLANS.find((p) => p.id === planId) ?? null;
}

export function getRemainingDaysLabel(expiresAt: number, nowMs = Date.now()): string {
  const diff = Math.max(0, expiresAt - nowMs);
  const days = Math.max(1, Math.ceil(diff / 86_400_000));
  return `${days} hari tersisa`;
}

export function loadStoredHyperSubscription(scope: string): HyperSubscriptionState {
  try {
    const raw = localStorage.getItem(`${HYPER_SUB_STORAGE_PREFIX}${scope}`);
    if (raw) {
      return normalizeHyperSubscription(JSON.parse(raw));
    }
  } catch {
    // ignore storage errors
  }
  return createEmptyHyperSubscription();
}

export function saveStoredHyperSubscription(scope: string, sub: HyperSubscriptionState): void {
  try {
    localStorage.setItem(`${HYPER_SUB_STORAGE_PREFIX}${scope}`, JSON.stringify(sub));
  } catch {
    // ignore storage quota errors
  }
}

function loadSharedHyperFamilies(): Record<string, HyperFamilyRecord> {
  try {
    const raw = localStorage.getItem(SHARED_HYPER_FAMILIES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Record<string, HyperFamilyRecord>;
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch {
    // ignore
  }
  return {};
}

function saveSharedHyperFamilyLocal(record: HyperFamilyRecord): void {
  if (!record.ownerId) return;
  try {
    const all = loadSharedHyperFamilies();
    all[record.ownerId] = {
      ...record,
      members: record.members.slice(0, HYPER_FAMILY_MAX_MEMBERS).map((m) => ({
        ...m,
        avatarUrl:
          m.avatarUrl && m.avatarUrl.startsWith('data:') && m.avatarUrl.length > 4096
            ? ''
            : m.avatarUrl || ''
      }))
    };
    localStorage.setItem(SHARED_HYPER_FAMILIES_KEY, JSON.stringify(all));
  } catch {
    // ignore
  }
}

export function findLocalFamilyMembership(
  userId: string,
  nowMs = Date.now()
): HyperFamilyRecord | null {
  if (!userId || userId === 'guest') return null;
  const all = loadSharedHyperFamilies();
  let matched: HyperFamilyRecord | null = null;
  for (const rec of Object.values(all)) {
    if (
      rec &&
      rec.ownerId !== userId &&
      rec.expiresAt > nowMs &&
      Array.isArray(rec.memberIds) &&
      rec.memberIds.includes(userId)
    ) {
      if (!matched || rec.expiresAt > matched.expiresAt) {
        matched = rec;
      }
    }
  }
  return matched;
}

export async function syncHyperFamilyToServers(
  record: HyperFamilyRecord,
  isFirebaseAuth: boolean
): Promise<void> {
  const sanitized: HyperFamilyRecord = {
    ...record,
    memberIds: record.memberIds.slice(0, HYPER_FAMILY_MAX_MEMBERS),
    members: record.members.slice(0, HYPER_FAMILY_MAX_MEMBERS).map((m) => ({
      ...m,
      avatarUrl:
        m.avatarUrl && m.avatarUrl.startsWith('data:') && m.avatarUrl.length > 4096
          ? ''
          : m.avatarUrl || ''
    })),
    updatedAt: Date.now()
  };
  saveSharedHyperFamilyLocal(sanitized);

  const cloudPromise = isFirebaseAuth
    ? upsertCloudHyperFamily(sanitized).catch(() => false)
    : Promise.resolve(false);

  const backendPromise = fetch('/api/hyper/family', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      owner_id: sanitized.ownerId,
      owner_name: sanitized.ownerName,
      owner_username: sanitized.ownerUsername,
      plan_id: sanitized.planId,
      expires_at: sanitized.expiresAt,
      member_ids: sanitized.memberIds,
      members: sanitized.members.map((m) => ({
        id: m.id,
        username: m.username,
        display_name: m.displayName,
        avatar_url: m.avatarUrl || '',
        added_at: m.addedAt
      }))
    })
  }).catch(() => null);

  await Promise.all([cloudPromise, backendPromise]);
}

function mapServerFamilyRecord(raw: any): HyperFamilyRecord | null {
  if (!raw || !raw.owner_id) return null;
  return {
    ownerId: String(raw.owner_id),
    ownerName: String(raw.owner_name || raw.owner_username || 'Pemilik Hyper Code'),
    ownerUsername: String(raw.owner_username || ''),
    planId: String(raw.plan_id || 'monthly'),
    expiresAt: Number(raw.expires_at) || 0,
    memberIds: Array.isArray(raw.member_ids) ? raw.member_ids.map(String) : [],
    members: Array.isArray(raw.members)
      ? raw.members.map((m: any) => ({
          id: String(m.id || ''),
          username: String(m.username || ''),
          displayName: String(m.display_name || m.username || 'Teman ExCode'),
          avatarUrl: m.avatar_url ? String(m.avatar_url) : '',
          addedAt: Number(m.added_at) || Date.now()
        }))
      : [],
    updatedAt: Number(raw.updated_at) || Date.now()
  };
}

export async function resolveHyperFamilyMembership(
  userId: string,
  isFirebaseAuth: boolean,
  nowMs = Date.now()
): Promise<HyperFamilyRecord | null> {
  if (!userId || userId === 'guest') return null;
  let best = findLocalFamilyMembership(userId, nowMs);

  const cloudPromise = isFirebaseAuth
    ? fetchCloudHyperFamilyMembership(userId).catch(() => null)
    : Promise.resolve(null);

  const backendPromise = fetch(`/api/hyper/family?user_id=${encodeURIComponent(userId)}`)
    .then(async (r) => (r.ok ? await r.json().catch(() => null) : null))
    .catch(() => null);

  const [cloudRes, backendJson] = await Promise.all([cloudPromise, backendPromise]);

  if (cloudRes?.memberOf && cloudRes.memberOf.expiresAt > nowMs) {
    saveSharedHyperFamilyLocal(cloudRes.memberOf);
    if (!best || cloudRes.memberOf.expiresAt > best.expiresAt) {
      best = cloudRes.memberOf;
    }
  }

  if (backendJson?.success && backendJson.data?.member_of) {
    const mapped = mapServerFamilyRecord(backendJson.data.member_of);
    if (mapped && mapped.expiresAt > nowMs) {
      saveSharedHyperFamilyLocal(mapped);
      if (!best || mapped.expiresAt > best.expiresAt) {
        best = mapped;
      }
    }
  }

  return best;
}

export function subscribeHyperFamilyRealtime(
  userId: string,
  isFirebaseAuth: boolean,
  onChange: (rec: HyperFamilyRecord | null) => void
): () => void {
  if (!isFirebaseAuth || !userId || userId === 'guest') return () => {};
  return subscribeCloudHyperFamilyMembership(userId, (rec) => {
    if (rec) saveSharedHyperFamilyLocal(rec);
    onChange(rec);
  });
}
