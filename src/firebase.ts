import { initializeApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  getAuth,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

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

async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export function isValidPin4(pin: string): boolean {
  return /^\d{4}$/.test(pin.trim());
}

function derivePinPassword(pin: string): string {
  const clean = pin.trim();
  if (!isValidPin4(clean)) {
    throw new Error('A senha deve conter exatamente 4 dígitos numéricos.');
  }
  return `pkb-pin-${clean}-pokebinder`;
}

export async function signInWithEmailAndPin(email: string, pin: string): Promise<User> {
  const normalizedEmail = email.trim().toLowerCase();
  const derivedPassword = derivePinPassword(pin);
  const cred = await signInWithEmailAndPassword(auth, normalizedEmail, derivedPassword);
  return cred.user;
}

export async function registerWithEmailAndPin(
  email: string,
  pin: string,
  displayName?: string,
): Promise<User> {
  const normalizedEmail = email.trim().toLowerCase();
  const derivedPassword = derivePinPassword(pin);
  const cred = await createUserWithEmailAndPassword(auth, normalizedEmail, derivedPassword);
  const cleanName = displayName?.trim();
  if (cleanName) {
    await updateProfile(cred.user, { displayName: cleanName }).catch(() => {
      // ignore optional profile update failure
    });
  }
  return cred.user;
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}
