<script lang="ts">
  interface Props {
    variant?: 'blue' | 'purple' | 'red';
    isOpen?: boolean;
    isReady?: boolean;
    sizeClass?: string;
  }

  let {
    variant = 'blue',
    isOpen = false,
    isReady = false,
    sizeClass = 'w-14 h-12'
  }: Props = $props();

  const palette = $derived.by(() => {
    if (variant === 'purple') {
      return {
        body: '#9333ea',
        bodyDark: '#6b21a8',
        lid: '#a855f7',
        lidHighlight: '#c084fc'
      };
    }
    if (variant === 'red') {
      return {
        body: '#ea580c',
        bodyDark: '#c2410c',
        lid: '#ff4b4b',
        lidHighlight: '#fb7185'
      };
    }
    return {
      body: '#1899d6',
      bodyDark: '#0f6ea3',
      lid: '#1cb0f6',
      lidHighlight: '#7dd3fc'
    };
  });
</script>

<div class="relative inline-flex items-center justify-center shrink-0 {isReady && !isOpen ? 'animate-bounce' : ''}">
  <svg
    viewBox="0 0 64 56"
    class="{sizeClass} drop-shadow-sm select-none {isOpen ? 'opacity-65' : ''}"
    aria-hidden="true"
  >
    <!-- Bayangan dasar -->
    <ellipse cx="32" cy="51" rx="24" ry="4" fill="#94a3b8" opacity="0.32" />

    <!-- Badan Peti -->
    <path
      d="M11 26 L53 26 L50 47 Q50 50 46 50 L18 50 Q14 50 14 47 Z"
      fill={palette.body}
      stroke="#eab308"
      stroke-width="3.2"
      stroke-linejoin="round"
    />
    <!-- Garis gelap bawah badan peti -->
    <path d="M14 42 L50 42 L49.2 47 Q49 48.5 46 48.5 L18 48.5 Q15 48.5 14.8 47 Z" fill={palette.bodyDark} opacity="0.55" />

    <!-- Strip emas vertikal kiri & kanan -->
    <rect x="17" y="27" width="4.5" height="21" rx="1.5" fill="#facc15" />
    <rect x="42.5" y="27" width="4.5" height="21" rx="1.5" fill="#facc15" />

    {#if isOpen}
      <!-- Tutup peti terbuka sedikit miring -->
      <path
        d="M8 15 Q10 6 19 6 L45 6 Q54 6 56 15 L53 21 L11 21 Z"
        fill={palette.lid}
        stroke="#facc15"
        stroke-width="3.2"
        stroke-linejoin="round"
      />
      <rect x="12" y="21" width="40" height="5" rx="2" fill="#78350f" />
    {:else}
      <!-- Tutup Peti -->
      <path
        d="M9 24 Q9 10 19 9 L45 9 Q55 10 55 24 L54 27 L10 27 Z"
        fill={palette.lid}
        stroke="#facc15"
        stroke-width="3.5"
        stroke-linejoin="round"
      />
      <!-- Highlight tutup peti -->
      <path
        d="M19 12.5 L45 12.5 Q50 13 51 17 L13 17 Q14 13 19 12.5 Z"
        fill={palette.lidHighlight}
        opacity="0.45"
      />
      <!-- Strip emas melengkung di tutup -->
      <path d="M19 9.5 L23.5 9.5 L22.5 26.5 L17.5 26.5 Z" fill="#fde047" />
      <path d="M40.5 9.5 L45 9.5 L46.5 26.5 L41.5 26.5 Z" fill="#fde047" />
    {/if}

    <!-- Garis sabuk emas tengah -->
    <rect x="8.5" y="23.5" width="47" height="5" rx="2.5" fill="#facc15" stroke="#ca8a04" stroke-width="1" />

    <!-- Kunci Tengah + Ikon Hati Putih -->
    <circle cx="32" cy="27.5" r="7.5" fill="#fde047" stroke="#ca8a04" stroke-width="1.5" />
    <path
      d="M32 31.3 L31.2 30.6 C28.8 28.5 27.3 27.2 27.3 25.5 C27.3 24.2 28.3 23.2 29.6 23.2 C30.4 23.2 31.2 23.6 32 24.3 C32.8 23.6 33.6 23.2 34.4 23.2 C35.7 23.2 36.7 24.2 36.7 25.5 C36.7 27.2 35.2 28.5 32.8 30.6 Z"
      fill="#ffffff"
    />
  </svg>

  {#if isOpen}
    <span class="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-[#58cc02] border-2 border-white text-white flex items-center justify-center text-[10px] font-black shadow-xs">
      ✓
    </span>
  {/if}
</div>
