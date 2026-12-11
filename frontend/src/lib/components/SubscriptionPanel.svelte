<script lang="ts">
  import UserAvatar from './UserAvatar.svelte';
  import FlatIcon from './FlatIcon.svelte';
  import { sound } from '../audio';
  import type { FriendProfile } from '../friends';
  import { getNextWeekResetCountdownLabel } from '../leaderboard';
  import {
    formatRupiah,
    getHyperPlanById,
    getRemainingDaysLabel,
    HYPER_BENEFITS,
    HYPER_FAMILY_MAX_MEMBERS,
    HYPER_PLANS,
    HYPER_WEEKLY_DIAMOND_REWARD,
    isOwnHyperSubscriptionActive,
    type HyperFamilyMember,
    type HyperFamilyRecord,
    type HyperPlanId,
    type HyperPlanSpec,
    type HyperSubscriptionState
  } from '../subscription';

  interface Props {
    isLoggedIn: boolean;
    xp: number;
    effectiveWeekKey: string;
    subscription: HyperSubscriptionState;
    familyMembership: HyperFamilyRecord | null;
    friendsList: FriendProfile[];
    onActivatePlan: (planId: HyperPlanId) => void;
    onUpdateFamilyMembers: (members: HyperFamilyMember[]) => Promise<void> | void;
    onNavigateTab: (tab: 'friends' | 'learn') => void;
    onLoginGoogle?: () => void;
    onLoginGithub?: () => void;
  }

  let {
    isLoggedIn,
    xp,
    effectiveWeekKey,
    subscription,
    familyMembership,
    friendsList,
    onActivatePlan,
    onUpdateFamilyMembers,
    onNavigateTab,
    onLoginGoogle,
    onLoginGithub
  }: Props = $props();

  let checkoutPlan = $state<HyperPlanSpec | null>(null);
  let paymentMethod = $state<'qris' | 'ewallet' | 'bank'>('qris');
  let actionNotice = $state('');
  let isUpdatingFamily = $state(false);

  const isOwnActive = $derived(isOwnHyperSubscriptionActive(subscription));
  const isFamilyActive = $derived(!isOwnActive && Boolean(familyMembership));
  const isHyperActive = $derived(isOwnActive || isFamilyActive);
  const activePlanSpec = $derived(getHyperPlanById(subscription.planId));
  const rewardClaimedThisWeek = $derived(
    isHyperActive && subscription.lastWeeklyRewardWeekKey === effectiveWeekKey
  );

  const invitableFriends = $derived(
    friendsList.filter((f) => !subscription.familyMembers.some((m) => m.id === f.id))
  );

  function openCheckout(plan: HyperPlanSpec) {
    if (!isLoggedIn) {
      actionNotice = 'Silakan login terlebih dahulu dengan Google atau GitHub untuk berlangganan Hyper Code.';
      sound.playError();
      return;
    }
    if (plan.id === 'trial' && subscription.hasUsedTrial) {
      actionNotice = 'Paket Uji Coba Rp 5.000 hanya bisa digunakan 1 kali. Pilih Paket 1 Bulan atau 1 Tahun.';
      sound.playError();
      return;
    }
    actionNotice = '';
    checkoutPlan = plan;
    sound.playStep();
  }

  function confirmCheckout() {
    if (!checkoutPlan) return;
    const picked = checkoutPlan;
    checkoutPlan = null;
    onActivatePlan(picked.id);
    actionNotice = `Selamat! ${picked.name} (${formatRupiah(picked.priceIdr)}) aktif. Semua benefit Hyper Code & +${HYPER_WEEKLY_DIAMOND_REWARD} Diamond mingguan langsung aktif!`;
  }

  async function handleAddFamilyMember(friend: FriendProfile) {
    if (!isOwnActive || isUpdatingFamily) return;
    if (subscription.familyMembers.length >= HYPER_FAMILY_MAX_MEMBERS) {
      actionNotice = `Kuota Family Hyper Code maksimal ${HYPER_FAMILY_MAX_MEMBERS} teman sudah penuh.`;
      sound.playError();
      return;
    }
    if (subscription.familyMembers.some((m) => m.id === friend.id)) return;

    isUpdatingFamily = true;
    try {
      const next: HyperFamilyMember[] = [
        ...subscription.familyMembers,
        {
          id: friend.id,
          username: friend.username,
          displayName: friend.displayName,
          avatarUrl: friend.avatarUrl || '',
          addedAt: Date.now()
        }
      ];
      await onUpdateFamilyMembers(next);
      actionNotice = `${friend.displayName} berhasil ditambahkan ke Family Hyper Code dan langsung menikmati benefit Hyper Code!`;
      sound.playSuccess();
    } finally {
      isUpdatingFamily = false;
    }
  }

  async function handleRemoveFamilyMember(memberId: string) {
    if (!isOwnActive || isUpdatingFamily) return;
    isUpdatingFamily = true;
    try {
      const next = subscription.familyMembers.filter((m) => m.id !== memberId);
      await onUpdateFamilyMembers(next);
      actionNotice = 'Anggota dihapus dari Family Hyper Code.';
      sound.playStep();
    } finally {
      isUpdatingFamily = false;
    }
  }
</script>

<div class="space-y-5">
  <!-- ================= HERO BANNER STATUS HYPER CODE ================= -->
  <div
    class="duo-card p-6 text-white relative overflow-hidden"
    style="background: {isHyperActive
      ? 'linear-gradient(135deg, #4f46e5 0%, #7c3aed 55%, #ec4899 100%)'
      : 'linear-gradient(135deg, #1cb0f6 0%, #2563eb 60%, #4f46e5 100%)'}; border-color: {isHyperActive ? '#4338ca' : '#1899d6'};"
  >
    <div class="flex flex-wrap items-start justify-between gap-4 relative z-10">
      <div class="space-y-2 max-w-xl">
        <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/20 text-[11px] font-black uppercase tracking-wider">
          <FlatIcon name={isHyperActive ? 'bolt' : 'crown'} sizeClass="w-3.5 h-3.5" />
          <span>{isHyperActive ? 'HYPER CODE AKTIF' : 'EXCODE HYPER CODE'}</span>
        </span>

        <h1 class="text-2xl sm:text-3xl font-black leading-tight">
          {#if isOwnActive}
            Kamu Berlangganan {activePlanSpec?.name || 'Hyper Code'}!
          {:else if isFamilyActive && familyMembership}
            Anggota Family Hyper Code!
          {:else}
            Upgrade Belajar ke Hyper Code
          {/if}
        </h1>

        <p class="text-xs sm:text-sm font-bold text-white/90 leading-relaxed">
          {#if isOwnActive}
            Aktif • {getRemainingDaysLabel(subscription.expiresAt)}. Nikmati pengalaman bebas iklan, kapasitas Batre Energi (maks. 25) & Nyawa (maks. 5) dengan refill harian, Family hingga 3 teman, dan +25 Diamond setiap minggu.
          {:else if isFamilyActive && familyMembership}
            Kamu diundang oleh <strong>{familyMembership.ownerName}</strong> ({getRemainingDaysLabel(familyMembership.expiresAt)}). Semua benefit Hyper Code aktif di akunmu!
          {:else}
            Mulai uji coba hanya <strong>Rp 5.000</strong> di bulan pertama — bebas iklan, Batre Energi (maks. 25) & Nyawa (maks. 5) refill harian, undang 3 teman Family, dan bonus 25 Diamond mingguan!
          {/if}
        </p>
      </div>

      <div class="bg-white/15 backdrop-blur-xs rounded-2xl p-3.5 border border-white/25 min-w-[185px] space-y-1.5">
        <p class="text-[10px] font-black uppercase tracking-wider text-white/80">Status Minggu Ini</p>
        <p class="text-lg font-black flex items-center gap-1.5">
          <FlatIcon name="diamond" sizeClass="w-5 h-5 text-sky-200" />
          <span>{xp} Diamond</span>
        </p>
        {#if isHyperActive}
          <p class="text-[11px] font-extrabold text-emerald-200">
            {rewardClaimedThisWeek
              ? `✓ Bonus +${HYPER_WEEKLY_DIAMOND_REWARD} Diamond minggu ini diterima`
              : `Bonus +${HYPER_WEEKLY_DIAMOND_REWARD} Diamond siap`}
          </p>
          <p class="text-[10px] font-bold text-white/75">
            Bonus berikutnya dlm {getNextWeekResetCountdownLabel()}
          </p>
        {:else}
          <p class="text-[11px] font-bold text-white/85">
            +{HYPER_WEEKLY_DIAMOND_REWARD} Diamond / minggu untuk member
          </p>
        {/if}
      </div>
    </div>
  </div>

  {#if actionNotice}
    <div class="duo-card p-4 bg-[#d7ffb8] border-[#58cc02] flex items-center justify-between gap-3 animate-pop">
      <p class="text-xs sm:text-sm font-black text-[#468700]">{actionNotice}</p>
      <button
        type="button"
        onclick={() => (actionNotice = '')}
        class="text-xs font-black text-[#58a700] hover:underline cursor-pointer shrink-0"
      >
        Tutup
      </button>
    </div>
  {/if}

  {#if !isLoggedIn}
    <div class="duo-card p-5 bg-amber-50 border-amber-200 flex flex-wrap items-center justify-between gap-3">
      <div>
        <p class="text-sm font-black text-amber-900">Masuk Akun untuk Berlangganan Hyper Code</p>
        <p class="text-xs font-bold text-amber-700 mt-0.5">
          Masuk dengan Google agar status Hyper Code, kuota Family, dan bonus Diamond mingguan tersimpan ke akunmu.
        </p>
      </div>
      {#if onLoginGoogle}
        <button type="button" onclick={onLoginGoogle} class="duo-btn duo-blue px-4 py-2 text-xs shrink-0">
          Masuk dengan Google
        </button>
      {/if}
    </div>
  {/if}

  <!-- ================= 4 BENEFIT HYPER CODE ================= -->
  <div class="duo-card p-5 bg-white space-y-3.5">
    <h2 class="text-sm font-black uppercase tracking-wider text-gray-400">
      KEUNTUNGAN MENJADI HYPER CODE
    </h2>
    <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
      {#each HYPER_BENEFITS as benefit}
        <div class="p-3.5 rounded-2xl border-2 border-gray-200 bg-gray-50/70 flex items-start gap-3">
          <div class="w-10 h-10 rounded-xl bg-white border border-gray-200 text-[#1899d6] flex items-center justify-center shrink-0">
            <FlatIcon name={benefit.icon} sizeClass="w-5 h-5" />
          </div>
          <div class="min-w-0">
            <p class="text-sm font-black text-gray-800">{benefit.title}</p>
            <p class="text-xs font-bold text-gray-500 mt-0.5 leading-snug">{benefit.description}</p>
          </div>
        </div>
      {/each}
    </div>
  </div>

  <!-- ================= 3 PILIHAN PAKET BERLANGGANAN ================= -->
  <div class="space-y-3">
    <div class="flex items-center justify-between px-1">
      <h2 class="text-sm font-black uppercase tracking-wider text-gray-400">
        PILIH PAKET BERLANGGANAN
      </h2>
      {#if subscription.hasUsedTrial}
        <span class="text-[11px] font-black text-amber-600">
          Paket uji coba sudah digunakan • Lanjutkan dengan paket bulanan atau tahunan
        </span>
      {/if}
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-3 gap-4">
      {#each HYPER_PLANS as plan}
        {@const isCurrentPlan = isOwnActive && subscription.planId === plan.id}
        {@const trialLocked = plan.id === 'trial' && subscription.hasUsedTrial && !isCurrentPlan}
        {@const isYearly = plan.id === 'yearly'}
        <div
          class="duo-card p-5 flex flex-col justify-between gap-4 {isYearly
            ? 'bg-gradient-to-b from-purple-50 to-white border-purple-400'
            : isCurrentPlan
              ? 'bg-emerald-50/60 border-[#58cc02]'
              : 'bg-white'}"
        >
          <div class="space-y-2.5">
            <div class="flex items-center justify-between gap-2">
              <span
                class="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase {isYearly
                  ? 'bg-purple-600 text-white'
                  : plan.id === 'trial'
                    ? 'bg-emerald-100 text-[#58a700]'
                    : 'bg-sky-100 text-[#1899d6]'}"
              >
                {plan.badge}
              </span>
              {#if isCurrentPlan}
                <span class="text-[10px] font-black text-[#58a700] uppercase">Aktif ✓</span>
              {/if}
            </div>

            <div>
              <h3 class="text-lg font-black text-gray-800">{plan.name}</h3>
              <div class="flex items-baseline gap-1 mt-1">
                <span class="text-2xl font-black {isYearly ? 'text-purple-700' : 'text-gray-900'}">
                  {formatRupiah(plan.priceIdr)}
                </span>
                <span class="text-xs font-bold text-gray-400">/ {plan.periodLabel}</span>
              </div>
            </div>

            <p class="text-xs font-bold text-gray-500 leading-relaxed">{plan.description}</p>
          </div>

          <button
            type="button"
            disabled={trialLocked || isCurrentPlan}
            onclick={() => openCheckout(plan)}
            class="duo-btn w-full py-2.5 text-xs {isCurrentPlan
              ? 'duo-green opacity-80'
              : trialLocked
                ? 'duo-outline bg-gray-100! text-gray-400!'
                : isYearly
                  ? 'duo-blue bg-purple-600! border-purple-800!'
                  : plan.id === 'trial'
                    ? 'duo-green'
                    : 'duo-blue'}"
          >
            {#if isCurrentPlan}
              Paket Aktif Sekarang
            {:else if trialLocked}
              Uji Coba Sudah Terpakai
            {:else if plan.id === 'trial'}
              Mulai Uji Coba Rp 5.000
            {:else}
              Pilih {plan.name}
            {/if}
          </button>
        </div>
      {/each}
    </div>
  </div>

  <!-- ================= KELOLA FAMILY HYPER CODE (3 TEMAN) ================= -->
  <div class="duo-card p-5 bg-white space-y-4">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div>
        <h2 class="text-base font-black text-gray-800 inline-flex items-center gap-2">
          <FlatIcon name="users" sizeClass="w-5 h-5 text-purple-600" />
          <span>Family Hyper Code (Maks. {HYPER_FAMILY_MAX_MEMBERS} Teman)</span>
        </h2>
        <p class="text-xs font-bold text-gray-400">
          Undang hingga 3 teman agar mereka ikut menikmati seluruh benefit Hyper Code tanpa biaya tambahan.
        </p>
      </div>
      {#if isOwnActive}
        <span class="px-3 py-1 rounded-full bg-purple-100 text-purple-700 text-xs font-black">
          {subscription.familyMembers.length} / {HYPER_FAMILY_MAX_MEMBERS} Slot Terisi
        </span>
      {/if}
    </div>

    {#if isOwnActive}
      <!-- Slot Anggota Family Saat Ini -->
      {#if subscription.familyMembers.length === 0}
        <div class="p-4 rounded-2xl border-2 border-dashed border-gray-200 bg-gray-50 text-center text-xs font-bold text-gray-400">
          Belum ada teman yang diundang ke Family Hyper Code. Pilih temanmu di bawah ini!
        </div>
      {:else}
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {#each subscription.familyMembers as member}
            <div class="p-3 rounded-2xl border-2 border-purple-200 bg-purple-50/50 flex items-center justify-between gap-2">
              <div class="flex items-center gap-2.5 min-w-0">
                <UserAvatar src={member.avatarUrl} alt={member.displayName} sizeClass="w-9 h-9" />
                <div class="min-w-0">
                  <p class="text-xs font-black text-gray-800 truncate">{member.displayName}</p>
                  <p class="text-[10px] font-bold text-purple-600 truncate">@{member.username}</p>
                </div>
              </div>
              <button
                type="button"
                disabled={isUpdatingFamily}
                onclick={() => void handleRemoveFamilyMember(member.id)}
                class="text-[11px] font-black text-rose-500 hover:underline cursor-pointer shrink-0"
              >
                Hapus
              </button>
            </div>
          {/each}
        </div>
      {/if}

      <!-- Daftar Teman yang Bisa Diundang -->
      <div class="pt-3 border-t border-gray-100 space-y-2.5">
        <div class="flex items-center justify-between">
          <p class="text-xs font-black uppercase tracking-wider text-gray-400">
            Undang dari Daftar Temanmu
          </p>
          <button
            type="button"
            onclick={() => onNavigateTab('friends')}
            class="text-xs font-black text-[#1cb0f6] hover:underline cursor-pointer"
          >
            Kelola Daftar Teman →
          </button>
        </div>

        {#if friendsList.length === 0}
          <div class="p-3.5 rounded-2xl bg-gray-50 border border-gray-200 flex flex-wrap items-center justify-between gap-2">
            <p class="text-xs font-bold text-gray-500">
              Kamu belum memiliki teman. Tambahkan teman dulu di menu Teman untuk mengundang mereka ke Family Hyper Code.
            </p>
            <button
              type="button"
              onclick={() => onNavigateTab('friends')}
              class="duo-btn duo-blue px-3.5 py-1.5 text-xs shrink-0"
            >
              Cari Teman →
            </button>
          </div>
        {:else if invitableFriends.length === 0}
          <p class="text-xs font-bold text-[#58a700]">
            Semua teman di daftar saat ini sudah bergabung atau kuota sudah terpakai.
          </p>
        {:else}
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {#each invitableFriends as friend}
              <div class="p-3 rounded-2xl border border-gray-200 bg-gray-50/70 flex items-center justify-between gap-2.5">
                <div class="flex items-center gap-2.5 min-w-0">
                  <UserAvatar src={friend.avatarUrl} alt={friend.displayName} sizeClass="w-9 h-9" />
                  <div class="min-w-0">
                    <p class="text-xs font-black text-gray-800 truncate">{friend.displayName}</p>
                    <p class="text-[10px] font-bold text-gray-400 truncate">@{friend.username}</p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={subscription.familyMembers.length >= HYPER_FAMILY_MAX_MEMBERS || isUpdatingFamily}
                  onclick={() => void handleAddFamilyMember(friend)}
                  class="duo-btn duo-green px-3 py-1.5 text-[11px] shrink-0"
                >
                  {subscription.familyMembers.length >= HYPER_FAMILY_MAX_MEMBERS ? 'Penuh' : '+ Undang'}
                </button>
              </div>
            {/each}
          </div>
        {/if}
      </div>
    {:else if isFamilyActive && familyMembership}
      <div class="p-4 rounded-2xl bg-purple-50 border-2 border-purple-200 space-y-2">
        <p class="text-xs font-black text-purple-800">
          Kamu sedang menikmati Family Hyper Code milik {familyMembership.ownerName} (@{familyMembership.ownerUsername})
        </p>
        <div class="flex flex-wrap gap-2">
          {#each familyMembership.members as member}
            <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-white border border-purple-200 text-xs font-bold text-gray-700">
              <FlatIcon name="bolt" sizeClass="w-3.5 h-3.5 text-amber-500" />
              <span>{member.displayName}</span>
            </span>
          {/each}
        </div>
      </div>
    {:else}
      <div class="p-4 rounded-2xl bg-gray-50 border border-gray-200 text-xs font-bold text-gray-500">
        Berlangganan salah satu paket Hyper Code di atas untuk membuka 3 slot undangan Family bagi teman-temanmu!
      </div>
    {/if}
  </div>
</div>

<!-- ================= MODAL KONFIRMASI PEMBAYARAN ================= -->
{#if checkoutPlan}
  <div
    role="dialog"
    aria-modal="true"
    aria-labelledby="hyper-checkout-title"
    class="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4"
  >
    <div class="duo-card max-w-md w-full p-5 bg-white space-y-4 animate-pop">
      <div class="flex items-start justify-between gap-3">
        <div>
          <span class="px-2 py-0.5 rounded-full bg-purple-100 text-purple-700 text-[10px] font-black uppercase">
            Checkout Hyper Code
          </span>
          <h3 id="hyper-checkout-title" class="text-lg font-black text-gray-800 mt-1">
            {checkoutPlan.name}
          </h3>
          <p class="text-xs font-bold text-gray-500">
            Durasi aktif: {checkoutPlan.durationDays} hari ({checkoutPlan.periodLabel})
          </p>
        </div>
        <button
          type="button"
          onclick={() => (checkoutPlan = null)}
          aria-label="Tutup modal pembayaran"
          class="w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-500 font-black text-sm cursor-pointer"
        >
          ✕
        </button>
      </div>

      <div class="p-3.5 rounded-2xl bg-purple-50 border-2 border-purple-200 flex items-center justify-between">
        <span class="text-xs font-black text-gray-600">Total Pembayaran</span>
        <span class="text-xl font-black text-purple-700">{formatRupiah(checkoutPlan.priceIdr)}</span>
      </div>

      <div class="space-y-2">
        <p class="text-[11px] font-black uppercase tracking-wider text-gray-400">Metode Pembayaran</p>
        <div class="grid grid-cols-3 gap-2">
          {#each [
            { id: 'qris', label: 'QRIS Instan' },
            { id: 'ewallet', label: 'E-Wallet' },
            { id: 'bank', label: 'Virtual Account' }
          ] as method}
            <button
              type="button"
              onclick={() => (paymentMethod = method.id as 'qris' | 'ewallet' | 'bank')}
              class="py-2 px-2.5 rounded-xl border-2 text-xs font-black cursor-pointer transition-all {paymentMethod === method.id
                ? 'border-purple-500 bg-purple-50 text-purple-700'
                : 'border-gray-200 bg-white text-gray-600 hover:bg-gray-50'}"
            >
              {method.label}
            </button>
          {/each}
        </div>
      </div>

      <div class="flex items-center justify-end gap-2 pt-1">
        <button
          type="button"
          onclick={() => (checkoutPlan = null)}
          class="duo-btn duo-outline px-4 py-2 text-xs bg-white!"
        >
          Batal
        </button>
        <button
          type="button"
          onclick={confirmCheckout}
          class="duo-btn duo-green px-5 py-2 text-xs gap-1.5"
        >
          <span>Bayar & Aktifkan</span>
          <FlatIcon name="bolt" sizeClass="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  </div>
{/if}
