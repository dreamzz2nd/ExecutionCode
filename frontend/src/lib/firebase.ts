import { initializeApp, getApps, getApp } from 'firebase/app';
import { getFirestore, doc, getDoc, setDoc } from 'firebase/firestore';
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

export async function loadAccountWorkspaceFromCloud(uid: string): Promise<{
  projects: any[];
  aiAnalyses?: Record<string, any>;
  onboardingProfile?: any;
  learningProgress?: any;
  gamification?: Record<string, any>;
} | null> {
  if (!uid) return null;
  try {
    const ref = doc(db, 'excode_workspaces', uid);
    const snap = await getDoc(ref);
    if (!snap.exists()) return null;
    const data = snap.data();
    const hasProjects = Array.isArray(data?.projects);
    const hasOnboarding = data?.onboardingProfile && typeof data.onboardingProfile === 'object';
    const hasProgress = data?.learningProgress && typeof data.learningProgress === 'object';
    const hasGamification = data?.gamification && typeof data.gamification === 'object';
    if (hasProjects || hasOnboarding || hasProgress || hasGamification) {
      return {
        projects: hasProjects ? data.projects : [],
        aiAnalyses: data.aiAnalyses && typeof data.aiAnalyses === 'object' ? data.aiAnalyses : undefined,
        onboardingProfile: hasOnboarding ? data.onboardingProfile : undefined,
        learningProgress: hasProgress ? data.learningProgress : undefined,
        gamification: hasGamification ? data.gamification : undefined
      };
    }
    return null;
  } catch {
    return null;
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
    // Batasi ukuran payload agar aman di Firestore (< 1MB)
    const compactProjects = projects.slice(0, 30);
    const payload: Record<string, any> = {
      projects: compactProjects,
      aiAnalyses,
      updatedAt: Date.now()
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
    await setDoc(ref, payload, { merge: true });
  } catch {
    // Abaikan diam-diam jika Firestore belum diaktifkan atau offline
  }
}
