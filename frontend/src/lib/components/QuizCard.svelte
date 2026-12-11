<script lang="ts">
  import FlatIcon from './FlatIcon.svelte';
  import type { QuizChallenge } from '../types';

  interface Props {
    challenge: QuizChallenge;
    onAnswer: (option: number | string) => void;
  }

  let { challenge, onAnswer }: Props = $props();
</script>

<div class="duo-card p-5 border-[#84d8ff] bg-[#f0faff] animate-pop shadow-sm">
  <div class="flex items-center gap-2 text-sky-600 font-black text-xs uppercase tracking-wider mb-1">
    <span class="inline-flex items-center gap-1.5">
      <FlatIcon name="bolt" sizeClass="w-4 h-4 text-amber-500" />
      <span>TANTANGAN TEBAK VARIABEL!</span>
    </span>
  </div>
  <h3 class="text-base sm:text-lg font-black text-gray-800 mb-4">
    {challenge.question}
  </h3>
  <div class="grid grid-cols-2 gap-3">
    {#each challenge.options as opt}
      <button 
        onclick={() => onAnswer(opt)} 
        class="duo-btn duo-outline py-3 px-4 text-sm font-black normal-case text-gray-700 hover:text-sky-600 hover:border-sky-300"
      >
        {opt}
      </button>
    {/each}
  </div>
</div>
