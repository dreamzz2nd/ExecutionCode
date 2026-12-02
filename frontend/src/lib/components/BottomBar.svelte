<script lang="ts">
  interface Props {
    title: string;
    explanation: string;
    canGoPrev: boolean;
    canGoNext: boolean;
    isFinished: boolean;
    onPrev: () => void;
    onNext: () => void;
  }

  let {
    title,
    explanation,
    canGoPrev,
    canGoNext,
    isFinished,
    onPrev,
    onNext
  }: Props = $props();
</script>

<footer class="bg-white border-t-2 border-gray-200 px-6 py-4 sticky bottom-0 z-20 transition-colors duration-300">
  <div class="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
    
    <!-- Maskot & Balon Penjelasan -->
    <div class="flex items-center gap-4 w-full sm:w-auto">
      <div 
        class="w-14 h-14 rounded-2xl bg-[#58cc02] border-b-4 border-[#58a700] flex items-center justify-center text-3xl shadow-xs shrink-0 select-none transform transition-transform hover:scale-105 active:scale-95"
      >
        {isFinished ? '🎉' : '🦉'}
      </div>
      <div class="bg-gray-100 border-2 border-gray-200 rounded-2xl px-4 py-2.5 max-w-xl flex-1">
        <p class="text-xs font-black uppercase text-gray-400">{title}</p>
        <p class="text-sm sm:text-base font-extrabold text-gray-700 leading-snug">
          {explanation}
        </p>
      </div>
    </div>

    <!-- Tombol Kontrol (Prev / Next) -->
    <div class="flex items-center gap-3 w-full sm:w-auto justify-end">
      <button 
        onclick={onPrev} 
        disabled={!canGoPrev} 
        class="duo-btn duo-outline px-5 py-3.5 text-sm"
      >
        ◀ Mundur
      </button>

      <button 
        onclick={onNext} 
        class="duo-btn {isFinished ? 'duo-blue' : 'duo-green'} px-8 py-3.5 text-base flex-1 sm:flex-initial"
      >
        {isFinished ? 'ULANGI ↺' : 'JALANKAN BARIS ▶'}
      </button>
    </div>

  </div>
</footer>
