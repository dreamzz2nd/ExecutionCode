<script lang="ts">
  import UserAvatar from './UserAvatar.svelte';
  import FlatIcon from './FlatIcon.svelte';
  import momoHyperFlyImg from '../../assets/momo-hyper-fly.png';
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

<div class="w-full space-y-6">
  {#if !isHyperActive}
    <!-- ================= HERO PERBANDINGAN HYPER CODE FULLSCREEN ================= -->
    <div class="w-full bg-white">
      <div class="bg-gradient-to-b from-[#071126] via-[#0e1f45] to-[#163063] text-white pt-5 pb-20 px-5 sm:px-10 relative overflow-hidden text-center">
        <div class="max-w-5xl mx-auto flex items-center justify-between mb-3 relative z-10">
          <button
            type="button"
            onclick={() => onNavigateTab('learn')}
            class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-black cursor-pointer transition-colors"
          >
            <span>←</span>
            <span>Kembali</span>
          </button>
          <span class="inline-block px-3 py-1 rounded-lg bg-gradient-to-r from-[#2dd4bf] via-[#3b82f6] to-[#ec4899] text-white font-black italic text-xs tracking-wider uppercase shadow-sm">
            HYPER
          </span>
        </div>

        <h1 class="text-2xl sm:text-3xl font-black leading-snug max-w-lg mx-auto relative z-10">
          Peluangmu untuk menguasai coding <span class="text-[#58cc02]">4,2x</span> lebih besar!
        </h1>

        <!-- Karakter Terbang + Jejak Awan ala Duolingo Super -->
        <div class="relative mt-6 mb-1 flex items-center justify-center z-10">
          <span class="absolute -translate-x-24 -translate-y-6 text-sky-200/90 text-xs animate-pulse">✦</span>
          <span class="absolute translate-x-24 -translate-y-4 text-fuchsia-200/90 text-sm animate-pulse">✦</span>
          <div class="hyper-trail-beam"></div>
          <div class="w-36 h-36 rounded-full bg-gradient-to-tr from-emerald-400/35 via-sky-400/35 to-fuchsia-500/35 blur-xl absolute"></div>
          <img
            src={momoHyperFlyImg}
            alt="Hyper Momo Terbang"
            class="hyper-fly-mascot relative w-36 h-36 sm:w-44 sm:h-44 object-contain drop-shadow-2xl select-none"
          />
        </div>

        <!-- Lengkungan Awan Putih -->
        <svg viewBox="0 0 1440 120" preserveAspectRatio="none" class="absolute bottom-0 left-0 w-full h-12 sm:h-16 text-white fill-current z-20">
          <path d="M0,96 C140,30 280,30 420,86 C540,40 680,10 820,66 C960,18 1120,25 1260,78 C1340,55 1400,60 1440,84 L1440,120 L0,120 Z"></path>
        </svg>
      </div>

      <div class="px-5 sm:px-8 pb-6 pt-3 space-y-6">
        <!-- Tabel Perbandingan Gratis vs Hyper -->
        <div class="max-w-lg mx-auto">
          <div class="grid grid-cols-12 items-center pb-2 border-b border-gray-200">
            <div class="col-span-6"></div>
            <div class="col-span-3 text-center text-xs font-black uppercase tracking-wider text-gray-500">
              GRATIS
            </div>
            <div class="col-span-3 text-center py-2 rounded-t-2xl bg-[#e0e7ff]/65">
              <span class="inline-block px-2 py-0.5 rounded-md bg-gradient-to-r from-[#2dd4bf] via-[#3b82f6] to-[#ec4899] text-white font-black italic text-[10px] tracking-wider uppercase">
                HYPER
              </span>
            </div>
          </div>

          <div class="divide-y divide-gray-100 text-xs sm:text-sm font-bold text-gray-700">
            <div class="grid grid-cols-12 items-center">
              <div class="col-span-6 py-3 pr-2">Materi Pelajaran Lengkap</div>
              <div class="col-span-3 py-3 text-center text-gray-800 font-black">✓</div>
              <div class="col-span-3 py-3 text-center bg-[#e0e7ff]/65 text-[#4f46e5] font-black">✓</div>
            </div>
            <div class="grid grid-cols-12 items-center">
              <div class="col-span-6 py-3 pr-2">Hati &amp; Energi Refill Harian</div>
              <div class="col-span-3 py-3 text-center text-gray-300 font-black">–</div>
              <div class="col-span-3 py-3 text-center bg-[#e0e7ff]/65 text-[#4f46e5] font-black">✓</div>
            </div>
            <div class="grid grid-cols-12 items-center">
              <div class="col-span-6 py-3 pr-2">Bebas Iklan</div>
              <div class="col-span-3 py-3 text-center text-gray-300 font-black">–</div>
              <div class="col-span-3 py-3 text-center bg-[#e0e7ff]/65 text-[#4f46e5] font-black">✓</div>
            </div>
            <div class="grid grid-cols-12 items-center">
              <div class="col-span-6 py-3 pr-2">+25 Diamond Mingguan</div>
              <div class="col-span-3 py-3 text-center text-gray-300 font-black">–</div>
              <div class="col-span-3 py-3 text-center bg-[#e0e7ff]/65 text-[#4f46e5] font-black">✓</div>
            </div>
            <div class="grid grid-cols-12 items-center">
              <div class="col-span-6 py-3 pr-2">Family Hingga 3 Teman</div>
              <div class="col-span-3 py-3 text-center text-gray-300 font-black">–</div>
              <div class="col-span-3 py-3 text-center bg-[#e0e7ff]/65 rounded-b-2xl text-[#4f46e5] font-black">✓</div>
            </div>
          </div>
        </div>

        <div class="max-w-md mx-auto space-y-3 text-center">
          <button
            type="button"
            onclick={() => document.getElementById('hyper-plans')?.scrollIntoView({ behavior: 'smooth' })}
            class="w-full py-3 px-5 rounded-2xl bg-[#4f46e5] hover:bg-[#4338ca] border-b-4 border-[#3730a3] active:border-b-0 active:translate-y-0.5 text-white font-black text-xs sm:text-sm uppercase tracking-wider cursor-pointer transition-all"
          >
            MULAI SEBULAN GRATISKU
          </button>
          <button
            type="button"
            onclick={() => onNavigateTab('learn')}
            class="block mx-auto text-xs font-black uppercase tracking-wider text-[#1cb0f6] hover:text-[#1899d6] cursor-pointer py-1"
          >
            TIDAK, TERIMA KASIH
          </button>
        </div>
      </div>
    </div>
  {:else}
    <!-- ================= HERO BANNER STATUS HYPER CODE AKTIF ================= -->
    <div class="max-w-4xl mx-auto px-4 sm:px-6 pt-6 space-y-3">
      <button
        type="button"
        onclick={() => onNavigateTab('learn')}
        class="duo-btn duo-outline px-3 py-1.5 text-xs gap-1.5 bg-white!"
      >
        <span>←</span>
        <span>Kembali ke Belajar</span>
      </button>
      <div
        class="duo-card p-6 text-white relative overflow-hidden"
        style="background: linear-gradient(135deg, #4f46e5 0%, #7c3aed 55%, #ec4899 100%); border-color: #4338ca;"
      >
      <div class="flex flex-wrap items-start justify-between gap-4 relative z-10">
        <div class="space-y-2 max-w-xl">
          <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/20 text-[11px] font-black uppercase tracking-wider">
            <FlatIcon name="bolt" sizeClass="w-3.5 h-3.5" />
            <span>HYPER CODE AKTIF</span>
          </span>

          <h1 class="text-2xl sm:text-3xl font-black leading-tight">
            {#if isOwnActive}
              Kamu Berlangganan {activePlanSpec?.name || 'Hyper Code'}!
            {:else if isFamilyActive && familyMembership}
              Anggota Family Hyper Code!
            {/if}
          </h1>

          <p class="text-xs sm:text-sm font-bold text-white/90 leading-relaxed">
            {#if isOwnActive}
              Aktif • {getRemainingDaysLabel(subscription.expiresAt)}. Nikmati pengalaman bebas iklan, kapasitas Batre Energi (maks. 25) & Nyawa (maks. 5) dengan refill harian, Family hingga 3 teman, dan +25 Diamond setiap minggu.
            {:else if isFamilyActive && familyMembership}
              Kamu diundang oleh <strong>{familyMembership.ownerName}</strong> ({getRemainingDaysLabel(familyMembership.expiresAt)}). Semua benefit Hyper Code aktif di akunmu!
            {/if}
          </p>
        </div>

        <div class="bg-white/15 backdrop-blur-xs rounded-2xl p-3.5 border border-white/25 min-w-[185px] space-y-1.5">
          <p class="text-[10px] font-black uppercase tracking-wider text-white/80">Status Minggu Ini</p>
          <p class="text-lg font-black flex items-center gap-1.5">
            <FlatIcon name="diamond" sizeClass="w-5 h-5 text-sky-200" />
            <span>{xp} Diamond</span>
          </p>
          <p class="text-[11px] font-extrabold text-emerald-200">
            {rewardClaimedThisWeek
              ? `✓ Bonus +${HYPER_WEEKLY_DIAMOND_REWARD} Diamond minggu ini diterima`
              : `Bonus +${HYPER_WEEKLY_DIAMOND_REWARD} Diamond siap`}
          </p>
          <p class="text-[10px] font-bold text-white/75">
            Bonus berikutnya dlm {getNextWeekResetCountdownLabel()}
          </p>
        </div>
      </div>
    </div>
    </div>
  {/if}

  <div class="max-w-4xl mx-auto px-4 sm:px-6 pb-12 space-y-5">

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

  {#if isHyperActive}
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
  {/if}

  <!-- ================= 3 PILIHAN PAKET BERLANGGANAN ================= -->
  <div id="hyper-plans" class="space-y-4 {!isHyperActive ? 'pt-6 border-t border-gray-100' : ''}">
    <div class="{!isHyperActive ? 'text-center space-y-1' : 'flex flex-wrap items-center justify-between gap-2 px-1'}">
      <h2 class="{!isHyperActive ? 'text-lg sm:text-xl font-black text-gray-800' : 'text-sm font-black uppercase tracking-wider text-gray-400'}">
        {!isHyperActive ? 'Pilih Paket Hyper Code' : 'PILIH PAKET BERLANGGANAN'}
      </h2>
      {#if !isHyperActive}
        <p class="text-xs font-bold text-gray-400">
          Semua paket sudah termasuk bebas iklan, +25 Diamond/minggu, &amp; 3 slot Family.
        </p>
      {/if}
      {#if subscription.hasUsedTrial}
        <span class="block text-[11px] font-black text-amber-600">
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

  {#if isHyperActive}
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

<style>
  @keyframes hyperFlyLaunch {
    0% {
      opacity: 0;
      transform: translateY(115px) scale(0.72) rotate(-8deg);
    }
    65% {
      opacity: 1;
      transform: translateY(-10px) scale(1.04) rotate(2deg);
    }
    100% {
      opacity: 1;
      transform: translateY(0) scale(1) rotate(0deg);
    }
  }

  @keyframes hyperFlyFloat {
    0%,
    100% {
      transform: translateY(0px) rotate(0deg);
    }
    50% {
      transform: translateY(-9px) rotate(1.5deg);
    }
  }

  @keyframes hyperTrailExpand {
    0% {
      opacity: 0;
      transform: translateY(80px) scaleY(0.2);
    }
    50% {
      opacity: 0.95;
    }
    100% {
      opacity: 0.9;
      transform: translateY(0) scaleY(1);
    }
  }

  .hyper-fly-mascot {
    animation:
      hyperFlyLaunch 0.85s cubic-bezier(0.22, 1, 0.36, 1) forwards,
      hyperFlyFloat 3.2s ease-in-out 0.85s infinite;
  }

  .hyper-trail-beam {
    position: absolute;
    top: 46%;
    width: 72px;
    height: 150px;
    border-radius: 9999px 9999px 0 0;
    background: linear-gradient(
      to bottom,
      rgba(255, 255, 255, 0.85) 0%,
      rgba(224, 231, 255, 0.95) 55%,
      rgba(255, 255, 255, 1) 100%
    );
    filter: blur(0.5px);
    transform-origin: bottom center;
    animation: hyperTrailExpand 0.75s cubic-bezier(0.22, 1, 0.36, 1) forwards;
    pointer-events: none;
  }
</style>
