import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export const studentGoogleProvider = new GoogleAuthProvider();
studentGoogleProvider.setCustomParameters({
  prompt: 'select_account',
  hd: 'dorsu.edu.ph',
});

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

export const VERIFIED_ADMIN_EMAILS = ['merviejoyalbite@gmail.com', 'admin@dorsu.edu.ph'];

function clamp(str: string, max: number, fallback: string): string {
  const cleaned = str.trim();
  if (!cleaned) return fallback;
  return cleaned.length > max ? cleaned.slice(0, max) : cleaned;
}

/**
 * Syncs a Google-authenticated user's public profile and PII-isolated private record to Firestore.
 * Gracefully preserves existing createdAt on subsequent logins.
 */
export async function syncGoogleUserProfile(
  fbUser: FirebaseUser,
  meta: { course: string; yearLevel: string },
): Promise<void> {
  const uid = fbUser.uid;
  const email = (fbUser.email ?? '').trim().toLowerCase();
  if (!uid || !email) return;

  const isDorsuVerified = email.endsWith('@dorsu.edu.ph');
  const displayName = clamp(fbUser.displayName || email.split('@')[0] || 'Student', 80, 'Student');
  const course = clamp(meta.course, 24, 'BSIT');
  const yearLevel = clamp(meta.yearLevel, 24, '1st Year');
  const photoURL = fbUser.photoURL && fbUser.photoURL.length <= 500 ? fbUser.photoURL : undefined;

  const publicPath = `userProfiles/${uid}`;
  const privatePath = `users/${uid}/private/info`;

  try {
    const publicRef = doc(db, 'userProfiles', uid);
    const existingPublic = await getDoc(publicRef);

    const publicPayload: Record<string, unknown> = {
      uid,
      displayName,
      course,
      yearLevel,
      isDorsuVerified,
      updatedAt: serverTimestamp(),
      ...(photoURL ? { photoURL } : {}),
    };

    if (existingPublic.exists()) {
      await setDoc(publicRef, { ...publicPayload, createdAt: existingPublic.data().createdAt });
    } else {
      await setDoc(publicRef, { ...publicPayload, createdAt: serverTimestamp() });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, publicPath);
  }

  try {
    const privateRef = doc(db, 'users', uid, 'private', 'info');
    const existingPrivate = await getDoc(privateRef);
    const privatePayload = {
      uid,
      email: email.slice(0, 254),
      provider: 'google.com',
      updatedAt: serverTimestamp(),
    };
    if (existingPrivate.exists()) {
      await setDoc(privateRef, { ...privatePayload, createdAt: existingPrivate.data().createdAt });
    } else {
      await setDoc(privateRef, { ...privatePayload, createdAt: serverTimestamp() });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, privatePath);
  }
}
