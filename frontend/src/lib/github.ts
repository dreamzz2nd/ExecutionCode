// ================= INTEGRASI GITHUB OAUTH & REPO API (TYPESCRIPT) =================

export interface GithubUser {
  login: string;
  name?: string;
  avatar_url?: string;
}

export interface GithubRepo {
  name: string;
  full_name?: string;
  description: string;
  language: string;
  default_branch?: string;
  private?: boolean;
  isDemo?: boolean;
  files?: Array<{ path: string; sampleKey: string }>;
}

export interface GithubFileNode {
  path: string;
  type: string;
}

interface ApiResponse<T> {
  success: boolean;
  message: string;
  data?: T;
}

async function parseApiResponse<T>(res: Response, fallbackMsg: string): Promise<T> {
  const payload = (await res.json().catch(() => null)) as ApiResponse<T> | null;
  if (!res.ok || !payload?.success) {
    throw new Error(payload?.message || fallbackMsg);
  }
  return payload.data as T;
}

export function getGithubLoginUrl(): string {
  return '/api/auth/github/login';
}

export async function fetchGithubAuthStatus(): Promise<GithubUser | null> {
  const res = await fetch('/api/auth/me', { credentials: 'include' });
  if (!res.ok) return null;
  const data = await parseApiResponse<{ authenticated: boolean; user?: GithubUser }>(
    res,
    'Gagal memeriksa status login GitHub.'
  );
  return data.authenticated && data.user ? data.user : null;
}

export async function logoutGithub(): Promise<void> {
  const res = await fetch('/api/auth/logout', {
    method: 'POST',
    credentials: 'include',
  });
  await parseApiResponse<unknown>(res, 'Gagal logout dari GitHub.');
}

export async function fetchMyRepos(): Promise<GithubRepo[]> {
  const res = await fetch('/api/github/repos', { credentials: 'include' });
  return await parseApiResponse<GithubRepo[]>(
    res,
    'Gagal mengambil daftar repositori akun GitHub Anda.'
  );
}

export async function fetchUserRepos(username: string): Promise<GithubRepo[]> {
  const query = username.trim()
    ? `?username=${encodeURIComponent(username.trim())}`
    : '';
  const res = await fetch(`/api/github/repos${query}`, { credentials: 'include' });
  return await parseApiResponse<GithubRepo[]>(
    res,
    'Gagal mengambil repo. Pastikan username benar.'
  );
}

export async function fetchRepoTree(
  fullName: string,
  defaultBranch: string = 'main'
): Promise<GithubFileNode[]> {
  const params = new URLSearchParams({
    repo: fullName,
    branch: defaultBranch || 'main',
  });
  const res = await fetch(`/api/github/tree?${params.toString()}`, {
    credentials: 'include',
  });
  return await parseApiResponse<GithubFileNode[]>(
    res,
    'Gagal membaca struktur pohon file repo ini.'
  );
}

export async function fetchFileContent(
  fullName: string,
  filePath: string,
  branch: string = ''
): Promise<string> {
  const params = new URLSearchParams({
    repo: fullName,
    path: filePath,
  });
  if (branch) params.set('branch', branch);

  const res = await fetch(`/api/github/file?${params.toString()}`, {
    credentials: 'include',
  });
  const data = await parseApiResponse<{ content: string }>(
    res,
    'Gagal mengunduh isi file.'
  );
  return data.content;
}
