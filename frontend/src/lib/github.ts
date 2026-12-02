// ================= INTEGRASI GITHUB API (TYPESCRIPT) =================

export interface GithubRepo {
  name: string;
  full_name?: string;
  description: string;
  language: string;
  default_branch?: string;
  isDemo?: boolean;
  files?: Array<{ path: string; sampleKey: string }>;
}

export interface GithubFileNode {
  path: string;
  type: string;
}

export async function fetchUserRepos(username: string, token: string = ''): Promise<GithubRepo[]> {
  const headers: Record<string, string> = { Accept: 'application/vnd.github.v3+json' };
  if (token) headers['Authorization'] = `token ${token}`;

  const url = token && !username
    ? `https://api.github.com/user/repos?sort=updated&per_page=30`
    : `https://api.github.com/users/${encodeURIComponent(username)}/repos?sort=updated&per_page=30`;

  const res = await fetch(url, { headers });
  if (!res.ok) throw new Error('Gagal mengambil repo. Pastikan username/token benar.');
  return await res.json();
}

export async function fetchRepoTree(fullName: string, defaultBranch: string = 'main', token: string = ''): Promise<GithubFileNode[]> {
  const headers: Record<string, string> = { Accept: 'application/vnd.github.v3+json' };
  if (token) headers['Authorization'] = `token ${token}`;

  const treeUrl = `https://api.github.com/repos/${fullName}/git/trees/${defaultBranch}?recursive=1`;
  const res = await fetch(treeUrl, { headers });
  if (!res.ok) throw new Error('Gagal membaca struktur pohon file repo ini.');
  const data = await res.json();

  const codeExtensions = /\.(js|ts|py|php|go|java|c|cpp|rb)$/i;
  return (data.tree || [])
    .filter((item: GithubFileNode) => item.type === 'blob' && codeExtensions.test(item.path))
    .slice(0, 40);
}

export async function fetchFileContent(fullName: string, filePath: string, token: string = ''): Promise<string> {
  const headers: Record<string, string> = { Accept: 'application/vnd.github.v3+json' };
  if (token) headers['Authorization'] = `token ${token}`;

  const url = `https://api.github.com/repos/${fullName}/contents/${filePath}`;
  const res = await fetch(url, { headers });
  if (!res.ok) throw new Error('Gagal mengunduh isi file.');
  const data = await res.json();

  // Decode Base64 UTF-8
  return decodeURIComponent(escape(atob(data.content.replace(/\n/g, ''))));
}
