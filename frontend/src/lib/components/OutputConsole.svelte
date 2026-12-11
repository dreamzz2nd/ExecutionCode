<script lang="ts">
  import FlatIcon from './FlatIcon.svelte';

  interface Props {
    conditionExpr?: string;
    conditionResult?: boolean;
    logs: string[];
  }

  let { conditionExpr, conditionResult, logs }: Props = $props();
</script>

<div class="duo-card p-5 shadow-sm">
  <div class="flex items-center gap-2 mb-3">
    <span class="w-8 h-8 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
      <FlatIcon name="terminal" sizeClass="w-4 h-4" />
    </span>
    <h3 class="font-black text-gray-700">LAYAR OUTPUT & LOGIKA</h3>
  </div>
  
  <!-- Badge Kondisi If -->
  {#if conditionExpr !== undefined}
    <div 
      class="mb-3 p-3 rounded-xl border-2 flex items-center justify-between transition-all {conditionResult ? 'bg-emerald-50 border-emerald-300 text-emerald-800' : 'bg-rose-50 border-rose-300 text-rose-800'}"
    >
      <span class="code-font text-xs font-bold truncate max-w-[200px] sm:max-w-xs">{conditionExpr}</span>
      <span class="text-xs font-black px-2.5 py-0.5 rounded-full uppercase {conditionResult ? 'bg-emerald-200 text-emerald-900' : 'bg-rose-200 text-rose-900'}">
        {conditionResult ? 'TRUE' : 'FALSE'}
      </span>
    </div>
  {/if}

  <!-- Output Console -->
  <div class="bg-slate-900 text-emerald-400 code-font text-xs p-3.5 rounded-xl min-h-[70px] space-y-1 overflow-x-auto shadow-inner">
    {#if logs.length === 0}
      <span class="text-slate-500">// Output console/echo akan tampil di sini...</span>
    {:else}
      {#each logs as log}
        <div>{log}</div>
      {/each}
    {/if}
  </div>
</div>
