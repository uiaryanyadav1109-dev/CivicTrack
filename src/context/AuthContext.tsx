import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { auth, googleProvider } from '../lib/firebase';
import {
  ensureUserDocuments,
  fetchAuthorityMembership,
  updateUserProfileAndPrivateInfo,
} from '../services/civicService';
import { logoutBackendApi } from '../services/apiClient';
import type { AuthorityMember, UserPrivateInfo, UserProfile } from '../types/civic';

interface AuthContextValue {
  authReady: boolean;
  firebaseUser: User | null;
  profile: UserProfile | null;
  authorityMember: AuthorityMember | null;
  privateInfo: UserPrivateInfo | null;
  loading: boolean;
  error: string | null;
  clearError: () => void;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (params: {
    fullName: string;
    email: string;
    password: string;
  }) => Promise<void>;
  sendResetEmail: (email: string) => Promise<void>;
  resendVerification: () => Promise<void>;
  refreshSession: () => Promise<void>;
  signOutUser: () => Promise<void>;
  updateProfileData: (params: {
    fullName: string;
    phone?: string;
    address?: string;
    pinCode?: string;
    stateUt?: string;
    district?: string;
    cityTown?: string;
    profileImage?: string;
    isActive?: boolean;
  }) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function normalizeAuthError(err: unknown): string {
  if (!(err instanceof Error)) return 'Authentication request failed.';
  const msg = err.message;
  if (msg.includes('auth/operation-not-allowed')) {
    return 'Email/Password sign-in is not enabled in Firebase Console yet. Enable it under Authentication > Sign-in method, or use Google Sign-In.';
  }
  if (msg.includes('auth/invalid-credential') || msg.includes('auth/wrong-password')) {
    return 'Invalid email address or password.';
  }
  if (msg.includes('auth/user-not-found')) {
    return 'No account found with that email address.';
  }
  if (msg.includes('auth/email-already-in-use')) {
    return 'An account with this email already exists.';
  }
  if (msg.includes('auth/weak-password')) {
    return 'Password should be at least 6 characters.';
  }
  if (msg.includes('auth/popup-closed-by-user')) {
    return 'Sign-in window was closed before completing.';
  }
  return msg;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authorityMember, setAuthorityMember] = useState<AuthorityMember | null>(null);
  const [privateInfo, setPrivateInfo] = useState<UserPrivateInfo | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const hydratePromiseRef = React.useRef<{ uid: string; promise: Promise<void> } | null>(null);

  const hydrateUserDocs = useCallback((user: User): Promise<void> => {
    if (hydratePromiseRef.current?.uid === user.uid) {
      return hydratePromiseRef.current.promise;
    }

    const resolvedEmail =
      user.email || user.providerData?.find((provider) => Boolean(provider.email))?.email || '';

    const run = (async () => {
      const { profile: p, privateInfo: priv } = await ensureUserDocuments({
        uid: user.uid,
        email: resolvedEmail,
        displayName: user.displayName ?? '',
        emailVerified: user.emailVerified,
        photoURL: user.photoURL ?? undefined,
      });
      setProfile(p);
      setPrivateInfo(priv);
      if (p.isActive === false) {
        setError(
          'This account has been deactivated by an administrator. Contact CivicTrack support for reactivation.'
        );
      }
      if (p.role === 'authority' && p.isActive !== false) {
        const member = await fetchAuthorityMembership(user.uid);
        setAuthorityMember(member);
      } else {
        setAuthorityMember(null);
      }
    })().finally(() => {
      if (hydratePromiseRef.current?.uid === user.uid) {
        hydratePromiseRef.current = null;
      }
    });

    hydratePromiseRef.current = { uid: user.uid, promise: run };
    return run;
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        try {
          await hydrateUserDocs(user);
        } catch (err) {
          console.error('Failed to load user profile:', err);
        }
      } else {
        setProfile(null);
        setAuthorityMember(null);
        setPrivateInfo(null);
      }
      setAuthReady(true);
    });
    return unsubscribe;
  }, [hydrateUserDocs]);

  const clearError = useCallback(() => setError(null), []);

  const signInWithGoogle = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      await hydrateUserDocs(result.user);
    } catch (err) {
      const msg = normalizeAuthError(err);
      setError(msg);
      throw new Error(msg);
    } finally {
      setLoading(false);
    }
  }, [hydrateUserDocs]);

  const signInWithEmail = useCallback(
    async (email: string, password: string) => {
      setLoading(true);
      setError(null);
      try {
        const result = await signInWithEmailAndPassword(auth, email.trim(), password);
        await hydrateUserDocs(result.user);
      } catch (err) {
        const msg = normalizeAuthError(err);
        setError(msg);
        throw new Error(msg);
      } finally {
        setLoading(false);
      }
    },
    [hydrateUserDocs]
  );

  const registerWithEmail = useCallback(
    async (params: { fullName: string; email: string; password: string }) => {
      setLoading(true);
      setError(null);
      try {
        const cred = await createUserWithEmailAndPassword(
          auth,
          params.email.trim(),
          params.password
        );
        await updateProfile(cred.user, { displayName: params.fullName.trim() });
        await sendEmailVerification(cred.user);
        await hydrateUserDocs(cred.user);
      } catch (err) {
        const msg = normalizeAuthError(err);
        setError(msg);
        throw new Error(msg);
      } finally {
        setLoading(false);
      }
    },
    [hydrateUserDocs]
  );

  const sendResetEmail = useCallback(async (email: string) => {
    setLoading(true);
    setError(null);
    try {
      await sendPasswordResetEmail(auth, email.trim());
    } catch (err) {
      const msg = normalizeAuthError(err);
      setError(msg);
      throw new Error(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  const resendVerification = useCallback(async () => {
    if (!auth.currentUser) return;
    setLoading(true);
    setError(null);
    try {
      await sendEmailVerification(auth.currentUser);
    } catch (err) {
      const msg = normalizeAuthError(err);
      setError(msg);
      throw new Error(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  const refreshSession = useCallback(async () => {
    if (!auth.currentUser) return;
    await auth.currentUser.reload();
    await auth.currentUser.getIdToken(true);
    setFirebaseUser(auth.currentUser);
    await hydrateUserDocs(auth.currentUser);
  }, [hydrateUserDocs]);

  const signOutUser = useCallback(async () => {
    try {
      await logoutBackendApi();
    } catch {
      // Proceed with client sign-out even if network call fails
    }
    await signOut(auth);
    setProfile(null);
    setAuthorityMember(null);
    setPrivateInfo(null);
    try {
      window.sessionStorage.clear();
    } catch {
      // Ignore storage restrictions
    }
  }, []);

  const updateProfileData = useCallback(
    async (params: {
      fullName: string;
      phone?: string;
      address?: string;
      pinCode?: string;
      stateUt?: string;
      district?: string;
      cityTown?: string;
      profileImage?: string;
      isActive?: boolean;
    }) => {
      if (!auth.currentUser) throw new Error('Not signed in.');
      await updateUserProfileAndPrivateInfo({
        uid: auth.currentUser.uid,
        ...params,
      });
      await hydrateUserDocs(auth.currentUser);
    },
    [hydrateUserDocs]
  );

  return (
    <AuthContext.Provider
      value={{
        authReady,
        firebaseUser,
        profile,
        authorityMember,
        privateInfo,
        loading,
        error,
        clearError,
        signInWithGoogle,
        signInWithEmail,
        registerWithEmail,
        sendResetEmail,
        resendVerification,
        refreshSession,
        signOutUser,
        updateProfileData,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
