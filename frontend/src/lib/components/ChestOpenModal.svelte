<script lang="ts">
  import { onMount } from 'svelte';
  import { sound } from '../audio';

  interface Props {
    variant?: 'blue' | 'purple' | 'red';
    title: string;
    rewardText: string;
    onClose: () => void;
  }

  let {
    variant = 'purple',
    title,
    rewardText,
    onClose
  }: Props = $props();

  let phase = $state<'shake' | 'burst' | 'reward'>('shake');

  const palette = $derived.by(() => {
    if (variant === 'blue') {
      return {
        body: '#1899d6',
        bodyDark: '#0f6ea3',
        lid: '#1cb0f6',
        lidHighlight: '#7dd3fc',
        glow: 'rgba(28, 176, 246, 0.35)'
      };
    }
    if (variant === 'red') {
      return {
        body: '#ea580c',
        bodyDark: '#c2410c',
        lid: '#ff4b4b',
        lidHighlight: '#fb7185',
        glow: 'rgba(255, 75, 75, 0.35)'
      };
    }
    return {
      body: '#8b2fc9',
      bodyDark: '#6b21a8',
      lid: '#a855f7',
      lidHighlight: '#d8b4fe',
      glow: 'rgba(168, 85, 247, 0.38)'
    };
  });

  onMount(() => {
    const t1 = setTimeout(() => {
      phase = 'burst';
      sound.playFanfare();
    }, 520);
    const t2 = setTimeout(() => {
      phase = 'reward';
    }, 980);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  });
</script>

<div
  class="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
  role="dialog"
  aria-modal="true"
  aria-label="Animasi Membuka Peti Hadiah"
>
  <div class="relative w-full max-w-sm bg-white rounded-3xl border-2 border-gray-200 border-b-[6px] p-7 text-center shadow-2xl overflow-hidden">
    <!-- Aura Cahaya Emas di Belakang Peti -->
    <div
      class="pointer-events-none absolute left-1/2 top-24 -translate-x-1/2 -translate-y-1/2 w-56 h-56 rounded-full transition-all duration-500 {phase === 'shake'
        ? 'scale-75 opacity-40'
        : 'scale-125 opacity-100'}"
      style="background: radial-gradient(circle, rgba(250,204,21,0.45) 0%, {palette.glow} 48%, rgba(255,255,255,0) 72%);"
    ></div>

    <!-- Partikel Confetti & Kilauan saat Peti Terbuka -->
    {#if phase !== 'shake'}
      <div class="pointer-events-none absolute inset-x-0 top-10 flex justify-center">
        <span class="confetti-dot bg-[#ffc800]" style="--tx: -78px; --ty: -46px;"></span>
        <span class="confetti-dot bg-[#58cc02]" style="--tx: 82px; --ty: -42px;"></span>
        <span class="confetti-dot bg-[#1cb0f6]" style="--tx: -52px; --ty: -78px;"></span>
        <span class="confetti-dot bg-[#ff4b4b]" style="--tx: 56px; --ty: -74px;"></span>
        <span class="confetti-dot bg-[#a855f7]" style="--tx: -92px; --ty: 8px;"></span>
        <span class="confetti-dot bg-[#facc15]" style="--tx: 94px; --ty: 6px;"></span>
      </div>
    {/if}

    <!-- Ilustrasi Peti SVG Teranimasi (sesuai Peti Ungu / Biru / Merah berlogo Hati) -->
    <div class="relative z-10 flex justify-center my-2">
      <div class={phase === 'shake' ? 'chest-shake' : 'chest-pop'}>
        <svg viewBox="0 0 120 110" class="w-40 h-36 drop-shadow-md select-none" aria-hidden="true">
          <!-- Bayangan bawah -->
          <ellipse cx="60" cy="98" rx="40" ry="7" fill="#94a3b8" opacity="0.28" />

          <!-- Cahaya emas memancar dari dalam peti saat terbuka -->
          {#if phase !== 'shake'}
            <polygon points="30,44 90,44 106,8 14,8" fill="url(#chestGlowGrad)" opacity="0.75" />
          {/if}

          <defs>
            <linearGradient id="chestGlowGrad" x1="0" y1="1" x2="0" y2="0">
              <stop offset="0%" stop-color="#fde047" stop-opacity="0.95" />
              <stop offset="100%" stop-color="#fef08a" stop-opacity="0" />
            </linearGradient>
          </defs>

          <!-- Badan Peti -->
          <path
            d="M20 48 L100 48 L96 88 Q95 94 87 94 L33 94 Q25 94 24 88 Z"
            fill={palette.body}
            stroke="#eab308"
            stroke-width="4.5"
            stroke-linejoin="round"
          />
          <!-- Garis tekstur kayu horizontal -->
          <line x1="23" y1="64" x2="97" y2="64" stroke={palette.bodyDark} stroke-width="2.5" opacity="0.45" />
          <line x1="25" y1="79" x2="95" y2="79" stroke={palette.bodyDark} stroke-width="2.5" opacity="0.45" />

          <!-- Strip emas vertikal kiri & kanan -->
          <rect x="31" y="49" width="8.5" height="43" rx="2" fill="#facc15" />
          <rect x="80.5" y="49" width="8.5" height="43" rx="2" fill="#facc15" />

          <!-- Tutup Peti (Beranimasi Terbuka ke Atas) -->
          <g class="chest-lid {phase === 'shake' ? '' : 'chest-lid-open'}">
            <path
              d="M17 44 Q18 20 35 19 L85 19 Q102 20 103 44 L101 50 L19 50 Z"
              fill={palette.lid}
              stroke="#eab308"
              stroke-width="4.5"
              stroke-linejoin="round"
            />
            <path
              d="M35 24 L85 24 Q94 25 96 33 L24 33 Q26 25 35 24 Z"
              fill={palette.lidHighlight}
              opacity="0.45"
            />
            <path d="M34 20 L42 20 L40 49 L31 49 Z" fill="#fde047" />
            <path d="M78 20 L86 20 L89 49 L80 49 Z" fill="#fde047" />
            <rect x="16" y="44" width="88" height="8" rx="3.5" fill="#facc15" stroke="#ca8a04" stroke-width="1.5" />
          </g>

          <!-- Lingkaran Kunci Emas + Hati Putih -->
          <g class="chest-lock {phase === 'shake' ? '' : 'chest-lock-open'}">
            <circle cx="60" cy="52" r="13.5" fill="#fde047" stroke="#ca8a04" stroke-width="2.5" />
            <path
              d="M60 58.5 C60 58.5 52 53.5 52 48.5 C52 46 54 44.2 56.3 44.2 C58 44.2 59.3 45.1 60 46.5 C60.7 45.1 62 44.2 63.7 44.2 C66 44.2 68 46 68 48.5 C68 53.5 60 58.5 60 58.5 Z"
              fill="#ffffff"
            />
          </g>
        </svg>
      </div>
    </div>

    <!-- Teks & Hadiah yang Muncul -->
    <div class="relative z-10 space-y-2 mt-1">
      <p class="text-[11px] font-black uppercase tracking-wider text-amber-500">
        {phase === 'shake' ? 'Membuka Peti...' : 'Peti Terbuka!'}
      </p>
      <h3 class="text-xl font-black text-gray-800">{title}</h3>

      <div
        class="transition-all duration-400 {phase === 'reward'
          ? 'opacity-100 translate-y-0 scale-100'
          : 'opacity-0 translate-y-3 scale-90'}"
      >
        <div class="inline-flex items-center gap-2 px-4 py-2 rounded-2xl bg-amber-50 border-2 border-amber-300 text-amber-700 font-black text-sm mt-1">
          <span>{rewardText}</span>
        </div>
      </div>
    </div>

    <div class="relative z-10 mt-6">
      <button
        type="button"
        onclick={onClose}
        class="duo-btn duo-green w-full py-3 text-xs tracking-wide"
      >
        Terima Hadiah
      </button>
    </div>
  </div>
</div>

<style>
  @keyframes chestShake {
    0%, 100% { transform: rotate(0deg) scale(1); }
    18% { transform: rotate(-7deg) scale(1.04); }
    36% { transform: rotate(7deg) scale(1.06); }
    54% { transform: rotate(-6deg) scale(1.08); }
    72% { transform: rotate(6deg) scale(1.06); }
    90% { transform: rotate(-3deg) scale(1.03); }
  }

  @keyframes chestPop {
    0% { transform: scale(1.05); }
    45% { transform: scale(1.13) translateY(-6px); }
    100% { transform: scale(1) translateY(0); }
  }

  @keyframes confettiBurst {
    0% {
      opacity: 1;
      transform: translate(0, 20px) scale(0.4);
    }
    100% {
      opacity: 0;
      transform: translate(var(--tx), var(--ty)) scale(1.15);
    }
  }

  .chest-shake {
    animation: chestShake 0.52s ease-in-out infinite;
  }

  .chest-pop {
    animation: chestPop 0.45s cubic-bezier(0.22, 1, 0.36, 1) forwards;
  }

  .chest-lid {
    transform-origin: 60px 44px;
    transition: transform 0.42s cubic-bezier(0.22, 1.3, 0.36, 1);
  }

  .chest-lid-open {
    transform: translateY(-16px) rotate(-18deg) scaleY(0.88);
  }

  .chest-lock {
    transform-origin: 60px 52px;
    transition: transform 0.35s ease-out;
  }

  .chest-lock-open {
    transform: translateY(4px) scale(0.92);
  }

  .confetti-dot {
    position: absolute;
    width: 10px;
    height: 10px;
    border-radius: 9999px;
    animation: confettiBurst 0.85s cubic-bezier(0.16, 1, 0.3, 1) forwards;
  }
</style>
