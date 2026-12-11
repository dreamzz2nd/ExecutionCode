<script lang="ts">
  import { onMount } from 'svelte';
  import type { ChallengeKind, CurriculumFileTab } from '../curriculum';
  import {
    CURRICULUM_NODE_OPTIONS,
    loadCachedCustomQuestions,
    removeAdminCustomQuestion,
    saveAdminCustomQuestion,
    syncCustomQuestionsFromRemote,
    type CurriculumNodeId,
    type CustomCurriculumQuestion
  } from '../customCurriculum';
  import { LANGUAGE_OPTIONS, getLanguageById, type LanguageId } from '../languages';

  interface Props {
    currentUserEmail: string;
    currentGithubLogin: string;
    onQuestionsChanged?: () => void;
    onAudit?: (action: string, detail: string) => void;
  }

  let {
    currentUserEmail,
    currentGithubLogin,
    onQuestionsChanged,
    onAudit
  }: Props = $props();

  let questions = $state<CustomCurriculumQuestion[]>(loadCachedCustomQuestions());
  let isSyncing = $state(false);
  let isSaving = $state(false);
  let feedback = $state('');
  let filterLang = $state<string>('all');

  // Form state
  let editingId = $state<string | null>(null);
  let languageId = $state<LanguageId>('rust');
  let nodeId = $state<CurriculumNodeId>('u3-l1');
  let kind = $state<ChallengeKind>('flow-quiz');
  let prompt = $state('');
  let hint = $state('');
  let explanation = $state('');
  let files = $state<CurriculumFileTab[]>([
    { name: 'main.rs', code: 'fn main() {\n    println!("Halo ExCode");\n}' }
  ]);
  let options = $state<[string, string, string, string]>(['', '', '', '']);
  let correctOptionIndex = $state(0);
  let bugFileIndex = $state(0);
  let bugLine = $state(1);

  const filteredQuestions = $derived(
    filterLang === 'all'
      ? questions
      : questions.filter((q) => q.languageId === filterLang)
  );

  function resetForm() {
    editingId = null;
    prompt = '';
    hint = '';
    explanation = '';
    options = ['', '', '', ''];
    correctOptionIndex = 0;
    bugFileIndex = 0;
    bugLine = 1;
    const langMeta = getLanguageById(languageId);
    files = [{ name: langMeta?.defaultFileName || 'main.txt', code: '' }];
  }

  function handleLanguageChange(nextLang: LanguageId) {
    languageId = nextLang;
    if (!editingId && files.length === 1 && !files[0].code.trim()) {
      const langMeta = getLanguageById(nextLang);
      files = [{ name: langMeta?.defaultFileName || 'main.txt', code: '' }];
    }
  }

  function addFileTab() {
    files = [...files, { name: `modul_${files.length + 1}.txt`, code: '' }];
  }

  function removeFileTab(idx: number) {
    if (files.length <= 1) return;
    files = files.filter((_, i) => i !== idx);
    if (bugFileIndex >= files.length) bugFileIndex = 0;
  }

  function startEdit(q: CustomCurriculumQuestion) {
    editingId = q.id;
    languageId = q.languageId;
    nodeId = q.nodeId;
    kind = q.kind;
    prompt = q.prompt;
    hint = q.hint || '';
    explanation = q.explanation || '';
    files = q.files.length > 0 ? q.files.map((f) => ({ ...f })) : [{ name: 'main.txt', code: '' }];
    const opts = q.options || ['', '', '', ''];
    options = [opts[0] || '', opts[1] || '', opts[2] || '', opts[3] || ''];
    correctOptionIndex = q.correctOptionIndex ?? 0;
    bugFileIndex = q.bugFileIndex ?? 0;
    bugLine = q.bugLine ?? 1;
    feedback = '';
  }

  async function handleSaveQuestion(e: Event) {
    e.preventDefault();
    feedback = '';

    const cleanPrompt = prompt.trim();
    const cleanFiles = files
      .map((f) => ({ name: f.name.trim() || 'main.txt', code: f.code }))
      .filter((f) => f.code.trim() !== '');

    if (!cleanPrompt || cleanFiles.length === 0) {
      feedback = 'Pertanyaan dan minimal 1 file kode wajib diisi.';
      return;
    }

    if (kind !== 'bug-hunt' && options.some((o) => !o.trim())) {
      feedback = 'Untuk soal Pilihan Ganda / Multi-File, keempat opsi jawaban wajib diisi.';
      return;
    }

    isSaving = true;
    try {
      const item: CustomCurriculumQuestion = {
        id: editingId || `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        languageId,
        nodeId,
        kind,
        prompt: cleanPrompt,
        hint: hint.trim() || undefined,
        files: cleanFiles,
        activeFileIndex: 0,
        focusLine: kind === 'bug-hunt' ? Math.max(1, Number(bugLine) || 1) : undefined,
        options: kind === 'bug-hunt' ? undefined : options.map((o) => o.trim()),
        correctOptionIndex: kind === 'bug-hunt' ? undefined : correctOptionIndex,
        bugFileIndex: kind === 'bug-hunt' ? Math.min(cleanFiles.length - 1, Math.max(0, bugFileIndex)) : undefined,
        bugLine: kind === 'bug-hunt' ? Math.max(1, Number(bugLine) || 1) : undefined,
        explanation: explanation.trim() || 'Mantap! Jawabanmu sesuai dengan alur eksekusi kode.',
        createdBy: currentUserEmail || currentGithubLogin || 'admin',
        updatedAt: Date.now()
      };

      questions = await saveAdminCustomQuestion({
        question: item,
        adminEmail: currentUserEmail,
        adminGithubLogin: currentGithubLogin
      });
      onQuestionsChanged?.();
      onAudit?.(
        editingId ? 'Edit Soal Kurikulum' : 'Tambah Soal Kurikulum',
        `${item.languageId.toUpperCase()} • ${item.nodeId}: "${item.prompt.slice(0, 60)}"`
      );
      feedback = editingId ? 'Soal berhasil diperbarui!' : 'Soal baru berhasil ditambahkan ke peta Belajar!';
      resetForm();
    } finally {
      isSaving = false;
    }
  }

  async function handleDelete(q: CustomCurriculumQuestion) {
    questions = await removeAdminCustomQuestion({
      questionId: q.id,
      adminEmail: currentUserEmail,
      adminGithubLogin: currentGithubLogin
    });
    if (editingId === q.id) resetForm();
    onQuestionsChanged?.();
    onAudit?.('Hapus Soal Kurikulum', `${q.languageId.toUpperCase()} • ${q.nodeId}: "${q.prompt.slice(0, 60)}"`);
  }

  async function refreshList() {
    isSyncing = true;
    try {
      questions = await syncCustomQuestionsFromRemote();
      onQuestionsChanged?.();
    } finally {
      isSyncing = false;
    }
  }

  onMount(() => {
    void refreshList();
  });
</script>

<div class="duo-card p-5 bg-white space-y-5">
  <div class="flex flex-wrap items-center justify-between gap-3">
    <div>
      <h2 class="text-base font-black text-gray-800">Bank Soal & Kurikulum Belajar</h2>
      <p class="text-xs font-bold text-gray-400">
        Tambah atau edit soal kuis untuk Level 1–6 di tab Belajar (tersinkron ke Backend & Cloud).
      </p>
    </div>
    <button
      type="button"
      onclick={() => void refreshList()}
      disabled={isSyncing}
      class="duo-btn duo-outline px-3 py-1.5 text-xs bg-white!"
    >
      {isSyncing ? 'Menyinkronkan...' : 'Sinkronkan Soal'}
    </button>
  </div>

  <!-- Form Tambah / Edit Soal -->
  <form onsubmit={handleSaveQuestion} class="p-4 rounded-2xl border-2 border-gray-100 bg-gray-50/70 space-y-3.5">
    <div class="flex items-center justify-between">
      <p class="text-xs font-black uppercase tracking-wider text-[#1899d6]">
        {editingId ? 'Edit Soal Kurikulum' : '+ Tambah Soal Baru'}
      </p>
      {#if editingId}
        <button type="button" onclick={resetForm} class="text-xs font-black text-rose-500 hover:underline cursor-pointer">
          Batal Edit
        </button>
      {/if}
    </div>

    <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
      <div>
        <label class="block text-[11px] font-black text-gray-500 mb-1" for="adm-q-lang">Bahasa</label>
        <select
          id="adm-q-lang"
          value={languageId}
          onchange={(e) => handleLanguageChange((e.currentTarget as HTMLSelectElement).value as LanguageId)}
          class="w-full px-3 py-2 rounded-xl border-2 border-gray-200 bg-white text-xs font-bold text-gray-700"
        >
          {#each LANGUAGE_OPTIONS as lang}
            <option value={lang.id}>{lang.label}</option>
          {/each}
        </select>
      </div>

      <div>
        <label class="block text-[11px] font-black text-gray-500 mb-1" for="adm-q-node">Level Target</label>
        <select
          id="adm-q-node"
          bind:value={nodeId}
          class="w-full px-3 py-2 rounded-xl border-2 border-gray-200 bg-white text-xs font-bold text-gray-700"
        >
          {#each CURRICULUM_NODE_OPTIONS as opt}
            <option value={opt.id}>{opt.label}</option>
          {/each}
        </select>
      </div>

      <div>
        <label class="block text-[11px] font-black text-gray-500 mb-1" for="adm-q-kind">Tipe Soal</label>
        <select
          id="adm-q-kind"
          bind:value={kind}
          class="w-full px-3 py-2 rounded-xl border-2 border-gray-200 bg-white text-xs font-bold text-gray-700"
        >
          <option value="flow-quiz">Pilihan Ganda (Alur Kode)</option>
          <option value="bug-hunt">Cari Baris Bug</option>
          <option value="multi-file-flow">Alur Multi-File</option>
        </select>
      </div>
    </div>

    <div>
      <label class="block text-[11px] font-black text-gray-500 mb-1" for="adm-q-prompt">Pertanyaan</label>
      <input
        id="adm-q-prompt"
        bind:value={prompt}
        type="text"
        placeholder="Contoh: Baris mana yang menyebabkan panic saat iterasi slice?"
        class="w-full px-3 py-2 rounded-xl border-2 border-gray-200 bg-white text-xs font-bold text-gray-700 focus:border-[#1cb0f6] focus:outline-none"
      />
    </div>

    <!-- File Kode -->
    <div class="space-y-2">
      <div class="flex items-center justify-between">
        <span class="text-[11px] font-black text-gray-500">Kode Sumber ({files.length} file)</span>
        <button
          type="button"
          onclick={addFileTab}
          class="text-[11px] font-black text-[#1899d6] hover:underline cursor-pointer"
        >
          + Tambah File Tab
        </button>
      </div>
      {#each files as f, idx}
        <div class="p-2.5 rounded-xl border border-gray-200 bg-white space-y-2">
          <div class="flex items-center gap-2">
            <input
              bind:value={f.name}
              type="text"
              placeholder="Nama file (mis. main.rs)"
              class="flex-1 px-2.5 py-1 rounded-lg border border-gray-200 text-xs font-mono font-bold text-gray-700"
            />
            {#if files.length > 1}
              <button
                type="button"
                onclick={() => removeFileTab(idx)}
                class="text-[11px] font-black text-rose-500 hover:underline cursor-pointer"
              >
                Hapus File
              </button>
            {/if}
          </div>
          <textarea
            bind:value={f.code}
            rows={4}
            placeholder="Tempel kode soal di sini..."
            class="w-full px-2.5 py-1.5 rounded-lg border border-gray-200 text-xs font-mono text-gray-800 focus:border-[#1cb0f6] focus:outline-none"
          ></textarea>
        </div>
      {/each}
    </div>

    {#if kind === 'bug-hunt'}
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label class="block text-[11px] font-black text-gray-500 mb-1" for="adm-q-bugfile">File yang Bermasalah</label>
          <select
            id="adm-q-bugfile"
            bind:value={bugFileIndex}
            class="w-full px-3 py-2 rounded-xl border-2 border-gray-200 bg-white text-xs font-bold text-gray-700"
          >
            {#each files as f, idx}
              <option value={idx}>{f.name || `File ${idx + 1}`}</option>
            {/each}
          </select>
        </div>
        <div>
          <label class="block text-[11px] font-black text-gray-500 mb-1" for="adm-q-bugline">Nomor Baris Bug</label>
          <input
            id="adm-q-bugline"
            bind:value={bugLine}
            type="number"
            min={1}
            class="w-full px-3 py-2 rounded-xl border-2 border-gray-200 bg-white text-xs font-bold text-gray-700"
          />
        </div>
      </div>
    {:else}
      <div class="space-y-2">
        <span class="block text-[11px] font-black text-gray-500">Opsi Jawaban (Pilih 1 jawaban benar)</span>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {#each [0, 1, 2, 3] as idx}
            <label class="flex items-center gap-2 p-2 rounded-xl border-2 {correctOptionIndex === idx ? 'border-[#58cc02] bg-emerald-50/40' : 'border-gray-200 bg-white'}">
              <input
                type="radio"
                name="correctOption"
                checked={correctOptionIndex === idx}
                onchange={() => (correctOptionIndex = idx)}
                class="accent-[#58cc02]"
              />
              <input
                bind:value={options[idx]}
                type="text"
                placeholder={`Opsi ${String.fromCharCode(65 + idx)}`}
                class="flex-1 text-xs font-bold text-gray-700 bg-transparent focus:outline-none"
              />
            </label>
          {/each}
        </div>
      </div>
    {/if}

    <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
      <div>
        <label class="block text-[11px] font-black text-gray-500 mb-1" for="adm-q-hint">Hint (Opsional)</label>
        <input
          id="adm-q-hint"
          bind:value={hint}
          type="text"
          placeholder="Petunjuk singkat untuk siswa..."
          class="w-full px-3 py-2 rounded-xl border-2 border-gray-200 bg-white text-xs font-bold text-gray-700"
        />
      </div>
      <div>
        <label class="block text-[11px] font-black text-gray-500 mb-1" for="adm-q-exp">Penjelasan Momo</label>
        <input
          id="adm-q-exp"
          bind:value={explanation}
          type="text"
          placeholder="Penjelasan kenapa jawaban tersebut benar..."
          class="w-full px-3 py-2 rounded-xl border-2 border-gray-200 bg-white text-xs font-bold text-gray-700"
        />
      </div>
    </div>

    {#if feedback}
      <p class="text-xs font-black {feedback.includes('berhasil') ? 'text-[#58a700]' : 'text-rose-500'}">
        {feedback}
      </p>
    {/if}

    <div class="flex justify-end">
      <button type="submit" disabled={isSaving} class="duo-btn duo-green px-5 py-2 text-xs">
        {isSaving ? 'Menyimpan...' : editingId ? 'Simpan Perubahan' : 'Simpan Soal ke Kurikulum'}
      </button>
    </div>
  </form>

  <!-- Daftar Soal Custom Tersimpan -->
  <div class="space-y-2.5">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <p class="text-xs font-black text-gray-700">
        Soal Custom Tersimpan ({filteredQuestions.length})
      </p>
      <select
        bind:value={filterLang}
        class="px-2.5 py-1 rounded-lg border-2 border-gray-200 bg-white text-[11px] font-bold text-gray-600"
      >
        <option value="all">Semua Bahasa</option>
        {#each LANGUAGE_OPTIONS as lang}
          <option value={lang.id}>{lang.label}</option>
        {/each}
      </select>
    </div>

    {#if filteredQuestions.length === 0}
      <p class="text-xs font-bold text-gray-400 py-3">
        Belum ada soal tambahan dari Admin. Gunakan form di atas untuk menambahkan soal baru.
      </p>
    {:else}
      <div class="space-y-2 max-h-64 overflow-y-auto pr-1">
        {#each filteredQuestions as q (q.id)}
          <div class="p-3 rounded-xl border border-gray-200 flex items-start justify-between gap-3 bg-white">
            <div class="min-w-0 space-y-1">
              <div class="flex flex-wrap items-center gap-1.5">
                <span class="px-2 py-0.5 rounded-full bg-sky-100 text-[#1899d6] text-[10px] font-black uppercase">
                  {q.languageId}
                </span>
                <span class="px-2 py-0.5 rounded-full bg-purple-100 text-purple-700 text-[10px] font-black">
                  {CURRICULUM_NODE_OPTIONS.find((n) => n.id === q.nodeId)?.label || q.nodeId}
                </span>
                <span class="text-[10px] font-bold text-gray-400">{q.kind}</span>
              </div>
              <p class="text-xs font-black text-gray-800 truncate">{q.prompt}</p>
            </div>
            <div class="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onclick={() => startEdit(q)}
                class="px-2.5 py-1 rounded-lg border border-gray-200 hover:border-[#1cb0f6] text-[11px] font-black text-gray-600 cursor-pointer"
              >
                Edit
              </button>
              <button
                type="button"
                onclick={() => void handleDelete(q)}
                class="px-2.5 py-1 rounded-lg border border-rose-200 hover:bg-rose-50 text-[11px] font-black text-rose-600 cursor-pointer"
              >
                Hapus
              </button>
            </div>
          </div>
        {/each}
      </div>
    {/if}
  </div>
</div>
