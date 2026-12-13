import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  User,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';
import { auth, googleAuthProvider } from '../lib/firebase.ts';
import type { DbUser } from '../types/ecosystem.ts';

interface AuthContextValue {
  firebaseUser: User | null;
  dbUser: DbUser | null;
  isAuthenticated: boolean;
  isOwner: boolean;
  isAdmin: boolean;
  loading: boolean;
  authError: string | null;
  getToken: () => Promise<string | null>;
  signInWithGoogle: () => Promise<boolean>;
  signInWithEmail: (email: string, password: string) => Promise<boolean>;
  signUpWithEmail: (email: string, password: string, displayName: string) => Promise<boolean>;
  resetPassword: (email: string) => Promise<boolean>;
  resendVerification: () => Promise<boolean>;
  completePortalLogin: (sessionToken: string, initialUser?: DbUser | null) => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  authFetch: (url: string, init?: RequestInit) => Promise<Response>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function mapFirebaseAuthError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err || '');
  if (msg.includes('auth/operation-not-allowed')) {
    return 'Login Email & Kata Sandi belum diaktifkan di Firebase Console proyek ini. Gunakan tombol Masuk dengan Google, atau aktifkan penyedia Email/Password di Firebase Authentication.';
  }
  if (msg.includes('auth/email-already-in-use')) {
    return 'Email tersebut sudah terdaftar. Silakan masuk atau gunakan fitur Lupa Kata Sandi.';
  }
  if (
    msg.includes('auth/invalid-credential') ||
    msg.includes('auth/wrong-password') ||
    msg.includes('auth/user-not-found')
  ) {
    return 'Email atau kata sandi tidak cocok.';
  }
  if (msg.includes('auth/weak-password')) {
    return 'Kata sandi minimal 6 karakter.';
  }
  if (msg.includes('auth/popup-closed-by-user')) {
    return 'Jendela login Google ditutup sebelum proses selesai.';
  }
  return msg || 'Autentikasi gagal diproses.';
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  // Custom portal session token kept strictly in React memory (never persisted in localStorage/sessionStorage)
  const [customSessionToken, setCustomSessionToken] = useState<string | null>(null);
  const customTokenRef = useRef<string | null>(null);

  const [dbUser, setDbUser] = useState<DbUser | null>(null);
  const [isOwner, setIsOwner] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  const syncWithBearer = useCallback(async (token: string | null) => {
    if (!token) {
      setDbUser(null);
      setIsOwner(false);
      setIsAdmin(false);
      return;
    }
    try {
      const res = await fetch('/api/auth/me', {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      if (res.ok) {
        const data = await res.json();
        setDbUser(data.user);
        setIsOwner(Boolean(data.isOwner));
        setIsAdmin(Boolean(data.isAdmin));
      } else if (res.status === 401 && customTokenRef.current === token) {
        customTokenRef.current = null;
        setCustomSessionToken(null);
        setDbUser(null);
        setIsOwner(false);
        setIsAdmin(false);
      }
    } catch (err) {
      console.error('Failed to sync profile with backend:', err);
    }
  }, []);

  const syncWithBackend = useCallback(
    async (user: User | null) => {
      if (customTokenRef.current) {
        await syncWithBearer(customTokenRef.current);
        return;
      }
      if (!user) {
        setDbUser(null);
        setIsOwner(false);
        setIsAdmin(false);
        return;
      }
      const token = await user.getIdToken();
      await syncWithBearer(token);
    },
    [syncWithBearer]
  );

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        // Clear any temporary custom session when Firebase user is present
        if (!customTokenRef.current) {
          await syncWithBackend(user);
        }
      } else if (!customTokenRef.current) {
        setDbUser(null);
        setIsOwner(false);
        setIsAdmin(false);
      }
      setLoading(false);
    });
    return () => unsub();
  }, [syncWithBackend]);

  const getToken = useCallback(async () => {
    if (customTokenRef.current) return customTokenRef.current;
    if (firebaseUser) return firebaseUser.getIdToken();
    return null;
  }, [firebaseUser]);

  const authFetch = useCallback(
    async (url: string, init: RequestInit = {}) => {
      const headers = new Headers(init.headers);
      const token = customTokenRef.current
        ? customTokenRef.current
        : firebaseUser
        ? await firebaseUser.getIdToken()
        : null;
      if (token) {
        headers.set('Authorization', `Bearer ${token}`);
      }
      if (init.body && !headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json');
      }
      return fetch(url, { ...init, headers });
    },
    [firebaseUser]
  );

  const recordMethodEvent = useCallback(async (token: string, method: 'google' | 'email') => {
    try {
      const res = await fetch('/api/auth-portal/record-login', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ method }),
      });
      if (res.ok) {
        const d = await res.json();
        setDbUser((prev) =>
          prev
            ? {
                ...prev,
                lastLoginAt: d.lastLoginAt || new Date().toISOString(),
                lastLoginMethod: d.lastLoginMethod || method,
              }
            : prev
        );
      }
    } catch {
      // Non-blocking audit record
    }
  }, []);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    try {
      customTokenRef.current = null;
      setCustomSessionToken(null);
      const cred = await signInWithPopup(auth, googleAuthProvider);
      await syncWithBackend(cred.user);
      const tok = await cred.user.getIdToken();
      await recordMethodEvent(tok, 'google');
      return true;
    } catch (err: unknown) {
      setAuthError(mapFirebaseAuthError(err));
      return false;
    }
  }, [syncWithBackend, recordMethodEvent]);

  const signInWithEmail = useCallback(
    async (email: string, password: string) => {
      setAuthError(null);
      try {
        customTokenRef.current = null;
        setCustomSessionToken(null);
        const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
        await syncWithBackend(cred.user);
        const tok = await cred.user.getIdToken();
        await recordMethodEvent(tok, 'email');
        return true;
      } catch (err: unknown) {
        setAuthError(mapFirebaseAuthError(err));
        return false;
      }
    },
    [syncWithBackend, recordMethodEvent]
  );

  const signUpWithEmail = useCallback(
    async (email: string, password: string, displayName: string) => {
      setAuthError(null);
      try {
        customTokenRef.current = null;
        setCustomSessionToken(null);
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        if (displayName.trim()) {
          await updateProfile(cred.user, { displayName: displayName.trim() });
        }
        await sendEmailVerification(cred.user).catch(() => {});
        await syncWithBackend(cred.user);
        const tok = await cred.user.getIdToken();
        await recordMethodEvent(tok, 'email');
        return true;
      } catch (err: unknown) {
        setAuthError(mapFirebaseAuthError(err));
        return false;
      }
    },
    [syncWithBackend, recordMethodEvent]
  );

  const resetPassword = useCallback(async (email: string) => {
    setAuthError(null);
    try {
      await sendPasswordResetEmail(auth, email.trim());
      return true;
    } catch (err: unknown) {
      setAuthError(mapFirebaseAuthError(err));
      return false;
    }
  }, []);

  const resendVerification = useCallback(async () => {
    if (!firebaseUser) return false;
    setAuthError(null);
    try {
      await sendEmailVerification(firebaseUser);
      return true;
    } catch (err: unknown) {
      setAuthError(mapFirebaseAuthError(err));
      return false;
    }
  }, [firebaseUser]);

  const completePortalLogin = useCallback(
    async (sessionToken: string, initialUser?: DbUser | null) => {
      setAuthError(null);
      customTokenRef.current = sessionToken;
      setCustomSessionToken(sessionToken);
      if (initialUser) {
        setDbUser(initialUser);
      }
      await syncWithBearer(sessionToken);
    },
    [syncWithBearer]
  );

  const logout = useCallback(async () => {
    customTokenRef.current = null;
    setCustomSessionToken(null);
    try {
      await signOut(auth);
    } catch {
      // ignore if firebase was not used
    }
    setDbUser(null);
    setIsOwner(false);
    setIsAdmin(false);
  }, []);

  const refreshProfile = useCallback(async () => {
    if (customTokenRef.current) {
      await syncWithBearer(customTokenRef.current);
      return;
    }
    await syncWithBackend(firebaseUser);
  }, [firebaseUser, syncWithBackend, syncWithBearer]);

  const isAuthenticated = Boolean(firebaseUser || (customSessionToken && dbUser));

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        dbUser,
        isAuthenticated,
        isOwner,
        isAdmin,
        loading,
        authError,
        getToken,
        signInWithGoogle,
        signInWithEmail,
        signUpWithEmail,
        resetPassword,
        resendVerification,
        completePortalLogin,
        logout,
        refreshProfile,
        authFetch,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
