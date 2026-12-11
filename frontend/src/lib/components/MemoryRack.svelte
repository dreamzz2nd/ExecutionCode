<script lang="ts">
  import FlatIcon from './FlatIcon.svelte';

  interface Props {
    memory: Record<string, any>;
    lastChangedVar?: string;
  }

  let { memory, lastChangedVar }: Props = $props();

  let keys = $derived(Object.keys(memory));
</script>

<div class="duo-card p-5 shadow-sm">
  <div class="flex items-center justify-between mb-4">
    <div class="flex items-center gap-2">
      <span class="w-9 h-9 rounded-xl bg-amber-100 text-amber-600 flex items-center justify-center shrink-0">
        <FlatIcon name="database" sizeClass="w-5 h-5" />
      </span>
      <div>
        <h3 class="font-black text-gray-700 leading-tight">MEMORI GUDANG DATA</h3>
        <p class="text-xs text-gray-400 font-bold">Isi laci variabel saat ini (RAM)</p>
      </div>
    </div>
    <span class="bg-amber-100 text-amber-700 text-xs font-black px-2.5 py-1 rounded-lg">
      {keys.length} Laci
    </span>
  </div>

  <!-- Rak Laci Variabel -->
  <div class="grid grid-cols-2 gap-3 min-h-[140px] p-3 bg-amber-50/70 border-2 border-amber-200/80 rounded-2xl">
    {#if keys.length === 0}
      <div class="col-span-2 flex flex-col items-center justify-center text-gray-400 py-6 text-center select-none">
        <span class="mb-2 text-amber-500">
          <FlatIcon name="package" sizeClass="w-8 h-8" />
        </span>
        <p class="text-xs font-bold">Gudang memori masih kosong.<br>Tekan "JALANKAN BARIS" di bawah!</p>
      </div>
    {:else}
      {#each keys as key}
        {@const val = memory[key]}
        {@const isHighlighted = key === lastChangedVar}
        <div 
          class="bg-white border-2 border-amber-200 rounded-xl p-2.5 flex flex-col justify-between shadow-2xs transition-all {isHighlighted ? 'border-[#58cc02] bg-[#f0fff0] ring-2 ring-[#58cc02]/30 animate-update' : ''}"
        >
          <div class="flex items-center justify-between">
            <span class="text-xs font-black text-amber-800 truncate code-font">{key}</span>
            <span class="text-[10px] font-bold text-gray-400 uppercase">{typeof val}</span>
          </div>
          <div class="mt-1 text-sm font-black text-gray-800 code-font truncate">
            {JSON.stringify(val)}
          </div>
        </div>
      {/each}
    {/if}
  </div>
</div>
