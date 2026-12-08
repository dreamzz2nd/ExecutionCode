<script lang="ts">
  import momoImg from '../../assets/momo.png';
  import momoSplash from '../../assets/momo-splash.png';

  interface Props {
    authLoading?: 'google' | 'github' | null;
    authError?: string;
    onGetStarted: () => void;
    onLoginGoogle: () => void;
    onLoginGithub: () => void;
    onOpenRepoModal: () => void;
  }

  let {
    authLoading = null,
    authError = '',
    onGetStarted,
    onLoginGoogle,
    onLoginGithub,
    onOpenRepoModal
  }: Props = $props();
</script>

<div class="min-h-screen bg-white text-[#3c3c3c] flex flex-col">
  <!-- Minimal Top Header -->
  <header class="w-full max-w-6xl mx-auto px-6 py-5 flex items-center justify-between">
    <div class="flex items-center gap-2.5 select-none">
      <img src={momoImg} alt="Momo Mascot" class="w-9 h-9 object-contain" />
      <span class="font-black text-3xl text-[#58cc02] tracking-tight">excode</span>
    </div>

    <button
      onclick={onOpenRepoModal}
      class="text-xs font-black uppercase tracking-wider text-gray-400 hover:text-gray-600 transition-colors cursor-pointer"
    >
      JS • PHP • PYTHON • GITHUB
    </button>
  </header>

  <!-- Centered 2-Column Hero -->
  <main class="flex-1 w-full max-w-6xl mx-auto px-6 py-6 flex items-center justify-center">
    <div class="w-full grid grid-cols-1 md:grid-cols-12 gap-8 md:gap-10 items-center">
      <!-- Left Column: Momo Splash Art -->
      <div class="md:col-span-7 flex items-center justify-center">
        <img
          src={momoSplash}
          alt="Momo ExCode Splash Art"
          class="w-full max-w-[560px] h-auto object-contain mix-blend-multiply select-none"
        />
      </div>

      <!-- Right Column: Headline, Description, 2 Stacked CTA Buttons -->
      <div class="md:col-span-5 flex flex-col items-center md:items-start text-center md:text-left">
        <h1 class="text-3xl sm:text-4xl lg:text-[42px] font-black text-[#2b2b2b] leading-[1.15] tracking-tight mb-5">
          Cara seru dan <span class="text-[#58cc02]">bikin nagih</span> untuk benar-benar paham alur kode.
        </h1>

        <p class="text-base sm:text-lg font-bold text-gray-500 leading-relaxed mb-8 max-w-md">
          Bersama <span class="text-amber-600 font-black">Momo</span>, bedah cara kerja variabel, percabangan, dan repo GitHub kamu baris demi baris tanpa pusing.
        </p>

        <div class="w-full max-w-[340px] flex flex-col gap-3.5">
          <button
            onclick={onGetStarted}
            disabled={authLoading !== null}
            class="duo-btn duo-green w-full py-3.5 text-sm tracking-wider"
          >
            MULAI SEKARANG
          </button>

          <!-- Divider ATAU -->
          <div class="flex items-center gap-3 my-0.5">
            <div class="h-[2px] flex-1 bg-gray-200 rounded-full"></div>
            <span class="text-xs font-black text-gray-400 uppercase tracking-wider">ATAU</span>
            <div class="h-[2px] flex-1 bg-gray-200 rounded-full"></div>
          </div>

          <!-- Dua Tombol Putih: GOOGLE & GITHUB -->
          <div class="grid grid-cols-2 gap-3">
            <button
              onclick={onLoginGoogle}
              disabled={authLoading !== null}
              class="duo-btn duo-outline py-3 px-4 text-xs tracking-wider gap-2.5 bg-white!"
            >
              <svg class="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path fill="#EA4335" d="M12 10.2v3.9h5.4c-.2 1.3-1.5 3.9-5.4 3.9-3.2 0-5.9-2.7-5.9-6s2.7-6 5.9-6c1.8 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.5 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.8 9.1-9.2 0-.6-.1-1.1-.2-1.6H12z"/>
                <path fill="#34A853" d="M3.6 7.5l3.2 2.3C7.7 7.7 9.7 6.2 12 6.2c1.8 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.5 14.6 2.5 12 2.5c-3.7 0-6.9 2.1-8.4 5z"/>
                <path fill="#FBBC05" d="M12 21.5c2.5 0 4.7-.8 6.3-2.3l-2.9-2.4c-.8.5-1.9.9-3.4.9-2.6 0-4.8-1.7-5.6-4.1l-3.2 2.5c1.5 3.2 4.8 5.4 8.8 5.4z"/>
                <path fill="#4285F4" d="M21.1 12.3c0-.6-.1-1.1-.2-1.6H12v3.9h5.4c-.3 1.3-1 2.3-2 3l2.9 2.4c1.7-1.6 2.8-4 2.8-7.7z"/>
              </svg>
              <span class="text-[#3b82f6] font-black">
                {authLoading === 'google' ? 'MEMUAT...' : 'GOOGLE'}
              </span>
            </button>

            <button
              onclick={onLoginGithub}
              disabled={authLoading !== null}
              class="duo-btn duo-outline py-3 px-4 text-xs tracking-wider gap-2.5 bg-white!"
            >
              <svg class="w-4 h-4 text-[#24292f] shrink-0" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path fill-rule="evenodd" clip-rule="evenodd" d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"/>
              </svg>
              <span class="text-[#24292f] font-black">
                {authLoading === 'github' ? 'MEMUAT...' : 'GITHUB'}
              </span>
            </button>
          </div>

          {#if authError}
            <p class="text-xs font-bold text-red-600 bg-red-50 border border-red-200 rounded-xl px-3 py-2 text-center flex items-center justify-center gap-1.5">
              <svg class="w-4 h-4 shrink-0" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24">
                <circle cx="12" cy="12" r="9" />
                <path stroke-linecap="round" d="M12 8v4m0 4h.01" />
              </svg>
              <span>{authError}</span>
            </p>
          {/if}
        </div>
      </div>
    </div>
  </main>
</div>
