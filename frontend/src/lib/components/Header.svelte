<script lang="ts">
  import momoImg from '../../assets/momo.png';

  interface Props {
    currentStep: number;
    totalSteps: number;
    onBackHub?: () => void;
    onBackHome?: () => void;
    onReset: () => void;
  }

  let {
    currentStep,
    totalSteps,
    onBackHub,
    onBackHome,
    onReset
  }: Props = $props();

  let progressPercent = $derived(
    totalSteps > 0 ? Math.round(((currentStep + 1) / totalSteps) * 100) : 0
  );
</script>

<header class="bg-white border-b-2 border-gray-200 px-3 sm:px-4 py-2 shrink-0 z-30">
  <div class="w-full flex items-center justify-between gap-4">
    
    <!-- Logo & Tombol Kembali -->
    <div class="flex items-center gap-2">
      {#if onBackHub}
        <button
          onclick={onBackHub}
          class="duo-btn duo-outline px-2.5 py-1.5 text-xs gap-1"
          title="Kembali ke Daftar Proyek (Bedah Kode)"
        >
          <span>←</span>
          <span class="hidden sm:inline">Proyek</span>
        </button>
      {:else if onBackHome}
        <button
          onclick={onBackHome}
          class="duo-btn duo-outline px-2.5 py-1.5 text-xs gap-1"
          title="Kembali ke Peta Belajar"
        >
          <span>←</span>
          <span class="hidden sm:inline">Peta Belajar</span>
        </button>
      {/if}
      <button
        onclick={onBackHome}
        class="flex items-center gap-1.5 font-black text-lg text-[#58cc02] tracking-tight select-none hover:opacity-90 transition-opacity cursor-pointer"
      >
        <img src={momoImg} alt="ExCode" class="w-7 h-7 object-contain" />
        <span>ExCode</span>
      </button>
    </div>

    <!-- Progress Bar Eksekusi Kode -->
    <div class="flex-1 max-w-lg flex items-center gap-2.5">
      <button onclick={onReset} class="text-gray-400 hover:text-gray-600 font-black text-lg transition-colors cursor-pointer" title="Ulangi dari Baris 1">↺</button>
      <div class="w-full bg-gray-200 h-3 rounded-full overflow-hidden p-0.5">
        <div class="bg-[#58cc02] h-full rounded-full transition-all duration-300 relative" style="width: {progressPercent}%">
          <div class="bg-white/30 h-1 rounded-full mx-1.5 mt-0.5"></div>
        </div>
      </div>
      <span class="text-xs font-extrabold text-gray-400 whitespace-nowrap">{Math.max(0, currentStep + 1)} / {totalSteps}</span>
    </div>

  </div>
</header>
