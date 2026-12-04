<script lang="ts">
  import type { WorkspaceNode } from '../types';
  import { getEmmetSuggestion } from '../emmet';
  import { LANGUAGE_OPTIONS, type LanguageId } from '../languages';
  import { analyzeCodeDiagnostics, type CodeDiagnostic } from '../diagnostics';

  interface Props {
    nodes: WorkspaceNode[];
    openTabIds: string[];
    recentFileIds: string[];
    activeFileId: string | null;
    rawLines: string[];
    currentLineIndex: number;
    selectedLanguageId: LanguageId;
    isConsoleOpen: boolean;
    onToggleConsole: () => void;
    onSelectLanguage: (langId: LanguageId) => void;
    onSelectFile: (fileId: string) => void;
    onCloseTab: (fileId: string) => void;
    onToggleFolder: (folderId: string) => void;
    onCreateFile: (name: string, parentId: string | null) => string | null;
    onCreateFolder: (name: string, parentId: string | null) => string | null;
    onDeleteNode: (nodeId: string) => void;
    onOpenLocalFiles: (files: FileList) => void;
    onUpdateCode: (code: string) => void;
  }

  let {
    nodes,
    openTabIds,
    recentFileIds,
    activeFileId,
    rawLines,
    currentLineIndex,
    selectedLanguageId,
    isConsoleOpen,
    onToggleConsole,
    onSelectLanguage,
    onSelectFile,
    onCloseTab,
    onToggleFolder,
    onCreateFile,
    onCreateFolder,
    onDeleteNode,
    onOpenLocalFiles,
    onUpdateCode
  }: Props = $props();

  let isExplorerOpen = $state(true);
  let explorerWidth = $state(210);
  let isResizingExplorer = $state(false);
  let selectedFolderId = $state<string | null>(null);
  let createMode = $state<'file' | 'folder' | null>(null);
  let createInput = $state('');
  let createError = $state('');
  let isHistoryOpen = $state(false);
  let scrollTop = $state(0);
  let cursorPos = $state(0);
  let isEmmetDismissed = $state(false);

  let fileInputEl: HTMLInputElement | undefined = $state();
  let createInputEl: HTMLInputElement | undefined = $state();
  let gutterEl: HTMLDivElement | undefined = $state();
  let textareaEl: HTMLTextAreaElement | undefined = $state();

  let nodeById = $derived.by(() => {
    const map = new Map<string, WorkspaceNode>();
    for (const n of nodes) map.set(n.id, n);
    return map;
  });

  let activeFile = $derived(activeFileId ? nodeById.get(activeFileId) ?? null : null);

  let diagnostics = $derived.by(() => {
    if (!activeFile) return [];
    return analyzeCodeDiagnostics(activeFile.content ?? '', activeFile.name);
  });

  let errorByLine = $derived.by(() => {
    const map = new Map<number, CodeDiagnostic>();
    for (const d of diagnostics) {
      map.set(d.lineIndex, d);
    }
    return map;
  });

  function focusErrorLine(lineIndex: number) {
    if (!textareaEl) return;
    const lines = (activeFile?.content ?? '').split('\n');
    let offset = 0;
    for (let i = 0; i < Math.min(lineIndex, lines.length); i++) {
      offset += lines[i].length + 1;
    }
    textareaEl.focus();
    textareaEl.selectionStart = textareaEl.selectionEnd = offset;
    const targetTop = Math.max(0, lineIndex * 24 - 72);
    textareaEl.scrollTop = targetTop;
    scrollTop = targetTop;
    if (gutterEl) gutterEl.scrollTop = targetTop;
  }

  let emmetSuggestion = $derived.by(() => {
    if (!activeFile || isEmmetDismissed || cursorPos < 0) return null;
    return getEmmetSuggestion(activeFile.content ?? '', cursorPos, activeFile.name);
  });

  let emmetPreviewLines = $derived.by(() => {
    if (!emmetSuggestion) return '';
    const lines = emmetSuggestion.expanded.split('\n');
    return lines.length > 4 ? lines.slice(0, 4).join('\n') + '\n...' : emmetSuggestion.expanded;
  });

  let openTabs = $derived(
    openTabIds
      .map((id) => nodeById.get(id))
      .filter((n): n is WorkspaceNode => Boolean(n && n.type === 'file'))
  );

  let recentFiles = $derived(
    recentFileIds
      .map((id) => nodeById.get(id))
      .filter((n): n is WorkspaceNode => Boolean(n && n.type === 'file'))
  );

  let selectedFolderPath = $derived.by(() => {
    if (!selectedFolderId) return '/';
    const folder = nodeById.get(selectedFolderId);
    return folder ? `/${folder.path}` : '/';
  });

  interface TreeRow {
    node: WorkspaceNode;
    depth: number;
  }

  let flattenedTree = $derived.by(() => {
    const childrenMap = new Map<string | null, WorkspaceNode[]>();
    for (const n of nodes) {
      const key = n.parentId ?? null;
      const list = childrenMap.get(key) ?? [];
      list.push(n);
      childrenMap.set(key, list);
    }
    for (const list of childrenMap.values()) {
      list.sort((a, b) => {
        if (a.type !== b.type) return a.type === 'folder' ? -1 : 1;
        return a.name.localeCompare(b.name);
      });
    }

    const result: TreeRow[] = [];
    function walk(parentId: string | null, depth: number) {
      const list = childrenMap.get(parentId) ?? [];
      for (const item of list) {
        result.push({ node: item, depth });
        if (item.type === 'folder' && item.isExpanded) {
          walk(item.id, depth + 1);
        }
      }
    }
    walk(null, 0);
    return result;
  });

  function getFileBadge(name: string): { label: string; color: string } {
    const ext = name.split('.').pop()?.toLowerCase() ?? '';
    switch (ext) {
      case 'js':
      case 'mjs':
        return { label: 'JS', color: 'bg-amber-100 text-amber-700' };
      case 'ts':
        return { label: 'TS', color: 'bg-sky-100 text-sky-700' };
      case 'py':
        return { label: 'PY', color: 'bg-emerald-100 text-emerald-700' };
      case 'php':
        return { label: 'PHP', color: 'bg-indigo-100 text-indigo-700' };
      case 'go':
        return { label: 'GO', color: 'bg-cyan-100 text-cyan-700' };
      case 'svelte':
        return { label: 'SV', color: 'bg-orange-100 text-orange-700' };
      case 'html':
        return { label: 'HTM', color: 'bg-rose-100 text-rose-700' };
      case 'css':
        return { label: 'CSS', color: 'bg-blue-100 text-blue-700' };
      case 'json':
        return { label: '{}', color: 'bg-yellow-100 text-yellow-700' };
      default:
        return { label: 'TXT', color: 'bg-gray-100 text-gray-600' };
    }
  }

  function startCreate(mode: 'file' | 'folder') {
    isExplorerOpen = true;
    createMode = mode;
    createInput = '';
    createError = '';
    queueMicrotask(() => createInputEl?.focus());
  }

  function cancelCreate() {
    createMode = null;
    createInput = '';
    createError = '';
  }

  function submitCreate() {
    if (!createMode) return;
    const trimmed = createInput.trim();
    if (!trimmed) {
      createError = createMode === 'file' ? 'Nama file tidak boleh kosong' : 'Nama folder tidak boleh kosong';
      return;
    }

    const parentId =
      selectedFolderId && nodeById.get(selectedFolderId)?.type === 'folder'
        ? selectedFolderId
        : null;

    const err =
      createMode === 'file'
        ? onCreateFile(trimmed, parentId)
        : onCreateFolder(trimmed, parentId);

    if (err) {
      createError = err;
      return;
    }

    const wasFile = createMode === 'file';
    cancelCreate();
    if (wasFile) {
      queueMicrotask(() => textareaEl?.focus());
    }
  }

  function triggerOpenLocalFile() {
    fileInputEl?.click();
  }

  function handleFileInputChange(event: Event) {
    const input = event.currentTarget as HTMLInputElement;
    if (input.files && input.files.length > 0) {
      onOpenLocalFiles(input.files);
      input.value = '';
    }
  }

  function handleEditorScroll(event: Event) {
    const el = event.currentTarget as HTMLTextAreaElement;
    scrollTop = el.scrollTop;
    if (gutterEl) {
      gutterEl.scrollTop = el.scrollTop;
    }
  }

  function syncCursorPos(el: HTMLTextAreaElement) {
    const start = el.selectionStart ?? 0;
    const end = el.selectionEnd ?? 0;
    cursorPos = start === end ? start : -1;
  }

  function applyEmmetSuggestion(): boolean {
    if (!activeFile || !emmetSuggestion || !textareaEl) return false;
    const text = activeFile.content ?? '';
    const { startOffset, endOffset, expanded, cursorOffset } = emmetSuggestion;
    const nextValue = text.slice(0, startOffset) + expanded + text.slice(endOffset);
    const nextCursor = startOffset + cursorOffset;

    onUpdateCode(nextValue);
    cursorPos = nextCursor;
    isEmmetDismissed = false;

    queueMicrotask(() => {
      if (!textareaEl) return;
      textareaEl.focus();
      textareaEl.selectionStart = textareaEl.selectionEnd = nextCursor;
    });
    return true;
  }

  function handleEditorKeyDown(event: KeyboardEvent) {
    if (!activeFile) return;

    if (event.key === 'Escape' && emmetSuggestion) {
      event.preventDefault();
      isEmmetDismissed = true;
      return;
    }

    if ((event.key === 'Tab' || event.key === 'Enter') && emmetSuggestion) {
      event.preventDefault();
      applyEmmetSuggestion();
      return;
    }

    if (event.key !== 'Tab') return;
    event.preventDefault();
    const el = event.currentTarget as HTMLTextAreaElement;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const current = el.value;
    const nextValue = current.slice(0, start) + '  ' + current.slice(end);
    onUpdateCode(nextValue);
    cursorPos = start + 2;
    queueMicrotask(() => {
      el.selectionStart = el.selectionEnd = start + 2;
    });
  }

  function startResizeExplorer(event: PointerEvent) {
    event.preventDefault();
    const startX = event.clientX;
    const startWidth = explorerWidth;
    isResizingExplorer = true;

    function onMove(ev: PointerEvent) {
      const next = Math.max(130, Math.min(440, startWidth + (ev.clientX - startX)));
      explorerWidth = next;
    }

    function onUp() {
      isResizingExplorer = false;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    }

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  }

  $effect(() => {
    if (selectedFolderId && !nodeById.has(selectedFolderId)) {
      selectedFolderId = null;
    }
  });
</script>

<input
  bind:this={fileInputEl}
  type="file"
  multiple
  class="hidden"
  onchange={handleFileInputChange}
/>

<section class="w-full flex flex-col gap-3">
  <div class="duo-card overflow-hidden bg-white shadow-sm flex flex-col min-h-[560px] h-[calc(100vh-175px)] {isResizingExplorer ? 'select-none' : ''}">
    
    <!-- Bar Atas: Toggle Explorer, Icon Buka File, & History File yang Dibuka -->
    <div class="bg-[#f8fafc] border-b-2 border-[#e5e5e5] px-2.5 py-1.5 flex items-center gap-2">
      <!-- Icon Controls di Kiri Atas -->
      <div class="flex items-center gap-1 shrink-0 pr-2 border-r border-gray-200">
        <button
          type="button"
          onclick={() => (isExplorerOpen = !isExplorerOpen)}
          class="p-2 rounded-xl transition-colors cursor-pointer {isExplorerOpen ? 'bg-[#ddf4ff] text-[#1899d6]' : 'text-gray-500 hover:bg-gray-200/70 hover:text-gray-700'}"
          title="Tampilkan / Sembunyikan Explorer"
          aria-label="Toggle Explorer"
        >
          <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" d="M3 7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2V7z" />
          </svg>
        </button>

        <button
          type="button"
          onclick={triggerOpenLocalFile}
          class="p-2 rounded-xl text-gray-500 hover:bg-emerald-50 hover:text-[#58a700] transition-colors cursor-pointer"
          title="Buka File dari Komputer"
          aria-label="Buka File"
        >
          <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" d="M5 19a2 2 0 01-2-2V7a2 2 0 012-2h4l2 2h6a2 2 0 012 2v1M5 19h14a2 2 0 002-2l-1.5-6.5A2 2 0 0017.56 9H7.44a2 2 0 00-1.94 1.5L4 17a2 2 0 001 2z" />
          </svg>
        </button>
      </div>

      <!-- Strip Tab History File yang Dibuka (di Atas) -->
      <div class="flex-1 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
        {#if openTabs.length === 0}
          <span class="text-xs font-bold text-gray-400 px-2 select-none">Belum ada file dibuka</span>
        {:else}
          {#each openTabs as tab (tab.id)}
            {@const isActiveTab = tab.id === activeFileId}
            {@const badge = getFileBadge(tab.name)}
            <div
              class="group flex items-center gap-1.5 px-3 py-1.5 rounded-xl border-2 text-xs transition-all shrink-0 cursor-pointer {isActiveTab
                ? 'bg-white border-[#84d8ff] border-b-[#1cb0f6] text-[#3c3c3c] font-black shadow-2xs'
                : 'bg-gray-100/70 border-transparent text-gray-500 hover:bg-white hover:border-gray-200 font-bold'}"
              title={tab.path}
            >
              <button
                type="button"
                onclick={() => onSelectFile(tab.id)}
                class="flex items-center gap-1.5 cursor-pointer"
              >
                <span class="text-[10px] font-black px-1.5 py-0.5 rounded-md {badge.color}">
                  {badge.label}
                </span>
                <span class="max-w-[140px] truncate">{tab.name}</span>
              </button>
              <button
                type="button"
                onclick={(e) => {
                  e.stopPropagation();
                  onCloseTab(tab.id);
                }}
                class="ml-0.5 w-4 h-4 rounded-full flex items-center justify-center text-gray-400 hover:bg-rose-100 hover:text-rose-600 transition-colors cursor-pointer"
                title="Tutup Tab"
                aria-label="Tutup {tab.name}"
              >
                ×
              </button>
            </div>
          {/each}
        {/if}
      </div>

      <!-- Menu Pilih Bahasa Pemrograman + Dropdown Riwayat File -->
      <div class="flex items-center gap-1.5 shrink-0 pl-1.5 border-l border-gray-200">
        <select
          value={selectedLanguageId}
          onchange={(e) => onSelectLanguage((e.currentTarget as HTMLSelectElement).value as LanguageId)}
          class="bg-white border-2 border-[#e5e5e5] hover:border-[#84d8ff] focus:border-[#1cb0f6] rounded-xl px-2 py-1 text-xs font-extrabold text-gray-700 focus:outline-none cursor-pointer"
          title="Pilih Bahasa Pemrograman (otomatis membuat file Testing.<ext>)"
          aria-label="Pilih Bahasa Pemrograman"
        >
          {#each LANGUAGE_OPTIONS as lang (lang.id)}
            <option value={lang.id}>{lang.label} (.{lang.extension})</option>
          {/each}
        </select>

        <div class="relative">
          <button
            type="button"
            onclick={() => (isHistoryOpen = !isHistoryOpen)}
            class="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-extrabold transition-colors cursor-pointer {isHistoryOpen ? 'bg-[#ddf4ff] text-[#1899d6]' : 'text-gray-500 hover:bg-gray-200/70 hover:text-gray-700'}"
            title="Riwayat File yang Dibuka"
          >
            <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <span class="hidden sm:inline">Riwayat</span>
            <span class="bg-gray-200 text-gray-600 text-[10px] font-black px-1.5 py-0.2 rounded-full">
              {recentFiles.length}
            </span>
          </button>

          {#if isHistoryOpen}
            <div class="absolute right-0 mt-2 w-64 bg-white border-2 border-[#e5e5e5] border-b-4 rounded-2xl shadow-lg z-30 p-2">
              <div class="flex items-center justify-between px-2 py-1 mb-1 border-b border-gray-100">
                <span class="text-[11px] font-black uppercase tracking-wider text-gray-400">Riwayat File Dibuka</span>
                <button
                  type="button"
                  onclick={() => (isHistoryOpen = false)}
                  class="text-xs font-black text-gray-400 hover:text-gray-600 cursor-pointer"
                >
                  ✕
                </button>
              </div>
              {#if recentFiles.length === 0}
                <p class="text-xs text-gray-400 font-bold px-2 py-3 text-center">Belum ada riwayat file</p>
              {:else}
                <div class="max-h-56 overflow-y-auto space-y-1">
                  {#each recentFiles as hist (hist.id)}
                    {@const badge = getFileBadge(hist.name)}
                    <button
                      type="button"
                      onclick={() => {
                        onSelectFile(hist.id);
                        isHistoryOpen = false;
                      }}
                      class="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl text-left text-xs transition-colors cursor-pointer {hist.id === activeFileId ? 'bg-[#ddf4ff] text-[#1899d6] font-black' : 'hover:bg-gray-100 text-gray-700 font-bold'}"
                    >
                      <span class="text-[10px] font-black px-1.5 py-0.5 rounded-md shrink-0 {badge.color}">
                        {badge.label}
                      </span>
                      <div class="min-w-0 flex-1">
                        <div class="truncate">{hist.name}</div>
                        {#if hist.path !== hist.name}
                          <div class="text-[10px] text-gray-400 truncate font-semibold">{hist.path}</div>
                        {/if}
                      </div>
                    </button>
                  {/each}
                </div>
              {/if}
            </div>
          {/if}
        </div>

        <button
          type="button"
          onclick={onToggleConsole}
          class="flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-extrabold transition-colors cursor-pointer {isConsoleOpen ? 'bg-[#ddf4ff] text-[#1899d6]' : 'bg-emerald-50 text-[#58a700] hover:bg-emerald-100'}"
          title={isConsoleOpen ? 'Tutup Console Output' : 'Buka Console Output'}
        >
          <span class="font-mono text-[11px] font-black">&gt;_</span>
          <span class="hidden sm:inline">{isConsoleOpen ? 'Console' : 'Buka Console'}</span>
        </button>
      </div>
    </div>

    <!-- Area Kerja Utama: Explorer Kiri (Resizable) + Code Editor Kanan -->
    <div class="flex-1 flex flex-col md:flex-row min-h-0">
      
      <!-- Sidebar Explorer ala VS Code -->
      {#if isExplorerOpen}
        <aside
          class="w-full md:w-[var(--explorer-w)] bg-[#fbfcfd] border-b-2 md:border-b-0 border-[#e5e5e5] flex flex-col shrink-0 max-h-56 md:max-h-none"
          style="--explorer-w: {explorerWidth}px;"
        >
          <!-- Header Explorer + Tombol Generate File & Generate Folder + Buka File -->
          <div class="px-3 py-2 border-b border-gray-200/80 flex items-center justify-between gap-2">
            <button
              type="button"
              onclick={() => (selectedFolderId = null)}
              class="text-[11px] font-black tracking-wider uppercase text-gray-500 hover:text-[#1899d6] transition-colors cursor-pointer truncate"
              title="Klik untuk target root (/)"
            >
              Explorer
            </button>
            <div class="flex items-center gap-1">
              <!-- Icon Generate File -->
              <button
                type="button"
                onclick={() => startCreate('file')}
                class="p-1.5 rounded-lg text-gray-500 hover:bg-sky-100 hover:text-[#1899d6] transition-colors cursor-pointer"
                title="Generate File Baru"
                aria-label="Generate File Baru"
              >
                <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2.1" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8l-5-5z" />
                  <path stroke-linecap="round" stroke-linejoin="round" d="M14 3v5h5M12 11v6m-3-3h6" />
                </svg>
              </button>

              <!-- Icon Generate Folder -->
              <button
                type="button"
                onclick={() => startCreate('folder')}
                class="p-1.5 rounded-lg text-gray-500 hover:bg-amber-100 hover:text-amber-700 transition-colors cursor-pointer"
                title="Generate Folder Baru"
                aria-label="Generate Folder Baru"
              >
                <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2.1" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M3 7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2V7z" />
                  <path stroke-linecap="round" stroke-linejoin="round" d="M12 11v5m-2.5-2.5h5" />
                </svg>
              </button>

              <!-- Icon Buka File -->
              <button
                type="button"
                onclick={triggerOpenLocalFile}
                class="p-1.5 rounded-lg text-gray-500 hover:bg-emerald-100 hover:text-[#58a700] transition-colors cursor-pointer"
                title="Buka File dari Komputer"
                aria-label="Buka File dari Komputer"
              >
                <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2.1" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M5 19a2 2 0 01-2-2V7a2 2 0 012-2h4l2 2h6a2 2 0 012 2v1M5 19h14a2 2 0 002-2l-1.5-6.5A2 2 0 0017.56 9H7.44a2 2 0 00-1.94 1.5L4 17a2 2 0 001 2z" />
                </svg>
              </button>
            </div>
          </div>

          <!-- Form Inline Generate File / Folder -->
          {#if createMode}
            <div class="p-2.5 bg-[#f0faff] border-b border-[#bae6fd] space-y-2">
              <div class="flex items-center justify-between text-[11px] font-extrabold text-[#1899d6]">
                <span>
                  {createMode === 'file' ? '📄 Generate File Baru' : '📁 Generate Folder Baru'}
                </span>
                <span class="text-[10px] text-sky-600/80 truncate max-w-[110px]" title={selectedFolderPath}>
                  di {selectedFolderPath}
                </span>
              </div>
              <div class="flex items-center gap-1.5">
                <input
                  bind:this={createInputEl}
                  bind:value={createInput}
                  onkeydown={(e) => {
                    if (e.key === 'Enter') submitCreate();
                    if (e.key === 'Escape') cancelCreate();
                  }}
                  type="text"
                  placeholder={createMode === 'file' ? 'misal: main.js' : 'misal: utils'}
                  class="flex-1 min-w-0 bg-white border-2 border-[#84d8ff] rounded-xl px-2.5 py-1 text-xs font-bold text-gray-700 focus:outline-none focus:border-[#1cb0f6]"
                />
                <button
                  type="button"
                  onclick={submitCreate}
                  class="duo-btn duo-green px-2.5 py-1 text-[11px]"
                >
                  Buat
                </button>
                <button
                  type="button"
                  onclick={cancelCreate}
                  class="px-2 py-1 text-xs font-black text-gray-400 hover:text-gray-600 cursor-pointer"
                  title="Batal"
                >
                  ✕
                </button>
              </div>
              {#if createError}
                <p class="text-[11px] font-bold text-rose-500">{createError}</p>
              {/if}
            </div>
          {/if}

          <!-- Daftar Pohon Folder & File -->
          <div class="flex-1 overflow-y-auto p-2 space-y-0.5">
            {#if flattenedTree.length === 0}
              <div class="text-center py-6 px-3 text-xs text-gray-400 font-bold">
                Workspace masih kosong. Klik icon <span class="text-sky-600">📄+</span> atau <span class="text-emerald-600">Buka File</span> di atas.
              </div>
            {:else}
              {#each flattenedTree as row (row.node.id)}
                {@const node = row.node}
                {@const isSelected = node.type === 'file' ? node.id === activeFileId : node.id === selectedFolderId}
                <div
                  class="group flex items-center justify-between rounded-xl pr-1 transition-colors {isSelected
                    ? node.type === 'file'
                      ? 'bg-[#ddf4ff] text-[#1899d6]'
                      : 'bg-amber-50 text-amber-800'
                    : 'text-gray-600 hover:bg-gray-100'}"
                  style="padding-left: {row.depth * 14 + 8}px"
                >
                  <button
                    type="button"
                    onclick={() => {
                      if (node.type === 'folder') {
                        selectedFolderId = node.id;
                        onToggleFolder(node.id);
                      } else {
                        selectedFolderId = node.parentId;
                        onSelectFile(node.id);
                      }
                    }}
                    class="flex-1 min-w-0 flex items-center gap-2 py-1.5 text-left text-xs cursor-pointer"
                  >
                    {#if node.type === 'folder'}
                      <span class="text-[10px] text-gray-400 w-3 text-center">
                        {node.isExpanded ? '▾' : '▸'}
                      </span>
                      <svg class="w-4 h-4 text-amber-500 shrink-0" fill="currentColor" viewBox="0 0 20 20">
                        <path d="M2 6a2 2 0 012-2h5l2 2h5a2 2 0 012 2v6a2 2 0 01-2 2H4a2 2 0 01-2-2V6z" />
                      </svg>
                      <span class="font-extrabold truncate">{node.name}</span>
                    {:else}
                      {@const badge = getFileBadge(node.name)}
                      <span class="text-[9px] font-black px-1.5 py-0.5 rounded-md shrink-0 {badge.color}">
                        {badge.label}
                      </span>
                      <span class="truncate {isSelected ? 'font-black' : 'font-bold'}">{node.name}</span>
                    {/if}
                  </button>

                  <button
                    type="button"
                    onclick={() => onDeleteNode(node.id)}
                    class="opacity-0 group-hover:opacity-100 w-5 h-5 rounded-md flex items-center justify-center text-gray-400 hover:bg-rose-100 hover:text-rose-600 text-xs transition-all cursor-pointer"
                    title="Hapus {node.name}"
                    aria-label="Hapus {node.name}"
                  >
                    ×
                  </button>
                </div>
              {/each}
            {/if}
          </div>
        </aside>

        <!-- Handle Tarik Lebar Explorer (Desktop) -->
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Ubah ukuran panel file explorer"
          onpointerdown={startResizeExplorer}
          title="Tarik kiri / kanan untuk memperkecil atau memperbesar panel file"
          class="hidden md:flex w-2 cursor-col-resize items-center justify-center shrink-0 border-r border-[#e5e5e5] transition-colors {isResizingExplorer ? 'bg-sky-100' : 'bg-[#f8fafc] hover:bg-sky-50'}"
        >
          <div class="w-0.5 h-10 rounded-full transition-colors {isResizingExplorer ? 'bg-[#1cb0f6]' : 'bg-gray-300'}"></div>
        </div>
      {/if}

      <!-- Editor Kode Utama ala VS Code / OneCompiler -->
      <div class="flex-1 flex flex-col min-w-0 bg-white">
        {#if activeFile}
          <!-- Breadcrumb File Aktif -->
          <div class="px-4 py-1.5 bg-white border-b border-gray-100 flex items-center justify-between gap-3 text-xs">
            <div class="flex items-center gap-1.5 text-gray-400 font-bold truncate">
              <span>📄</span>
              <span class="truncate text-gray-600 font-extrabold">{activeFile.path}</span>
            </div>
            <div class="flex items-center gap-2 text-[11px] font-bold text-gray-400 shrink-0">
              {#if diagnostics.length > 0}
                <span class="bg-rose-100 text-rose-700 px-2 py-0.5 rounded-full font-black">
                  ● {diagnostics.length} Error
                </span>
              {/if}
              {#if currentLineIndex >= 0}
                <span class="bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full font-black">
                  Baris Aktif: {currentLineIndex + 1}
                </span>
              {/if}
              <span>{rawLines.length} Baris</span>
            </div>
          </div>

          {#if diagnostics.length > 0}
            <button
              type="button"
              onclick={() => focusErrorLine(diagnostics[0].lineIndex)}
              class="w-full px-4 py-1.5 bg-rose-50 hover:bg-rose-100/80 border-b border-rose-200 flex items-center justify-between gap-2 text-left text-xs text-rose-700 transition-colors cursor-pointer"
              title="Klik untuk lompat ke baris error"
            >
              <span class="font-extrabold truncate">
                🔴 Baris {diagnostics[0].lineIndex + 1}: {diagnostics[0].message}
              </span>
              {#if diagnostics.length > 1}
                <span class="text-[10px] font-black bg-rose-200/80 text-rose-800 px-2 py-0.5 rounded-full shrink-0">
                  +{diagnostics.length - 1} lainnya
                </span>
              {/if}
            </button>
          {/if}

          <!-- Area Penulisan Kode dengan Line Number Gutter -->
          <div class="flex-1 flex relative overflow-hidden min-h-[420px]">
            <!-- Gutter Nomor Baris -->
            <div
              bind:this={gutterEl}
              class="w-12 sm:w-14 bg-[#f8fafc] border-r border-gray-100 py-4 px-2 select-none overflow-hidden text-right code-font text-sm shrink-0"
            >
              {#each rawLines as _, idx}
                {@const isActive = idx === currentLineIndex}
                {@const lineError = errorByLine.get(idx)}
                <div
                  title={lineError?.message ?? ''}
                  class="h-6 leading-6 flex items-center justify-end gap-1 px-1 rounded-l-md {lineError
                    ? 'bg-rose-100 text-rose-700 font-black'
                    : isActive
                      ? 'text-amber-700 font-black'
                      : 'text-gray-400 font-semibold'}"
                >
                  {#if lineError}
                    <span class="text-[9px] text-rose-600">●</span>
                  {:else if isActive}
                    <span class="text-[10px]">👉</span>
                  {/if}
                  <span>{idx + 1}</span>
                </div>
              {/each}
            </div>

            <!-- Textarea Editor Kode Langsung -->
            <div class="relative flex-1 overflow-hidden bg-white">
              {#if currentLineIndex >= 0 && !errorByLine.has(currentLineIndex)}
                <div
                  class="pointer-events-none absolute left-0 right-0 h-6 bg-[#fff4cc] border-l-4 border-[#ffc800] transition-transform duration-150"
                  style="top: {16 + currentLineIndex * 24 - scrollTop}px;"
                ></div>
              {/if}

              {#each diagnostics as diag (diag.lineIndex)}
                <div
                  class="pointer-events-none absolute left-0 right-0 h-6 bg-rose-100/90 border-l-4 border-rose-500 transition-transform duration-150"
                  style="top: {16 + diag.lineIndex * 24 - scrollTop}px;"
                ></div>
              {/each}

              <textarea
                bind:this={textareaEl}
                value={activeFile.content ?? ''}
                oninput={(e) => {
                  const el = e.currentTarget as HTMLTextAreaElement;
                  isEmmetDismissed = false;
                  onUpdateCode(el.value);
                  syncCursorPos(el);
                }}
                onclick={(e) => {
                  isEmmetDismissed = false;
                  syncCursorPos(e.currentTarget as HTMLTextAreaElement);
                }}
                onkeyup={(e) => {
                  if (e.key !== 'Escape') {
                    syncCursorPos(e.currentTarget as HTMLTextAreaElement);
                  }
                }}
                onscroll={handleEditorScroll}
                onkeydown={handleEditorKeyDown}
                spellcheck="false"
                placeholder="// Tulis atau tempel kode kamu di sini..."
                class="relative z-10 w-full h-full bg-transparent text-slate-800 code-font text-sm leading-6 py-4 px-4 focus:outline-none resize-none whitespace-pre overflow-auto"
              ></textarea>

              {#if emmetSuggestion}
                <div class="absolute bottom-3 right-3 z-20 w-72 sm:w-80 bg-white border-2 border-[#84d8ff] border-b-4 rounded-2xl shadow-lg p-3 animate-pop">
                  <div class="flex items-center justify-between gap-2 mb-1.5">
                    <div class="flex items-center gap-1.5">
                      <span class="bg-sky-100 text-[#1899d6] text-[10px] font-black px-2 py-0.5 rounded-full uppercase">
                        ⚡ {emmetSuggestion.syntaxLabel}
                      </span>
                      <code class="code-font text-xs font-black text-gray-700">{emmetSuggestion.abbreviation}</code>
                    </div>
                    <button
                      type="button"
                      onclick={() => (isEmmetDismissed = true)}
                      class="text-[11px] font-black text-gray-400 hover:text-gray-600 cursor-pointer"
                      title="Tutup saran Emmet (Esc)"
                    >
                      Esc
                    </button>
                  </div>
                  <pre class="code-font text-[11px] leading-4 bg-slate-50 border border-gray-200 rounded-xl p-2 text-slate-700 overflow-x-auto max-h-24">{emmetPreviewLines}</pre>
                  <div class="flex items-center justify-between mt-2">
                    <span class="text-[11px] font-bold text-gray-400">Tekan <kbd class="px-1.5 py-0.5 bg-gray-100 border border-gray-300 rounded text-[10px] font-black text-gray-600">Tab</kbd> / <kbd class="px-1.5 py-0.5 bg-gray-100 border border-gray-300 rounded text-[10px] font-black text-gray-600">Enter</kbd></span>
                    <button
                      type="button"
                      onclick={() => applyEmmetSuggestion()}
                      class="duo-btn duo-green px-3 py-1 text-[11px]"
                    >
                      Terapkan
                    </button>
                  </div>
                </div>
              {/if}
            </div>
          </div>
        {:else}
          <!-- Empty State saat tidak ada file terbuka -->
          <div class="flex-1 flex flex-col items-center justify-center p-8 text-center">
            <div class="w-16 h-16 rounded-2xl bg-sky-50 border-2 border-sky-200 flex items-center justify-center text-3xl mb-3">
              💻
            </div>
            <h3 class="text-base font-black text-gray-700">Belum ada file yang dibuka</h3>
            <p class="text-xs font-bold text-gray-400 mt-1 mb-5 max-w-xs">
              Pilih file di Explorer sebelah kiri, buat file baru, atau buka file langsung dari komputermu.
            </p>
            <div class="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onclick={() => startCreate('file')}
                class="duo-btn duo-green px-4 py-2.5 text-xs gap-1.5"
              >
                <span>+ Generate File</span>
              </button>
              <button
                type="button"
                onclick={triggerOpenLocalFile}
                class="duo-btn duo-outline px-4 py-2.5 text-xs gap-1.5"
              >
                <span>Buka File</span>
              </button>
            </div>
          </div>
        {/if}
      </div>
    </div>

  </div>
</section>
