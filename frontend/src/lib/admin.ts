import { deleteCloudUserAccount, listAllCloudUsers, updateCloudUserAdminFields } from './firebase';

export type UserRole = 'admin' | 'user';

export interface AdminRoleStatus {
  role: UserRole;
  is_admin: boolean;
  email?: string;
  github_login?: string;
}

export interface AiMetricEvent {
  timestamp: number;
  model: string;
  input_tokens: number;
  output_tokens: number;
  status: number;
  success: boolean;
}

export interface AiMetricsSnapshot {
  tier: string;
  model: string;
  total_input_tokens: number;
  total_output_tokens: number;
  total_requests: number;
  success_requests: number;
  error_503_count: number;
  error_other_count: number;
  current_rpm: number;
  peak_rpm: number;
  limit_rpm: number;
  current_tpm: number;
  peak_tpm: number;
  limit_tpm: number;
  current_rpd: number;
  peak_rpd: number;
  limit_rpd: number;
  recent_events: AiMetricEvent[];
}

export interface AdminOverview {
  gemini_configured: boolean;
  gemini_model: string;
  github_oauth_configured: boolean;
  piston_url: string;
  supported_languages: number;
  server_uptime: string;
  admin_emails: string[];
  admin_github_logins: string[];
  ai_metrics?: AiMetricsSnapshot;
  mysql_connected?: boolean;
}

export interface AdminUserEntry {
  id: string;
  name: string;
  email: string;
  githubLogin?: string;
  provider: 'google' | 'github';
  role: UserRole;
  xp: number;
  streak: number;
  active: boolean;
  lastActive: number;
}

export interface AdminAuditEntry {
  id: string;
  actor: string;
  action: string;
  detail: string;
  timestamp: number;
}

const ADMIN_USERS_KEY = 'excode_admin_users_v1';
const ADMIN_AUDIT_KEY = 'excode_admin_audit_v1';
const SHARED_USERS_KEY = 'excode_shared_users_v1';
const LEGACY_DUMMY_USER_IDS = new Set(['usr-admin-1', 'usr-2', 'usr-3']);

export async function fetchAdminRoleStatus(
  email?: string | null,
  githubLogin?: string | null
): Promise<AdminRoleStatus> {
  const params = new URLSearchParams();
  if (email) params.set('email', email);
  if (githubLogin) params.set('github_login', githubLogin);

  const res = await fetch(`/api/admin/me?${params.toString()}`, {
    credentials: 'include'
  });
  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.success || !json.data) {
    return { role: 'user', is_admin: false };
  }
  return json.data as AdminRoleStatus;
}

export async function fetchAdminOverview(
  email?: string | null,
  githubLogin?: string | null
): Promise<AdminOverview> {
  const headers: Record<string, string> = {};
  if (email) headers['X-Admin-Email'] = email;
  if (githubLogin) headers['X-Admin-Github'] = githubLogin;

  const res = await fetch('/api/admin/overview', {
    credentials: 'include',
    headers
  });
  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.success || !json.data) {
    throw new Error(json?.message || `Gagal memuat data admin (HTTP ${res.status})`);
  }
  return json.data as AdminOverview;
}

export function loadManagedUsers(): AdminUserEntry[] {
  try {
    const raw = localStorage.getItem(ADMIN_USERS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AdminUserEntry[];
      if (Array.isArray(parsed)) {
        return parsed.filter((u) => u && u.id && !LEGACY_DUMMY_USER_IDS.has(u.id));
      }
    }
  } catch {
    // ignore storage errors
  }
  return [];
}

export function saveManagedUsers(users: AdminUserEntry[]): void {
  try {
    localStorage.setItem(ADMIN_USERS_KEY, JSON.stringify(users));
  } catch {
    // ignore storage errors
  }
}

interface BackendAdminUserDTO {
  id: string;
  name: string;
  email: string;
  github_login?: string;
  provider: 'google' | 'github';
  role: UserRole;
  xp: number;
  streak: number;
  active: boolean;
  last_active: number;
}

export async function fetchRealManagedUsers(params: {
  adminEmail?: string | null;
  adminGithubLogin?: string | null;
  adminEmailsList?: string[];
  adminGithubList?: string[];
  currentUser?: {
    id: string;
    name: string;
    email: string;
    githubLogin?: string;
    provider: 'google' | 'github';
    xp: number;
    streak: number;
  };
}): Promise<AdminUserEntry[]> {
  const adminEmailSet = new Set((params.adminEmailsList || []).map((e) => e.trim().toLowerCase()).filter(Boolean));
  const adminGhSet = new Set((params.adminGithubList || []).map((g) => g.trim().toLowerCase()).filter(Boolean));

  const isKnownAdmin = (email?: string, ghLogin?: string): boolean => {
    if (email && adminEmailSet.has(email.trim().toLowerCase())) return true;
    if (ghLogin && adminGhSet.has(ghLogin.trim().toLowerCase())) return true;
    return false;
  };

  const headers: Record<string, string> = {};
  if (params.adminEmail) headers['X-Admin-Email'] = params.adminEmail;
  if (params.adminGithubLogin) headers['X-Admin-Github'] = params.adminGithubLogin;

  const backendPromise = fetch('/api/admin/users', { credentials: 'include', headers })
    .then(async (res) => {
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success || !Array.isArray(json.data)) return [] as BackendAdminUserDTO[];
      return json.data as BackendAdminUserDTO[];
    })
    .catch(() => [] as BackendAdminUserDTO[]);

  const cloudPromise = listAllCloudUsers().catch(() => null);

  const [backendUsers, cloudUsers] = await Promise.all([backendPromise, cloudPromise]);

  const merged = new Map<string, AdminUserEntry>();
  const cachedById = new Map<string, AdminUserEntry>();
  for (const c of loadManagedUsers()) {
    cachedById.set(c.id, c);
  }

  const upsert = (entry: AdminUserEntry) => {
    const prev = merged.get(entry.id) || cachedById.get(entry.id);
    merged.set(entry.id, {
      ...prev,
      ...entry,
      email: entry.email || prev?.email || '',
      githubLogin: entry.githubLogin || prev?.githubLogin,
      xp: Math.max(entry.xp || 0, prev?.xp || 0),
      streak: Math.max(entry.streak || 0, prev?.streak || 0),
      lastActive: Math.max(entry.lastActive || 0, prev?.lastActive || 0)
    });
  };

  // 1. Local shared users on this browser
  try {
    const raw = localStorage.getItem(SHARED_USERS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Record<string, any>;
      for (const u of Object.values(parsed || {})) {
        if (!u || !u.id) continue;
        const isGh = String(u.id).startsWith('gh:');
        const ghLogin = isGh ? String(u.id).slice(3) : undefined;
        upsert({
          id: String(u.id),
          name: String(u.displayName || u.username || u.email || u.id),
          email: String(u.email || ''),
          githubLogin: ghLogin,
          provider: isGh ? 'github' : 'google',
          role: isKnownAdmin(u.email, ghLogin) ? 'admin' : 'user',
          xp: Number(u.stats?.xp || 0),
          streak: Number(u.stats?.streak || 0),
          active: true,
          lastActive: Number(u.lastActiveAt || Date.now())
        });
      }
    }
  } catch {
    // ignore storage errors
  }

  // 2. Backend live users
  for (const bu of backendUsers) {
    upsert({
      id: bu.id,
      name: bu.name || bu.email || bu.id,
      email: bu.email || '',
      githubLogin: bu.github_login,
      provider: bu.provider === 'github' ? 'github' : 'google',
      role: bu.role || (isKnownAdmin(bu.email, bu.github_login) ? 'admin' : 'user'),
      xp: bu.xp || 0,
      streak: bu.streak || 0,
      active: bu.active !== false,
      lastActive: bu.last_active || Date.now()
    });
  }

  // 3. Firestore cloud users (authoritative for persisted role/active/stats)
  if (cloudUsers) {
    for (const cu of cloudUsers) {
      const isGh = cu.provider === 'github' || cu.id.startsWith('gh:');
      const ghLogin = cu.githubLogin || (cu.id.startsWith('gh:') ? cu.id.slice(3) : undefined);
      const resolvedRole: UserRole =
        cu.role === 'admin' || cu.role === 'user'
          ? cu.role
          : isKnownAdmin(cu.email, ghLogin)
            ? 'admin'
            : 'user';
      upsert({
        id: cu.id,
        name: cu.displayName || cu.username || cu.email || cu.id,
        email: cu.email || '',
        githubLogin: ghLogin,
        provider: isGh ? 'github' : 'google',
        role: resolvedRole,
        xp: Number(cu.stats?.xp || 0),
        streak: Number(cu.stats?.streak || 0),
        active: cu.active !== false,
        lastActive: Number(cu.lastActiveAt || Date.now())
      });
    }
  }

  // 4. Ensure current logged-in user is included
  if (params.currentUser && params.currentUser.id && params.currentUser.id !== 'guest') {
    const cu = params.currentUser;
    const existing = merged.get(cu.id);
    upsert({
      id: cu.id,
      name: cu.name || cu.email || cu.id,
      email: cu.email || '',
      githubLogin: cu.githubLogin,
      provider: cu.provider,
      role: existing?.role || (isKnownAdmin(cu.email, cu.githubLogin) ? 'admin' : 'user'),
      xp: cu.xp,
      streak: cu.streak,
      active: existing?.active ?? true,
      lastActive: Date.now()
    });
  }

  const list = Array.from(merged.values()).sort((a, b) => {
    if (a.role !== b.role) return a.role === 'admin' ? -1 : 1;
    return b.lastActive - a.lastActive;
  });

  saveManagedUsers(list);
  return list;
}

export async function persistManagedUserUpdate(params: {
  adminEmail?: string | null;
  adminGithubLogin?: string | null;
  target: AdminUserEntry;
  role?: UserRole;
  active?: boolean;
}): Promise<void> {
  const fields: { role?: UserRole; active?: boolean } = {};
  if (params.role) fields.role = params.role;
  if (typeof params.active === 'boolean') fields.active = params.active;

  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (params.adminEmail) headers['X-Admin-Email'] = params.adminEmail;
  if (params.adminGithubLogin) headers['X-Admin-Github'] = params.adminGithubLogin;

  await Promise.allSettled([
    updateCloudUserAdminFields(params.target.id, fields),
    fetch('/api/admin/users/update', {
      method: 'POST',
      credentials: 'include',
      headers,
      body: JSON.stringify({
        id: params.target.id,
        email: params.target.email,
        github_login: params.target.githubLogin || '',
        ...fields
      })
    })
  ]);
}

export async function deleteManagedUserAccount(params: {
  adminEmail?: string | null;
  adminGithubLogin?: string | null;
  target: AdminUserEntry;
}): Promise<{ ok: boolean; message?: string }> {
  try {
    const rawShared = localStorage.getItem(SHARED_USERS_KEY);
    if (rawShared) {
      const parsed = JSON.parse(rawShared) as unknown;
      if (Array.isArray(parsed)) {
        const filtered = parsed.filter((u: { id?: string }) => u?.id !== params.target.id);
        localStorage.setItem(SHARED_USERS_KEY, JSON.stringify(filtered));
      } else if (parsed && typeof parsed === 'object') {
        const record = { ...(parsed as Record<string, { id?: string }>) };
        delete record[params.target.id];
        for (const [key, val] of Object.entries(record)) {
          if (val?.id === params.target.id) {
            delete record[key];
          }
        }
        localStorage.setItem(SHARED_USERS_KEY, JSON.stringify(record));
      }
    }
  } catch {
    // ignore storage errors
  }

  saveManagedUsers(loadManagedUsers().filter((u) => u.id !== params.target.id));

  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (params.adminEmail) headers['X-Admin-Email'] = params.adminEmail;
  if (params.adminGithubLogin) headers['X-Admin-Github'] = params.adminGithubLogin;

  const [, backendResult] = await Promise.allSettled([
    deleteCloudUserAccount(params.target.id),
    fetch('/api/admin/users/delete', {
      method: 'POST',
      credentials: 'include',
      headers,
      body: JSON.stringify({
        id: params.target.id,
        email: params.target.email,
        github_login: params.target.githubLogin || ''
      })
    })
  ]);

  if (backendResult.status === 'fulfilled') {
    try {
      const json = (await backendResult.value.json()) as { success?: boolean; message?: string };
      if (!backendResult.value.ok || json.success === false) {
        return { ok: false, message: json.message || 'Gagal menghapus akun di server.' };
      }
    } catch {
      if (!backendResult.value.ok) {
        return { ok: false, message: 'Gagal menghapus akun di server.' };
      }
    }
  }

  return { ok: true };
}

export function loadAdminAuditLogs(): AdminAuditEntry[] {
  try {
    const raw = localStorage.getItem(ADMIN_AUDIT_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AdminAuditEntry[];
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return [
    {
      id: 'audit-init',
      actor: 'Sistem',
      action: 'Inisialisasi Role Admin',
      detail: 'Panel kontrol role admin dan monitoring backend siap digunakan.',
      timestamp: Date.now()
    }
  ];
}

export function saveAdminAuditLogs(logs: AdminAuditEntry[]): void {
  try {
    localStorage.setItem(ADMIN_AUDIT_KEY, JSON.stringify(logs.slice(0, 40)));
  } catch {
    // ignore storage errors
  }
}

const AI_CLIENT_METRICS_KEY = 'excode_ai_client_metrics_v1';

export function recordClientAiMetricEvent(ev: AiMetricEvent): void {
  try {
    const existing = loadClientAiMetricEvents();
    const next = [...existing, ev].slice(-200);
    localStorage.setItem(AI_CLIENT_METRICS_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
}

export function loadClientAiMetricEvents(): AiMetricEvent[] {
  try {
    const raw = localStorage.getItem(AI_CLIENT_METRICS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AiMetricEvent[];
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return [];
}
