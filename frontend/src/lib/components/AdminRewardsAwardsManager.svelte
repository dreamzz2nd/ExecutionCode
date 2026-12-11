<script lang="ts">
  import { onMount } from 'svelte';
  import type { AdminUserEntry } from '../admin';
  import {
    deleteAdminRewardItem,
    fetchAdminRewardPool,
    grantRandomRewardToUsers,
    saveAdminRewardItem,
    type AdminRewardItem,
    type RewardType
  } from '../adminRewards';
  import {
    deleteAdminAwardOnServer,
    loadAdminAwardCatalog,
    syncAdminAwardsFromServer,
    upsertAdminAwardOnServer,
    type AdminAwardDefinition,
    type AwardCategory,
    type AwardMetric
  } from '../awards';
  import type { FlatIconName } from './FlatIcon.svelte';

  interface Props {
    users: AdminUserEntry[];
    currentUserEmail: string;
    currentGithubLogin: string;
    onAwardsChanged?: () => void;
    onAudit?: (action: string, detail: string) => void;
  }

  let {
    users,
    currentUserEmail,
    currentGithubLogin,
    onAwardsChanged,
    onAudit
  }: Props = $props();

  // ================= RANDOM REWARD POOL STATE =================
  let rewardPool = $state<AdminRewardItem[]>([]);
  let isSavingReward = $state(false);
  let isGrantingReward = $state(false);
  let rewardFeedback = $state('');
  let grantFeedback = $state('');

  let rewardEditingId = $state<string | null>(null);
  let rewardTitle = $state('');
  let rewardDesc = $state('');
  let rewardType = $state<RewardType>('xp');
  let rewardAmount = $state(50);
  let rewardWeight = $state(1);
  let grantTargetUserId = $state('all');

  // ================= ACHIEVEMENTS STATE =================
  let awards = $state<AdminAwardDefinition[]>(loadAdminAwardCatalog());
  let isSavingAward = $state(false);
  let awardFeedback = $state('');

  let awardEditingId = $state<string | null>(null);
  let awardTitle = $state('');
  let awardSummary = $state('');
  let awardCategory = $state<AwardCategory>('Pembelajaran');
  let awardMetric = $state<AwardMetric>('completedLessons');
  let awardTarget = $state(3);
  let awardIcon = $state<FlatIconName>('crown');
  let awardStepsText = $state('');

  const REWARD_TYPE_LABELS: Record<RewardType, string> = {
    xp: 'Diamond / EXP',
    energy: 'Batre Energi',
    hearts: 'Nyawa',
    streak: 'Streak Hari'
  };

  const ICON_CHOICES: FlatIconName[] = [
    'crown',
    'diamond',
    'flame',
    'bolt',
    'book',
    'target',
    'terminal',
    'git'
  ];

  function resetRewardForm() {
    rewardEditingId = null;
    rewardTitle = '';
    rewardDesc = '';
    rewardType = 'xp';
    rewardAmount = 50;
    rewardWeight = 1;
  }

  function startEditReward(item: AdminRewardItem) {
    rewardEditingId = item.id;
    rewardTitle = item.title;
    rewardDesc = item.description || '';
    rewardType = item.reward_type;
    rewardAmount = item.amount;
    rewardWeight = item.weight || 1;
    rewardFeedback = '';
  }

  async function handleSaveReward(e: Event) {
    e.preventDefault();
    rewardFeedback = '';
    if (!rewardTitle.trim() || rewardAmount <= 0) {
      rewardFeedback = 'Nama reward dan jumlah (> 0) wajib diisi.';
      return;
    }
    isSavingReward = true;
    try {
      const saved = await saveAdminRewardItem({
        item: {
          id: rewardEditingId || '',
          title: rewardTitle.trim(),
          description: rewardDesc.trim(),
          reward_type: rewardType,
          amount: Math.max(1, Math.round(rewardAmount)),
          weight: Math.max(1, Math.round(rewardWeight)),
          is_active: true,
          updated_at: Date.now()
        },
        adminEmail: currentUserEmail,
        adminGithubLogin: currentGithubLogin
      });
      rewardPool = [saved, ...rewardPool.filter((r) => r.id !== saved.id)];
      onAudit?.(
        rewardEditingId ? 'Edit Reward Acak' : 'Tambah Reward Acak',
        `${saved.title} (+${saved.amount} ${REWARD_TYPE_LABELS[saved.reward_type]}, bobot ${saved.weight})`
      );
      rewardFeedback = 'Reward berhasil disimpan ke pool!';
      resetRewardForm();
    } catch (err: any) {
      rewardFeedback = err?.message || 'Gagal menyimpan reward.';
    } finally {
      isSavingReward = false;
    }
  }

  async function handleDeleteReward(item: AdminRewardItem) {
    await deleteAdminRewardItem({
      rewardId: item.id,
      adminEmail: currentUserEmail,
      adminGithubLogin: currentGithubLogin
    });
    rewardPool = rewardPool.filter((r) => r.id !== item.id);
    if (rewardEditingId === item.id) resetRewardForm();
    onAudit?.('Hapus Reward Acak', item.title);
  }

  async function handleGrantRandom() {
    grantFeedback = '';
    isGrantingReward = true;
    try {
      const res = await grantRandomRewardToUsers({
        targetUserId: grantTargetUserId,
        adminEmail: currentUserEmail,
        adminGithubLogin: currentGithubLogin
      });
      grantFeedback = res.message;
      const sample = res.granted[0];
      onAudit?.(
        'Kirim Reward Acak ke User',
        sample
          ? `${res.granted.length} user menerima reward acak (contoh: "${sample.title}" +${sample.amount} ${sample.reward_type})`
          : res.message
      );
    } catch (err: any) {
      grantFeedback = err?.message || 'Gagal mengirim reward acak.';
    } finally {
      isGrantingReward = false;
    }
  }

  function resetAwardForm() {
    awardEditingId = null;
    awardTitle = '';
    awardSummary = '';
    awardCategory = 'Pembelajaran';
    awardMetric = 'completedLessons';
    awardTarget = 3;
    awardIcon = 'crown';
    awardStepsText = '';
  }

  function startEditAward(a: AdminAwardDefinition) {
    awardEditingId = a.id;
    awardTitle = a.title;
    awardSummary = a.summary;
    awardCategory = a.category;
    awardMetric = a.metric;
    awardTarget = a.target;
    awardIcon = a.icon;
    awardStepsText = (a.steps || []).join('\n');
    awardFeedback = '';
  }

  async function handleSaveAward(e: Event) {
    e.preventDefault();
    awardFeedback = '';
    if (!awardTitle.trim() || !awardSummary.trim()) {
      awardFeedback = 'Judul dan deskripsi achievement wajib diisi.';
      return;
    }
    isSavingAward = true;
    try {
      const steps = awardStepsText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);
      const award: AdminAwardDefinition = {
        id: awardEditingId || `awd-${Date.now()}`,
        title: awardTitle.trim(),
        summary: awardSummary.trim(),
        steps: steps.length > 0 ? steps : [awardSummary.trim()],
        icon: awardIcon,
        category: awardCategory,
        metric: awardMetric,
        target: Math.max(1, Math.round(awardTarget)),
        createdBy: currentUserEmail || currentGithubLogin || 'Admin ExCode',
        isActive: true
      };
      awards = await upsertAdminAwardOnServer({
        award,
        adminEmail: currentUserEmail,
        adminGithubLogin: currentGithubLogin
      });
      onAwardsChanged?.();
      onAudit?.(
        awardEditingId ? 'Edit Achievement' : 'Tambah Achievement',
        `${award.title} (${award.metric} >= ${award.target})`
      );
      awardFeedback = awardEditingId ? 'Achievement diperbarui!' : 'Achievement baru berhasil ditambahkan!';
      resetAwardForm();
    } catch (err: any) {
      awardFeedback = err?.message || 'Gagal menyimpan achievement.';
    } finally {
      isSavingAward = false;
    }
  }

  async function handleDeleteAward(a: AdminAwardDefinition) {
    awards = await deleteAdminAwardOnServer({
      awardId: a.id,
      adminEmail: currentUserEmail,
      adminGithubLogin: currentGithubLogin
    });
    if (awardEditingId === a.id) resetAwardForm();
    onAwardsChanged?.();
    onAudit?.('Hapus Achievement', a.title);
  }

  onMount(async () => {
    const [pool, syncedAwards] = await Promise.all([
      fetchAdminRewardPool(currentUserEmail, currentGithubLogin).catch(() => []),
      syncAdminAwardsFromServer().catch(() => loadAdminAwardCatalog())
    ]);
    rewardPool = pool;
    awards = syncedAwards;
    onAwardsChanged?.();
  });
</script>

<div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
  <!-- 1. Setting Reward Acak untuk User -->
  <div class="duo-card p-5 bg-white space-y-4">
    <div>
      <h2 class="text-base font-black text-gray-800">Setting Reward Acak (Untuk User)</h2>
      <p class="text-xs font-bold text-gray-400">
        Buat daftar hadiah yang bisa diacak dan langsung dikirimkan ke user.
      </p>
    </div>

    <!-- Form Tambah Reward ke Pool -->
    <form onsubmit={handleSaveReward} class="p-3.5 rounded-2xl border-2 border-gray-100 bg-gray-50/70 space-y-3">
      <div class="flex items-center justify-between">
        <p class="text-[11px] font-black uppercase tracking-wider text-[#1899d6]">
          {rewardEditingId ? 'Edit Item Reward' : '+ Buat Item Reward'}
        </p>
        {#if rewardEditingId}
          <button type="button" onclick={resetRewardForm} class="text-[11px] font-black text-rose-500 cursor-pointer">
            Batal
          </button>
        {/if}
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <input
          bind:value={rewardTitle}
          type="text"
          placeholder="Nama hadiah (mis. Bonus Diamond)"
          class="px-3 py-2 rounded-xl border-2 border-gray-200 bg-white text-xs font-bold text-gray-700"
        />
        <select
          bind:value={rewardType}
          class="px-3 py-2 rounded-xl border-2 border-gray-200 bg-white text-xs font-bold text-gray-700"
        >
          <option value="xp">Diamond / EXP</option>
          <option value="energy">Batre Energi</option>
          <option value="hearts">Nyawa</option>
          <option value="streak">Streak Hari</option>
        </select>
      </div>

      <div class="grid grid-cols-2 gap-2.5">
        <div>
          <label class="block text-[10px] font-black text-gray-400 mb-0.5" for="rwd-amt">Jumlah</label>
          <input
            id="rwd-amt"
            bind:value={rewardAmount}
            type="number"
            min={1}
            class="w-full px-3 py-1.5 rounded-xl border-2 border-gray-200 bg-white text-xs font-bold text-gray-700"
          />
        </div>
        <div>
          <label class="block text-[10px] font-black text-gray-400 mb-0.5" for="rwd-w">Bobot Peluang</label>
          <input
            id="rwd-w"
            bind:value={rewardWeight}
            type="number"
            min={1}
            class="w-full px-3 py-1.5 rounded-xl border-2 border-gray-200 bg-white text-xs font-bold text-gray-700"
          />
        </div>
      </div>

      <input
        bind:value={rewardDesc}
        type="text"
        placeholder="Pesan singkat untuk user (opsional)..."
        class="w-full px-3 py-1.5 rounded-xl border-2 border-gray-200 bg-white text-xs font-bold text-gray-700"
      />

      {#if rewardFeedback}
        <p class="text-[11px] font-black {rewardFeedback.includes('berhasil') ? 'text-[#58a700]' : 'text-rose-500'}">
          {rewardFeedback}
        </p>
      {/if}

      <button type="submit" disabled={isSavingReward} class="duo-btn duo-blue w-full py-2 text-xs">
        {isSavingReward ? 'Menyimpan...' : rewardEditingId ? 'Simpan Perubahan Reward' : '+ Tambah ke Pool Reward'}
      </button>
    </form>

    <!-- Daftar Reward Pool -->
    <div class="space-y-1.5 max-h-40 overflow-y-auto pr-1">
      {#if rewardPool.length === 0}
        <p class="text-xs font-bold text-gray-400 py-2">
          Pool reward masih kosong. Tambahkan minimal 1 reward di atas.
        </p>
      {:else}
        {#each rewardPool as item (item.id)}
          <div class="p-2.5 rounded-xl border border-gray-200 flex items-center justify-between gap-2 bg-white">
            <div class="min-w-0">
              <p class="text-xs font-black text-gray-800 truncate">{item.title}</p>
              <p class="text-[10px] font-bold text-gray-500">
                +{item.amount} {REWARD_TYPE_LABELS[item.reward_type]} • Bobot {item.weight}
              </p>
            </div>
            <div class="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onclick={() => startEditReward(item)}
                class="px-2 py-1 rounded-lg border border-gray-200 text-[10px] font-black text-gray-600 cursor-pointer"
              >
                Edit
              </button>
              <button
                type="button"
                onclick={() => void handleDeleteReward(item)}
                class="px-2 py-1 rounded-lg border border-rose-200 text-[10px] font-black text-rose-600 cursor-pointer"
              >
                Hapus
              </button>
            </div>
          </div>
        {/each}
      {/if}
    </div>

    <!-- Kirim Reward Acak -->
    <div class="p-3.5 rounded-2xl border-2 border-amber-200 bg-amber-50/60 space-y-2.5">
      <p class="text-xs font-black text-amber-800">Acak & Kirim Reward ke User</p>
      <div class="flex flex-col sm:flex-row gap-2">
        <select
          bind:value={grantTargetUserId}
          class="flex-1 px-3 py-2 rounded-xl border-2 border-amber-200 bg-white text-xs font-bold text-gray-700"
        >
          <option value="all">Semua User Terdaftar ({users.length})</option>
          {#each users as u (u.id)}
            <option value={u.id}>{u.name} ({u.email || u.githubLogin || u.id})</option>
          {/each}
        </select>
        <button
          type="button"
          onclick={() => void handleGrantRandom()}
          disabled={isGrantingReward || rewardPool.length === 0}
          class="duo-btn duo-green px-4 py-2 text-xs shrink-0 disabled:opacity-50"
        >
          {isGrantingReward ? 'Mengirim...' : 'Acak & Kirim!'}
        </button>
      </div>
      {#if grantFeedback}
        <p class="text-[11px] font-black {grantFeedback.includes('Berhasil') ? 'text-[#58a700]' : 'text-rose-600'}">
          {grantFeedback}
        </p>
      {/if}
    </div>
  </div>

  <!-- 2. Tambah & Kelola Daftar Achievement -->
  <div class="duo-card p-5 bg-white space-y-4">
    <div>
      <h2 class="text-base font-black text-gray-800">Tambah & Kelola Achievement</h2>
      <p class="text-xs font-bold text-gray-400">
        Achievement baru otomatis muncul di halaman Penghargaan semua user.
      </p>
    </div>

    <form onsubmit={handleSaveAward} class="p-3.5 rounded-2xl border-2 border-gray-100 bg-gray-50/70 space-y-2.5">
      <div class="flex items-center justify-between">
        <p class="text-[11px] font-black uppercase tracking-wider text-purple-600">
          {awardEditingId ? 'Edit Achievement' : '+ Tambah Achievement Baru'}
        </p>
        {#if awardEditingId}
          <button type="button" onclick={resetAwardForm} class="text-[11px] font-black text-rose-500 cursor-pointer">
            Batal
          </button>
        {/if}
      </div>

      <input
        bind:value={awardTitle}
        type="text"
        placeholder="Judul Achievement (mis. Pejuang Bug)"
        class="w-full px-3 py-2 rounded-xl border-2 border-gray-200 bg-white text-xs font-bold text-gray-700"
      />

      <input
        bind:value={awardSummary}
        type="text"
        placeholder="Deskripsi singkat target achievement..."
        class="w-full px-3 py-1.5 rounded-xl border-2 border-gray-200 bg-white text-xs font-bold text-gray-700"
      />

      <div class="grid grid-cols-2 gap-2.5">
        <select
          bind:value={awardCategory}
          class="px-3 py-1.5 rounded-xl border-2 border-gray-200 bg-white text-xs font-bold text-gray-700"
        >
          <option value="Pembelajaran">Pembelajaran</option>
          <option value="Konsistensi">Konsistensi</option>
          <option value="Bedah Kode">Bedah Kode</option>
          <option value="Komunitas">Komunitas</option>
        </select>

        <select
          bind:value={awardIcon}
          class="px-3 py-1.5 rounded-xl border-2 border-gray-200 bg-white text-xs font-bold text-gray-700"
        >
          {#each ICON_CHOICES as ic}
            <option value={ic}>Ikon: {ic}</option>
          {/each}
        </select>
      </div>

      <div class="grid grid-cols-2 gap-2.5">
        <select
          bind:value={awardMetric}
          class="px-3 py-1.5 rounded-xl border-2 border-gray-200 bg-white text-xs font-bold text-gray-700"
        >
          <option value="completedLessons">Pelajaran Selesai</option>
          <option value="correctQuizzes">Jawaban Kuis Benar</option>
          <option value="streak">Streak Hari</option>
          <option value="xp">Total Diamond / EXP</option>
          <option value="codeStepsToday">Langkah Bedah Kode</option>
          <option value="hasGithub">Terhubung GitHub</option>
        </select>

        <input
          bind:value={awardTarget}
          type="number"
          min={1}
          placeholder="Target angka"
          class="px-3 py-1.5 rounded-xl border-2 border-gray-200 bg-white text-xs font-bold text-gray-700"
        />
      </div>

      <textarea
        bind:value={awardStepsText}
        rows={2}
        placeholder="Langkah mendapatkan (1 baris = 1 langkah, opsional)..."
        class="w-full px-3 py-1.5 rounded-xl border-2 border-gray-200 bg-white text-xs font-bold text-gray-700"
      ></textarea>

      {#if awardFeedback}
        <p class="text-[11px] font-black {awardFeedback.includes('berhasil') || awardFeedback.includes('diperbarui') ? 'text-[#58a700]' : 'text-rose-500'}">
          {awardFeedback}
        </p>
      {/if}

      <button type="submit" disabled={isSavingAward} class="duo-btn duo-green w-full py-2 text-xs">
        {isSavingAward ? 'Menyimpan...' : awardEditingId ? 'Simpan Perubahan Achievement' : '+ Tambah ke Daftar Achievement'}
      </button>
    </form>

    <!-- Daftar Achievement -->
    <div class="space-y-1.5 max-h-56 overflow-y-auto pr-1">
      {#each awards as a (a.id)}
        <div class="p-2.5 rounded-xl border border-gray-200 flex items-center justify-between gap-2 bg-white">
          <div class="min-w-0">
            <div class="flex items-center gap-1.5">
              <p class="text-xs font-black text-gray-800 truncate">{a.title}</p>
              <span class="px-1.5 py-0.5 rounded bg-purple-100 text-purple-700 text-[9px] font-black">
                {a.category}
              </span>
            </div>
            <p class="text-[10px] font-bold text-gray-400 truncate">
              {a.metric} ≥ {a.target} • {a.summary}
            </p>
          </div>
          <div class="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onclick={() => startEditAward(a)}
              class="px-2 py-1 rounded-lg border border-gray-200 text-[10px] font-black text-gray-600 cursor-pointer"
            >
              Edit
            </button>
            <button
              type="button"
              onclick={() => void handleDeleteAward(a)}
              class="px-2 py-1 rounded-lg border border-rose-200 text-[10px] font-black text-rose-600 cursor-pointer"
            >
              Hapus
            </button>
          </div>
        </div>
      {/each}
    </div>
  </div>
</div>
