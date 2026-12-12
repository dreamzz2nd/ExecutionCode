<script lang="ts">
  import type { WorkspaceNode } from '../types';
  import TechIcon from './TechIcon.svelte';
  import { getEmmetSuggestion } from '../emmet';
  import type { LanguageOption } from '../languages';
  import { analyzeCodeDiagnostics, type CodeDiagnostic } from '../diagnostics';

  interface Props {
    nodes: WorkspaceNode[];
    openTabIds: string[];
    recentFileIds: string[];
    activeFileId: string | null;
    rawLines: string[];
    currentLineIndex: number;
    currentEndLineIndex?: number;
    detectedLanguage: LanguageOption;
    isConsoleOpen: boolean;
    onToggleConsole: () => void;
    onSelectFile: (fileId: string) => void;
    onCloseTab: (fileId: string) => void;
    onToggleFolder: (folderId: string) => void;
    onCreateFile: (name: string, parentId: string | null) => string | null;
    onCreateFolder: (name: string, parentId: string | null) => string | null;
    onRenameNode?: (nodeId: string, newName: string) => string | null;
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
    currentEndLineIndex = -1,
    detectedLanguage,
    isConsoleOpen,
    onToggleConsole,
    onSelectFile,
    onCloseTab,
    onToggleFolder,
    onCreateFile,
    onCreateFolder,
    onRenameNode,
    onDeleteNode,
    onOpenLocalFiles,
    onUpdateCode
  }: Props = $props();

  let isExplorerOpen = $state(true);
  let explorerWidth = $state(185);
  let isResizingExplorer = $state(false);
  let selectedFolderId = $state<string | null>(null);
  let createMode = $state<'file' | 'folder' | null>(null);
  let createInput = $state('');
  let createError = $state('');
  let isHistoryOpen = $state(false);
  let scrollTop = $state(0);
  let cursorPos = $state(0);
  let isEmmetDismissed = $state(false);
  let contextMenu = $state<{ x: number; y: number; node: WorkspaceNode | null } | null>(null);
  let renamingNodeId = $state<string | null>(null);
  let renameInput = $state('');
  let renameError = $state('');

  let fileInputEl: HTMLInputElement | undefined = $state();
  let createInputEl: HTMLInputElement | undefined = $state();
  let renameInputEl: HTMLInputElement | undefined = $state();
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

  let effectiveEndLine = $derived(
    currentLineIndex >= 0
      ? currentEndLineIndex >= currentLineIndex
        ? currentEndLineIndex
        : currentLineIndex
      : -1
  );

  $effect(() => {
    if (currentLineIndex >= 0 && textareaEl) {
      const targetTop = Math.max(0, currentLineIndex * 24 - 60);
      if (Math.abs(textareaEl.scrollTop - targetTop) > 140) {
        textareaEl.scrollTop = targetTop;
        scrollTop = targetTop;
      }
    }
  });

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

  function startCreate(mode: 'file' | 'folder') {
    isExplorerOpen = true;
    if (selectedFolderId) {
      const folder = nodeById.get(selectedFolderId);
      if (folder?.type === 'folder' && !folder.isExpanded) {
        onToggleFolder(folder.id);
      }
    }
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

  function openContextMenu(event: MouseEvent, node: WorkspaceNode | null) {
    event.preventDefault();
    event.stopPropagation();

    if (node) {
      selectedFolderId = node.type === 'folder' ? node.id : node.parentId;
    }

    const menuWidth = 176;
    const menuHeight = node ? 172 : 96;
    const x = Math.min(event.clientX, Math.max(8, window.innerWidth - menuWidth - 8));
    const y = Math.min(event.clientY, Math.max(8, window.innerHeight - menuHeight - 8));
    contextMenu = { x, y, node };
  }

  function closeContextMenu() {
    contextMenu = null;
  }

  function startRename(node: WorkspaceNode) {
    renamingNodeId = node.id;
    renameInput = node.name;
    renameError = '';
    closeContextMenu();
    queueMicrotask(() => {
      renameInputEl?.focus();
      renameInputEl?.select();
    });
  }

  function cancelRename() {
    renamingNodeId = null;
    renameInput = '';
    renameError = '';
  }

  function submitRename() {
    if (!renamingNodeId) return;
    if (!onRenameNode) {
      cancelRename();
      return;
    }
    const err = onRenameNode(renamingNodeId, renameInput);
    if (err) {
      renameError = err;
      return;
    }
    cancelRename();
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

<section class="w-full h-full min-h-0 flex flex-col">
  <div class="overflow-hidden bg-white flex flex-col flex-1 min-h-[280px] sm:min-h-[380px] {isResizingExplorer ? 'select-none' : ''}">
    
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
                <TechIcon name={tab.name} sizeClass="w-4 h-4" />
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

      <!-- Tombol Toggle Console -->
      <div class="flex items-center gap-1.5 shrink-0 pl-1.5 border-l border-gray-200">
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

          <!-- Daftar Pohon Folder & File -->
          {#snippet inlineCreateRow(depth: number)}
            <div class="py-0.5 pr-1" style="padding-left: {depth * 14 + 8}px">
              <div class="flex items-center gap-2">
                {#if createMode === 'folder'}
                  <svg class="w-4 h-4 text-amber-500 shrink-0" fill="currentColor" viewBox="0 0 20 20">
                    <path d="M2 6a2 2 0 012-2h5l2 2h5a2 2 0 012 2v6a2 2 0 01-2 2H4a2 2 0 01-2-2V6z" />
                  </svg>
                {:else}
                  <svg class="w-4 h-4 text-gray-400 shrink-0" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z" />
                    <path stroke-linecap="round" stroke-linejoin="round" d="M14 2v6h6" />
                  </svg>
                {/if}
                <input
                  bind:this={createInputEl}
                  bind:value={createInput}
                  onkeydown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      submitCreate();
                    } else if (e.key === 'Escape') {
                      cancelCreate();
                    }
                  }}
                  onblur={() => {
                    if (createInput.trim()) submitCreate();
                    else cancelCreate();
                  }}
                  type="text"
                  placeholder={createMode === 'file' ? 'filename.ext' : 'foldername'}
                  class="flex-1 min-w-0 bg-white border-2 border-[#2563eb] rounded-lg px-2 py-1 text-xs font-bold text-gray-800 placeholder:text-gray-400 focus:outline-none"
                />
              </div>
              {#if createError}
                <p class="text-[10px] font-bold text-rose-500 mt-0.5 pl-6">{createError}</p>
              {/if}
            </div>
          {/snippet}

          <div
            class="flex-1 overflow-y-auto p-2 space-y-0.5"
            role="tree"
            tabindex="0"
            aria-label="Explorer folder dan file"
            oncontextmenu={(e) => openContextMenu(e, null)}
          >
            {#if createMode && (!selectedFolderId || nodeById.get(selectedFolderId)?.type !== 'folder')}
              {@render inlineCreateRow(0)}
            {/if}

            {#if flattenedTree.length === 0 && !createMode}
              <div class="text-center py-6 px-3 text-xs text-gray-400 font-bold">
                Workspace masih kosong. Klik icon <span class="text-sky-600">+ File</span> atau klik kanan untuk membuat file/folder.
              </div>
            {:else}
              {#each flattenedTree as row (row.node.id)}
                {@const node = row.node}
                {@const isSelected = node.type === 'file' ? node.id === activeFileId : node.id === selectedFolderId}
                {@const isRenaming = renamingNodeId === node.id}
                <div
                  role="treeitem"
                  aria-selected={isSelected}
                  oncontextmenu={(e) => openContextMenu(e, node)}
                  class="group flex items-center justify-between rounded-xl pr-1 transition-colors {isSelected
                    ? node.type === 'file'
                      ? 'bg-[#ddf4ff] text-[#1899d6]'
                      : 'bg-amber-50 text-amber-800'
                    : 'text-gray-600 hover:bg-gray-100'}"
                  style="padding-left: {row.depth * 14 + 8}px"
                >
                  {#if isRenaming}
                    <div class="flex-1 min-w-0 py-1 pr-1 space-y-1">
                      <input
                        bind:this={renameInputEl}
                        bind:value={renameInput}
                        type="text"
                        onkeydown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            submitRename();
                          } else if (e.key === 'Escape') {
                            cancelRename();
                          }
                        }}
                        onblur={submitRename}
                        class="w-full bg-white border-2 border-[#1cb0f6] rounded-lg px-2 py-0.5 text-xs font-bold text-gray-800 focus:outline-none"
                      />
                      {#if renameError}
                        <p class="text-[10px] font-bold text-rose-500">{renameError}</p>
                      {/if}
                    </div>
                  {:else}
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
                        <TechIcon name={node.name} sizeClass="w-4 h-4" />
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
                  {/if}
                </div>
                {#if createMode && node.type === 'folder' && node.id === selectedFolderId}
                  {@render inlineCreateRow(row.depth + 1)}
                {/if}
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
              <TechIcon name={activeFile.name} sizeClass="w-4 h-4" />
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
                  {effectiveEndLine > currentLineIndex
                    ? `Blok Aktif: ${currentLineIndex + 1}-${effectiveEndLine + 1}`
                    : `Baris Aktif: ${currentLineIndex + 1}`}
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
              <span class="font-extrabold truncate inline-flex items-center gap-1.5">
                <span class="w-2 h-2 rounded-full bg-rose-500 shrink-0"></span>
                <span class="truncate">Baris {diagnostics[0].lineIndex + 1}: {diagnostics[0].message}</span>
              </span>
              {#if diagnostics.length > 1}
                <span class="text-[10px] font-black bg-rose-200/80 text-rose-800 px-2 py-0.5 rounded-full shrink-0">
                  +{diagnostics.length - 1} lainnya
                </span>
              {/if}
            </button>
          {/if}

          <!-- Area Penulisan Kode dengan Line Number Gutter -->
          <div class="flex-1 flex relative overflow-hidden min-h-0">
            <!-- Gutter Nomor Baris -->
            <div
              bind:this={gutterEl}
              class="w-12 sm:w-14 bg-[#f8fafc] border-r border-gray-100 py-4 px-2 select-none overflow-hidden text-right code-font text-sm shrink-0"
            >
              {#each rawLines as _, idx}
                {@const isActiveStart = idx === currentLineIndex}
                {@const isInBlock = currentLineIndex >= 0 && idx >= currentLineIndex && idx <= effectiveEndLine}
                {@const lineError = errorByLine.get(idx)}
                <div
                  title={lineError?.message ?? ''}
                  class="h-6 leading-6 flex items-center justify-end gap-1 px-1 rounded-l-md {lineError
                    ? 'bg-rose-100 text-rose-700 font-black'
                    : isInBlock
                      ? 'bg-[#fff4cc]/70 text-amber-800 font-black'
                      : 'text-gray-400 font-semibold'}"
                >
                  {#if lineError}
                    <span class="text-[9px] text-rose-600">●</span>
                  {:else if isActiveStart}
                    <span class="text-[10px] text-amber-600">▸</span>
                  {/if}
                  <span>{idx + 1}</span>
                </div>
              {/each}
            </div>

            <!-- Textarea Editor Kode Langsung -->
            <div class="relative flex-1 overflow-hidden bg-white">
              {#if currentLineIndex >= 0 && !errorByLine.has(currentLineIndex)}
                <div
                  class="pointer-events-none absolute left-0 right-0 bg-[#fff4cc]/80 border-l-4 border-[#ffc800] rounded-r-md transition-all duration-150"
                  style="top: {16 + currentLineIndex * 24 - scrollTop}px; height: {(effectiveEndLine - currentLineIndex + 1) * 24}px;"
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
                        {emmetSuggestion.syntaxLabel}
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
            <div class="w-16 h-16 rounded-2xl bg-sky-50 border-2 border-sky-200 flex items-center justify-center text-[#1cb0f6] mb-3">
              <svg class="w-8 h-8" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" d="M8 9l-3 3 3 3m8-6l3 3-3 3M14 5l-4 14" />
              </svg>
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

<svelte:window
  onclick={closeContextMenu}
  onkeydown={(e) => {
    if (e.key === 'Escape') closeContextMenu();
  }}
/>

{#if contextMenu}
  {@const targetNode = contextMenu.node}
  <div
    role="menu"
    aria-label="Menu aksi file dan folder"
    tabindex="-1"
    onclick={(e) => e.stopPropagation()}
    onkeydown={(e) => {
      if (e.key === 'Escape') closeContextMenu();
    }}
    oncontextmenu={(e) => e.preventDefault()}
    style="left: {contextMenu.x}px; top: {contextMenu.y}px;"
    class="fixed z-50 w-44 bg-white rounded-2xl border border-gray-200 shadow-xl py-1.5 text-xs font-bold text-gray-700 select-none"
  >
    <button
      type="button"
      role="menuitem"
      onclick={() => {
        selectedFolderId = targetNode ? (targetNode.type === 'folder' ? targetNode.id : targetNode.parentId) : null;
        closeContextMenu();
        startCreate('file');
      }}
      class="w-full px-3 py-2 flex items-center gap-2.5 hover:bg-[#f0f9ff] hover:text-[#1899d6] text-left cursor-pointer transition-colors"
    >
      <svg class="w-4 h-4 text-gray-500 shrink-0" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z" />
        <path stroke-linecap="round" stroke-linejoin="round" d="M14 2v6h6M12 18v-6M9 15h6" />
      </svg>
      <span>New File</span>
    </button>

    <button
      type="button"
      role="menuitem"
      onclick={() => {
        selectedFolderId = targetNode ? (targetNode.type === 'folder' ? targetNode.id : targetNode.parentId) : null;
        closeContextMenu();
        startCreate('folder');
      }}
      class="w-full px-3 py-2 flex items-center gap-2.5 hover:bg-[#f0f9ff] hover:text-[#1899d6] text-left cursor-pointer transition-colors"
    >
      <svg class="w-4 h-4 text-gray-500 shrink-0" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" d="M3 7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2V7z" />
        <path stroke-linecap="round" stroke-linejoin="round" d="M12 11v4M10 13h4" />
      </svg>
      <span>New Folder</span>
    </button>

    {#if targetNode}
      <div class="my-1 border-t border-gray-100"></div>
      <button
        type="button"
        role="menuitem"
        onclick={() => startRename(targetNode)}
        class="w-full px-3 py-2 flex items-center gap-2.5 hover:bg-[#f0f9ff] hover:text-[#1899d6] text-left cursor-pointer transition-colors"
      >
        <svg class="w-4 h-4 text-gray-500 shrink-0" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L6.832 19.82a4.5 4.5 0 01-1.897 1.13l-2.685.8.8-2.685a4.5 4.5 0 011.13-1.897L16.863 4.487z" />
        </svg>
        <span>Rename</span>
      </button>

      <button
        type="button"
        role="menuitem"
        onclick={() => {
          const id = targetNode.id;
          closeContextMenu();
          onDeleteNode(id);
        }}
        class="w-full px-3 py-2 flex items-center gap-2.5 text-rose-600 hover:bg-rose-50 text-left cursor-pointer transition-colors"
      >
        <svg class="w-4 h-4 text-rose-500 shrink-0" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
        </svg>
        <span>Delete</span>
      </button>
    {/if}
  </div>
{/if}
