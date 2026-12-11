<script lang="ts">
  import momoImg from '../../assets/momo.png';
  import TechIcon from './TechIcon.svelte';
  import UserAvatar from './UserAvatar.svelte';
  import { detectLanguageFromFileName, type LanguageId } from '../languages';
  import {
    processDroppedDataTransfer,
    type RejectedLocalFile,
    type ValidatedLocalFile
  } from '../fileValidation';
  import {
    fetchFullRepoFiles,
    fetchMyRepos,
    type GithubRepo,
    type GithubUser,
    type ImportedRepoFile
  } from '../github';
  import type { ExCodeProject } from '../types';

  type HubFilter = 'all' | 'local' | 'github' | 'trash';

  interface Props {
    projects: ExCodeProject[];
    activeProjectId: string | null;
    githubUser?: GithubUser | null;
    preferredLanguageId?: LanguageId;
    onOpenProject: (projectId: string) => void;
    onCreateProject: (name: string, langId: LanguageId, withFolder?: boolean) => void;
    onOpenImportRepo: () => void;
    onImportFullRepo?: (repoName: string, files: ImportedRepoFile[]) => void;
    onOpenLocalFiles: (files: FileList) => void;
    onImportLocalProject?: (files: ValidatedLocalFile[], projectName?: string) => void;
    onMoveToTrash: (projectId: string) => void;
    onRestoreProject: (projectId: string) => void;
    onDeleteForever: (projectId: string) => void;
  }

  let {
    projects,
    activeProjectId,
    githubUser = null,
    preferredLanguageId = 'javascript',
    onOpenProject,
    onCreateProject,
    onOpenImportRepo,
    onImportFullRepo,
    onOpenLocalFiles,
    onImportLocalProject,
    onMoveToTrash,
    onRestoreProject,
    onDeleteForever
  }: Props = $props();

  let searchQuery = $state('');
  let filterKind = $state<HubFilter>('all');
  let viewMode = $state<'grid' | 'list'>('grid');
  let quickName = $state('');
  let showQuickBanner = $state(true);
  let fileInputEl: HTMLInputElement | null = null;
  let isDraggingOver = $state(false);
  let isProcessingDrop = $state(false);
  let dragDepth = 0;
  let dropNotice = $state<{
    kind: 'warn' | 'error';
    title: string;
    items: RejectedLocalFile[];
  } | null>(null);

  let remoteRepos = $state<GithubRepo[]>([]);
  let hasLoadedRemoteRepos = $state(false);
  let isLoadingRemoteRepos = $state(false);
  let remoteReposError = $state('');
  let importingRemoteRepo = $state<string | null>(null);

  async function loadRemoteGithubRepos(force = false) {
    if (!githubUser) return;
    if (isLoadingRemoteRepos) return;
    if (hasLoadedRemoteRepos && !force) return;

    isLoadingRemoteRepos = true;
    remoteReposError = '';
    try {
      remoteRepos = await fetchMyRepos();
      hasLoadedRemoteRepos = true;
    } catch (err) {
      remoteReposError = err instanceof Error ? err.message : 'Gagal memuat repository GitHub.';
    } finally {
      isLoadingRemoteRepos = false;
    }
  }

  $effect(() => {
    if (filterKind === 'github' && githubUser && !hasLoadedRemoteRepos && !isLoadingRemoteRepos) {
      void loadRemoteGithubRepos();
    }
    if (!githubUser) {
      remoteRepos = [];
      hasLoadedRemoteRepos = false;
    }
  });

  const filteredRemoteRepos = $derived.by(() => {
    const q = searchQuery.trim().toLowerCase();
    const importedFullNames = new Set(
      projects.filter((p) => !p.trashed && p.source === 'github' && p.repoFullName).map((p) => p.repoFullName)
    );
    return remoteRepos.filter((r) => {
      const fullName = r.full_name || r.name;
      if (importedFullNames.has(fullName)) return false;
      if (!q) return true;
      return (
        r.name.toLowerCase().includes(q) ||
        fullName.toLowerCase().includes(q) ||
        (r.description && r.description.toLowerCase().includes(q)) ||
        (r.language && r.language.toLowerCase().includes(q))
      );
    });
  });

  async function handleQuickImportRemoteRepo(repo: GithubRepo) {
    const fullName = repo.full_name || repo.name;
    if (!onImportFullRepo || importingRemoteRepo) return;
    importingRemoteRepo = fullName;
    remoteReposError = '';
    try {
      const { files } = await fetchFullRepoFiles(fullName, repo.default_branch || 'main');
      if (files.length === 0) {
        remoteReposError = `Tidak ada file kode yang bisa diimpor dari ${repo.name}.`;
        return;
      }
      onImportFullRepo(fullName, files);
    } catch (err) {
      remoteReposError = err instanceof Error ? err.message : 'Gagal mengimpor repository.';
    } finally {
      importingRemoteRepo = null;
    }
  }

  const trashCount = $derived(projects.filter((p) => p.trashed).length);

  const visibleProjects = $derived.by(() => {
    const q = searchQuery.trim().toLowerCase();
    return projects
      .filter((p) => {
        if (filterKind === 'trash') return Boolean(p.trashed);
        if (p.trashed) return false;
        if (filterKind === 'local' && p.source !== 'local') return false;
        if (filterKind === 'github' && p.source !== 'github') return false;
        if (!q) return true;
        return (
          p.name.toLowerCase().includes(q) ||
          (p.repoFullName && p.repoFullName.toLowerCase().includes(q)) ||
          p.nodes.some((n) => n.name.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => b.updatedAt - a.updatedAt);
  });

  function getPreviewInfo(project: ExCodeProject) {
    const files = project.nodes.filter((n) => n.type === 'file');
    const folders = project.nodes.filter((n) => n.type === 'folder');
    const active =
      files.find((f) => f.id === project.activeFileId) || files[0] || null;
    const previewLines = active
      ? (active.content || '// File kosong').split('\n').slice(0, 6).join('\n')
      : '// Proyek kosong — buat file baru di Explorer';
    return {
      fileCount: files.length,
      folderCount: folders.length,
      entryName: active?.name || project.name,
      previewLines
    };
  }

  function formatRelativeTime(ts: number): string {
    const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
    if (diffSec < 60) return 'Baru saja';
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return `${diffMin} menit lalu`;
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return `${diffHr} jam lalu`;
    const diffDay = Math.floor(diffHr / 24);
    return `${diffDay} hari lalu`;
  }

  function handleQuickCreate() {
    const trimmed = quickName.trim();
    const detected = trimmed ? detectLanguageFromFileName(trimmed) : null;
    onCreateProject(trimmed || 'proyek-baru', detected?.id ?? preferredLanguageId, true);
    quickName = '';
  }

  function handleFileInputChange(event: Event) {
    const input = event.currentTarget as HTMLInputElement;
    if (input.files && input.files.length > 0) {
      onOpenLocalFiles(input.files);
      input.value = '';
    }
  }

  function handleDragEnter(event: DragEvent) {
    event.preventDefault();
    dragDepth += 1;
    if (event.dataTransfer?.types?.includes('Files')) {
      isDraggingOver = true;
    }
  }

  function handleDragOver(event: DragEvent) {
    event.preventDefault();
    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = 'copy';
    }
  }

  function handleDragLeave(event: DragEvent) {
    event.preventDefault();
    dragDepth = Math.max(0, dragDepth - 1);
    if (dragDepth === 0) {
      isDraggingOver = false;
    }
  }

  async function handleDrop(event: DragEvent) {
    event.preventDefault();
    dragDepth = 0;
    isDraggingOver = false;

    if (!event.dataTransfer || isProcessingDrop) return;
    isProcessingDrop = true;
    dropNotice = null;

    try {
      const result = await processDroppedDataTransfer(event.dataTransfer);

      if (result.accepted.length === 0) {
        dropNotice = {
          kind: 'error',
          title:
            result.rejected.length > 0
              ? `Semua file (${result.rejected.length}) ditolak karena bukan file kode/teks yang aman.`
              : 'Tidak ada file kode yang ditemukan di folder yang dijatuhkan.',
          items: result.rejected
        };
        return;
      }

      if (result.rejected.length > 0) {
        dropNotice = {
          kind: 'warn',
          title: `${result.accepted.length} file kode berhasil diimpor, ${result.rejected.length} file ditolak (foto/video/file berisiko):`,
          items: result.rejected
        };
      }

      if (onImportLocalProject) {
        onImportLocalProject(result.accepted, result.rootFolderName || undefined);
      }
    } finally {
      isProcessingDrop = false;
    }
  }
</script>

<input
  bind:this={fileInputEl}
  type="file"
  multiple
  class="hidden"
  onchange={handleFileInputChange}
/>

<div
  class="w-full space-y-5 relative"
  role="region"
  aria-label="Workspace dan area drag and drop folder proyek"
  ondragenter={handleDragEnter}
  ondragover={handleDragOver}
  ondragleave={handleDragLeave}
  ondrop={handleDrop}
>
  {#if isDraggingOver}
    <div class="fixed inset-0 z-50 bg-[#1cb0f6]/12 backdrop-blur-[2px] flex items-center justify-center p-6 pointer-events-none">
      <div class="bg-white border-4 border-dashed border-[#1cb0f6] rounded-3xl px-8 py-10 max-w-md w-full text-center shadow-2xl">
        <div class="w-14 h-14 mx-auto mb-3 rounded-2xl bg-[#ddf4ff] text-[#1899d6] flex items-center justify-center">
          <svg class="w-7 h-7" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
          </svg>
        </div>
        <h3 class="text-lg font-black text-gray-800">Lepas Folder atau File Proyek di Sini</h3>
        <p class="text-xs font-bold text-gray-500 mt-1.5 leading-relaxed">
          Semua file kode & konfigurasi akan diimpor otomatis. Foto, video, arsip, dan file berbahaya (.exe, .bat, dll.) otomatis ditolak.
        </p>
      </div>
    </div>
  {/if}

  {#if dropNotice}
    <div
      class="rounded-2xl border-2 p-4 flex items-start justify-between gap-3 {dropNotice.kind === 'error'
        ? 'bg-red-50 border-red-200 text-red-700'
        : 'bg-amber-50 border-amber-200 text-amber-800'}"
    >
      <div class="min-w-0">
        <p class="text-xs font-black">{dropNotice.title}</p>
        {#if dropNotice.items.length > 0}
          <ul class="mt-1.5 space-y-0.5 text-[11px] font-bold opacity-90">
            {#each dropNotice.items.slice(0, 5) as item}
              <li class="truncate">• {item.path} — {item.reason}</li>
            {/each}
            {#if dropNotice.items.length > 5}
              <li>...dan {dropNotice.items.length - 5} file lainnya.</li>
            {/if}
          </ul>
        {/if}
      </div>
      <button
        type="button"
        onclick={() => (dropNotice = null)}
        class="text-xs font-black px-2 py-1 rounded-lg hover:bg-black/5 shrink-0 cursor-pointer"
        aria-label="Tutup pemberitahuan"
      >
        ✕
      </button>
    </div>
  {/if}
  <!-- Top Header + Quick Action Pills -->
  <div class="flex flex-wrap items-center justify-between gap-3">
    <div>
      <h1 class="text-2xl font-black text-gray-800">
        {filterKind === 'trash' ? 'Sampah Proyek' : 'Workspace Bedah Kode'}
      </h1>
      <p class="text-xs font-bold text-gray-400">
        Pilih proyek yang ada, buat folder proyek baru, atau impor langsung dari GitHub.
      </p>
    </div>

    <div class="flex flex-wrap items-center gap-2">
      {#if githubUser}
        <button
          type="button"
          onclick={onOpenImportRepo}
          class="p-1 rounded-full border-2 border-[#e5e5e5] hover:border-[#58cc02] bg-white transition cursor-pointer shadow-xs"
          title={`Import Repo GitHub (@${githubUser.login})`}
          aria-label={`Import Repo GitHub (@${githubUser.login})`}
        >
          <UserAvatar
            src={githubUser.avatar_url}
            alt={githubUser.login}
            sizeClass="w-8 h-8"
            borderClass="border-2 border-[#58cc02]"
          />
        </button>
      {:else}
        <button
          type="button"
          onclick={onOpenImportRepo}
          class="duo-btn duo-outline px-3.5 py-2 text-xs gap-1.5 bg-white! text-[#1899d6]!"
        >
          Import GitHub
        </button>
      {/if}

      <button
        type="button"
        onclick={() => fileInputEl?.click()}
        class="duo-btn duo-outline px-3.5 py-2 text-xs gap-1.5 bg-white!"
      >
        Buka File Lokal
      </button>
    </div>
  </div>

  <!-- Quick Create Banner -->
  {#if showQuickBanner && filterKind !== 'trash'}
    <div class="duo-card p-5 bg-white relative">
      <button
        type="button"
        onclick={() => (showQuickBanner = false)}
        class="absolute top-3.5 right-4 text-gray-400 hover:text-gray-600 font-black text-sm cursor-pointer"
        title="Sembunyikan"
      >
        ✕
      </button>

      <h2 class="text-sm font-black text-gray-800 mb-3">
        Buat Proyek atau Folder Workspace Baru
      </h2>

      <form
        onsubmit={(e) => {
          e.preventDefault();
          handleQuickCreate();
        }}
        class="flex flex-col sm:flex-row gap-2.5"
      >
        <input
          bind:value={quickName}
          type="text"
          placeholder="Ketik nama folder proyek baru (mis. belajar-api, kasir-app)..."
          class="flex-1 px-4 py-2.5 rounded-xl border-2 border-gray-200 bg-gray-50/60 focus:bg-white focus:border-[#1cb0f6] focus:outline-none text-sm font-bold text-gray-700"
        />
        <button type="submit" class="duo-btn duo-blue px-5 py-2.5 text-xs shrink-0">
          Buat & Bedah →
        </button>
      </form>
    </div>
  {/if}

  <!-- Filter Tabs, Search Input & View Toggle -->
  <div class="flex flex-wrap items-center justify-between gap-3">
    <div class="flex flex-wrap items-center gap-1.5">
      <button
        type="button"
        onclick={() => (filterKind = 'all')}
        class="px-3 py-1.5 rounded-xl text-xs font-black transition-colors cursor-pointer {filterKind === 'all'
          ? 'bg-gray-800 text-white'
          : 'bg-white border border-gray-200 text-gray-500 hover:bg-gray-100'}"
      >
        Terbaru
      </button>
      <button
        type="button"
        onclick={() => (filterKind = 'local')}
        class="px-3 py-1.5 rounded-xl text-xs font-black transition-colors cursor-pointer {filterKind === 'local'
          ? 'bg-gray-800 text-white'
          : 'bg-white border border-gray-200 text-gray-500 hover:bg-gray-100'}"
      >
        Proyek Lokal
      </button>
      <button
        type="button"
        onclick={() => (filterKind = 'github')}
        class="px-3 py-1.5 rounded-xl text-xs font-black transition-colors cursor-pointer {filterKind === 'github'
          ? 'bg-gray-800 text-white'
          : 'bg-white border border-gray-200 text-gray-500 hover:bg-gray-100'}"
      >
        GitHub Repo
      </button>
      <button
        type="button"
        onclick={() => (filterKind = 'trash')}
        class="px-3 py-1.5 rounded-xl text-xs font-black transition-colors cursor-pointer inline-flex items-center gap-1.5 {filterKind === 'trash'
          ? 'bg-rose-600 text-white'
          : 'bg-white border border-gray-200 text-gray-500 hover:bg-rose-50 hover:text-rose-600'}"
      >
        <span>Sampah</span>
        {#if trashCount > 0}
          <span class="px-1.5 py-0.2 rounded-full text-[10px] {filterKind === 'trash' ? 'bg-white/25 text-white' : 'bg-rose-100 text-rose-600'}">
            {trashCount}
          </span>
        {/if}
      </button>
    </div>

    <div class="flex items-center gap-2 flex-1 sm:flex-initial justify-end">
      <div class="relative w-full sm:w-56">
        <svg class="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24">
          <circle cx="11" cy="11" r="7" />
          <path stroke-linecap="round" d="M20 20l-3.5-3.5" />
        </svg>
        <input
          bind:value={searchQuery}
          type="text"
          placeholder="Cari proyek atau file..."
          class="w-full pl-8 pr-3 py-1.5 rounded-xl border-2 border-gray-200 bg-white focus:border-[#1cb0f6] focus:outline-none text-xs font-bold text-gray-700"
        />
      </div>

      <div class="flex items-center gap-1 bg-white border-2 border-gray-200 rounded-xl p-0.5 shrink-0">
        <button
          type="button"
          onclick={() => (viewMode = 'grid')}
          class="p-1.5 rounded-lg transition-colors cursor-pointer {viewMode === 'grid' ? 'bg-[#ddf4ff] text-[#1899d6]' : 'text-gray-400 hover:text-gray-600'}"
          title="Tampilan Grid"
        >
          <svg class="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
            <path d="M3 3h6v6H3V3zm8 0h6v6h-6V3zM3 11h6v6H3v-6zm8 0h6v6h-6v-6z" />
          </svg>
        </button>
        <button
          type="button"
          onclick={() => (viewMode = 'list')}
          class="p-1.5 rounded-lg transition-colors cursor-pointer {viewMode === 'list' ? 'bg-[#ddf4ff] text-[#1899d6]' : 'text-gray-400 hover:text-gray-600'}"
          title="Tampilan List"
        >
          <svg class="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
            <path fill-rule="evenodd" clip-rule="evenodd" d="M3 5h14v2H3V5zm0 4h14v2H3V9zm0 4h14v2H3v-2z" />
          </svg>
        </button>
      </div>
    </div>
  </div>

  <!-- Project Cards Grid / List -->
  {#if visibleProjects.length === 0 && !(filterKind === 'github' && githubUser)}
    <div class="duo-card p-10 text-center space-y-3 bg-white">
      <p class="text-sm font-black text-gray-700">
        {filterKind === 'trash' ? 'Sampah masih kosong' : 'Belum ada proyek di sini'}
      </p>
      <p class="text-xs font-bold text-gray-400 max-w-sm mx-auto">
        {filterKind === 'trash'
          ? 'Proyek yang Anda hapus akan muncul di sini sebelum dihapus permanen.'
          : 'Buat folder proyek baru di atas atau impor repository dari GitHub untuk mulai membedah kode.'}
      </p>
      {#if filterKind !== 'trash'}
        <div class="flex justify-center gap-2 pt-2">
          <button
            type="button"
            onclick={onOpenImportRepo}
            class="duo-btn duo-blue px-4 py-2 text-xs"
          >
            Import Repo GitHub
          </button>
        </div>
      {/if}
    </div>
  {:else if viewMode === 'grid'}
    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      {#each visibleProjects as project (project.id)}
        {@const info = getPreviewInfo(project)}
        {@const isCurrent = project.id === activeProjectId}
        <div
          class="duo-card overflow-hidden bg-white flex flex-col group transition-all hover:border-[#84d8ff] {isCurrent ? 'border-[#1cb0f6]' : ''}"
        >
          <!-- Code Thumbnail Preview -->
          <button
            type="button"
            onclick={() => !project.trashed && onOpenProject(project.id)}
            class="relative h-36 bg-slate-900 text-left p-3.5 overflow-hidden cursor-pointer w-full"
          >
            <div class="flex items-center justify-between gap-2 mb-2">
              <span class="text-[10px] font-black px-2 py-0.5 rounded-full {project.source === 'github' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-sky-500/20 text-sky-300'}">
                {project.source === 'github' ? 'GitHub Repo' : 'Proyek Lokal'}
              </span>
              <span class="text-[10px] font-bold text-slate-400">
                {info.fileCount} file{info.folderCount > 0 ? ` • ${info.folderCount} folder` : ''}
              </span>
            </div>
            <pre class="code-font text-[11px] leading-4 text-slate-300/90 overflow-hidden whitespace-pre opacity-90 group-hover:opacity-100">{info.previewLines}</pre>
            <div class="pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-slate-900 to-transparent"></div>
          </button>

          <!-- Card Footer -->
          <div class="p-3.5 flex items-center justify-between gap-2 bg-white">
            <button
              type="button"
              onclick={() => !project.trashed && onOpenProject(project.id)}
              class="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
            >
              <TechIcon name={info.entryName} sizeClass="w-5 h-5" />
              <div class="min-w-0">
                <p class="text-sm font-black text-gray-800 truncate">{project.name}</p>
                <p class="text-[11px] font-bold text-gray-400 truncate">
                  Diedit {formatRelativeTime(project.updatedAt)}
                </p>
              </div>
            </button>

            {#if project.trashed}
              <div class="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onclick={() => onRestoreProject(project.id)}
                  class="px-2 py-1 rounded-lg text-[11px] font-black text-[#58cc02] hover:bg-emerald-50 cursor-pointer"
                >
                  Pulihkan
                </button>
                <button
                  type="button"
                  onclick={() => onDeleteForever(project.id)}
                  class="px-2 py-1 rounded-lg text-[11px] font-black text-rose-500 hover:bg-rose-50 cursor-pointer"
                >
                  Hapus
                </button>
              </div>
            {:else}
              <button
                type="button"
                onclick={() => onMoveToTrash(project.id)}
                class="opacity-0 group-hover:opacity-100 p-1.5 rounded-lg text-gray-400 hover:text-rose-500 hover:bg-rose-50 transition-all cursor-pointer shrink-0"
                title="Pindahkan ke Sampah"
              >
                <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6M9 7V4a1 1 0 011-1h4a1 1 0 011 1v3M4 7h16" />
                </svg>
              </button>
            {/if}
          </div>
        </div>
      {/each}
    </div>
  {:else}
    <div class="duo-card overflow-hidden bg-white divide-y divide-gray-100">
      {#each visibleProjects as project (project.id)}
        {@const info = getPreviewInfo(project)}
        <div class="flex items-center justify-between gap-3 px-4 py-3 hover:bg-gray-50 transition-colors">
          <button
            type="button"
            onclick={() => !project.trashed && onOpenProject(project.id)}
            class="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
          >
            <TechIcon name={info.entryName} sizeClass="w-5 h-5" />
            <div class="min-w-0 flex-1">
              <p class="text-sm font-black text-gray-800 truncate">{project.name}</p>
              <p class="text-[11px] font-bold text-gray-400">
                {project.source === 'github' ? 'GitHub Repo' : 'Proyek Lokal'} • {info.fileCount} file • {formatRelativeTime(project.updatedAt)}
              </p>
            </div>
          </button>

          {#if project.trashed}
            <div class="flex items-center gap-1">
              <button onclick={() => onRestoreProject(project.id)} class="duo-btn duo-outline px-2.5 py-1 text-[11px] text-[#58cc02]">Pulihkan</button>
              <button onclick={() => onDeleteForever(project.id)} class="duo-btn duo-outline px-2.5 py-1 text-[11px] text-rose-500">Hapus</button>
            </div>
          {:else}
            <div class="flex items-center gap-2">
              <button onclick={() => onOpenProject(project.id)} class="duo-btn duo-blue px-3 py-1.5 text-[11px]">Buka</button>
              <button onclick={() => onMoveToTrash(project.id)} class="p-1.5 text-gray-400 hover:text-rose-500 cursor-pointer" title="Hapus">
                <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6M9 7V4a1 1 0 011-1h4a1 1 0 011 1v3M4 7h16" />
                </svg>
              </button>
            </div>
          {/if}
        </div>
      {/each}
    </div>
  {/if}

  {#if filterKind === 'github' && githubUser}
    <div class="space-y-3 pt-2">
      <div class="flex items-center justify-between gap-2">
        <div class="flex items-center gap-2">
          <h2 class="text-sm font-black text-gray-800">
            Repository GitHub (@{githubUser.login})
          </h2>
          {#if hasLoadedRemoteRepos}
            <span class="text-[11px] font-black bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full">
              {filteredRemoteRepos.length}
            </span>
          {/if}
        </div>
        <div class="flex items-center gap-2">
          <button
            type="button"
            onclick={() => void loadRemoteGithubRepos(true)}
            disabled={isLoadingRemoteRepos}
            class="duo-btn duo-outline px-3 py-1.5 text-[11px] bg-white! disabled:opacity-50"
          >
            {isLoadingRemoteRepos ? 'Memuat...' : 'Refresh Repo'}
          </button>
          <button
            type="button"
            onclick={onOpenImportRepo}
            class="duo-btn duo-outline px-3 py-1.5 text-[11px] bg-white! text-[#1899d6]!"
          >
            Cari Username Lain
          </button>
        </div>
      </div>

      {#if remoteReposError}
        <div class="rounded-2xl border-2 border-rose-200 bg-rose-50 px-4 py-3 text-xs font-bold text-rose-700">
          {remoteReposError}
        </div>
      {/if}

      {#if isLoadingRemoteRepos}
        <div class="duo-card p-8 text-center bg-white">
          <p class="text-xs font-black text-[#1cb0f6] animate-pulse">
            Mengambil daftar repository GitHub @{githubUser.login}...
          </p>
        </div>
      {:else if filteredRemoteRepos.length === 0}
        {#if visibleProjects.length === 0}
          <div class="duo-card p-8 text-center bg-white space-y-2">
            <p class="text-sm font-black text-gray-700">Tidak ada repository yang cocok</p>
            <p class="text-xs font-bold text-gray-400">Coba ubah kata kunci pencarian atau cari username GitHub lain.</p>
          </div>
        {/if}
      {:else}
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {#each filteredRemoteRepos as repo (repo.full_name)}
            <div class="duo-card p-4 bg-white flex flex-col justify-between gap-3 hover:border-[#84d8ff] transition-colors">
              <div class="space-y-1.5">
                <div class="flex items-start justify-between gap-2">
                  <div class="flex items-center gap-2 min-w-0">
                    <svg class="w-4 h-4 text-[#1cb0f6] shrink-0" fill="currentColor" viewBox="0 0 20 20">
                      <path d="M2 6a2 2 0 012-2h5l2 2h5a2 2 0 012 2v6a2 2 0 01-2 2H4a2 2 0 01-2-2V6z" />
                    </svg>
                    <h3 class="text-sm font-black text-gray-800 truncate" title={repo.full_name}>{repo.name}</h3>
                  </div>
                  <span class="text-[10px] font-black px-2 py-0.5 rounded-full shrink-0 {repo.private ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700'}">
                    {repo.private ? 'Private' : 'Public'}
                  </span>
                </div>
                <p class="text-xs font-bold text-gray-400 line-clamp-2 leading-relaxed">
                  {repo.description || 'Tidak ada deskripsi repository.'}
                </p>
              </div>

              <div class="flex items-center justify-between gap-2 pt-2 border-t border-gray-100">
                <span class="text-[11px] font-black bg-gray-100 text-gray-600 px-2.5 py-0.5 rounded-lg">
                  {repo.language || 'Code'}
                </span>
                <button
                  type="button"
                  onclick={() => void handleQuickImportRemoteRepo(repo)}
                  disabled={importingRemoteRepo !== null}
                  class="duo-btn duo-blue px-3 py-1.5 text-[11px] disabled:opacity-50"
                >
                  {importingRemoteRepo === (repo.full_name || repo.name) ? 'Mengimpor...' : 'Impor & Bedah →'}
                </button>
              </div>
            </div>
          {/each}
        </div>
      {/if}
    </div>
  {/if}
</div>

{#if importingRemoteRepo}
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
          {importingRemoteRepo}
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
