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

const FALLBACK_TOKEN_KEY = 'excode_gh_token';
const FALLBACK_USER_KEY = 'excode_gh_user';
const BLOCKED_BINARY_MEDIA_REGEX = /\.(png|jpe?g|gif|webp|svg|ico|bmp|tiff?|avif|heic|psd|mp4|mkv|avi|mov|wmv|flv|webm|m4v|mp3|wav|ogg|flac|aac|m4a|exe|dll|so|dylib|msi|bat|cmd|scr|vbs|ps1|jar|war|apk|ipa|dmg|iso|bin|class|pyc|pyo|o|obj|a|lib|wasm|zip|rar|7z|tar|gz|bz2|xz|pdf|docx?|xlsx?|pptx?|woff2?|ttf|otf|eot|sqlite|db)$/i;
const SKIP_SEGMENT_REGEX = /(^|\/)(\.git|node_modules|dist|build|\.svelte-kit|\.next|\.nuxt|vendor|__pycache__|\.venv|venv)(\/|$)/i;

export interface ImportedRepoFile {
  path: string;
  content: string;
}

function getFallbackToken(): string {
  try {
    return sessionStorage.getItem(FALLBACK_TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

function getFallbackUser(): GithubUser | null {
  try {
    const raw = sessionStorage.getItem(FALLBACK_USER_KEY);
    return raw ? (JSON.parse(raw) as GithubUser) : null;
  } catch {
    return null;
  }
}

function setFallbackSession(token: string, user: GithubUser): void {
  try {
    sessionStorage.setItem(FALLBACK_TOKEN_KEY, token);
    sessionStorage.setItem(FALLBACK_USER_KEY, JSON.stringify(user));
  } catch {
    // Abaikan jika sessionStorage tidak tersedia
  }
}

function clearFallbackSession(): void {
  try {
    sessionStorage.removeItem(FALLBACK_TOKEN_KEY);
    sessionStorage.removeItem(FALLBACK_USER_KEY);
  } catch {
    // Abaikan jika sessionStorage tidak tersedia
  }
}

async function fetchDirectGitHub<T>(url: string, token: string): Promise<T> {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github.v3+json',
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  const res = await fetch(url, { headers });
  if (res.status === 401) {
    clearFallbackSession();
    throw new Error('Sesi GitHub kedaluwarsa. Silakan hubungkan GitHub ulang.');
  }
  if (!res.ok) {
    throw new Error('Gagal mengambil data dari GitHub API.');
  }
  return (await res.json()) as T;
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
  try {
    const res = await fetch('/api/auth/me', { credentials: 'include' });
    if (res.ok) {
      const data = await parseApiResponse<{ authenticated: boolean; user?: GithubUser }>(
        res,
        'Gagal memeriksa status login GitHub.'
      );
      if (data.authenticated && data.user) {
        return data.user;
      }
    }
  } catch {
    // Fallback ke sesi browser jika backend belum aktif
  }
  return getFallbackToken() ? getFallbackUser() : null;
}

export async function saveGithubTokenSession(accessToken: string): Promise<GithubUser> {
  try {
    const res = await fetch('/api/auth/github/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ access_token: accessToken }),
    });
    if (res.ok) {
      const data = await parseApiResponse<{ user: GithubUser }>(
        res,
        'Gagal menyimpan sesi GitHub.'
      );
      clearFallbackSession();
      return data.user;
    }
    if (res.status === 401) {
      throw new Error('Token GitHub tidak valid atau kedaluwarsa.');
    }
  } catch (err: any) {
    if (err?.message && err.message.includes('Token GitHub tidak valid')) {
      throw err;
    }
    // Jika backend lama (404) atau sedang offline, lanjut verifikasi langsung ke GitHub API
  }

  const ghUser = await fetchDirectGitHub<GithubUser>('https://api.github.com/user', accessToken);
  const summary: GithubUser = {
    login: ghUser.login,
    name: ghUser.name,
    avatar_url: ghUser.avatar_url,
  };
  setFallbackSession(accessToken, summary);
  return summary;
}

export async function logoutGithub(): Promise<void> {
  clearFallbackSession();
  try {
    const res = await fetch('/api/auth/logout', {
      method: 'POST',
      credentials: 'include',
    });
    if (res.ok) {
      await parseApiResponse<unknown>(res, 'Gagal logout dari GitHub.');
    }
  } catch {
    // Abaikan error jaringan saat membersihkan sesi lokal
  }
}

export async function fetchMyRepos(): Promise<GithubRepo[]> {
  const fallbackToken = getFallbackToken();
  if (fallbackToken) {
    return await fetchDirectGitHub<GithubRepo[]>(
      'https://api.github.com/user/repos?affiliation=owner,collaborator,organization_member&sort=updated&per_page=100',
      fallbackToken
    );
  }

  const res = await fetch('/api/github/repos', { credentials: 'include' });
  return await parseApiResponse<GithubRepo[]>(
    res,
    'Gagal mengambil daftar repositori akun GitHub Anda.'
  );
}

export async function fetchUserRepos(username: string): Promise<GithubRepo[]> {
  const cleanUser = username.trim();
  const fallbackToken = getFallbackToken();
  if (fallbackToken && cleanUser) {
    return await fetchDirectGitHub<GithubRepo[]>(
      `https://api.github.com/users/${encodeURIComponent(cleanUser)}/repos?sort=updated&per_page=50`,
      fallbackToken
    );
  }

  const query = cleanUser ? `?username=${encodeURIComponent(cleanUser)}` : '';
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
  const fallbackToken = getFallbackToken();
  if (fallbackToken) {
    const data = await fetchDirectGitHub<{ tree: GithubFileNode[] }>(
      `https://api.github.com/repos/${fullName}/git/trees/${encodeURIComponent(defaultBranch || 'main')}?recursive=1`,
      fallbackToken
    );
    return (data.tree || [])
      .filter((item) => item.type === 'blob' && shouldImportPath(item.path))
      .slice(0, 300);
  }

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
  const fallbackToken = getFallbackToken();
  if (fallbackToken) {
    const encodedPath = filePath
      .split('/')
      .map((s) => encodeURIComponent(s))
      .join('/');
    const refQuery = branch ? `?ref=${encodeURIComponent(branch)}` : '';
    const data = await fetchDirectGitHub<{ content: string; encoding?: string }>(
      `https://api.github.com/repos/${fullName}/contents/${encodedPath}${refQuery}`,
      fallbackToken
    );
    const cleaned = (data.content || '').replace(/\s/g, '');
    const binary = atob(cleaned);
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    return new TextDecoder('utf-8').decode(bytes);
  }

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

function shouldImportPath(path: string): boolean {
  if (SKIP_SEGMENT_REGEX.test(path)) return false;
  const lower = path.toLowerCase();
  if (lower.endsWith('package-lock.json') || lower.endsWith('yarn.lock') || lower.endsWith('pnpm-lock.yaml')) {
    return false;
  }
  return !BLOCKED_BINARY_MEDIA_REGEX.test(path);
}

export async function fetchFullRepoFiles(
  fullName: string,
  defaultBranch: string = 'main'
): Promise<{ files: ImportedRepoFile[]; skipped: number }> {
  const fallbackToken = getFallbackToken();

  if (!fallbackToken) {
    try {
      const params = new URLSearchParams({
        repo: fullName,
        branch: defaultBranch || 'main',
      });
      const res = await fetch(`/api/github/archive?${params.toString()}`, {
        credentials: 'include',
      });
      if (res.ok) {
        return await parseApiResponse<{ files: ImportedRepoFile[]; skipped: number }>(
          res,
          'Gagal mengimpor seluruh repository.'
        );
      }
      if (res.status === 401) {
        throw new Error('Sesi GitHub kedaluwarsa. Silakan hubungkan ulang.');
      }
    } catch (err: any) {
      if (err?.message?.includes('Sesi GitHub')) throw err;
    }
  }

  // Fallback: muat daftar tree lalu unduh file secara batch paralel
  const token = fallbackToken;
  let treeItems: GithubFileNode[] = [];
  if (token) {
    const data = await fetchDirectGitHub<{ tree: GithubFileNode[] }>(
      `https://api.github.com/repos/${fullName}/git/trees/${encodeURIComponent(defaultBranch || 'main')}?recursive=1`,
      token
    );
    treeItems = (data.tree || []).filter((item) => item.type === 'blob' && shouldImportPath(item.path));
  } else {
    treeItems = (await fetchRepoTree(fullName, defaultBranch)).filter((item) => shouldImportPath(item.path));
  }

  const maxFiles = 200;
  const skipped = Math.max(0, treeItems.length - maxFiles);
  const targets = treeItems.slice(0, maxFiles);
  const results: ImportedRepoFile[] = [];

  const concurrency = 6;
  for (let i = 0; i < targets.length; i += concurrency) {
    const batch = targets.slice(i, i + concurrency);
    const loaded = await Promise.allSettled(
      batch.map(async (item) => ({
        path: item.path,
        content: await fetchFileContent(fullName, item.path, defaultBranch),
      }))
    );
    for (const r of loaded) {
      if (r.status === 'fulfilled') {
        results.push(r.value);
      }
    }
  }

  return { files: results, skipped };
}
