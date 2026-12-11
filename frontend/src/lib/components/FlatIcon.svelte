<script lang="ts">
  export type FlatIconName =
    | 'target'
    | 'book'
    | 'bolt'
    | 'flame'
    | 'diamond'
    | 'git'
    | 'shield-off'
    | 'infinity'
    | 'users'
    | 'crown'
    | 'flask'
    | 'globe'
    | 'medal'
    | 'palette'
    | 'camera'
    | 'bug'
    | 'layers'
    | 'bulb'
    | 'heart'
    | 'alert'
    | 'battery'
    | 'chat'
    | 'inbox'
    | 'user'
    | 'chart'
    | 'send'
    | 'lock'
    | 'spark'
    | 'x-circle'
    | 'clock'
    | 'folder'
    | 'search'
    | 'file'
    | 'database'
    | 'package'
    | 'terminal';

  interface Props {
    name: FlatIconName | string;
    sizeClass?: string;
    className?: string;
  }

  let { name, sizeClass = 'w-4 h-4', className = '' }: Props = $props();
</script>

<svg
  class="{sizeClass} inline-block shrink-0 align-middle {className}"
  viewBox="0 0 24 24"
  fill="none"
  aria-hidden="true"
>
  {#if name === 'target'}
    <circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="2.2" />
    <circle cx="12" cy="12" r="5" stroke="currentColor" stroke-width="2.2" />
    <circle cx="12" cy="12" r="2" fill="currentColor" />
  {:else if name === 'book'}
    <path
      d="M4 5.5A2.5 2.5 0 0 1 6.5 3H11v16H6.5A2.5 2.5 0 0 0 4 21V5.5Zm16 0A2.5 2.5 0 0 0 17.5 3H13v16h4.5A2.5 2.5 0 0 1 20 21V5.5Z"
      fill="currentColor"
    />
  {:else if name === 'bolt'}
    <path
      d="M13 2 4.5 13.5H11L10 22l9.5-11.5H13L13 2Z"
      fill="currentColor"
    />
  {:else if name === 'flame'}
    <path
      d="M13.5 2.2c.3 2.5-.8 4.4-2.1 5.9C9.8 9.9 9 11.4 9 13.5a3 3 0 0 0 6 0c0-1.1-.4-2.2-1.1-3.1 2.7 1.1 4.6 3.7 4.6 6.8a6.5 6.5 0 1 1-13 0c0-4.2 3.1-7.8 5.2-10.3 1.1-1.3 2.1-2.8 2.8-4.7z"
      fill="currentColor"
    />
  {:else if name === 'diamond'}
    <path d="M6 3h12l4 6-10 12L2 9l4-6z" fill="currentColor" />
  {:else if name === 'git'}
    <path
      fill-rule="evenodd"
      clip-rule="evenodd"
      d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"
      fill="currentColor"
    />
  {:else if name === 'shield-off'}
    <circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="2.4" />
    <path d="M6.3 6.3 17.7 17.7" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" />
  {:else if name === 'infinity'}
    <path
      d="M18.178 8c5.096 0 5.096 8 0 8-5.095 0-7.133-8-12.739-8-4.585 0-4.585 8 0 8 5.606 0 7.644-8 12.74-8z"
      stroke="currentColor"
      stroke-width="2.3"
      stroke-linecap="round"
      stroke-linejoin="round"
    />
  {:else if name === 'users'}
    <path
      d="M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5s-3 1.34-3 3 1.34 3 3 3Zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5 5 6.34 5 8s1.34 3 3 3Zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5Zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5Z"
      fill="currentColor"
    />
  {:else if name === 'crown'}
    <path d="M5 16L3 6l5.5 4L12 4l3.5 6L21 6l-2 10H5zm0 2h14v2H5v-2z" fill="currentColor" />
  {:else if name === 'flask'}
    <path
      d="M9 3h6v2h-1v4.4l4.7 7.6A2 2 0 0 1 17 20H7a2 2 0 0 1-1.7-3L10 9.4V5H9V3Zm-1.1 14h8.2L13 11.8V11h-2v.8L7.9 17Z"
      fill="currentColor"
    />
  {:else if name === 'globe'}
    <circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="2" />
    <path d="M3.6 9h16.8M3.6 15h16.8M12 3a13 13 0 0 1 0 18M12 3a13 13 0 0 0 0 18" stroke="currentColor" stroke-width="1.8" />
  {:else if name === 'medal'}
    <path
      d="M7 3h4l1 4h-2L7 3Zm6 0h4l-3 4h-2l1-4Zm-1 5a6 6 0 1 1 0 12 6 6 0 0 1 0-12Zm0 3.2-.9 1.8-2 .3 1.4 1.4-.3 2 1.8-.9 1.8.9-.3-2 1.4-1.4-2-.3-.9-1.8Z"
      fill="currentColor"
    />
  {:else if name === 'palette'}
    <path
      d="M12 3a9 9 0 0 0 0 18c1.1 0 2-.9 2-2 0-.5-.2-1-.5-1.3-.3-.4-.5-.8-.5-1.2 0-1.1.9-2 2-2h2.3c2.6 0 4.7-2.1 4.7-4.7C22 6.2 17.5 3 12 3ZM6.5 11.5a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3Zm3-4a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3Zm5 0a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3Zm3 4a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3Z"
      fill="currentColor"
    />
  {:else if name === 'camera'}
    <path
      d="M9 4 7.2 6H4a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-3.2L15 4H9Zm3 13a4.5 4.5 0 1 1 0-9 4.5 4.5 0 0 1 0 9Z"
      fill="currentColor"
    />
  {:else if name === 'bug'}
    <path
      d="M14 6h-4a4 4 0 0 0-4 4v5a6 6 0 0 0 12 0v-5a4 4 0 0 0-4-4ZM4 11h2v2H4v-2Zm14 0h2v2h-2v-2ZM5.2 6.6l1.4-1.4L8.4 7H7L5.2 6.6Zm13.6 0L17 7h-1.4l1.8-1.8 1.4 1.4ZM4 16h2.2l.8 2H4v-2Zm13.8 0H20v2h-3l.8-2Z"
      fill="currentColor"
    />
  {:else if name === 'layers'}
    <path
      d="m12 3 9 4.5-9 4.5L3 7.5 12 3Zm0 7.5 9-4.5v3l-9 4.5L3 9V6l9 4.5Zm0 5 9-4.5v3l-9 4.5L3 14v-3l9 4.5Z"
      fill="currentColor"
    />
  {:else if name === 'bulb'}
    <path
      d="M9 21h6v-1.5H9V21Zm3-19a6.5 6.5 0 0 0-4 11.6V16a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1v-2.4A6.5 6.5 0 0 0 12 2Z"
      fill="currentColor"
    />
  {:else if name === 'heart'}
    <path
      d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"
      fill="currentColor"
    />
  {:else if name === 'alert'}
    <path
      d="M12 3 2 20h20L12 3Zm-1 7h2v5h-2v-5Zm0 6.5h2v2h-2v-2Z"
      fill="currentColor"
    />
  {:else if name === 'battery'}
    <path
      d="M16 7H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-6a2 2 0 0 0-2-2zm4 3v4h1a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1h-1zm-9.5-1.5L7.5 13H10l-.5 3.5 3-4.5H10l.5-3.5z"
      fill="currentColor"
    />
  {:else if name === 'chat'}
    <path
      d="M4 4h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H8l-4 4V6a2 2 0 0 1 2-2Z"
      fill="currentColor"
    />
  {:else if name === 'inbox'}
    <path
      d="M4 5h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Zm0 2v2l8 5 8-5V7l-8 5-8-5Z"
      fill="currentColor"
    />
  {:else if name === 'user'}
    <path
      d="M12 12a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9Zm0 2c-4 0-8 2-8 5v2h16v-2c0-3-4-5-8-5Z"
      fill="currentColor"
    />
  {:else if name === 'chart'}
    <path d="M4 13h4v7H4v-7Zm6-9h4v16h-4V4Zm6 5h4v11h-4V9Z" fill="currentColor" />
  {:else if name === 'send'}
    <path d="M3 20v-6l11-2-11-2V4l18 8-18 8Z" fill="currentColor" />
  {:else if name === 'lock'}
    <path
      d="M17 10h-1V7a4 4 0 0 0-8 0v3H7a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7a2 2 0 0 0-2-2zm-7-3a2 2 0 0 1 4 0v3h-4V7z"
      fill="currentColor"
    />
  {:else if name === 'spark'}
    <path
      d="m12 2 2.4 6.6L21 11l-6.6 2.4L12 20l-2.4-6.6L3 11l6.6-2.4L12 2Z"
      fill="currentColor"
    />
  {:else if name === 'x-circle'}
    <path
      d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm3.7 12.3-1.4 1.4L12 13.4l-2.3 2.3-1.4-1.4 2.3-2.3-2.3-2.3 1.4-1.4 2.3 2.3 2.3-2.3 1.4 1.4-2.3 2.3 2.3 2.3Z"
      fill="currentColor"
    />
  {:else if name === 'clock'}
    <circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="2.2" />
    <path d="M12 7v5l3.5 2" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" />
  {:else if name === 'folder'}
    <path d="M3 6a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6Z" fill="currentColor" />
  {:else if name === 'search'}
    <circle cx="11" cy="11" r="6.5" stroke="currentColor" stroke-width="2.3" />
    <path d="m16 16 4.5 4.5" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" />
  {:else if name === 'file'}
    <path
      d="M6 3h7l5 5v12a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Zm6 1.5V9h4.5L12 4.5Z"
      fill="currentColor"
    />
  {:else if name === 'database'}
    <ellipse cx="12" cy="6" rx="8" ry="3" fill="currentColor" />
    <path d="M4 9v3c0 1.66 3.58 3 8 3s8-1.34 8-3V9c-1.7 1.2-4.6 1.8-8 1.8S5.7 10.2 4 9Zm0 5.5v3C4 19.16 7.58 20.5 12 20.5s8-1.34 8-3v-3c-1.7 1.2-4.6 1.8-8 1.8s-6.3-.6-8-1.8Z" fill="currentColor" />
  {:else if name === 'package'}
    <path
      d="m12 2 8.5 4.7v10.6L12 22l-8.5-4.7V6.7L12 2Zm0 2.3L6 7.6l6 3.3 6-3.3-6-3.3Zm-6.5 5v6.8l5.5 3.1v-6.8l-5.5-3.1Zm7.5 3.1v6.8l5.5-3.1V9.3L13 12.4Z"
      fill="currentColor"
    />
  {:else if name === 'terminal'}
    <rect x="3" y="4" width="18" height="14" rx="2" stroke="currentColor" stroke-width="2.2" />
    <path d="m7 9 3 2.5L7 14M12 14h5M8 21h8" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" />
  {/if}
</svg>
