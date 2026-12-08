<script lang="ts">
  interface Props {
    name: string;
    sizeClass?: string;
  }

  let { name, sizeClass = 'w-4 h-4' }: Props = $props();

  let kind = $derived.by(() => {
    const lower = name.trim().toLowerCase();
    const base = lower.split('/').pop() ?? lower;

    if (base === 'dockerfile' || base.endsWith('.dockerfile')) return 'docker';
    if (base.endsWith('.blade.php') || base === 'artisan') return 'blade';
    if (base.startsWith('.git')) return 'git';
    if (base === 'go.mod' || base === 'go.sum' || base.endsWith('.go')) return 'go';
    if (base.startsWith('.env')) return 'env';
    if (base === 'package.json' || base === 'tsconfig.json' || base.endsWith('.json')) return 'json';

    const ext = base.includes('.') ? base.split('.').pop() ?? '' : '';
    switch (ext) {
      case 'js':
      case 'mjs':
      case 'cjs':
        return 'js';
      case 'ts':
        return 'ts';
      case 'jsx':
      case 'tsx':
        return 'react';
      case 'py':
        return 'python';
      case 'php':
        return 'php';
      case 'svelte':
        return 'svelte';
      case 'vue':
        return 'vue';
      case 'html':
      case 'htm':
        return 'html';
      case 'css':
        return 'css';
      case 'scss':
      case 'sass':
        return 'sass';
      case 'md':
      case 'mdx':
        return 'markdown';
      case 'sql':
        return 'sql';
      case 'sh':
      case 'bash':
      case 'ps1':
      case 'bat':
        return 'shell';
      case 'yml':
      case 'yaml':
      case 'toml':
      case 'xml':
        return 'config';
      case 'svg':
      case 'png':
      case 'jpg':
      case 'jpeg':
      case 'webp':
        return 'image';
      case 'java':
        return 'java';
      case 'rb':
        return 'ruby';
      case 'rs':
        return 'rust';
      case 'c':
      case 'cpp':
      case 'h':
      case 'hpp':
        return 'cpp';
      case 'cs':
      case 'dart':
      case 'kt':
      case 'kts':
      case 'swift':
      case 'scala':
      case 'lua':
      case 'ex':
      case 'exs':
        return 'code';
      default:
        return 'file';
    }
  });
</script>

{#if kind === 'js'}
  <svg class="{sizeClass} shrink-0" viewBox="0 0 24 24" aria-hidden="true">
    <rect x="2" y="2" width="20" height="20" rx="3" fill="#F7DF1E" />
    <path d="M12.2 17.7c.4.7.8 1.2 1.7 1.2.8 0 1.2-.3 1.2-.9 0-.6-.5-.9-1.4-1.3l-.5-.2c-1.4-.6-2.3-1.3-2.3-2.9 0-1.4 1.1-2.5 2.8-2.5 1.2 0 2.1.4 2.7 1.6l-1.5.9c-.3-.6-.7-.8-1.2-.8-.6 0-.9.3-.9.8 0 .5.3.8 1.2 1.1l.5.2c1.6.7 2.5 1.4 2.5 3 0 1.7-1.4 2.7-3.2 2.7-1.8 0-2.9-.8-3.5-2l1.9-.9zm-6.1.2c.3.5.6.9 1.2.9.6 0 1-.2 1-1.1v-6.2h1.9v6.2c0 1.9-1.1 2.7-2.7 2.7-1.5 0-2.3-.8-2.8-1.7l1.4-.8z" fill="#1F2937" />
  </svg>
{:else if kind === 'ts'}
  <svg class="{sizeClass} shrink-0" viewBox="0 0 24 24" aria-hidden="true">
    <rect x="2" y="2" width="20" height="20" rx="3" fill="#3178C6" />
    <path d="M10.7 12.6H8.5v7.1H6.6v-7.1H4.4V11h6.3v1.6zm2.6 5.2c.5.4 1.2.7 2 .7.8 0 1.3-.3 1.3-.8 0-.5-.4-.8-1.5-1.2-1.5-.5-2.4-1.2-2.4-2.6 0-1.5 1.2-2.6 3.1-2.6 1 0 1.8.2 2.4.6l-.6 1.5c-.5-.3-1.1-.5-1.8-.5-.7 0-1.2.3-1.2.7 0 .5.5.8 1.6 1.2 1.6.6 2.3 1.3 2.3 2.7 0 1.5-1.2 2.7-3.3 2.7-1.1 0-2.1-.3-2.7-.8l.8-1.6z" fill="#FFFFFF" />
  </svg>
{:else if kind === 'react'}
  <svg class="{sizeClass} shrink-0" viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="12" cy="12" r="2.1" fill="#00D8FF" />
    <ellipse cx="12" cy="12" rx="9.5" ry="3.8" fill="none" stroke="#00D8FF" stroke-width="1.5" />
    <ellipse cx="12" cy="12" rx="9.5" ry="3.8" transform="rotate(60 12 12)" fill="none" stroke="#00D8FF" stroke-width="1.5" />
    <ellipse cx="12" cy="12" rx="9.5" ry="3.8" transform="rotate(120 12 12)" fill="none" stroke="#00D8FF" stroke-width="1.5" />
  </svg>
{:else if kind === 'python'}
  <svg class="{sizeClass} shrink-0" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M11.9 2C7.8 2 8.1 3.8 8.1 3.8v1.9h3.9v.6H6.5S4 6 4 9.9c0 3.9 2.2 3.8 2.2 3.8h1.3v-1.8s-.1-2.2 2.2-2.2h3.8s2.1 0 2.1-2V4.1S16 2 11.9 2zm-2 1.2a.7.7 0 1 1 0 1.4.7.7 0 0 1 0-1.4z" fill="#3776AB" />
    <path d="M12.1 22c4.1 0 3.8-1.8 3.8-1.8v-1.9H12v-.6h5.5s2.5.3 2.5-3.6c0-3.9-2.2-3.8-2.2-3.8h-1.3v1.8s.1 2.2-2.2 2.2h-3.8s-2.1 0-2.1 2v3.6S8 22 12.1 22zm2-1.2a.7.7 0 1 1 0-1.4.7.7 0 0 1 0 1.4z" fill="#FFD43B" />
  </svg>
{:else if kind === 'go'}
  <svg class="{sizeClass} shrink-0" viewBox="0 0 24 24" aria-hidden="true">
    <rect x="1.5" y="5" width="21" height="14" rx="4" fill="#00ADD8" />
    <path d="M9.6 10.6a2.3 2.3 0 0 0-1.8-.8c-1.3 0-2.2 1-2.2 2.3 0 1.4.9 2.3 2.2 2.3 1 0 1.7-.5 1.9-1.3H7.8v-1.3h3.5c0 2.4-1.3 4.1-3.6 4.1-2.2 0-3.8-1.6-3.8-3.8s1.6-3.8 3.8-3.8c1.3 0 2.4.5 3.1 1.4l-1.2.9zm6.2 5.3c-2.2 0-3.8-1.6-3.8-3.8s1.6-3.8 3.8-3.8 3.8 1.6 3.8 3.8-1.6 3.8-3.8 3.8zm0-1.5c1.2 0 2.1-1 2.1-2.3s-.9-2.3-2.1-2.3-2.1 1-2.1 2.3.9 2.3 2.1 2.3z" fill="#FFFFFF" />
  </svg>
{:else if kind === 'php'}
  <svg class="{sizeClass} shrink-0" viewBox="0 0 24 24" aria-hidden="true">
    <ellipse cx="12" cy="12" rx="10.5" ry="6.5" fill="#777BB4" />
    <text x="12" y="14.2" text-anchor="middle" fill="#FFFFFF" font-size="7.5" font-weight="900" font-family="sans-serif">php</text>
  </svg>
{:else if kind === 'svelte'}
  <svg class="{sizeClass} shrink-0" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M18.6 5.2c-1.5-2.1-4.4-2.7-6.6-1.4L7.7 6.5c-1.5 1-2.3 2.7-2.1 4.4.2.8.5 1.5 1.1 2.1-.4.6-.7 1.3-.8 2-.2 1.7.6 3.5 2 4.5 1.5 1.1 3.6 1.2 5.3.2l4.3-2.7c1.5-1 2.3-2.7 2.1-4.4-.2-.8-.5-1.5-1.1-2.1.4-.6.7-1.3.8-2 .2-1.2-.1-2.4-.7-3.3z" fill="#FF3E00" />
    <path d="M10.4 16.9c-1 .3-2-.1-2.6-1-.4-.6-.5-1.3-.3-2 .1-.3.2-.5.4-.8l.3-.4.4.3c.7.5 1.5.9 2.3 1.1l.2.1v.3c0 .3 0 .6.2.8.2.3.6.5 1 .4l.4-.1 3.9-2.5c.3-.2.5-.5.5-.9 0-.3-.1-.7-.3-.9-.3-.4-.8-.6-1.3-.5l-.4.1-1.7.5c-1 .3-2.1.1-2.9-.5-.5-.4-.9-1-1-1.7-.2-.9 0-1.9.6-2.7.3-.4.7-.7 1.1-1l3.9-2.5c1-.6 2.2-.7 3.2-.2 1 .5 1.7 1.4 1.9 2.5.1.6 0 1.2-.2 1.8-.1.3-.2.5-.4.8l-.3.4-.4-.3c-.7-.5-1.5-.9-2.3-1.1l-.2-.1v-.3c0-.3 0-.6-.2-.8-.2-.3-.6-.5-1-.4l-.4.1-3.9 2.5c-.3.2-.5.5-.5.9 0 .3.1.7.3.9.3.4.8.6 1.3.5l.4-.1 1.7-.5c1-.3 2.1-.1 2.9.5.5.4.9 1 1 1.7.2.9 0 1.9-.6 2.7-.3.4-.7.7-1.1 1l-3.9 2.5c-.4.2-.8.4-1.2.5z" fill="#FFFFFF" />
  </svg>
{:else if kind === 'vue'}
  <svg class="{sizeClass} shrink-0" viewBox="0 0 24 24" aria-hidden="true">
    <polygon points="2,4 12,21 22,4 18,4 12,14.2 6,4" fill="#41B883" />
    <polygon points="6,4 12,14.2 18,4 14.5,4 12,8.3 9.5,4" fill="#35495E" />
  </svg>
{:else if kind === 'html'}
  <svg class="{sizeClass} shrink-0" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M4 3h16l-1.5 16.2L12 21l-6.5-1.8L4 3z" fill="#E34F26" />
    <path d="M12 4.4v15.2l5.2-1.4L18.4 4.4H12z" fill="#EF652A" />
    <path d="M12 10.2H9l-.2-2h3.2V6.3H6.7l.6 5.9H12v-2zm0 5.1l-2.4-.7-.2-1.7H7.4l.3 3.3 4.3 1.2v-2.1z" fill="#EBEBEB" />
    <path d="M12 10.2v2h2.7l-.3 2.4-2.4.7v2.1l4.3-1.2.6-6H12zm0-3.9v1.9h5.1l.2-1.9H12z" fill="#FFFFFF" />
  </svg>
{:else if kind === 'css'}
  <svg class="{sizeClass} shrink-0" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M4 3h16l-1.5 16.2L12 21l-6.5-1.8L4 3z" fill="#1572B6" />
    <path d="M12 4.4v15.2l5.2-1.4L18.4 4.4H12z" fill="#33A9DC" />
    <path d="M12 10.2H7.4l.2 2H12v-2zm0-3.9H6.9l.2 2H12v-2zm0 9l-2.3-.6-.2-1.7H7.5l.3 3.2 4.2 1.2v-2.1z" fill="#EBEBEB" />
    <path d="M12 10.2v2h2.6l-.3 2.5-2.3.6v2.1l4.2-1.2.7-6H12zm0-3.9v2h4.9l.2-2H12z" fill="#FFFFFF" />
  </svg>
{:else if kind === 'sass'}
  <svg class="{sizeClass} shrink-0" viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="12" cy="12" r="9.5" fill="#CC6699" />
    <text x="12" y="15.5" text-anchor="middle" fill="#FFFFFF" font-size="11" font-weight="900" font-family="sans-serif">S</text>
  </svg>
{:else if kind === 'json'}
  <svg class="{sizeClass} shrink-0" viewBox="0 0 24 24" aria-hidden="true">
    <rect x="2" y="2" width="20" height="20" rx="4" fill="#FEF3C7" stroke="#F59E0B" stroke-width="1.6" />
    <path d="M9.5 7.5c-1 0-1.5.5-1.5 1.5v1.6c0 .7-.4 1.2-1 1.4.6.2 1 .7 1 1.4V15c0 1 .5 1.5 1.5 1.5m5-9c1 0 1.5.5 1.5 1.5v1.6c0 .7.4 1.2 1 1.4-.6.2-1 .7-1 1.4V15c0 1-.5 1.5-1.5 1.5" fill="none" stroke="#D97706" stroke-width="1.8" stroke-linecap="round" />
  </svg>
{:else if kind === 'markdown'}
  <svg class="{sizeClass} shrink-0" viewBox="0 0 24 24" aria-hidden="true">
    <rect x="2" y="5" width="20" height="14" rx="2.5" fill="#1E293B" />
    <path d="M5 15V9h2l2 2.6L11 9h2v6h-2v-3.2l-2 2.4-2-2.4V15H5zm11.5 0l-2.5-3h1.6V9h1.8v3H19l-2.5 3z" fill="#FFFFFF" />
  </svg>
{:else if kind === 'sql'}
  <svg class="{sizeClass} shrink-0" viewBox="0 0 24 24" aria-hidden="true">
    <ellipse cx="12" cy="6" rx="7" ry="2.8" fill="#0EA5E9" />
    <path d="M5 6v4.5c0 1.5 3.1 2.8 7 2.8s7-1.3 7-2.8V6" fill="#38BDF8" />
    <path d="M5 10.5V15c0 1.5 3.1 2.8 7 2.8s7-1.3 7-2.8v-4.5" fill="#0284C7" />
    <path d="M5 15v3.5c0 1.5 3.1 2.8 7 2.8s7-1.3 7-2.8V15" fill="#0369A1" />
  </svg>
{:else if kind === 'docker'}
  <svg class="{sizeClass} shrink-0" viewBox="0 0 24 24" aria-hidden="true">
    <rect x="7" y="7" width="3" height="2.5" fill="#2496ED" />
    <rect x="10.5" y="7" width="3" height="2.5" fill="#2496ED" />
    <rect x="10.5" y="4" width="3" height="2.5" fill="#2496ED" />
    <rect x="3.5" y="10" width="3" height="2.5" fill="#2496ED" />
    <rect x="7" y="10" width="3" height="2.5" fill="#2496ED" />
    <rect x="10.5" y="10" width="3" height="2.5" fill="#2496ED" />
    <rect x="14" y="10" width="3" height="2.5" fill="#2496ED" />
    <path d="M2 13.5h17.5c1.5 0 2.5-.9 2.5-2-.4-.5-1.4-.6-2-.2-.3-1-1-1.5-1.5-1.7-.4 1-.2 2.2.3 2.9H2c-.2 3.8 2.8 7 8.2 7 5.8 0 9.6-3 10.8-7" fill="#2496ED" />
  </svg>
{:else if kind === 'git'}
  <svg class="{sizeClass} shrink-0" viewBox="0 0 24 24" aria-hidden="true">
    <rect x="4.5" y="4.5" width="15" height="15" rx="2.5" transform="rotate(45 12 12)" fill="#F05032" />
    <circle cx="12" cy="8.5" r="1.4" fill="#FFFFFF" />
    <circle cx="12" cy="15.5" r="1.4" fill="#FFFFFF" />
    <circle cx="15.5" cy="12" r="1.4" fill="#FFFFFF" />
    <path d="M12 8.5v7M12 10l3.5 2" stroke="#FFFFFF" stroke-width="1.5" />
  </svg>
{:else if kind === 'shell'}
  <svg class="{sizeClass} shrink-0" viewBox="0 0 24 24" aria-hidden="true">
    <rect x="2" y="4" width="20" height="16" rx="3" fill="#1E293B" />
    <path d="M6.5 9.5l3 2.5-3 2.5M11.5 14.5h5" stroke="#4ADE80" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none" />
  </svg>
{:else if kind === 'java'}
  <svg class="{sizeClass} shrink-0" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M7 13h9v3a4 4 0 0 1-4 4h-1a4 4 0 0 1-4-4v-3zm9 0h2a2 2 0 0 1 0 4h-2" fill="#EA2D2E" />
    <path d="M10 10c1-1.5-1-2.5 0-4M14 10c1-1.5-1-2.5 0-4" stroke="#5382A1" stroke-width="1.8" stroke-linecap="round" fill="none" />
  </svg>
{:else if kind === 'ruby'}
  <svg class="{sizeClass} shrink-0" viewBox="0 0 24 24" aria-hidden="true">
    <polygon points="6,4 18,4 21,9 12,20 3,9" fill="#CC342D" />
    <polygon points="6,4 18,4 15,9 9,9" fill="#EA5A53" />
  </svg>
{:else if kind === 'rust'}
  <svg class="{sizeClass} shrink-0" viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="12" cy="12" r="8.5" fill="#1F2937" />
    <text x="12" y="15.5" text-anchor="middle" fill="#F97316" font-size="10.5" font-weight="900" font-family="sans-serif">R</text>
  </svg>
{:else if kind === 'cpp'}
  <svg class="{sizeClass} shrink-0" viewBox="0 0 24 24" aria-hidden="true">
    <polygon points="12,2 21,7 21,17 12,22 3,17 3,7" fill="#00599C" />
    <text x="12" y="15" text-anchor="middle" fill="#FFFFFF" font-size="9" font-weight="900" font-family="sans-serif">C++</text>
  </svg>
{:else if kind === 'config' || kind === 'env'}
  <svg class="{sizeClass} shrink-0" viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="12" cy="12" r="3" fill="none" stroke="#64748B" stroke-width="2" />
    <path d="M12 3v2m0 14v2M4.9 4.9l1.4 1.4m11.4 11.4l1.4 1.4M3 12h2m14 0h2M4.9 19.1l1.4-1.4m11.4-11.4l1.4-1.4" stroke="#64748B" stroke-width="2" stroke-linecap="round" />
  </svg>
{:else if kind === 'image'}
  <svg class="{sizeClass} shrink-0" viewBox="0 0 24 24" aria-hidden="true">
    <rect x="3" y="4" width="18" height="16" rx="2.5" fill="#EDE9FE" stroke="#8B5CF6" stroke-width="1.6" />
    <circle cx="8.5" cy="9.5" r="1.5" fill="#8B5CF6" />
    <path d="M4 17l5-5 4 4 3-3 4 4" fill="none" stroke="#7C3AED" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
  </svg>
{:else if kind === 'blade'}
  <svg class="{sizeClass} shrink-0" viewBox="0 0 24 24" aria-hidden="true">
    <rect x="2" y="2" width="20" height="20" rx="4" fill="#FF2D20" />
    <text x="12" y="15.5" text-anchor="middle" fill="#FFFFFF" font-size="9" font-weight="900" font-family="sans-serif">BL</text>
  </svg>
{:else if kind === 'code'}
  <svg class="{sizeClass} shrink-0" viewBox="0 0 24 24" aria-hidden="true">
    <rect x="2" y="2" width="20" height="20" rx="4" fill="#0EA5E9" />
    <path d="M9 9l-3 3 3 3M15 9l3 3-3 3" fill="none" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
  </svg>
{:else}
  <svg class="{sizeClass} shrink-0 text-gray-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
    <path stroke-linecap="round" stroke-linejoin="round" d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z" />
    <path stroke-linecap="round" stroke-linejoin="round" d="M14 2v6h6" />
  </svg>
{/if}
