<script lang="ts">
  import { DEMO_REPOS } from '../data';
  import { fetchUserRepos, fetchRepoTree, fetchFileContent, type GithubRepo } from '../github';

  interface Props {
    isOpen: boolean;
    onClose: () => void;
    onSelectFile: (repoName: string, filePath: string, code: string) => void;
    onSelectDemoSample: (sampleKey: 'js' | 'php' | 'python', filePath: string) => void;
  }

  let { isOpen, onClose, onSelectFile, onSelectDemoSample }: Props = $props();

  let username = $state('');
  let token = $state('');
  let isLoadingRepos = $state(false);
  let isLoadingFiles = $state(false);
  let repoList: GithubRepo[] = $state(DEMO_REPOS);
  let selectedRepo: GithubRepo | null = $state(null);
  let repoFiles: Array<{ path: string; sampleKey?: string }> = $state([]);
  let errorMessage = $state('');

  async function handleFetchRepos() {
    if (!username && !token) {
      alert('Masukkan Username GitHub atau Personal Access Token dulu ya!');
      return;
    }
    isLoadingRepos = true;
    errorMessage = '';
    selectedRepo = null;
    repoFiles = [];

    try {
      repoList = await fetchUserRepos(username, token);
    } catch (err: any) {
      errorMessage = err.message || 'Gagal mengambil repositori.';
    } finally {
      isLoadingRepos = false;
    }
  }

  function handleSelectDemoRepo(repo: GithubRepo) {
    selectedRepo = repo;
    repoFiles = repo.files || [];
  }

  async function handleSelectRepo(repo: GithubRepo) {
    selectedRepo = repo;
    if (repo.isDemo) {
      handleSelectDemoRepo(repo);
      return;
    }

    isLoadingFiles = true;
    repoFiles = [];
    errorMessage = '';

    try {
      const tree = await fetchRepoTree(repo.full_name || repo.name, repo.default_branch || 'main', token);
      repoFiles = tree.map(t => ({ path: t.path }));
      if (repoFiles.length === 0) {
        errorMessage = 'Tidak ditemukan file kode (.js, .php, .py, .go) di repo ini.';
      }
    } catch (err: any) {
      errorMessage = err.message || 'Gagal memindai file repo.';
    } finally {
      isLoadingFiles = false;
    }
  }

  async function handleOpenFile(filePath: string, sampleKey?: string) {
    if (selectedRepo?.isDemo && sampleKey) {
      onSelectDemoSample(sampleKey as any, filePath);
      onClose();
      return;
    }

    if (selectedRepo?.full_name) {
      try {
        const code = await fetchFileContent(selectedRepo.full_name, filePath, token);
        onSelectFile(selectedRepo.full_name, filePath, code);
        onClose();
      } catch (err: any) {
        alert('Gagal membuka file: ' + err.message);
      }
    }
  }

  function loadDemoPresets() {
    repoList = DEMO_REPOS;
    selectedRepo = null;
    repoFiles = [];
    errorMessage = '';
  }
</script>

{#if isOpen}
  <div class="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
    <div class="duo-card max-w-2xl w-full p-6 max-h-[90vh] flex flex-col bg-white">
      
      <!-- Header Modal -->
      <div class="flex items-center justify-between border-b-2 border-gray-100 pb-4 mb-4">
        <div class="flex items-center gap-3">
          <div class="w-10 h-10 rounded-xl bg-gray-900 text-white flex items-center justify-center">
            <svg class="w-6 h-6" fill="currentColor" viewBox="0 0 24 24">
              <path fill-rule="evenodd" clip-rule="evenodd" d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"/>
            </svg>
          </div>
          <div>
            <h2 class="text-xl font-black text-gray-800">Hubungkan GitHub & Pilih Repo</h2>
            <p class="text-xs text-gray-400 font-bold">Ambil projek langsung dari GitHub kamu untuk dibedah!</p>
          </div>
        </div>
        <button onclick={onClose} class="text-gray-400 hover:text-gray-600 text-2xl font-black cursor-pointer">✕</button>
      </div>

      <!-- Form Koneksi GitHub -->
      <div class="grid grid-cols-1 sm:grid-cols-12 gap-3 mb-4">
        <div class="sm:col-span-5">
          <label for="ghUsername" class="text-xs font-extrabold text-gray-500 uppercase">Username GitHub</label>
          <input 
            id="ghUsername"
            bind:value={username} 
            type="text" 
            placeholder="contoh: torvalds / username kamu" 
            class="w-full mt-1 px-3.5 py-2.5 rounded-xl border-2 border-gray-200 font-bold text-sm focus:border-sky-400 focus:outline-none"
          />
        </div>
        <div class="sm:col-span-5">
          <label for="ghToken" class="text-xs font-extrabold text-gray-500 uppercase">Personal Token (Opsional - Repo Private)</label>
          <input 
            id="ghToken"
            bind:value={token} 
            type="password" 
            placeholder="ghp_xxxxxxxxxxxx" 
            class="w-full mt-1 px-3.5 py-2.5 rounded-xl border-2 border-gray-200 font-bold text-sm focus:border-sky-400 focus:outline-none"
          />
        </div>
        <div class="sm:col-span-2 flex items-end">
          <button 
            onclick={handleFetchRepos} 
            disabled={isLoadingRepos}
            class="duo-btn duo-blue w-full py-2.5 text-xs"
          >
            {isLoadingRepos ? 'Loading...' : 'Ambil Repo'}
          </button>
        </div>
      </div>

      <!-- Tombol Cepat Demo Repo -->
      <div class="bg-amber-50 border-2 border-amber-200 rounded-xl p-3 mb-4 flex items-center justify-between">
        <div class="text-xs">
          <span class="font-black text-amber-800">🌟 Mau langsung coba simulasi Repo Projek?</span>
          <p class="text-amber-700 font-bold">Gunakan contoh repositori E-Commerce & Absensi siap pakai.</p>
        </div>
        <button onclick={loadDemoPresets} class="duo-btn duo-outline px-3 py-1.5 text-xs whitespace-nowrap bg-white">
          Pakai Demo Repo
        </button>
      </div>

      <!-- Pesan Error -->
      {#if errorMessage}
        <div class="bg-red-50 text-red-600 text-xs font-bold p-3 rounded-xl border border-red-200 mb-3">
          ❌ {errorMessage}
        </div>
      {/if}

      <!-- Konten Daftar Repo & File (Scrollable) -->
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 flex-1 overflow-y-auto min-h-[220px] max-h-[300px] border-2 border-gray-100 rounded-2xl p-3">
        
        <!-- Kolom Kiri: Daftar Repositori -->
        <div class="space-y-2">
          <span class="text-xs font-black text-gray-400 uppercase tracking-wider block">Daftar Repositori ({repoList.length})</span>
          {#if isLoadingRepos}
            <p class="text-xs font-bold text-sky-500 py-6 text-center animate-pulse">⏳ Mengambil repositori dari GitHub...</p>
          {:else}
            {#each repoList as repo}
              {@const isSelected = selectedRepo?.name === repo.name}
              <button 
                onclick={() => handleSelectRepo(repo)} 
                class="duo-btn duo-outline w-full p-3 text-left flex flex-col items-start gap-1 normal-case {isSelected ? 'selected' : ''}"
              >
                <div class="flex items-center justify-between w-full">
                  <span class="font-black text-sm text-sky-600 truncate">📁 {repo.name}</span>
                  <span class="text-[10px] font-black bg-gray-100 px-2 py-0.5 rounded-full text-gray-600">{repo.language || 'Code'}</span>
                </div>
                <p class="text-xs text-gray-400 font-bold line-clamp-1">{repo.description || 'Tidak ada deskripsi'}</p>
              </button>
            {/each}
          {/if}
        </div>

        <!-- Kolom Kanan: Daftar File -->
        <div class="space-y-2 border-l-2 border-gray-100 pl-3">
          <span class="text-xs font-black text-gray-400 uppercase tracking-wider block">Pilih File untuk Dibedah</span>
          {#if isLoadingFiles}
            <p class="text-xs font-bold text-sky-500 py-6 text-center animate-pulse">🔍 Memindai isi file...</p>
          {:else if !selectedRepo}
            <p class="text-xs text-gray-400 font-bold py-8 text-center">Pilih repositori di sebelah kiri dulu ya!</p>
          {:else if repoFiles.length === 0}
            <p class="text-xs text-gray-400 font-bold py-8 text-center">Tidak ada file kodingan.</p>
          {:else}
            {#each repoFiles as file}
              <button 
                onclick={() => handleOpenFile(file.path, file.sampleKey)} 
                class="duo-btn duo-outline w-full p-2.5 text-left justify-start gap-2 text-xs normal-case hover:border-sky-400 hover:text-sky-600"
              >
                <span>📄</span>
                <span class="truncate font-bold">{file.path}</span>
              </button>
            {/each}
          {/if}
        </div>

      </div>

    </div>
  </div>
{/if}
