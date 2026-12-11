export type RewardType = 'xp' | 'energy' | 'hearts' | 'streak';

export interface AdminRewardItem {
  id: string;
  title: string;
  description?: string;
  reward_type: RewardType;
  amount: number;
  weight: number;
  is_active: boolean;
  created_by?: string;
  updated_at: number;
}

export interface UserRewardGrant {
  id: string;
  user_id: string;
  reward_id: string;
  title: string;
  description?: string;
  reward_type: RewardType;
  amount: number;
  granted_by: string;
  claimed: boolean;
  created_at: number;
  claimed_at?: number;
}

function buildAdminHeaders(email?: string | null, ghLogin?: string | null): Record<string, string> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (email) headers['X-Admin-Email'] = email;
  if (ghLogin) headers['X-Admin-Github'] = ghLogin;
  return headers;
}

export async function fetchAdminRewardPool(
  adminEmail?: string | null,
  adminGithubLogin?: string | null
): Promise<AdminRewardItem[]> {
  const res = await fetch('/api/admin/rewards', {
    credentials: 'include',
    headers: buildAdminHeaders(adminEmail, adminGithubLogin)
  });
  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.success || !Array.isArray(json.data)) return [];
  return json.data as AdminRewardItem[];
}

export async function saveAdminRewardItem(params: {
  item: AdminRewardItem;
  adminEmail?: string | null;
  adminGithubLogin?: string | null;
}): Promise<AdminRewardItem> {
  const res = await fetch('/api/admin/rewards', {
    method: 'POST',
    credentials: 'include',
    headers: buildAdminHeaders(params.adminEmail, params.adminGithubLogin),
    body: JSON.stringify(params.item)
  });
  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.success || !json.data) {
    throw new Error(json?.message || 'Gagal menyimpan reward.');
  }
  return json.data as AdminRewardItem;
}

export async function deleteAdminRewardItem(params: {
  rewardId: string;
  adminEmail?: string | null;
  adminGithubLogin?: string | null;
}): Promise<void> {
  await fetch(`/api/admin/rewards?id=${encodeURIComponent(params.rewardId)}`, {
    method: 'DELETE',
    credentials: 'include',
    headers: buildAdminHeaders(params.adminEmail, params.adminGithubLogin)
  });
}

export async function grantRandomRewardToUsers(params: {
  targetUserId: string; // specific user ID or "all"
  adminEmail?: string | null;
  adminGithubLogin?: string | null;
}): Promise<{ message: string; granted: UserRewardGrant[] }> {
  const res = await fetch('/api/admin/rewards/grant-random', {
    method: 'POST',
    credentials: 'include',
    headers: buildAdminHeaders(params.adminEmail, params.adminGithubLogin),
    body: JSON.stringify({ target_user_id: params.targetUserId })
  });
  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.success) {
    throw new Error(json?.message || 'Gagal mengirim hadiah acak.');
  }
  return {
    message: json.message || 'Hadiah acak terkirim!',
    granted: Array.isArray(json.data) ? (json.data as UserRewardGrant[]) : []
  };
}

export async function fetchPendingUserRewards(userId: string): Promise<UserRewardGrant[]> {
  if (!userId || userId === 'guest') return [];
  try {
    const res = await fetch(`/api/rewards/pending?user_id=${encodeURIComponent(userId)}`);
    const json = await res.json().catch(() => null);
    return res.ok && json?.success && Array.isArray(json.data)
      ? (json.data as UserRewardGrant[])
      : [];
  } catch {
    return [];
  }
}

export async function claimUserRewardGrant(userId: string, grantId: string): Promise<void> {
  if (!userId || !grantId) return;
  await fetch('/api/rewards/claim', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ user_id: userId, grant_id: grantId })
  }).catch(() => {});
}
