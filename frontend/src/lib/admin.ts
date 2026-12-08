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

const DEFAULT_MANAGED_USERS: AdminUserEntry[] = [
  {
    id: 'usr-admin-1',
    name: 'Rizky Ibrahim',
    email: 'ibrahimrizky696@gmail.com',
    githubLogin: 'dreamzz2nd',
    provider: 'google',
    role: 'admin',
    xp: 480,
    streak: 5,
    active: true,
    lastActive: Date.now() - 1000 * 60 * 5
  },
  {
    id: 'usr-2',
    name: 'Raka Pratama',
    email: 'raka.pratama@gmail.com',
    provider: 'google',
    role: 'user',
    xp: 340,
    streak: 4,
    active: true,
    lastActive: Date.now() - 1000 * 60 * 42
  },
  {
    id: 'usr-3',
    name: 'Sinta Wijaya',
    email: 'sinta.wijaya@gmail.com',
    githubLogin: 'sintaw',
    provider: 'github',
    role: 'user',
    xp: 220,
    streak: 3,
    active: true,
    lastActive: Date.now() - 1000 * 60 * 130
  }
];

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
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_MANAGED_USERS;
}

export function saveManagedUsers(users: AdminUserEntry[]): void {
  try {
    localStorage.setItem(ADMIN_USERS_KEY, JSON.stringify(users));
  } catch {
    // ignore storage errors
  }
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
