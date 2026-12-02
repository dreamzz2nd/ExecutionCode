<script lang="ts">
  interface Props {
    fileName: string;
    fileBadge: string;
    rawLines: string[];
    currentLineIndex: number;
    quizMode: boolean;
    isEditing: boolean;
    rawCodeInput: string;
    onToggleQuizMode: () => void;
    onToggleEditMode: () => void;
    onApplyEditedCode: (code: string) => void;
    onLoadSample: (key: 'js' | 'php' | 'python') => void;
  }

  let {
    fileName,
    fileBadge,
    rawLines,
    currentLineIndex,
    quizMode,
    isEditing = $bindable(false),
    rawCodeInput = $bindable(''),
    onToggleQuizMode,
    onToggleEditMode,
    onApplyEditedCode,
    onLoadSample
  }: Props = $props();
</script>

<section class="lg:col-span-7 flex flex-col gap-4">
  <div class="flex items-center justify-between">
    <div>
      <span class="bg-sky-100 text-sky-600 text-xs font-black px-3 py-1 rounded-full uppercase tracking-wider">{fileBadge}</span>
      <h2 class="text-xl font-black text-gray-700 mt-1">{fileName}</h2>
    </div>

    <div class="flex items-center gap-2">
      <!-- Toggle Mode Tantangan Kuis -->
      <button 
        onclick={onToggleQuizMode} 
        class="duo-btn duo-outline px-3 py-1.5 text-xs gap-1.5 {quizMode ? 'selected' : ''}"
      >
        🎯 Mode Tantangan: {quizMode ? 'ON' : 'OFF'}
      </button>

      <!-- Toggle Edit Kode Bebas -->
      <button 
        onclick={onToggleEditMode} 
        class="duo-btn duo-outline px-3 py-1.5 text-xs {isEditing ? 'selected' : ''}"
      >
        ✏️ {isEditing ? 'Lihat Visualizer' : 'Edit Kode'}
      </button>
    </div>
  </div>

  <!-- Kotak Kodingan -->
  <div class="duo-card overflow-hidden relative shadow-sm">
    {#if !isEditing}
      <!-- Mode Baris-demi-Baris (Visualizer) -->
      <div class="p-4 code-font text-sm space-y-1 max-h-[420px] overflow-y-auto">
        {#each rawLines as line, idx}
          {@const isActive = idx === currentLineIndex}
          <div 
            class="px-3 py-1.5 rounded-lg flex items-center gap-3 transition-all duration-150 {isActive ? 'active-line shadow-xs' : ''}"
          >
            <span class="w-6 text-right select-none text-xs font-bold {isActive ? 'text-amber-700 font-extrabold' : 'text-gray-400'}">
              {idx + 1}
            </span>
            <span class="w-4 text-center select-none text-xs">
              {isActive ? '👉' : ''}
            </span>
            <pre class="flex-1 overflow-x-auto {isActive ? 'text-gray-900 font-bold' : 'text-gray-700'}">{line || ' '}</pre>
          </div>
        {/each}
      </div>
    {:else}
      <!-- Mode Edit Bebas (Textarea) -->
      <div class="p-4 bg-slate-900">
        <textarea 
          bind:value={rawCodeInput} 
          rows="12" 
          class="w-full bg-slate-900 text-emerald-400 code-font text-sm focus:outline-none resize-none p-2 rounded" 
          spellcheck="false"
        ></textarea>
        <div class="flex justify-end mt-2">
          <button 
            onclick={() => onApplyEditedCode(rawCodeInput)} 
            class="duo-btn duo-green px-4 py-2 text-xs"
          >
            Simpan & Bedah Kode Ini
          </button>
        </div>
      </div>
    {/if}
  </div>

  <!-- Pilihan Preset Contoh Bahasa -->
  <div class="flex flex-wrap items-center gap-2 text-xs">
    <span class="font-bold text-gray-400 mr-1">Coba Bahasa Lain:</span>
    <button onclick={() => onLoadSample('js')} class="duo-btn duo-outline px-3 py-1 text-xs">JavaScript (Diskon)</button>
    <button onclick={() => onLoadSample('php')} class="duo-btn duo-outline px-3 py-1 text-xs">PHP (Absensi)</button>
    <button onclick={() => onLoadSample('python')} class="duo-btn duo-outline px-3 py-1 text-xs">Python (Hitung XP)</button>
  </div>
</section>
