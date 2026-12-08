<script lang="ts">
  import momoImg from '../../assets/momo.png';

  interface Props {
    src?: string | null;
    alt?: string;
    sizeClass?: string;
    borderClass?: string;
  }

  let {
    src = '',
    alt = 'Profil',
    sizeClass = 'w-8 h-8',
    borderClass = 'border border-gray-300'
  }: Props = $props();

  let imgFailed = $state(false);

  $effect(() => {
    src;
    imgFailed = false;
  });
</script>

{#if src && !imgFailed}
  <img
    {src}
    {alt}
    referrerpolicy="no-referrer"
    onerror={() => (imgFailed = true)}
    class="{sizeClass} rounded-full object-cover {borderClass} shrink-0 bg-white"
  />
{:else}
  <div
    class="{sizeClass} rounded-full bg-amber-50 {borderClass} flex items-center justify-center p-1 shrink-0 overflow-hidden"
    title={alt}
  >
    <img src={momoImg} alt={alt} class="w-full h-full object-contain mix-blend-multiply select-none" />
  </div>
{/if}
