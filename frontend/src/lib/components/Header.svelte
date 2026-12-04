<script lang="ts">
  import momoImg from '../../assets/momo.png';

  interface Props {
    currentStep: number;
    totalSteps: number;
    onBackHome?: () => void;
    onReset: () => void;
  }

  let {
    currentStep,
    totalSteps,
    onBackHome,
    onReset
  }: Props = $props();

  let progressPercent = $derived(
    totalSteps > 0 ? Math.round(((currentStep + 1) / totalSteps) * 100) : 0
  );
</script>

<header class="bg-white border-b-2 border-gray-200 px-6 py-3 sticky top-0 z-30">
  <div class="max-w-6xl mx-auto flex items-center justify-between gap-6">
    
    <!-- Logo & Tombol Kembali -->
    <div class="flex items-center gap-3">
      {#if onBackHome}
        <button
          onclick={onBackHome}
          class="duo-btn duo-outline px-3 py-2 text-xs gap-1.5"
          title="Kembali ke Peta Belajar"
        >
          <span>←</span>
          <span class="hidden sm:inline">Peta Belajar</span>
        </button>
      {/if}
      <button
        onclick={onBackHome}
        class="flex items-center gap-2 font-black text-xl text-[#58cc02] tracking-tight mr-1 select-none hover:opacity-90 transition-opacity cursor-pointer"
      >
        <img src={momoImg} alt="ExCode" class="w-8 h-8 object-contain" />
        <span>ExCode</span>
      </button>
    </div>

    <!-- Progress Bar Eksekusi Kode -->
    <div class="flex-1 max-w-xl flex items-center gap-3">
      <button onclick={onReset} class="text-gray-400 hover:text-gray-600 font-black text-xl transition-colors cursor-pointer" title="Ulangi dari Baris 1">↺</button>
      <div class="w-full bg-gray-200 h-4 rounded-full overflow-hidden p-0.5">
        <div class="bg-[#58cc02] h-full rounded-full transition-all duration-300 relative" style="width: {progressPercent}%">
          <div class="bg-white/30 h-1.5 rounded-full mx-2 mt-0.5"></div>
        </div>
      </div>
      <span class="text-xs font-extrabold text-gray-400 whitespace-nowrap">{Math.max(0, currentStep + 1)} / {totalSteps}</span>
    </div>

  </div>
</header>
