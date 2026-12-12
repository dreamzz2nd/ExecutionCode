import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getFirestore,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  where
} from 'firebase/firestore';
import {
  getAuth,
  GoogleAuthProvider,
  GithubAuthProvider,
  signInWithPopup,
  linkWithPopup,
  signOut,
  onAuthStateChanged,
  type User,
} from 'firebase/auth';
import { saveGithubTokenSession, logoutGithub, type GithubUser } from './github';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'AIzaSyB5Liv6TAwW0tu0hDSLYRR8wOYv-xFISnE',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'excode-login.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'excode-login',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'excode-login.firebasestorage.app',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '537164824099',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:537164824099:web:e46a489f74646fe2c03b96',
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || 'G-79EYY419JR',
};

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);
const db = getFirestore(app);

const githubConnectorApp =
  getApps().some((a) => a.name === 'github-connector')
    ? getApp('github-connector')
    : initializeApp(firebaseConfig, 'github-connector');
const githubConnectorAuth = getAuth(githubConnectorApp);

export interface AppAuthUser {
  uid: string;
  displayName: string;
  email: string;
  photoURL: string;
  provider: 'google' | 'github' | 'firebase';
}

export function mapFirebaseUser(user: User): AppAuthUser {
  const providerId = user.providerData?.[0]?.providerId || '';
  let provider: AppAuthUser['provider'] = 'firebase';
  if (providerId.includes('google')) provider = 'google';
  else if (providerId.includes('github')) provider = 'github';

  return {
    uid: user.uid,
    displayName: user.displayName || user.email?.split('@')[0] || 'Pengguna ExCode',
    email: user.email || '',
    photoURL: user.photoURL || '',
    provider,
  };
}

export function subscribeAuthState(callback: (user: AppAuthUser | null) => void): () => void {
  return onAuthStateChanged(auth, (user) => {
    callback(user ? mapFirebaseUser(user) : null);
  });
}

export async function loginWithGoogle(): Promise<AppAuthUser> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const result = await signInWithPopup(auth, provider);
  return mapFirebaseUser(result.user);
}

export async function loginWithGithubFirebase(): Promise<{
  appUser: AppAuthUser;
  githubUser: GithubUser | null;
}> {
  const provider = new GithubAuthProvider();
  provider.addScope('repo');
  provider.addScope('read:user');

  let result;
  let primaryUser = auth.currentUser;
  if (primaryUser) {
    try {
      result = await linkWithPopup(primaryUser, provider);
      primaryUser = result.user;
    } catch (err: any) {
      if (
        err?.code === 'auth/credential-already-in-use' ||
        err?.code === 'auth/provider-already-linked' ||
        err?.code === 'auth/email-already-in-use'
      ) {
        // Pakai instance sekunder agar sesi login Google utama tidak tertimpa
        result = await signInWithPopup(githubConnectorAuth, provider);
      } else {
        throw err;
      }
    }
  } else {
    result = await signInWithPopup(auth, provider);
    primaryUser = result.user;
  }

  const credential = GithubAuthProvider.credentialFromResult(result);
  let githubUser: GithubUser | null = null;
  if (credential?.accessToken) {
    githubUser = await saveGithubTokenSession(credential.accessToken);
  }
  await signOut(githubConnectorAuth).catch(() => {});

  return {
    appUser: mapFirebaseUser(primaryUser || result.user),
    githubUser,
  };
}

export async function logoutAllAuth(): Promise<void> {
  await Promise.allSettled([signOut(auth), logoutGithub()]);
}

export function formatFirebaseAuthError(err: any): string {
  const code = err?.code || '';
  switch (code) {
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'Popup login ditutup sebelum selesai.';
    case 'auth/popup-blocked':
      return 'Popup login diblokir browser. Izinkan popup untuk localhost/situs ini lalu coba lagi.';
    case 'auth/operation-not-allowed':
      return 'Provider login ini belum diaktifkan di Firebase Console (Authentication → Sign-in method).';
    case 'auth/unauthorized-domain':
      return 'Domain ini belum didaftarkan di Firebase Console (Authentication → Settings → Authorized domains).';
    case 'auth/account-exists-with-different-credential':
      return 'Email ini sudah dipakai dengan metode login lain (mis. Google). Login dengan Google dulu lalu hubungkan GitHub.';
    default:
      return err?.message || 'Gagal melakukan login. Silakan coba lagi.';
  }
}

type AccountWorkspaceData = {
  projects: any[];
  aiAnalyses?: Record<string, any>;
  onboardingProfile?: any;
  learningProgress?: any;
  gamification?: Record<string, any>;
};

const accountWorkspaceCache = new Map<string, { ts: number; data: AccountWorkspaceData }>();
const inFlightWorkspaceLoads = new Map<string, Promise<AccountWorkspaceData | null>>();
const lastSavedWorkspaceDigest = new Map<string, string>();
const WORKSPACE_CACHE_TTL_MS = 15_000;

function normalizeWorkspaceData(data: any): AccountWorkspaceData | null {
  if (!data || typeof data !== 'object') return null;
  const hasProjects = Array.isArray(data?.projects);
  const hasOnboarding = data?.onboardingProfile && typeof data.onboardingProfile === 'object';
  const hasProgress = data?.learningProgress && typeof data.learningProgress === 'object';
  const hasGamification = data?.gamification && typeof data.gamification === 'object';
  if (!hasProjects && !hasOnboarding && !hasProgress && !hasGamification) return null;
  return {
    projects: hasProjects ? data.projects : [],
    aiAnalyses: data.aiAnalyses && typeof data.aiAnalyses === 'object' ? data.aiAnalyses : undefined,
    onboardingProfile: hasOnboarding ? data.onboardingProfile : undefined,
    learningProgress: hasProgress ? data.learningProgress : undefined,
    gamification: hasGamification ? data.gamification : undefined
  };
}

export async function loadAccountWorkspaceFromCloud(uid: string): Promise<AccountWorkspaceData | null> {
  if (!uid) return null;
  const cached = accountWorkspaceCache.get(uid);
  if (cached && Date.now() - cached.ts < WORKSPACE_CACHE_TTL_MS) {
    return cached.data;
  }
  const existingInFlight = inFlightWorkspaceLoads.get(uid);
  if (existingInFlight) {
    return existingInFlight;
  }

  const scope = `uid:${uid}`;
  const loadPromise = (async (): Promise<AccountWorkspaceData | null> => {
    const mysqlPromise = fetch(`/api/account/workspace?scope=${encodeURIComponent(scope)}`)
      .then(async (res) => {
        if (!res.ok) return null;
        const json = await res.json().catch(() => null);
        return json?.success ? normalizeWorkspaceData(json.data) : null;
      })
      .catch(() => null);

    // Fast path: langsung pakai hasil MySQL tanpa menunggu Firestore jika sudah ada datanya
    const mysqlData = await mysqlPromise;
    if (mysqlData) {
      accountWorkspaceCache.set(uid, { ts: Date.now(), data: mysqlData });
      return mysqlData;
    }

    // Fallback ke Firestore dengan timeout singkat (1.5 detik) jika MySQL belum punya data
    const cloudData = await Promise.race([
      (async () => {
        try {
          const ref = doc(db, 'excode_workspaces', uid);
          const snap = await getDoc(ref);
          return snap.exists() ? normalizeWorkspaceData(snap.data()) : null;
        } catch {
          return null;
        }
      })(),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 1500))
    ]);

    if (cloudData) {
      accountWorkspaceCache.set(uid, { ts: Date.now(), data: cloudData });
      return cloudData;
    }
    return null;
  })();

  inFlightWorkspaceLoads.set(uid, loadPromise);
  try {
    return await loadPromise;
  } finally {
    inFlightWorkspaceLoads.delete(uid);
  }
}

export async function saveAccountWorkspaceToCloud(
  uid: string,
  projects: any[],
  aiAnalyses: Record<string, any>,
  onboardingProfile?: any,
  learningProgress?: any,
  gamification?: Record<string, any>
): Promise<void> {
  if (!uid) return;
  try {
    const ref = doc(db, 'excode_workspaces', uid);
    // Batasi ukuran payload agar cepat dikirim & aman di bawah limit Nginx/Firestore
    const compactProjects = projects.slice(0, 25).map((p: any) => ({
      ...p,
      nodes: Array.isArray(p?.nodes)
        ? p.nodes.map((n: any) =>
            n?.type === 'file' && typeof n.content === 'string' && n.content.length > 35000
              ? { ...n, content: n.content.slice(0, 35000) }
              : n
          )
        : []
    }));
    const payload: Record<string, any> = {
      projects: compactProjects,
      aiAnalyses
    };
    if (onboardingProfile && typeof onboardingProfile === 'object') {
      payload.onboardingProfile = onboardingProfile;
    }
    if (learningProgress && typeof learningProgress === 'object') {
      payload.learningProgress = learningProgress;
    }
    if (gamification && typeof gamification === 'object') {
      payload.gamification = gamification;
    }

    const digest = JSON.stringify(payload);
    if (lastSavedWorkspaceDigest.get(uid) === digest) {
      return;
    }
    lastSavedWorkspaceDigest.set(uid, digest);

    const payloadWithTs = { ...payload, updatedAt: Date.now() };
    const normalized = normalizeWorkspaceData(payloadWithTs);
    if (normalized) {
      accountWorkspaceCache.set(uid, { ts: Date.now(), data: normalized });
    }

    const syncToMySQL = async () => {
      const res = await fetch('/api/account/workspace', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scope: `uid:${uid}`, payload: payloadWithTs })
      });
      if (res.status === 413) {
        const trimmedProjects = compactProjects.slice(0, 10).map((p: any) => ({
          ...p,
          nodes: Array.isArray(p.nodes)
            ? p.nodes.map((n: any) =>
                n?.type === 'file' && typeof n.content === 'string' && n.content.length > 15000
                  ? { ...n, content: n.content.slice(0, 15000) }
                  : n
              )
            : []
        }));
        await fetch('/api/account/workspace', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            scope: `uid:${uid}`,
            payload: { ...payloadWithTs, projects: trimmedProjects }
          })
        });
      }
    };

    await Promise.allSettled([
      syncToMySQL(),
      setDoc(ref, payloadWithTs, { merge: true })
    ]);
  } catch {
    // Abaikan diam-diam jika Firestore belum diaktifkan atau offline
  }
}

export interface CloudUserRecord {
  id: string;
  username: string;
  displayName: string;
  email?: string;
  avatarUrl?: string;
  provider?: 'google' | 'github';
  githubLogin?: string;
  selectedLanguages?: string[];
  role?: 'admin' | 'user';
  active?: boolean;
  status: 'online' | 'offline';
  lastActiveAt: number;
  bio: string;
  badges: string[];
  profileTheme?: {
    presetId: string;
    primaryColor: string;
    accentColor: string;
  };
  stats: {
    xp: number;
    weeklyXp?: number;
    weeklyXpWeekKey?: string;
    streak: number;
    energy: number;
    hearts: number;
    completedLessons: number;
    correctQuizzes: number;
    accuracyPercent: number;
    favoriteLanguage: string;
    rankTitle: string;
  };
}

export interface CloudFriendshipRecord {
  id: string;
  fromUserId: string;
  toUserId: string;
  participants: string[];
  status: 'pending' | 'accepted';
  fromProfile?: CloudUserRecord;
  toProfile?: CloudUserRecord;
  createdAt: number;
  updatedAt: number;
}

export interface CloudChatMessage {
  id: string;
  senderId: string;
  receiverId: string;
  text: string;
  createdAt: number;
  read: boolean;
}

export function makeFriendshipPairId(userA: string, userB: string): string {
  return userA < userB ? `${userA}__${userB}` : `${userB}__${userA}`;
}

export async function upsertCloudUserProfile(profile: CloudUserRecord): Promise<boolean> {
  if (!profile.id) return false;
  try {
    const ref = doc(db, 'excode_users', profile.id);
    await setDoc(ref, profile, { merge: true });
    return true;
  } catch {
    return false;
  }
}

export async function markCloudUserOffline(userId: string): Promise<void> {
  if (!userId) return;
  try {
    const ref = doc(db, 'excode_users', userId);
    await setDoc(ref, { status: 'offline', lastActiveAt: Date.now() }, { merge: true });
  } catch {
    // ignore offline/rule errors
  }
}

export async function deleteCloudUserAccount(userId: string): Promise<boolean> {
  if (!userId) return false;
  try {
    const rawUid = userId.replace(/^uid:/, '');
    await Promise.allSettled([
      deleteDoc(doc(db, 'excode_users', userId)),
      ...(rawUid !== userId ? [deleteDoc(doc(db, 'excode_users', rawUid))] : []),
      deleteDoc(doc(db, 'excode_workspaces', rawUid))
    ]);
    cloudUsersCache = null;
    return true;
  } catch {
    return false;
  }
}

let cloudUsersCache: { ts: number; users: CloudUserRecord[] } | null = null;
let inFlightCloudUsersPromise: Promise<CloudUserRecord[] | null> | null = null;
const CLOUD_USERS_CACHE_TTL_MS = 60_000;

export async function listAllCloudUsers(forceRefresh = false): Promise<CloudUserRecord[] | null> {
  const now = Date.now();
  if (!forceRefresh && cloudUsersCache && now - cloudUsersCache.ts < CLOUD_USERS_CACHE_TTL_MS) {
    return cloudUsersCache.users;
  }
  if (inFlightCloudUsersPromise && !forceRefresh) {
    return inFlightCloudUsersPromise;
  }

  inFlightCloudUsersPromise = (async () => {
    try {
      const q = query(collection(db, 'excode_users'), limit(60));
      const snap = await getDocs(q);
      const out: CloudUserRecord[] = [];
      snap.forEach((docSnap) => {
        const data = docSnap.data() as CloudUserRecord;
        if (data && data.id) {
          out.push(data);
        }
      });
      cloudUsersCache = { ts: Date.now(), users: out };
      return out;
    } catch {
      return cloudUsersCache?.users ?? null;
    } finally {
      inFlightCloudUsersPromise = null;
    }
  })();

  return inFlightCloudUsersPromise;
}

export async function listCloudRegisteredUsers(
  excludeUserId: string,
  forceRefresh = false
): Promise<CloudUserRecord[] | null> {
  const all = await listAllCloudUsers(forceRefresh);
  if (!all) return null;
  return all.filter((u) => u.id !== excludeUserId);
}

export async function listCloudLeaderboardUsers(): Promise<CloudUserRecord[] | null> {
  return listAllCloudUsers();
}

export async function updateCloudUserAdminFields(
  userId: string,
  fields: { role?: 'admin' | 'user'; active?: boolean }
): Promise<boolean> {
  if (!userId) return false;
  try {
    const ref = doc(db, 'excode_users', userId);
    await setDoc(ref, fields, { merge: true });
    return true;
  } catch {
    return false;
  }
}
export async function fetchCloudUsersByIds(userIds: string[]): Promise<Record<string, CloudUserRecord>> {
  const result: Record<string, CloudUserRecord> = {};
  const unique = Array.from(new Set(userIds.filter(Boolean)));
  await Promise.all(
    unique.map(async (uid) => {
      try {
        const snap = await getDoc(doc(db, 'excode_users', uid));
        if (snap.exists()) {
          result[uid] = snap.data() as CloudUserRecord;
        }
      } catch {
        // ignore single user lookup failure
      }
    })
  );
  return result;
}

export async function fetchCloudFriendshipsOnce(userId: string): Promise<CloudFriendshipRecord[] | null> {
  if (!userId) return null;
  try {
    const q = query(
      collection(db, 'excode_friendships'),
      where('participants', 'array-contains', userId)
    );
    const snap = await getDocs(q);
    const records: CloudFriendshipRecord[] = [];
    snap.forEach((d) => {
      records.push(d.data() as CloudFriendshipRecord);
    });
    return records;
  } catch {
    return null;
  }
}

export function subscribeCloudFriendships(
  userId: string,
  onChange: (records: CloudFriendshipRecord[]) => void,
  onError?: (err: unknown) => void
): () => void {
  if (!userId) return () => {};
  try {
    const q = query(
      collection(db, 'excode_friendships'),
      where('participants', 'array-contains', userId)
    );
    return onSnapshot(
      q,
      (snap) => {
        const records: CloudFriendshipRecord[] = [];
        snap.forEach((d) => {
          records.push(d.data() as CloudFriendshipRecord);
        });
        onChange(records);
      },
      (err) => {
        onError?.(err);
      }
    );
  } catch {
    return () => {};
  }
}

export async function sendCloudFriendRequest(
  fromUserId: string,
  toUserId: string,
  fromProfile?: CloudUserRecord,
  toProfile?: CloudUserRecord
): Promise<{ status: 'accepted' | 'pending' | null; error?: string }> {
  if (!fromUserId || !toUserId || fromUserId === toUserId) {
    return { status: null, error: 'ID pengguna tidak valid' };
  }
  try {
    const pairId = makeFriendshipPairId(fromUserId, toUserId);
    const ref = doc(db, 'excode_friendships', pairId);
    const now = Date.now();

    try {
      const existing = await getDoc(ref);
      if (existing.exists()) {
        const data = existing.data() as CloudFriendshipRecord;
        if (data.status === 'accepted') return { status: 'accepted' };
        if (data.fromUserId === toUserId && data.toUserId === fromUserId) {
          await setDoc(ref, { status: 'accepted', updatedAt: now }, { merge: true });
          return { status: 'accepted' };
        }
        return { status: 'pending' };
      }
    } catch {
      // Lanjut buat dokumen baru jika baca dokumen yang belum ada ditolak rule
    }

    const participants = [fromUserId, toUserId].sort();
    const record: CloudFriendshipRecord = {
      id: pairId,
      fromUserId,
      toUserId,
      participants,
      status: 'pending',
      ...(fromProfile ? { fromProfile } : {}),
      ...(toProfile ? { toProfile } : {}),
      createdAt: now,
      updatedAt: now
    };
    await setDoc(ref, record);
    return { status: 'pending' };
  } catch (err: any) {
    return { status: null, error: err?.code || err?.message || 'firestore_write_failed' };
  }
}

export async function respondCloudFriendRequest(
  pairId: string,
  action: 'accept' | 'reject' | 'remove'
): Promise<boolean> {
  if (!pairId) return false;
  try {
    const ref = doc(db, 'excode_friendships', pairId);
    if (action === 'accept') {
      await setDoc(ref, { status: 'accepted', updatedAt: Date.now() }, { merge: true });
    } else {
      await deleteDoc(ref);
    }
    return true;
  } catch {
    return false;
  }
}

export function subscribeCloudChatMessages(
  userId: string,
  peerId: string,
  onMessages: (messages: CloudChatMessage[]) => void
): () => void {
  if (!userId || !peerId) return () => {};
  try {
    const convId = makeFriendshipPairId(userId, peerId);
    const q = query(
      collection(db, 'excode_chats', convId, 'messages'),
      orderBy('createdAt', 'asc'),
      limit(150)
    );
    return onSnapshot(
      q,
      (snap) => {
        const list: CloudChatMessage[] = [];
        snap.forEach((d) => {
          list.push(d.data() as CloudChatMessage);
        });
        onMessages(list);
      },
      () => {
        // ignore rule/offline errors
      }
    );
  } catch {
    return () => {};
  }
}

export async function sendCloudChatMessage(message: CloudChatMessage): Promise<boolean> {
  if (!message.senderId || !message.receiverId || !message.text) return false;
  try {
    const convId = makeFriendshipPairId(message.senderId, message.receiverId);
    const ref = doc(db, 'excode_chats', convId, 'messages', message.id);
    await setDoc(ref, message);
    return true;
  } catch {
    return false;
  }
}

export interface CloudHyperFamilyRecord {
  ownerId: string;
  ownerName: string;
  ownerUsername: string;
  planId: string;
  expiresAt: number;
  memberIds: string[];
  members: Array<{
    id: string;
    username: string;
    displayName: string;
    avatarUrl?: string;
    addedAt: number;
  }>;
  updatedAt: number;
}

export async function upsertCloudHyperFamily(record: CloudHyperFamilyRecord): Promise<boolean> {
  if (!record.ownerId) return false;
  try {
    const ref = doc(db, 'excode_hyper_family', record.ownerId);
    await setDoc(ref, record, { merge: true });
    return true;
  } catch {
    return false;
  }
}

export async function fetchCloudHyperFamilyMembership(
  userId: string
): Promise<{ owned: CloudHyperFamilyRecord | null; memberOf: CloudHyperFamilyRecord | null } | null> {
  if (!userId) return null;
  try {
    const now = Date.now();
    const ownedSnap = await getDoc(doc(db, 'excode_hyper_family', userId));
    const owned = ownedSnap.exists() ? (ownedSnap.data() as CloudHyperFamilyRecord) : null;

    const q = query(
      collection(db, 'excode_hyper_family'),
      where('memberIds', 'array-contains', userId),
      limit(10)
    );
    const memberSnap = await getDocs(q);
    let memberOf: CloudHyperFamilyRecord | null = null;
    memberSnap.forEach((d) => {
      const rec = d.data() as CloudHyperFamilyRecord;
      if (rec && rec.ownerId && rec.ownerId !== userId && rec.expiresAt > now) {
        if (!memberOf || rec.expiresAt > memberOf.expiresAt) {
          memberOf = rec;
        }
      }
    });
    return { owned, memberOf };
  } catch {
    return null;
  }
}

export function subscribeCloudHyperFamilyMembership(
  userId: string,
  onChange: (memberOf: CloudHyperFamilyRecord | null) => void
): () => void {
  if (!userId) return () => {};
  try {
    const q = query(
      collection(db, 'excode_hyper_family'),
      where('memberIds', 'array-contains', userId),
      limit(10)
    );
    return onSnapshot(
      q,
      (snap) => {
        const now = Date.now();
        let active: CloudHyperFamilyRecord | null = null;
        snap.forEach((d) => {
          const rec = d.data() as CloudHyperFamilyRecord;
          if (rec && rec.ownerId && rec.ownerId !== userId && rec.expiresAt > now) {
            if (!active || rec.expiresAt > active.expiresAt) {
              active = rec;
            }
          }
        });
        onChange(active);
      },
      () => {
        // abaikan jika rules firestore belum aktif
      }
    );
  } catch {
    return () => {};
  }
}

export async function listCloudCustomQuestions<T extends { id: string }>(): Promise<T[] | null> {
  try {
    const q = query(collection(db, 'excode_custom_questions'), limit(300));
    const snap = await getDocs(q);
    const out: T[] = [];
    snap.forEach((d) => {
      const data = d.data() as T;
      if (data && data.id) {
        out.push(data);
      }
    });
    return out;
  } catch {
    return null;
  }
}

export async function upsertCloudCustomQuestion<T extends { id: string }>(question: T): Promise<boolean> {
  if (!question?.id) return false;
  try {
    const ref = doc(db, 'excode_custom_questions', question.id);
    await setDoc(ref, question, { merge: true });
    return true;
  } catch {
    return false;
  }
}

export async function deleteCloudCustomQuestion(questionId: string): Promise<boolean> {
  if (!questionId) return false;
  try {
    await deleteDoc(doc(db, 'excode_custom_questions', questionId));
    return true;
  } catch {
    return false;
  }
}
