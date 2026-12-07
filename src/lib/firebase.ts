import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  updateProfile,
  sendEmailVerification,
  sendPasswordResetEmail,
  setPersistence,
  browserLocalPersistence,
  browserSessionPersistence,
  type User
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDoc,
  getDocFromServer,
  setDoc,
  updateDoc,
  deleteDoc,
  collection,
  query,
  where,
  onSnapshot,
  serverTimestamp,
  type Unsubscribe
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleAuthProvider = new GoogleAuthProvider();
googleAuthProvider.setCustomParameters({ prompt: 'select_account' });
export const FIREBASE_AUTH_PROVIDERS_URL = `https://console.firebase.google.com/project/${firebaseConfig.projectId}/authentication/providers`;

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid ?? null,
      email: auth.currentUser?.email ?? null,
      emailVerified: auth.currentUser?.emailVerified ?? null,
      isAnonymous: auth.currentUser?.isAnonymous ?? null,
      tenantId: auth.currentUser?.tenantId ?? null,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  if (typeof window === 'undefined') return;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
testConnection();

// Blueprint-synchronized sanitization helpers
const ID_SAFE_REGEX = /[^a-zA-Z0-9_-]/g;

export function sanitizeFirestoreId(raw: string, fallbackPrefix = 'item'): string {
  const cleaned = String(raw || '')
    .trim()
    .replace(ID_SAFE_REGEX, '_')
    .slice(0, 120);
  return cleaned.length > 0 ? cleaned : `${fallbackPrefix}_${Date.now()}`;
}

function clampString(val: unknown, maxLen: number, fallback = ''): string {
  const str = typeof val === 'string' ? val.trim() : fallback;
  return str.slice(0, maxLen);
}

function clampSkills(skills: unknown, maxItems: number): string[] {
  if (!Array.isArray(skills)) return [];
  return skills
    .map((s) => (typeof s === 'string' ? s.trim().slice(0, 80) : ''))
    .filter(Boolean)
    .slice(0, maxItems);
}

export async function signInWithGoogleAccount(): Promise<User> {
  await setPersistence(auth, browserLocalPersistence).catch(() => {});
  const result = await signInWithPopup(auth, googleAuthProvider);
  if (result.user.emailVerified) {
    await ensureUserProfileDoc(result.user);
  }
  return result.user;
}

export async function registerWithEmailPasswordFirebase(
  email: string,
  password: string,
  displayName = '',
  rememberMe = true
): Promise<User> {
  await setPersistence(
    auth,
    rememberMe ? browserLocalPersistence : browserSessionPersistence
  ).catch(() => {});
  const result = await createUserWithEmailAndPassword(auth, email.trim().toLowerCase(), password);
  const cleanName = displayName.trim();
  if (cleanName) {
    await updateProfile(result.user, { displayName: cleanName }).catch(() => {});
  }
  // Send verification link so Firestore verified-email rules unlock once clicked
  await sendEmailVerification(result.user).catch(() => {});
  return result.user;
}

export async function signInWithEmailPasswordFirebase(
  email: string,
  password: string,
  rememberMe = true
): Promise<User> {
  await setPersistence(
    auth,
    rememberMe ? browserLocalPersistence : browserSessionPersistence
  ).catch(() => {});
  const result = await signInWithEmailAndPassword(auth, email.trim().toLowerCase(), password);
  if (result.user.emailVerified) {
    await ensureUserProfileDoc(result.user).catch(() => {});
  }
  return result.user;
}

export async function sendFirebasePasswordReset(email: string): Promise<void> {
  await sendPasswordResetEmail(auth, email.trim().toLowerCase());
}

export async function resendFirebaseVerificationEmail(): Promise<boolean> {
  if (!auth.currentUser || auth.currentUser.emailVerified) return false;
  await sendEmailVerification(auth.currentUser);
  return true;
}

export async function signOutGoogleAccount(): Promise<void> {
  await signOut(auth);
}

export async function ensureUserProfileDoc(
  user: User,
  overrides?: {
    targetRole?: string;
    location?: string;
    skills?: string[];
    theme?: 'dark' | 'light' | 'system';
    accentColor?: string;
  }
): Promise<void> {
  const userId = sanitizeFirestoreId(user.uid, 'usr');
  const path = `users/${userId}`;
  const ref = doc(db, 'users', userId);

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid: userId,
        name: clampString(user.displayName || user.email?.split('@')[0] || 'Candidate', 120, 'Candidate'),
        email: clampString(user.email || '', 180),
        targetRole: clampString(overrides?.targetRole || '', 120),
        location: clampString(overrides?.location || '', 120),
        skills: clampSkills(overrides?.skills || [], 40),
        theme: overrides?.theme || 'dark',
        accentColor: clampString(overrides?.accentColor || 'coral', 32),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else if (overrides && (overrides.targetRole !== undefined || overrides.location !== undefined || overrides.skills !== undefined)) {
      await updateDoc(ref, {
        name: clampString(user.displayName || snap.data().name || 'Candidate', 120, 'Candidate'),
        targetRole: clampString(overrides.targetRole ?? snap.data().targetRole ?? '', 120),
        location: clampString(overrides.location ?? snap.data().location ?? '', 120),
        skills: clampSkills(overrides.skills ?? snap.data().skills ?? [], 40),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function syncResumeToFirestore(
  user: User,
  resume: {
    id: string;
    filename?: string;
    candidateName?: string;
    targetRole?: string;
    overallScore?: number;
    skills?: string[];
    summary?: string;
  }
): Promise<void> {
  const userId = sanitizeFirestoreId(user.uid, 'usr');
  const resumeId = sanitizeFirestoreId(resume.id, 'res');
  const path = `users/${userId}/resumes/${resumeId}`;

  await ensureUserProfileDoc(user);

  const ref = doc(db, 'users', userId, 'resumes', resumeId);
  try {
    const snap = await getDoc(ref);
    const score = Math.max(0, Math.min(100, Number(resume.overallScore) || 0));
    if (!snap.exists()) {
      await setDoc(ref, {
        id: resumeId,
        userId,
        filename: clampString(resume.filename || 'resume.pdf', 200, 'resume.pdf'),
        candidateName: clampString(resume.candidateName || user.displayName || 'Candidate', 120, 'Candidate'),
        targetRole: clampString(resume.targetRole || 'Software Engineer', 120, 'Software Engineer'),
        overallScore: score,
        skills: clampSkills(resume.skills || [], 60),
        summary: clampString(resume.summary || '', 2000),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        candidateName: clampString(resume.candidateName || snap.data().candidateName || 'Candidate', 120, 'Candidate'),
        targetRole: clampString(resume.targetRole || snap.data().targetRole || 'Software Engineer', 120, 'Software Engineer'),
        overallScore: score,
        skills: clampSkills(resume.skills || [], 60),
        summary: clampString(resume.summary || '', 2000),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function syncApplicationToFirestore(
  user: User,
  app: {
    id: string;
    jobId: string;
    title: string;
    company: string;
    location?: string;
    jobUrl?: string;
    status: 'Saved' | 'Applied' | 'Interview' | 'Offer' | 'Archived';
    matchScore?: number;
    notes?: string;
  }
): Promise<void> {
  const userId = sanitizeFirestoreId(user.uid, 'usr');
  const appId = sanitizeFirestoreId(app.id, 'app');
  const jobId = sanitizeFirestoreId(app.jobId, 'job');
  const path = `users/${userId}/applications/${appId}`;

  await ensureUserProfileDoc(user);

  const validStatuses = ['Saved', 'Applied', 'Interview', 'Offer', 'Archived'] as const;
  const safeStatus = validStatuses.includes(app.status) ? app.status : 'Saved';
  const score = Math.max(0, Math.min(100, Number(app.matchScore) || 0));

  const ref = doc(db, 'users', userId, 'applications', appId);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        id: appId,
        userId,
        jobId,
        title: clampString(app.title || 'Role', 180, 'Role'),
        company: clampString(app.company || 'Company', 140, 'Company'),
        location: clampString(app.location || '', 140),
        jobUrl: clampString(app.jobUrl || '', 500),
        status: safeStatus,
        matchScore: score,
        notes: clampString(app.notes || '', 1000),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else if (snap.data().status !== 'Archived') {
      await updateDoc(ref, {
        status: safeStatus,
        notes: clampString(app.notes ?? snap.data().notes ?? '', 1000),
        matchScore: score,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteApplicationFromFirestore(user: User, appIdRaw: string): Promise<void> {
  const userId = sanitizeFirestoreId(user.uid, 'usr');
  const appId = sanitizeFirestoreId(appIdRaw, 'app');
  const path = `users/${userId}/applications/${appId}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'applications', appId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveMarketIntelReportToFirestore(
  user: User,
  report: {
    id: string;
    query: string;
    role: string;
    location?: string;
    markdown: string;
    sourceCount: number;
  }
): Promise<void> {
  const userId = sanitizeFirestoreId(user.uid, 'usr');
  const reportId = sanitizeFirestoreId(report.id, 'intel');
  const path = `users/${userId}/intelReports/${reportId}`;

  await ensureUserProfileDoc(user);

  try {
    await setDoc(doc(db, 'users', userId, 'intelReports', reportId), {
      id: reportId,
      userId,
      query: clampString(report.query, 240, 'Career market intel'),
      role: clampString(report.role, 120, 'Software Engineer'),
      location: clampString(report.location || '', 120),
      markdown: clampString(report.markdown, 16000, 'No content'),
      sourceCount: Math.max(0, Math.min(50, Math.round(Number(report.sourceCount) || 0))),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function subscribeToUserIntelReports(
  user: User,
  onData: (reports: any[]) => void
): Unsubscribe {
  const userId = sanitizeFirestoreId(user.uid, 'usr');
  const path = `users/${userId}/intelReports`;
  const q = query(
    collection(db, 'users', userId, 'intelReports'),
    where('userId', '==', userId)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => ({
        id: d.id,
        ...d.data(),
      }));
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeToUserApplications(
  user: User,
  onData: (apps: any[]) => void
): Unsubscribe {
  const userId = sanitizeFirestoreId(user.uid, 'usr');
  const path = `users/${userId}/applications`;
  const q = query(
    collection(db, 'users', userId, 'applications'),
    where('userId', '==', userId)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => ({
        id: d.id,
        ...d.data(),
      }));
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}
