<script lang="ts">
  import iconCloud from '../../assets/icons/icon-3-cloud.png';
  import momoImg from '../../assets/momo.png';
  import UserAvatar from './UserAvatar.svelte';
  import TechIcon from './TechIcon.svelte';
  import {
    fetchMyRepos,
    fetchRepoTree,
    fetchFileContent,
    fetchFullRepoFiles,
    logoutGithub,
    type GithubRepo,
    type GithubUser,
    type ImportedRepoFile
  } from '../github';
  import { loginWithGithubFirebase, formatFirebaseAuthError } from '../firebase';

  interface Props {
    githubUser: GithubUser | null;
    authError?: string;
    onAuthChange: (user: GithubUser | null) => void;
    onSelectFile: (repoName: string, filePath: string, code: string) => void;
    onImportFullRepo: (repoName: string, files: ImportedRepoFile[]) => void;
  }

  let {
    githubUser,
    authError = '',
    onAuthChange,
    onSelectFile,
    onImportFullRepo
  }: Props = $props();

  let repoFilter = $state('');
  let isLoadingRepos = $state(false);
  let isLoadingFiles = $state(false);
  let isLoggingInGithub = $state(false);
  let isLoggingOut = $state(false);
  let isOpeningFile = $state<string | null>(null);
  let isImportingAll = $state(false);
  let hasLoadedMyRepos = $state(false);
  let repoList: GithubRepo[] = $state([]);
  let selectedRepo: GithubRepo | null = $state(null);
  let repoFiles: Array<{ path: string }> = $state([]);
  let errorMessage = $state('');

  let filteredRepos = $derived.by(() => {
    const q = repoFilter.trim().toLowerCase();
    if (!q) return repoList;
    return repoList.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        (r.description && r.description.toLowerCase().includes(q)) ||
        (r.language && r.language.toLowerCase().includes(q))
    );
  });

  $effect(() => {
    if (githubUser && !hasLoadedMyRepos) {
      hasLoadedMyRepos = true;
      loadMyAccountRepos();
    }
    if (!githubUser) {
      hasLoadedMyRepos = false;
    }
  });

  async function loadMyAccountRepos() {
    isLoadingRepos = true;
    errorMessage = '';
    selectedRepo = null;
    repoFiles = [];
    try {
      repoList = await fetchMyRepos();
    } catch (err: any) {
      errorMessage = err.message || 'Gagal mengambil repositori akun GitHub Anda.';
    } finally {
      isLoadingRepos = false;
    }
  }

  async function handleLoginGithub() {
    isLoggingInGithub = true;
    errorMessage = '';
    try {
      const { githubUser: connectedUser } = await loginWithGithubFirebase();
      if (connectedUser) {
        onAuthChange(connectedUser);
        hasLoadedMyRepos = true;
        await loadMyAccountRepos();
      } else {
        errorMessage = 'Token akses GitHub tidak diterima. Pastikan GitHub provider aktif di Firebase.';
      }
    } catch (err: any) {
      errorMessage = formatFirebaseAuthError(err);
    } finally {
      isLoggingInGithub = false;
    }
  }

  async function handleLogoutGithub() {
    isLoggingOut = true;
    errorMessage = '';
    try {
      await logoutGithub();
      onAuthChange(null);
      hasLoadedMyRepos = false;
      repoList = [];
      selectedRepo = null;
      repoFiles = [];
      repoFilter = '';
    } catch (err: any) {
      errorMessage = err.message || 'Gagal memutuskan koneksi GitHub.';
    } finally {
      isLoggingOut = false;
    }
  }

  async function handleSelectRepo(repo: GithubRepo) {
    selectedRepo = repo;
    errorMessage = '';
    isLoadingFiles = true;
    repoFiles = [];
    try {
      const tree = await fetchRepoTree(
        repo.full_name || repo.name,
        repo.default_branch || 'main'
      );
      repoFiles = tree.map((t) => ({ path: t.path }));
      if (repoFiles.length === 0) {
        errorMessage = 'Tidak ditemukan file kode (.js, .ts, .php, .py, .go, dll) di repo ini.';
      }
    } catch (err: any) {
      errorMessage = err.message || 'Gagal memindai isi repo.';
    } finally {
      isLoadingFiles = false;
    }
  }

  async function handleOpenFile(filePath: string) {
    if (selectedRepo?.full_name) {
      isOpeningFile = filePath;
      errorMessage = '';
      try {
        const code = await fetchFileContent(
          selectedRepo.full_name,
          filePath,
          selectedRepo.default_branch || ''
        );
        onSelectFile(selectedRepo.full_name, filePath, code);
      } catch (err: any) {
        errorMessage = 'Gagal membuka file: ' + (err.message || 'Terjadi kesalahan.');
      } finally {
        isOpeningFile = null;
      }
    }
  }

  async function handleImportWholeRepo() {
    if (!selectedRepo) return;

    const fullName = selectedRepo.full_name || selectedRepo.name;
    isImportingAll = true;
    errorMessage = '';
    try {
      const { files } = await fetchFullRepoFiles(
        fullName,
        selectedRepo.default_branch || 'main'
      );
      if (files.length === 0) {
        errorMessage = 'Tidak ada file kode yang dapat diimpor dari repository ini.';
        return;
      }
      onImportFullRepo(fullName, files);
    } catch (err: any) {
      errorMessage = err.message || 'Gagal mengimpor seluruh repository.';
    } finally {
      isImportingAll = false;
    }
  }
</script>

<div class="space-y-5">
  <!-- Header Card -->
  <div class="duo-card p-6">
    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div class="flex items-center gap-4">
        <div class="w-12 h-12 rounded-2xl bg-[#ddf4ff] border-2 border-[#84d8ff] flex items-center justify-center shrink-0">
          <img src={iconCloud} alt="" class="w-8 h-8 object-contain" />
        </div>
        <div>
          <h2 class="text-xl font-black text-gray-800">Import Repository GitHub</h2>
          <p class="text-xs font-bold text-gray-400 mt-0.5">
            Pilih repository Public atau Private, lalu klik file untuk dibedah di editor.
          </p>
        </div>
      </div>

      {#if githubUser}
        <div class="flex items-center gap-2 shrink-0">
          <button
            onclick={loadMyAccountRepos}
            disabled={isLoadingRepos}
            class="duo-btn duo-green px-4 py-2.5 text-xs"
          >
            {isLoadingRepos ? 'Memuat...' : 'Refresh Repo'}
          </button>
          <button
            onclick={handleLogoutGithub}
            disabled={isLoggingOut}
            class="duo-btn duo-outline px-3 py-2.5 text-xs text-red-600 border-red-200"
          >
            {isLoggingOut ? '...' : 'Putuskan'}
          </button>
        </div>
      {:else}
        <button
          onclick={handleLoginGithub}
          disabled={isLoggingInGithub}
          class="duo-btn duo-green px-5 py-3 text-xs gap-2 shrink-0"
        >
          <svg class="w-4 h-4" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path fill-rule="evenodd" clip-rule="evenodd" d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"/>
          </svg>
          {isLoggingInGithub ? 'Menghubungkan...' : 'Hubungkan GitHub'}
        </button>
      {/if}
    </div>

    {#if githubUser}
      <div class="mt-4 pt-4 border-t-2 border-gray-100 flex items-center gap-3">
        <UserAvatar src={githubUser.avatar_url} alt={githubUser.login} sizeClass="w-8 h-8" borderClass="border border-emerald-400" />
        <span class="text-sm font-black text-gray-800">@{githubUser.login}</span>
        <span class="text-[11px] font-black bg-emerald-100 text-emerald-700 px-2.5 py-0.5 rounded-full">
          Public & Private Aktif
        </span>
      </div>
    {/if}
  </div>

  <!-- Filter Controls (muncul saat GitHub terhubung & sedang melihat daftar repo) -->
  {#if githubUser && !selectedRepo}
    <div class="duo-card p-3.5">
      <input
        bind:value={repoFilter}
        type="text"
        placeholder="Cari nama repository atau bahasa..."
        class="w-full px-3.5 py-2.5 rounded-xl border-2 border-gray-200 font-bold text-sm focus:border-[#1cb0f6] focus:outline-none"
      />
    </div>
  {/if}

  {#if authError || errorMessage}
    <div class="bg-red-50 text-red-600 text-xs font-bold p-3.5 rounded-2xl border-2 border-red-200 flex items-center gap-2">
      <svg class="w-4 h-4 shrink-0" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24">
        <circle cx="12" cy="12" r="9" />
        <path stroke-linecap="round" d="M12 8v4m0 4h.01" />
      </svg>
      <span>{errorMessage || authError}</span>
    </div>
  {/if}

  <!-- Repo & File Explorer -->
  {#if selectedRepo}
    <div class="duo-card p-5 space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-3 pb-3 border-b-2 border-gray-100">
        <div class="flex items-center gap-3 min-w-0">
          <button
            onclick={() => {
              selectedRepo = null;
              repoFiles = [];
              errorMessage = '';
            }}
            class="duo-btn duo-outline px-3 py-1.5 text-xs shrink-0"
          >
            ← Semua Repo
          </button>
          <div class="min-w-0">
            <h3 class="font-black text-base text-gray-800 truncate">{selectedRepo.full_name || selectedRepo.name}</h3>
            <p class="text-xs font-bold text-gray-400 truncate">{selectedRepo.description || 'Pilih file di bawah untuk langsung dibedah'}</p>
          </div>
        </div>
        <div class="flex items-center gap-2 shrink-0">
          {#if !selectedRepo.isDemo}
            <span class="inline-flex items-center gap-1 text-[11px] font-black px-2.5 py-1 rounded-full {selectedRepo.private ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700'}">
              {#if selectedRepo.private}
                <svg class="w-3 h-3" fill="currentColor" viewBox="0 0 20 20"><path fill-rule="evenodd" clip-rule="evenodd" d="M5 9V7a5 5 0 0110 0v2a2 2 0 012 2v5a2 2 0 01-2 2H5a2 2 0 01-2-2v-5a2 2 0 012-2zm8-2v2H7V7a3 3 0 016 0z" /></svg>
                Private
              {:else}
                <svg class="w-3 h-3" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M3.6 9h16.8M3.6 15h16.8M12 3a14 14 0 010 18M12 3a14 14 0 000 18"/></svg>
                Public
              {/if}
            </span>
          {/if}
          <button
            onclick={handleImportWholeRepo}
            disabled={isImportingAll || isLoadingFiles}
            class="duo-btn duo-green px-3.5 py-2 text-xs gap-1.5"
          >
            <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" d="M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2M7 10l5 5 5-5M12 15V3" />
            </svg>
            {isImportingAll ? 'Mengimpor Semua...' : 'Import Semua File'}
          </button>
        </div>
      </div>

      {#if isLoadingFiles}
        <p class="text-sm font-bold text-[#1cb0f6] py-10 text-center animate-pulse">Memindai file kode di repository...</p>
      {:else if repoFiles.length === 0}
        <p class="text-sm font-bold text-gray-400 py-10 text-center">Tidak ada file kode yang didukung di repository ini.</p>
      {:else}
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[360px] overflow-y-auto pr-1">
          {#each repoFiles as file}
            <button
              onclick={() => handleOpenFile(file.path)}
              disabled={isOpeningFile !== null}
              class="flex items-center justify-between gap-2 p-3 rounded-xl border-2 border-gray-200 hover:border-[#1cb0f6] hover:bg-[#f0faff] text-left transition-all cursor-pointer"
            >
              <span class="inline-flex items-center gap-2 text-xs font-bold text-gray-700 truncate">
                <TechIcon name={file.path} sizeClass="w-4 h-4" />
                <span class="truncate">{file.path}</span>
              </span>
              <span class="text-[11px] font-black text-[#1cb0f6] shrink-0">
                {isOpeningFile === file.path ? 'Membuka...' : 'Buka →'}
              </span>
            </button>
          {/each}
        </div>
      {/if}
    </div>
  {:else if !githubUser}
    <div class="duo-card p-8 text-center space-y-3">
      <p class="text-sm font-black text-gray-700">Akun GitHub belum terhubung</p>
      <p class="text-xs font-bold text-gray-400 max-w-sm mx-auto">
        Klik tombol <span class="text-[#58cc02] font-black">Hubungkan GitHub</span> di atas untuk memuat semua repository Public & Private Anda.
      </p>
    </div>
  {:else}
    <div class="duo-card p-5">
      <div class="flex items-center justify-between mb-4">
        <span class="text-xs font-black text-gray-400 uppercase tracking-wider">
          Daftar Repository ({filteredRepos.length})
        </span>
      </div>

      {#if isLoadingRepos}
        <p class="text-sm font-bold text-[#1cb0f6] py-10 text-center animate-pulse">Mengambil daftar repository dari GitHub...</p>
      {:else if filteredRepos.length === 0}
        <p class="text-sm font-bold text-gray-400 py-10 text-center">Tidak ada repository yang cocok.</p>
      {:else}
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[420px] overflow-y-auto pr-1">
          {#each filteredRepos as repo}
            <button
              onclick={() => handleSelectRepo(repo)}
              class="p-4 rounded-2xl border-2 border-gray-200 border-b-4 hover:border-[#1cb0f6] hover:bg-[#f5fbff] text-left flex flex-col justify-between gap-2 transition-all cursor-pointer active:translate-y-0.5"
            >
              <div class="flex items-start justify-between gap-2 w-full">
                <span class="inline-flex items-center gap-2 font-black text-sm text-gray-800 min-w-0">
                  <svg class="w-4 h-4 text-[#1cb0f6] shrink-0" fill="currentColor" viewBox="0 0 20 20">
                    <path d="M2 6a2 2 0 012-2h5l2 2h5a2 2 0 012 2v6a2 2 0 01-2 2H4a2 2 0 01-2-2V6z" />
                  </svg>
                  <span class="truncate">{repo.name}</span>
                </span>
                {#if !repo.isDemo}
                  <span class="inline-flex items-center gap-1 text-[10px] font-black px-2 py-0.5 rounded-full shrink-0 {repo.private ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700'}">
                    {#if repo.private}
                      <svg class="w-2.5 h-2.5" fill="currentColor" viewBox="0 0 20 20"><path fill-rule="evenodd" clip-rule="evenodd" d="M5 9V7a5 5 0 0110 0v2a2 2 0 012 2v5a2 2 0 01-2 2H5a2 2 0 01-2-2v-5a2 2 0 012-2zm8-2v2H7V7a3 3 0 016 0z" /></svg>
                      Private
                    {:else}
                      <svg class="w-2.5 h-2.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M3.6 9h16.8M3.6 15h16.8M12 3a14 14 0 010 18M12 3a14 14 0 000 18"/></svg>
                      Public
                    {/if}
                  </span>
                {/if}
              </div>
              <p class="text-xs font-bold text-gray-400 line-clamp-2 leading-relaxed">
                {repo.description || 'Tidak ada deskripsi repository.'}
              </p>
              <div class="flex items-center justify-between pt-1">
                <span class="text-[11px] font-black bg-gray-100 text-gray-600 px-2.5 py-0.5 rounded-lg">
                  {repo.language || 'Code'}
                </span>
                <span class="text-xs font-black text-[#1cb0f6]">Pilih file →</span>
              </div>
            </button>
          {/each}
        </div>
      {/if}
    </div>
  {/if}
</div>

{#if isImportingAll && selectedRepo}
  <div class="fixed inset-0 z-50 bg-white/95 backdrop-blur-xs flex items-center justify-center p-6">
    <div class="duo-card max-w-md w-full p-6 bg-white text-center space-y-4">
      <div class="w-20 h-20 mx-auto rounded-3xl bg-amber-50 border-2 border-amber-200 border-b-4 flex items-center justify-center p-2 animate-bounce">
        <img src={momoImg} alt="Momo mengimpor repo" class="w-full h-full object-contain select-none" />
      </div>

      <div class="space-y-1">
        <p class="text-[11px] font-black uppercase tracking-wider text-[#1899d6]">
          Mengimpor Repository GitHub
        </p>
        <h2 class="text-lg font-black text-gray-800 truncate">
          {selectedRepo.full_name || selectedRepo.name}
        </h2>
        <p class="text-xs font-bold text-gray-500">
          Sedang mengunduh file kode dari GitHub sebelum membedah dengan AI...
        </p>
      </div>

      <div class="w-full h-3 bg-gray-200 rounded-full overflow-hidden">
        <div class="h-full w-2/3 bg-[#1cb0f6] rounded-full animate-pulse"></div>
      </div>

      <p class="text-[11px] font-bold text-gray-400">
        Mohon tunggu sebentar, jangan tutup halaman ini...
      </p>
    </div>
  </div>
{/if}
