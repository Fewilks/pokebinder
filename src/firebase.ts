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

export function toPokebinderAuthEmail(email: string): string {
  const normalized = email.trim().toLowerCase();
  const atIdx = normalized.lastIndexOf('@');
  if (atIdx <= 0) return normalized;
  const local = normalized.slice(0, atIdx);
  const domain = normalized.slice(atIdx + 1);
  if (local.endsWith('+pokebinder')) return normalized;
  return `${local}+pokebinder@${domain}`;
}

export function getPokebinderDisplayEmail(authEmail: string | null | undefined): string {
  if (!authEmail) return '';
  return authEmail.replace(/\+pokebinder(?=@)/i, '');
}

export async function signInWithEmailAndPin(email: string, pin: string): Promise<User> {
  const normalizedEmail = email.trim().toLowerCase();
  const scopedEmail = toPokebinderAuthEmail(normalizedEmail);
  const derivedPassword = derivePinPassword(pin);

  try {
    const cred = await signInWithEmailAndPassword(auth, scopedEmail, derivedPassword);
    return cred.user;
  } catch (err) {
    const code =
      err && typeof err === 'object' && 'code' in err
        ? String((err as { code?: unknown }).code ?? '')
        : '';
    const isCredentialMiss =
      code === 'auth/user-not-found' || code === 'auth/invalid-credential';

    if (isCredentialMiss && scopedEmail !== normalizedEmail) {
      const fallbackCred = await signInWithEmailAndPassword(
        auth,
        normalizedEmail,
        derivedPassword,
      );
      return fallbackCred.user;
    }
    throw err;
  }
}

export async function registerWithEmailAndPin(
  email: string,
  pin: string,
  displayName?: string,
): Promise<User> {
  const scopedEmail = toPokebinderAuthEmail(email);
  const derivedPassword = derivePinPassword(pin);
  const cred = await createUserWithEmailAndPassword(auth, scopedEmail, derivedPassword);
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
