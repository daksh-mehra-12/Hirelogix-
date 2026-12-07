import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  auth,
  signInWithGoogleAccount,
  signOutGoogleAccount,
  resendFirebaseVerificationEmail,
  ensureUserProfileDoc,
  subscribeToUserIntelReports,
  subscribeToUserApplications,
  saveMarketIntelReportToFirestore,
  syncApplicationToFirestore,
  syncResumeToFirestore,
  deleteApplicationFromFirestore
} from '../lib/firebase';

interface FirebaseContextValue {
  firebaseUser: User | null;
  authReady: boolean;
  isSigningIn: boolean;
  isEmailVerified: boolean;
  cloudReports: any[];
  cloudApplications: any[];
  signInWithGoogle: () => Promise<User>;
  signOutGoogle: () => Promise<void>;
  resendVerificationEmail: () => Promise<boolean>;
  saveIntelReport: (report: {
    id: string;
    query: string;
    role: string;
    location?: string;
    markdown: string;
    sourceCount: number;
  }) => Promise<boolean>;
  syncResume: (resume: any) => Promise<void>;
  syncApplication: (app: any) => Promise<void>;
  removeApplication: (appId: string) => Promise<void>;
}

const FirebaseContext = createContext<FirebaseContextValue | null>(null);

export function FirebaseProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [cloudReports, setCloudReports] = useState<any[]>([]);
  const [cloudApplications, setCloudApplications] = useState<any[]>([]);

  const isEmailVerified = Boolean(firebaseUser?.emailVerified);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      if (user && user.emailVerified) {
        ensureUserProfileDoc(user).catch((err) => {
          console.warn('Could not sync user profile to Firestore:', err);
        });
      } else if (!user) {
        setCloudReports([]);
        setCloudApplications([]);
      }
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!authReady || !firebaseUser || !firebaseUser.emailVerified) return;
    let unsubReports: (() => void) | null = null;
    let unsubApps: (() => void) | null = null;

    try {
      unsubReports = subscribeToUserIntelReports(firebaseUser, (items) => {
        setCloudReports(items);
      });
      unsubApps = subscribeToUserApplications(firebaseUser, (items) => {
        setCloudApplications(items);
      });
    } catch (err) {
      console.warn('Firestore realtime subscription failed:', err);
    }

    return () => {
      unsubReports?.();
      unsubApps?.();
    };
  }, [authReady, firebaseUser]);

  const signInWithGoogle = useCallback(async () => {
    setIsSigningIn(true);
    try {
      return await signInWithGoogleAccount();
    } finally {
      setIsSigningIn(false);
    }
  }, []);

  const signOutGoogle = useCallback(async () => {
    await signOutGoogleAccount();
  }, []);

  const resendVerificationEmail = useCallback(async () => {
    return resendFirebaseVerificationEmail();
  }, []);

  const saveIntelReport = useCallback(
    async (report: {
      id: string;
      query: string;
      role: string;
      location?: string;
      markdown: string;
      sourceCount: number;
    }) => {
      if (!firebaseUser || !firebaseUser.emailVerified) return false;
      await saveMarketIntelReportToFirestore(firebaseUser, report);
      return true;
    },
    [firebaseUser]
  );

  const syncResume = useCallback(
    async (resume: any) => {
      if (!firebaseUser || !firebaseUser.emailVerified || !resume) return;
      await syncResumeToFirestore(firebaseUser, resume);
    },
    [firebaseUser]
  );

  const syncApplication = useCallback(
    async (app: any) => {
      if (!firebaseUser || !firebaseUser.emailVerified || !app) return;
      await syncApplicationToFirestore(firebaseUser, app);
    },
    [firebaseUser]
  );

  const removeApplication = useCallback(
    async (appId: string) => {
      if (!firebaseUser || !firebaseUser.emailVerified || !appId) return;
      await deleteApplicationFromFirestore(firebaseUser, appId);
    },
    [firebaseUser]
  );

  return (
    <FirebaseContext.Provider
      value={{
        firebaseUser,
        authReady,
        isSigningIn,
        isEmailVerified,
        cloudReports,
        cloudApplications,
        signInWithGoogle,
        signOutGoogle,
        resendVerificationEmail,
        saveIntelReport,
        syncResume,
        syncApplication,
        removeApplication,
      }}
    >
      {children}
    </FirebaseContext.Provider>
  );
}

export function useFirebase() {
  const ctx = useContext(FirebaseContext);
  if (!ctx) {
    throw new Error('useFirebase must be used inside FirebaseProvider');
  }
  return ctx;
}
