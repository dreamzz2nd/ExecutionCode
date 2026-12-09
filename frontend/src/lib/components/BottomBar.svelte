<script lang="ts">
  import momoImg from '../../assets/momo.png';

  interface Props {
    title: string;
    explanation: string;
    canGoPrev: boolean;
    canGoNext: boolean;
    isFinished: boolean;
    isExplaining?: boolean;
    onPrev: () => void;
    onNext: () => void;
    onFinishLesson?: () => void;
  }

  let {
    title,
    explanation,
    canGoPrev,
    canGoNext,
    isFinished,
    isExplaining = false,
    onPrev,
    onNext,
    onFinishLesson
  }: Props = $props();
</script>

<footer class="bg-white border-t-2 border-gray-200 px-3 sm:px-4 py-2 shrink-0 z-20 transition-colors duration-300">
  <div class="w-full flex flex-col sm:flex-row items-center justify-between gap-2.5">
    
    <!-- Maskot & Balon Penjelasan Ringkas -->
    <div class="flex items-center gap-2.5 w-full sm:w-auto min-w-0 flex-1">
      <div 
        class="w-9 h-9 rounded-xl bg-amber-50 border-2 border-amber-300 border-b-2 flex items-center justify-center shadow-2xs shrink-0 select-none p-0.5"
      >
        {#if isFinished}
          <svg class="w-5 h-5 text-[#58cc02]" fill="none" stroke="currentColor" stroke-width="3" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" />
          </svg>
        {:else}
          <img src={momoImg} alt="Momo" class="w-7 h-7 object-contain mix-blend-multiply" />
        {/if}
      </div>
      <div class="bg-gray-50 border border-gray-200 rounded-xl px-3 py-1.5 flex-1 min-w-0">
        <div class="flex items-center gap-2 mb-0.5">
          <p class="text-[10px] font-black uppercase text-gray-400 leading-none">{title}</p>
          {#if isExplaining}
            <span class="text-[10px] font-black text-[#1899d6] animate-pulse leading-none">
              AI sedang menjabarkan...
            </span>
          {/if}
        </div>
        <p class="text-xs sm:text-sm font-extrabold text-gray-700 line-clamp-3 leading-snug" title={explanation}>
          {explanation}
        </p>
      </div>
    </div>

    <!-- Tombol Kontrol (Prev / Next) -->
    <div class="flex items-center gap-2 w-full sm:w-auto justify-end shrink-0">
      <button 
        onclick={onPrev} 
        disabled={!canGoPrev} 
        class="duo-btn duo-outline px-3.5 py-2 text-xs"
      >
        ◀ Mundur
      </button>

      <button 
        onclick={onNext} 
        class="duo-btn {isFinished ? 'duo-outline px-4' : 'duo-green px-5 flex-1 sm:flex-initial'} py-2 text-xs sm:text-sm"
      >
        {isFinished ? 'ULANGI ↺' : 'JALANKAN BLOK ▶'}
      </button>

      {#if isFinished && onFinishLesson}
        <button
          onclick={onFinishLesson}
          class="duo-btn duo-green px-5 py-2 text-xs sm:text-sm flex-1 sm:flex-initial"
        >
          LANJUT PETA BELAJAR ✓
        </button>
      {/if}
    </div>

  </div>
</footer>
