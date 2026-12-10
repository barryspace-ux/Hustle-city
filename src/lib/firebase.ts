import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  initializeFirestore,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
function createDb() {
  try {
    return initializeFirestore(
      app,
      typeof window !== 'undefined' ? { experimentalForceLongPolling: true } : {},
      firebaseConfig.firestoreDatabaseId,
    );
  } catch {
    return getFirestore(app, firebaseConfig.firestoreDatabaseId);
  }
}
export const db = createDb();
export const auth = getAuth(app);
export const googleAuthProvider = new GoogleAuthProvider();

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
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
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
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export const signInWithGoogle = () => signInWithPopup(auth, googleAuthProvider);
export const logOut = () => signOut(auth);

export interface CloudSavePayload {
  uid: string;
  displayName: string;
  money: number;
  bestScore: number;
  carTier: number;
  apartmentTier: number;
  jobsCompleted: number;
  dayCount: number;
}

export interface LeaderboardRecord {
  uid: string;
  displayName: string;
  bestScore: number;
  jobsCompleted: number;
  apartmentTier: number;
}

function sanitizeDisplayName(raw: string | null | undefined): string {
  const cleaned = (raw ?? 'Hustler').trim().slice(0, 40);
  return cleaned.length > 0 ? cleaned : 'Hustler';
}

export async function loadCloudProgress(uid: string): Promise<CloudSavePayload | null> {
  const path = `saves/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'saves', uid));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      uid: String(data.uid ?? uid),
      displayName: sanitizeDisplayName(data.displayName),
      money: Math.max(0, Number(data.money ?? 0)),
      bestScore: Math.max(0, Number(data.bestScore ?? 0)),
      carTier: Math.min(2, Math.max(0, Math.round(Number(data.carTier ?? 0)))),
      apartmentTier: Math.min(2, Math.max(0, Math.round(Number(data.apartmentTier ?? 0)))),
      jobsCompleted: Math.max(0, Math.round(Number(data.jobsCompleted ?? 0))),
      dayCount: Math.max(1, Math.round(Number(data.dayCount ?? 1))),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveCloudProgress(payload: CloudSavePayload): Promise<void> {
  const user = auth.currentUser;
  if (!user || user.uid !== payload.uid || !user.emailVerified) return;

  const safeName = sanitizeDisplayName(payload.displayName);
  const clampedMoney = Math.min(10000000, Math.max(0, Math.round(payload.money)));
  const clampedBestScore = Math.min(100000000, Math.max(0, Math.round(payload.bestScore)));
  const clampedCarTier = Math.min(2, Math.max(0, Math.round(payload.carTier)));
  const clampedApartmentTier = Math.min(2, Math.max(0, Math.round(payload.apartmentTier)));
  const clampedJobs = Math.min(1000000, Math.max(0, Math.round(payload.jobsCompleted)));
  const clampedDay = Math.min(1000000, Math.max(1, Math.round(payload.dayCount)));

  const savePath = `saves/${user.uid}`;
  try {
    await setDoc(doc(db, 'saves', user.uid), {
      uid: user.uid,
      displayName: safeName,
      money: clampedMoney,
      bestScore: clampedBestScore,
      carTier: clampedCarTier,
      apartmentTier: clampedApartmentTier,
      jobsCompleted: clampedJobs,
      dayCount: clampedDay,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, savePath);
  }

  const lbPath = `leaderboard/${user.uid}`;
  try {
    await setDoc(doc(db, 'leaderboard', user.uid), {
      uid: user.uid,
      displayName: safeName,
      bestScore: clampedBestScore,
      jobsCompleted: clampedJobs,
      apartmentTier: clampedApartmentTier,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, lbPath);
  }
}

export async function fetchLeaderboard(): Promise<LeaderboardRecord[]> {
  const path = 'leaderboard';
  try {
    const q = query(
      collection(db, path),
      where('bestScore', '>=', 0),
      orderBy('bestScore', 'desc'),
      limit(10),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        uid: String(data.uid ?? d.id),
        displayName: sanitizeDisplayName(data.displayName),
        bestScore: Math.max(0, Math.round(Number(data.bestScore ?? 0))),
        jobsCompleted: Math.max(0, Math.round(Number(data.jobsCompleted ?? 0))),
        apartmentTier: Math.min(2, Math.max(0, Math.round(Number(data.apartmentTier ?? 0)))),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
