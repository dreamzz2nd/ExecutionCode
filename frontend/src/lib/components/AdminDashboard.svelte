<script lang="ts">
  import { onMount } from 'svelte';
  import {
    deleteManagedUserAccount,
    fetchAdminOverview,
    fetchRealManagedUsers,
    loadAdminAuditLogs,
    loadClientAiMetricEvents,
    loadManagedUsers,
    persistManagedUserUpdate,
    saveAdminAuditLogs,
    saveManagedUsers,
    type AdminAuditEntry,
    type AdminOverview,
    type AdminUserEntry,
    type AiMetricEvent,
    type AiMetricsSnapshot,
    type UserRole
  } from '../admin';
  import type { ExCodeProject } from '../types';
  import AdminQuestionManager from './AdminQuestionManager.svelte';
  import AdminRewardsAwardsManager from './AdminRewardsAwardsManager.svelte';

  interface Props {
    projects: ExCodeProject[];
    currentUserId?: string;
    currentUserName: string;
    currentUserEmail: string;
    currentGithubLogin: string;
    currentUserProvider?: 'google' | 'github';
    currentUserXp?: number;
    currentUserStreak?: number;
    supportedLanguageCount: number;
    onQuestionsChanged?: () => void;
    onAwardsChanged?: () => void;
  }

  let {
    projects,
    currentUserId = '',
    currentUserName,
    currentUserEmail,
    currentGithubLogin,
    currentUserProvider = 'google',
    currentUserXp = 0,
    currentUserStreak = 0,
    supportedLanguageCount,
    onQuestionsChanged,
    onAwardsChanged
  }: Props = $props();

  let overview = $state<AdminOverview | null>(null);
  let isLoadingOverview = $state(false);
  let isLoadingUsers = $state(false);
  let overviewError = $state('');

  let users = $state<AdminUserEntry[]>(loadManagedUsers());
  let auditLogs = $state<AdminAuditEntry[]>(loadAdminAuditLogs());
  let clientEvents = $state<AiMetricEvent[]>(loadClientAiMetricEvents());
  let searchUser = $state('');
  let roleFilter = $state<'all' | UserRole>('all');
  let pendingDeleteUserId = $state<string | null>(null);
  let deletingUserId = $state<string | null>(null);
  let userActionMessage = $state('');

  const mergedAiMetrics = $derived.by((): AiMetricsSnapshot => {
    const srv = overview?.ai_metrics;
    const now = Date.now();
    const minCutoff = now - 60_000;
    const dayCutoff = now - 86_400_000;

    let cIn = 0;
    let cOut = 0;
    let cSuccess = 0;
    let c503 = 0;
    let cErr = 0;
    let cRpm = 0;
    let cTpm = 0;
    let cRpd = 0;

    for (const ev of clientEvents) {
      cIn += ev.input_tokens || 0;
      cOut += ev.output_tokens || 0;
      if (ev.success) cSuccess++;
      else if (ev.status === 503) c503++;
      else cErr++;
      if (ev.timestamp >= dayCutoff) cRpd++;
      if (ev.timestamp >= minCutoff) {
        cRpm++;
        cTpm += (ev.input_tokens || 0) + (ev.output_tokens || 0);
      }
    }

    const srvEvents = srv?.recent_events ?? [];
    const recent = srvEvents.length >= clientEvents.length ? srvEvents : clientEvents.slice(-20);

    return {
      tier: srv?.tier || 'Free tier',
      model: srv?.model || overview?.gemini_model || 'gemini-3.5-flash-lite',
      total_input_tokens: Math.max(srv?.total_input_tokens ?? 0, cIn),
      total_output_tokens: Math.max(srv?.total_output_tokens ?? 0, cOut),
      total_requests: Math.max(srv?.total_requests ?? 0, clientEvents.length),
      success_requests: Math.max(srv?.success_requests ?? 0, cSuccess),
      error_503_count: Math.max(srv?.error_503_count ?? 0, c503),
      error_other_count: Math.max(srv?.error_other_count ?? 0, cErr),
      current_rpm: Math.max(srv?.current_rpm ?? 0, cRpm),
      peak_rpm: Math.max(srv?.peak_rpm ?? 0, cRpm),
      limit_rpm: srv?.limit_rpm ?? 15,
      current_tpm: Math.max(srv?.current_tpm ?? 0, cTpm),
      peak_tpm: Math.max(srv?.peak_tpm ?? 0, cTpm),
      limit_tpm: srv?.limit_tpm ?? 250000,
      current_rpd: Math.max(srv?.current_rpd ?? 0, cRpd),
      peak_rpd: Math.max(srv?.peak_rpd ?? 0, cRpd),
      limit_rpd: srv?.limit_rpd ?? 500,
      recent_events: recent
    };
  });

  const aiSuccessRate = $derived(
    mergedAiMetrics.total_requests > 0
      ? Math.round((mergedAiMetrics.success_requests / mergedAiMetrics.total_requests) * 100)
      : 100
  );

  function formatCompactNumber(val: number): string {
    if (val >= 1000) return `${(val / 1000).toFixed(val >= 10000 ? 1 : 2)}K`;
    return val.toLocaleString('id-ID');
  }

  function pct(val: number, max: number): number {
    if (max <= 0) return 0;
    return Math.min(100, Math.round((val / max) * 100));
  }

  const tokenChartPoints = $derived.by(() => {
    const evs = mergedAiMetrics.recent_events;
    if (evs.length === 0) return [];
    const maxTok = Math.max(
      100,
      ...evs.map((e) => Math.max(e.input_tokens || 0, e.output_tokens || 0))
    );
    const width = 260;
    const height = 84;
    const step = evs.length > 1 ? width / (evs.length - 1) : width;
    return evs.map((e, i) => ({
      x: Math.round(evs.length > 1 ? i * step : width / 2),
      yIn: Math.round(height - ((e.input_tokens || 0) / maxTok) * (height - 10) - 4),
      yOut: Math.round(height - ((e.output_tokens || 0) / maxTok) * (height - 10) - 4),
      inTok: e.input_tokens || 0,
      outTok: e.output_tokens || 0,
      success: e.success,
      status: e.status
    }));
  });

  const activeProjectsCount = $derived(projects.filter((p) => !p.trashed).length);
  const githubProjectsCount = $derived(
    projects.filter((p) => !p.trashed && p.source === 'github').length
  );
  const adminCount = $derived(users.filter((u) => u.role === 'admin').length);

  const filteredUsers = $derived.by(() => {
    const q = searchUser.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter !== 'all' && u.role !== roleFilter) return false;
      if (!q) return true;
      return (
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.githubLogin && u.githubLogin.toLowerCase().includes(q))
      );
    });
  });

  async function refreshOverview() {
    isLoadingOverview = true;
    isLoadingUsers = true;
    overviewError = '';
    clientEvents = loadClientAiMetricEvents();
    let loadedOverview: AdminOverview | null = overview;
    try {
      loadedOverview = await fetchAdminOverview(currentUserEmail, currentGithubLogin);
      overview = loadedOverview;
    } catch (err) {
      overviewError = err instanceof Error ? err.message : 'Gagal memuat status backend admin.';
    } finally {
      isLoadingOverview = false;
    }

    try {
      users = await fetchRealManagedUsers({
        adminEmail: currentUserEmail,
        adminGithubLogin: currentGithubLogin,
        adminEmailsList: loadedOverview?.admin_emails || [],
        adminGithubList: loadedOverview?.admin_github_logins || [],
        currentUser: currentUserId
          ? {
              id: currentUserId,
              name: currentUserName,
              email: currentUserEmail,
              githubLogin: currentGithubLogin || undefined,
              provider: currentUserProvider,
              xp: currentUserXp,
              streak: currentUserStreak
            }
          : undefined
      });
    } finally {
      isLoadingUsers = false;
    }
  }

  function recordAudit(action: string, detail: string) {
    const entry: AdminAuditEntry = {
      id: `audit-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      actor: currentUserName || currentUserEmail || currentGithubLogin || 'Admin',
      action,
      detail,
      timestamp: Date.now()
    };
    auditLogs = [entry, ...auditLogs].slice(0, 30);
    saveAdminAuditLogs(auditLogs);
  }

  function toggleUserRole(userId: string) {
    const target = users.find((u) => u.id === userId);
    if (!target) return;
    const nextRole: UserRole = target.role === 'admin' ? 'user' : 'admin';
    users = users.map((u) => (u.id === userId ? { ...u, role: nextRole } : u));
    saveManagedUsers(users);
    void persistManagedUserUpdate({
      adminEmail: currentUserEmail,
      adminGithubLogin: currentGithubLogin,
      target,
      role: nextRole
    });
    recordAudit(
      'Ubah Role Pengguna',
      `Role ${target.name} (${target.email || target.githubLogin || target.id}) diubah menjadi ${nextRole.toUpperCase()}.`
    );
  }

  function toggleUserActive(userId: string) {
    const target = users.find((u) => u.id === userId);
    if (!target) return;
    const nextActive = !target.active;
    users = users.map((u) => (u.id === userId ? { ...u, active: nextActive } : u));
    saveManagedUsers(users);
    void persistManagedUserUpdate({
      adminEmail: currentUserEmail,
      adminGithubLogin: currentGithubLogin,
      target,
      active: nextActive
    });
    recordAudit(
      nextActive ? 'Aktifkan Pengguna' : 'Nonaktifkan Pengguna',
      `Akun ${target.name} kini berstatus ${nextActive ? 'Aktif' : 'Nonaktif'}.`
    );
  }

  function isSelfUser(user: AdminUserEntry): boolean {
    return Boolean(currentUserId && user.id === currentUserId);
  }

  async function confirmDeleteUser(userId: string) {
    const target = users.find((u) => u.id === userId);
    if (!target || isSelfUser(target)) return;

    deletingUserId = userId;
    userActionMessage = '';
    try {
      const res = await deleteManagedUserAccount({
        adminEmail: currentUserEmail,
        adminGithubLogin: currentGithubLogin,
        target
      });
      if (!res.ok) {
        userActionMessage = res.message || 'Gagal menghapus akun pengguna.';
        return;
      }

      users = users.filter((u) => u.id !== userId);
      saveManagedUsers(users);
      const label = target.email || (target.githubLogin ? `@${target.githubLogin}` : target.id);
      userActionMessage = `Akun ${target.name} (${label}) berhasil dihapus permanen.`;
      recordAudit('Hapus Akun Pengguna', `Akun ${target.name} (${label}) dihapus permanen oleh admin.`);
    } finally {
      deletingUserId = null;
      pendingDeleteUserId = null;
    }
  }

  function formatTime(ts: number): string {
    return new Date(ts).toLocaleString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
      day: '2-digit',
      month: 'short'
    });
  }

  onMount(() => {
    void refreshOverview();
  });
</script>

<div class="w-full space-y-5">
  <!-- Header -->
  <div class="flex flex-wrap items-center justify-between gap-3">
    <div>
      <div class="flex items-center gap-2 mb-1">
        <span class="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-purple-100 text-purple-700 border border-purple-200">
          Role: Admin
        </span>
        <span class="text-[11px] font-bold text-gray-400">
          Login sebagai {currentUserName || currentUserEmail || `@${currentGithubLogin}`}
        </span>
      </div>
      <h1 class="text-2xl font-black text-gray-800">Dashboard Admin ExCode</h1>
      <p class="text-xs font-bold text-gray-400">
        Kelola role pengguna, pantau status layanan AI & compiler, serta lihat log aktivitas sistem.
      </p>
    </div>

    <button
      type="button"
      onclick={() => void refreshOverview()}
      disabled={isLoadingOverview}
      class="duo-btn duo-blue px-4 py-2 text-xs disabled:opacity-50"
    >
      {isLoadingOverview ? 'Memuat...' : 'Refresh Status Server'}
    </button>
  </div>

  {#if overviewError}
    <div class="rounded-2xl border-2 border-rose-200 bg-rose-50 px-4 py-3 text-xs font-bold text-rose-700">
      {overviewError}
    </div>
  {/if}

  <!-- 4 KPI Cards -->
  <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
    <div class="duo-card p-4 bg-white space-y-1">
      <p class="text-[11px] font-black uppercase tracking-wider text-gray-400">Total Pengguna</p>
      <p class="text-2xl font-black text-gray-800">{users.length}</p>
      <p class="text-[11px] font-bold text-purple-600">{adminCount} Admin • {users.length - adminCount} User</p>
    </div>

    <div class="duo-card p-4 bg-white space-y-1">
      <p class="text-[11px] font-black uppercase tracking-wider text-gray-400">Proyek Workspace</p>
      <p class="text-2xl font-black text-gray-800">{activeProjectsCount}</p>
      <p class="text-[11px] font-bold text-[#1899d6]">{githubProjectsCount} dari GitHub Repo</p>
    </div>

    <div class="duo-card p-4 bg-white space-y-1">
      <p class="text-[11px] font-black uppercase tracking-wider text-gray-400">Bahasa & Runtime</p>
      <p class="text-2xl font-black text-gray-800">{overview?.supported_languages ?? supportedLanguageCount}+</p>
      <p class="text-[11px] font-bold text-[#58a700]">Multi-bahasa & Framework</p>
    </div>

    <div class="duo-card p-4 bg-white space-y-1">
      <p class="text-[11px] font-black uppercase tracking-wider text-gray-400">Gemini AI</p>
      <p class="text-2xl font-black {overview?.gemini_configured ? 'text-[#58a700]' : 'text-amber-600'}">
        {overview ? (overview.gemini_configured ? 'Aktif' : 'Belum Diset') : 'Memeriksa...'}
      </p>
      <p class="text-[11px] font-bold text-gray-400 truncate">
        {overview?.gemini_model || 'gemini-3.5-flash-lite'}
      </p>
    </div>
  </div>

  <!-- Gemini AI Usage & Rate Limit (Gaya ExCode) -->
  <div class="duo-card p-5 bg-white space-y-5">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <div class="flex items-center gap-2">
          <h2 class="text-base font-black text-gray-800">Pemakaian & Rate Limit Gemini AI</h2>
          <span class="px-2 py-0.5 rounded-full text-[10px] font-black bg-[#ddf4ff] text-[#1899d6]">
            {mergedAiMetrics.tier}
          </span>
        </div>
        <p class="text-xs font-bold text-gray-400">
          Pemantauan token & batas kuota model <span class="text-gray-700 font-black">{mergedAiMetrics.model}</span>
        </p>
      </div>
      <span class="text-[11px] font-black px-2.5 py-1 rounded-xl bg-emerald-50 text-[#58a700] border border-emerald-200">
        Success Rate: {aiSuccessRate}%
      </span>
    </div>

    <!-- 3 Kartu Ringkasan Usage -->
    <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
      <div class="p-3.5 rounded-2xl bg-[#f0f9ff] border-2 border-[#bae6fd]">
        <p class="text-[11px] font-black uppercase tracking-wider text-[#1899d6]">Total Input Tokens</p>
        <p class="text-2xl font-black text-gray-800 mt-1">{mergedAiMetrics.total_input_tokens.toLocaleString('id-ID')}</p>
        <p class="text-[11px] font-bold text-gray-500 mt-0.5">Prompt kode & struktur repo</p>
      </div>
      <div class="p-3.5 rounded-2xl bg-emerald-50/80 border-2 border-emerald-200">
        <p class="text-[11px] font-black uppercase tracking-wider text-[#58a700]">Total Output Tokens</p>
        <p class="text-2xl font-black text-gray-800 mt-1">{mergedAiMetrics.total_output_tokens.toLocaleString('id-ID')}</p>
        <p class="text-[11px] font-bold text-gray-500 mt-0.5">Hasil bedah fungsi & alur AI</p>
      </div>
      <div class="p-3.5 rounded-2xl bg-purple-50/80 border-2 border-purple-200">
        <p class="text-[11px] font-black uppercase tracking-wider text-purple-700">Total Request AI</p>
        <p class="text-2xl font-black text-gray-800 mt-1">{mergedAiMetrics.total_requests}</p>
        <p class="text-[11px] font-bold text-gray-500 mt-0.5">
          {mergedAiMetrics.success_requests} sukses • {mergedAiMetrics.error_503_count + mergedAiMetrics.error_other_count} error
        </p>
      </div>
    </div>

    <!-- Progress Bar Rate Limit (RPM, TPM, RPD) -->
    <div class="grid grid-cols-1 md:grid-cols-3 gap-3.5">
      <div class="p-3.5 rounded-2xl border-2 border-gray-100 bg-[#fbfcfd] space-y-2">
        <div class="flex items-center justify-between text-xs">
          <span class="font-black text-gray-700">RPM (Req / Menit)</span>
          <span class="font-black text-[#1899d6]">{mergedAiMetrics.current_rpm} / {mergedAiMetrics.limit_rpm}</span>
        </div>
        <div class="w-full h-2.5 bg-gray-200 rounded-full overflow-hidden">
          <div
            class="h-full bg-[#1cb0f6] rounded-full transition-all"
            style="width: {pct(mergedAiMetrics.current_rpm, mergedAiMetrics.limit_rpm)}%"
          ></div>
        </div>
        <p class="text-[11px] font-bold text-gray-400">Puncak: {mergedAiMetrics.peak_rpm} / {mergedAiMetrics.limit_rpm}</p>
      </div>

      <div class="p-3.5 rounded-2xl border-2 border-gray-100 bg-[#fbfcfd] space-y-2">
        <div class="flex items-center justify-between text-xs">
          <span class="font-black text-gray-700">TPM (Token / Menit)</span>
          <span class="font-black text-[#58a700]">{formatCompactNumber(mergedAiMetrics.current_tpm)} / {formatCompactNumber(mergedAiMetrics.limit_tpm)}</span>
        </div>
        <div class="w-full h-2.5 bg-gray-200 rounded-full overflow-hidden">
          <div
            class="h-full bg-[#58cc02] rounded-full transition-all"
            style="width: {pct(mergedAiMetrics.current_tpm, mergedAiMetrics.limit_tpm)}%"
          ></div>
        </div>
        <p class="text-[11px] font-bold text-gray-400">Puncak: {formatCompactNumber(mergedAiMetrics.peak_tpm)} / {formatCompactNumber(mergedAiMetrics.limit_tpm)}</p>
      </div>

      <div class="p-3.5 rounded-2xl border-2 border-gray-100 bg-[#fbfcfd] space-y-2">
        <div class="flex items-center justify-between text-xs">
          <span class="font-black text-gray-700">RPD (Req / Hari)</span>
          <span class="font-black text-amber-600">{mergedAiMetrics.current_rpd} / {mergedAiMetrics.limit_rpd}</span>
        </div>
        <div class="w-full h-2.5 bg-gray-200 rounded-full overflow-hidden">
          <div
            class="h-full bg-[#ffc800] rounded-full transition-all"
            style="width: {pct(mergedAiMetrics.current_rpd, mergedAiMetrics.limit_rpd)}%"
          ></div>
        </div>
        <p class="text-[11px] font-bold text-gray-400">Puncak: {mergedAiMetrics.peak_rpd} / {mergedAiMetrics.limit_rpd}</p>
      </div>
    </div>

    <!-- Grafik Ringkas Tren Token & Error (ExCode SVG Chart) -->
    <div class="grid grid-cols-1 md:grid-cols-2 gap-3.5">
      <div class="p-3.5 rounded-2xl border-2 border-gray-100 bg-white space-y-2">
        <div class="flex items-center justify-between text-xs">
          <span class="font-black text-gray-700">Tren Token per Request</span>
          <div class="flex items-center gap-3 text-[10px] font-black">
            <span class="text-[#1cb0f6]">● Input</span>
            <span class="text-[#58cc02]">● Output</span>
          </div>
        </div>
        {#if tokenChartPoints.length === 0}
          <p class="text-xs font-bold text-gray-400 py-6 text-center">Belum ada riwayat pemanggilan AI di sesi ini.</p>
        {:else}
          <svg viewBox="0 0 260 88" class="w-full h-24 overflow-visible" aria-label="Grafik tren token AI">
            <line x1="0" y1="84" x2="260" y2="84" stroke="#e5e7eb" stroke-width="1" />
            <line x1="0" y1="42" x2="260" y2="42" stroke="#f3f4f6" stroke-width="1" stroke-dasharray="3 3" />
            {#if tokenChartPoints.length > 1}
              <polyline
                fill="none"
                stroke="#1cb0f6"
                stroke-width="2.5"
                stroke-linecap="round"
                stroke-linejoin="round"
                points={tokenChartPoints.map((p) => `${p.x},${p.yIn}`).join(' ')}
              />
              <polyline
                fill="none"
                stroke="#58cc02"
                stroke-width="2.5"
                stroke-linecap="round"
                stroke-linejoin="round"
                points={tokenChartPoints.map((p) => `${p.x},${p.yOut}`).join(' ')}
              />
            {/if}
            {#each tokenChartPoints as pt}
              <circle cx={pt.x} cy={pt.yIn} r="3" fill="#1cb0f6" />
              <circle cx={pt.x} cy={pt.yOut} r="3" fill="#58cc02" />
            {/each}
          </svg>
        {/if}
      </div>

      <div class="p-3.5 rounded-2xl border-2 border-gray-100 bg-white space-y-2">
        <div class="flex items-center justify-between text-xs">
          <span class="font-black text-gray-700">Status Request & Error AI</span>
          <div class="flex items-center gap-2.5 text-[10px] font-black">
            <span class="text-[#58cc02]">Sukses: {mergedAiMetrics.success_requests}</span>
            <span class="text-rose-500">503: {mergedAiMetrics.error_503_count}</span>
            <span class="text-amber-600">Lainnya: {mergedAiMetrics.error_other_count}</span>
          </div>
        </div>
        {#if tokenChartPoints.length === 0}
          <p class="text-xs font-bold text-gray-400 py-6 text-center">Belum ada data status request AI.</p>
        {:else}
          <div class="h-24 flex items-end gap-1.5 pt-2 px-1 border-b border-gray-200">
            {#each tokenChartPoints as pt}
              <div
                class="flex-1 rounded-t-md transition-all {pt.success ? 'bg-[#58cc02]' : pt.status === 503 ? 'bg-rose-400' : 'bg-amber-400'}"
                style="height: {pt.success ? Math.max(24, Math.min(100, Math.round(((pt.inTok + pt.outTok) / 4000) * 100))) : 45}%;"
                title={pt.success ? `Sukses (${pt.inTok} in / ${pt.outTok} out)` : `Error HTTP ${pt.status}`}
              ></div>
            {/each}
          </div>
        {/if}
      </div>
    </div>
  </div>

  <!-- User & Role Management -->
  <div class="duo-card p-5 bg-white space-y-4">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h2 class="text-base font-black text-gray-800">Manajemen Pengguna & Role</h2>
        <p class="text-xs font-bold text-gray-400">
          Atur hak akses role <span class="text-purple-600">ADMIN</span> atau <span class="text-gray-600">USER</span>.
        </p>
      </div>

      <div class="flex flex-wrap items-center gap-2">
        <div class="flex items-center gap-1 bg-gray-100 p-1 rounded-xl">
          {#each [
            { id: 'all', label: 'Semua' },
            { id: 'admin', label: 'Admin' },
            { id: 'user', label: 'User' }
          ] as tab}
            <button
              type="button"
              onclick={() => (roleFilter = tab.id as 'all' | UserRole)}
              class="px-2.5 py-1 rounded-lg text-[11px] font-black cursor-pointer transition-colors {roleFilter === tab.id
                ? 'bg-white text-[#1899d6] shadow-2xs'
                : 'text-gray-500 hover:text-gray-700'}"
            >
              {tab.label}
            </button>
          {/each}
        </div>

        <input
          bind:value={searchUser}
          type="text"
          placeholder="Cari nama / email / GitHub..."
          class="px-3 py-1.5 rounded-xl border-2 border-gray-200 text-xs font-bold text-gray-700 focus:border-[#1cb0f6] focus:outline-none"
        />
      </div>
    </div>

    {#if userActionMessage}
      <div class="mb-3 px-3 py-2 rounded-xl bg-sky-50 border border-sky-200 text-xs font-bold text-sky-800 flex items-center justify-between gap-2">
        <span>{userActionMessage}</span>
        <button
          type="button"
          onclick={() => (userActionMessage = '')}
          class="text-sky-600 hover:text-sky-900 font-black cursor-pointer"
        >
          Tutup
        </button>
      </div>
    {/if}

    <div class="overflow-x-auto">
      <table class="w-full text-left border-collapse">
        <thead>
          <tr class="border-b-2 border-gray-100 text-[11px] font-black uppercase tracking-wider text-gray-400">
            <th class="py-2.5 pr-3">Pengguna</th>
            <th class="py-2.5 px-3">Provider</th>
            <th class="py-2.5 px-3">Role</th>
            <th class="py-2.5 px-3">XP / Streak</th>
            <th class="py-2.5 px-3">Status</th>
            <th class="py-2.5 pl-3 text-right">Aksi</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-gray-100 text-xs font-bold text-gray-700">
          {#if isLoadingUsers && filteredUsers.length === 0}
            <tr>
              <td colspan="6" class="py-6 text-center text-xs font-bold text-gray-400">
                Memuat data pengguna asli dari server & cloud...
              </td>
            </tr>
          {:else if filteredUsers.length === 0}
            <tr>
              <td colspan="6" class="py-6 text-center text-xs font-bold text-gray-400">
                Belum ada data pengguna yang cocok dengan filter.
              </td>
            </tr>
          {:else}
            {#each filteredUsers as user (user.id)}
            <tr class="hover:bg-gray-50/70">
              <td class="py-3 pr-3">
                <div class="font-black text-gray-800">{user.name}</div>
                <div class="text-[11px] text-gray-400">
                  {user.email || (user.githubLogin ? `@${user.githubLogin}` : user.id)}
                </div>
              </td>
              <td class="py-3 px-3 uppercase text-[10px] font-black text-gray-500">
                {user.provider}
              </td>
              <td class="py-3 px-3">
                <span
                  class="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase {user.role === 'admin'
                    ? 'bg-purple-100 text-purple-700'
                    : 'bg-sky-100 text-[#1899d6]'}"
                >
                  {user.role}
                </span>
              </td>
              <td class="py-3 px-3 text-gray-600">
                {user.xp} XP • {user.streak} hari
              </td>
              <td class="py-3 px-3">
                <span
                  class="px-2 py-0.5 rounded-full text-[10px] font-black {user.active
                    ? 'bg-emerald-100 text-emerald-700'
                    : 'bg-rose-100 text-rose-600'}"
                >
                  {user.active ? 'Aktif' : 'Nonaktif'}
                </span>
              </td>
              <td class="py-3 pl-3 text-right">
                <div class="inline-flex items-center gap-1.5">
                  <button
                    type="button"
                    onclick={() => toggleUserRole(user.id)}
                    class="px-2.5 py-1 rounded-lg border-2 border-gray-200 hover:border-[#1cb0f6] hover:text-[#1899d6] text-[11px] font-black cursor-pointer transition-colors"
                  >
                    {user.role === 'admin' ? 'Set User' : 'Set Admin'}
                  </button>
                  <button
                    type="button"
                    onclick={() => toggleUserActive(user.id)}
                    class="px-2.5 py-1 rounded-lg border-2 border-gray-200 hover:border-rose-300 hover:text-rose-600 text-[11px] font-black cursor-pointer transition-colors"
                  >
                    {user.active ? 'Nonaktifkan' : 'Aktifkan'}
                  </button>
                  {#if pendingDeleteUserId === user.id}
                    <button
                      type="button"
                      disabled={deletingUserId === user.id}
                      onclick={() => confirmDeleteUser(user.id)}
                      class="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-black cursor-pointer transition-colors disabled:opacity-50"
                    >
                      {deletingUserId === user.id ? 'Menghapus...' : 'Yakin Hapus?'}
                    </button>
                    <button
                      type="button"
                      disabled={deletingUserId === user.id}
                      onclick={() => (pendingDeleteUserId = null)}
                      class="px-2 py-1 rounded-lg border-2 border-gray-200 hover:border-gray-300 text-gray-600 text-[11px] font-black cursor-pointer transition-colors"
                    >
                      Batal
                    </button>
                  {:else}
                    <button
                      type="button"
                      disabled={isSelfUser(user)}
                      title={isSelfUser(user) ? 'Tidak dapat menghapus akun yang sedang login' : 'Hapus akun pengguna secara permanen'}
                      onclick={() => (pendingDeleteUserId = user.id)}
                      class="px-2.5 py-1 rounded-lg border-2 text-[11px] font-black transition-colors {isSelfUser(user)
                        ? 'border-gray-100 text-gray-300 cursor-not-allowed'
                        : 'border-rose-200 text-rose-600 hover:bg-rose-50 hover:border-rose-400 cursor-pointer'}"
                    >
                      Hapus
                    </button>
                  {/if}
                </div>
              </td>
            </tr>
          {/each}
          {/if}
        </tbody>
      </table>
    </div>
  </div>

  <!-- Bank Soal & Kurikulum Belajar -->
  <AdminQuestionManager
    {currentUserEmail}
    {currentGithubLogin}
    {onQuestionsChanged}
    onAudit={recordAudit}
  />

  <!-- Setting Reward Acak & Katalog Achievement -->
  <AdminRewardsAwardsManager
    {users}
    {currentUserEmail}
    {currentGithubLogin}
    {onAwardsChanged}
    onAudit={recordAudit}
  />

  <!-- Server Status & Audit Log -->
  <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
    <div class="duo-card p-5 bg-white space-y-3">
      <h2 class="text-base font-black text-gray-800">Status Layanan Backend</h2>
      <div class="space-y-2 text-xs font-bold">
        <div class="flex items-center justify-between py-1.5 border-b border-gray-100">
          <span class="text-gray-500">Model Gemini AI</span>
          <span class="text-gray-800 font-black">{overview?.gemini_model ?? '-'}</span>
        </div>
        <div class="flex items-center justify-between py-1.5 border-b border-gray-100">
          <span class="text-gray-500">GitHub OAuth Backend</span>
          <span class={overview?.github_oauth_configured ? 'text-emerald-600 font-black' : 'text-amber-600 font-black'}>
            {overview ? (overview.github_oauth_configured ? 'Terkonfigurasi' : 'Pakai Firebase Token') : '-'}
          </span>
        </div>
        <div class="flex items-center justify-between py-1.5 border-b border-gray-100">
          <span class="text-gray-500">Database MySQL</span>
          <span class={overview?.mysql_connected ? 'text-emerald-600 font-black' : 'text-amber-600 font-black'}>
            {overview ? (overview.mysql_connected ? 'Terhubung' : 'Mode In-Memory') : '-'}
          </span>
        </div>
        <div class="flex items-center justify-between py-1.5 border-b border-gray-100">
          <span class="text-gray-500">Uptime Server</span>
          <span class="text-gray-800 font-black">{overview?.server_uptime ?? '-'}</span>
        </div>
        <div class="pt-1">
          <span class="text-[11px] font-black uppercase text-gray-400">Daftar Email & GitHub Admin Server</span>
          <div class="mt-1.5 flex flex-wrap gap-1.5">
            {#each overview?.admin_emails ?? [] as em}
              <span class="px-2 py-0.5 rounded-lg bg-purple-50 text-purple-700 text-[11px] font-black">{em}</span>
            {/each}
            {#each overview?.admin_github_logins ?? [] as gh}
              <span class="px-2 py-0.5 rounded-lg bg-gray-100 text-gray-700 text-[11px] font-black">@{gh}</span>
            {/each}
          </div>
        </div>
      </div>
    </div>

    <div class="duo-card p-5 bg-white space-y-3">
      <h2 class="text-base font-black text-gray-800">Log Aktivitas Admin</h2>
      <div class="space-y-2 max-h-56 overflow-y-auto pr-1">
        {#each auditLogs as log (log.id)}
          <div class="p-2.5 rounded-xl bg-gray-50 border border-gray-200 space-y-0.5">
            <div class="flex items-center justify-between gap-2">
              <span class="text-xs font-black text-gray-800">{log.action}</span>
              <span class="text-[10px] font-bold text-gray-400">{formatTime(log.timestamp)}</span>
            </div>
            <p class="text-[11px] font-bold text-gray-600">{log.detail}</p>
            <p class="text-[10px] font-bold text-[#1899d6]">Oleh: {log.actor}</p>
          </div>
        {/each}
      </div>
    </div>
  </div>
</div>
