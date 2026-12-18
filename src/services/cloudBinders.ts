import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type {
  BinderGridSize,
  BinderRecord,
  CardLanguage,
  TrayCardItem,
} from '../types/binder';
import { isValidGridSize } from '../utils/binderStorage';

export interface MemberProfileSummary {
  id: string;
  name: string;
  nickname: string;
  role: string;
  avatarSprite?: string;
}

export interface CompactTrayItem {
  uid: string;
  line: string;
  cacheKey: string;
  isMissing: boolean;
}

export interface CloudUserBindersSnapshot {
  hasUserStateDoc: boolean;
  activeBinderId: string;
  trayCards: CompactTrayItem[];
  binders: BinderRecord[];
}

function isValidLanguage(val: unknown): val is CardLanguage {
  return val === 'pt' || val === 'en' || val === 'es' || val === 'ja';
}

function toMillis(val: unknown, fallback: number): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (val && typeof val === 'object' && 'toMillis' in val && typeof (val as { toMillis: () => number }).toMillis === 'function') {
    return (val as { toMillis: () => number }).toMillis();
  }
  return fallback;
}

function sanitizeDocId(rawId: string): string {
  const cleaned = rawId.replace(/[^a-zA-Z0-9_\-]/g, '-').slice(0, 128);
  return cleaned || `binder-${Date.now()}`;
}

export function compactTrayForCloud(items: TrayCardItem[]): CompactTrayItem[] {
  return items.slice(0, 50).map((item) => ({
    uid: String(item.uid || '').slice(0, 128),
    line: String(item.line || '').slice(0, 200),
    cacheKey: String(item.cacheKey || '').slice(0, 200),
    isMissing: Boolean(item.isMissing),
  }));
}

function parseCloudTray(raw: unknown): CompactTrayItem[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .slice(0, 50)
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item, idx) => ({
      uid: typeof item.uid === 'string' && item.uid ? item.uid : `tray-${idx}`,
      line: typeof item.line === 'string' ? item.line : '',
      cacheKey: typeof item.cacheKey === 'string' ? item.cacheKey : '',
      isMissing: Boolean(item.isMissing),
    }))
    .filter((item) => item.line.length > 0);
}

function parseCloudBinderDoc(docId: string, data: Record<string, unknown>): BinderRecord {
  const now = Date.now();
  return {
    id: sanitizeDocId(typeof data.id === 'string' && data.id ? data.id : docId),
    name:
      typeof data.name === 'string' && data.name.trim()
        ? data.name.trim().slice(0, 100)
        : 'Minha Binder',
    size: isValidGridSize(data.size) ? (data.size as BinderGridSize) : '3x3',
    language: isValidLanguage(data.language) ? data.language : 'pt',
    listText: typeof data.listText === 'string' ? data.listText.slice(0, 100000) : '',
    createdAt: toMillis(data.createdAt, now),
    updatedAt: toMillis(data.updatedAt, now),
  };
}

export async function fetchMemberProfile(uid: string): Promise<MemberProfileSummary | null> {
  const safeUid = sanitizeDocId(uid);
  const path = `members/${safeUid}`;
  try {
    const snap = await getDoc(doc(db, 'members', safeUid));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      id: snap.id,
      name: typeof data.name === 'string' ? data.name : '',
      nickname: typeof data.nickname === 'string' ? data.nickname : '',
      role: typeof data.role === 'string' ? data.role : '',
      avatarSprite: typeof data.avatarSprite === 'string' ? data.avatarSprite : undefined,
    };
  } catch {
    // User might not be registered in the Team Spirits members roster; fail quietly.
    return null;
  }
}

export async function loadCloudBindersSnapshot(uid: string): Promise<CloudUserBindersSnapshot> {
  const safeUid = sanitizeDocId(uid);
  const userDocPath = `pokebinder_users/${safeUid}`;
  const bindersColPath = `pokebinder_users/${safeUid}/binders`;

  let hasUserStateDoc = false;
  let activeBinderId = '';
  let trayCards: CompactTrayItem[] = [];

  try {
    const userSnap = await getDoc(doc(db, 'pokebinder_users', safeUid));
    if (userSnap.exists()) {
      hasUserStateDoc = true;
      const d = userSnap.data();
      activeBinderId = typeof d.activeBinderId === 'string' ? d.activeBinderId : '';
      trayCards = parseCloudTray(d.trayCards);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userDocPath);
  }

  const binders: BinderRecord[] = [];
  try {
    const bindersSnap = await getDocs(
      query(collection(db, 'pokebinder_users', safeUid, 'binders'), limit(50)),
    );
    bindersSnap.forEach((docSnap) => {
      binders.push(parseCloudBinderDoc(docSnap.id, docSnap.data()));
    });
    binders.sort((a, b) => a.createdAt - b.createdAt);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, bindersColPath);
  }

  return {
    hasUserStateDoc,
    activeBinderId,
    trayCards,
    binders,
  };
}

export function subscribeToCloudBinders(
  uid: string,
  callbacks: {
    onBindersChange: (binders: BinderRecord[]) => void;
    onUserStateChange: (state: { activeBinderId: string; trayCards: CompactTrayItem[] }) => void;
    onError: (error: Error) => void;
  },
): Unsubscribe {
  const safeUid = sanitizeDocId(uid);
  const userDocPath = `pokebinder_users/${safeUid}`;
  const bindersColPath = `pokebinder_users/${safeUid}/binders`;

  const unsubUser = onSnapshot(
    doc(db, 'pokebinder_users', safeUid),
    (snap) => {
      if (!snap.exists()) return;
      const d = snap.data();
      callbacks.onUserStateChange({
        activeBinderId: typeof d.activeBinderId === 'string' ? d.activeBinderId : '',
        trayCards: parseCloudTray(d.trayCards),
      });
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, userDocPath);
      } catch (wrapped) {
        callbacks.onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );

  const unsubBinders = onSnapshot(
    query(collection(db, 'pokebinder_users', safeUid, 'binders'), limit(50)),
    (snapshot) => {
      const next: BinderRecord[] = [];
      snapshot.forEach((docSnap) => {
        next.push(parseCloudBinderDoc(docSnap.id, docSnap.data()));
      });
      next.sort((a, b) => a.createdAt - b.createdAt);
      callbacks.onBindersChange(next);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, bindersColPath);
      } catch (wrapped) {
        callbacks.onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );

  return () => {
    unsubUser();
    unsubBinders();
  };
}

export async function saveBinderToCloud(
  uid: string,
  binder: BinderRecord,
  isNew: boolean,
): Promise<void> {
  const safeUid = sanitizeDocId(uid);
  const safeBinderId = sanitizeDocId(binder.id);
  const path = `pokebinder_users/${safeUid}/binders/${safeBinderId}`;
  const ref = doc(db, 'pokebinder_users', safeUid, 'binders', safeBinderId);

  const sanitizedName = binder.name.trim().slice(0, 100) || 'Minha Binder';
  const sanitizedList = binder.listText.slice(0, 100000);

  try {
    if (isNew) {
      await setDoc(ref, {
        id: safeBinderId,
        ownerId: safeUid,
        name: sanitizedName,
        size: binder.size,
        language: binder.language,
        listText: sanitizedList,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        name: sanitizedName,
        size: binder.size,
        language: binder.language,
        listText: sanitizedList,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(
      error,
      isNew ? OperationType.CREATE : OperationType.UPDATE,
      path,
    );
  }
}

export async function deleteBinderFromCloud(uid: string, binderId: string): Promise<void> {
  const safeUid = sanitizeDocId(uid);
  const safeBinderId = sanitizeDocId(binderId);
  const path = `pokebinder_users/${safeUid}/binders/${safeBinderId}`;
  try {
    await deleteDoc(doc(db, 'pokebinder_users', safeUid, 'binders', safeBinderId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveUserStateToCloud(
  uid: string,
  activeBinderId: string,
  trayCards: TrayCardItem[],
  isNewUserDoc: boolean,
): Promise<void> {
  const safeUid = sanitizeDocId(uid);
  const safeActiveId = activeBinderId ? sanitizeDocId(activeBinderId) : '';
  const path = `pokebinder_users/${safeUid}`;
  const ref = doc(db, 'pokebinder_users', safeUid);
  const compactTray = compactTrayForCloud(trayCards);

  try {
    if (isNewUserDoc) {
      await setDoc(ref, {
        userId: safeUid,
        activeBinderId: safeActiveId,
        trayCards: compactTray,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        activeBinderId: safeActiveId,
        trayCards: compactTray,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(
      error,
      isNewUserDoc ? OperationType.CREATE : OperationType.UPDATE,
      path,
    );
  }
}

export async function uploadLocalBindersBatch(
  uid: string,
  binders: BinderRecord[],
  activeBinderId: string,
  trayCards: TrayCardItem[],
  hasUserStateDoc: boolean,
): Promise<void> {
  const safeUid = sanitizeDocId(uid);
  const path = `pokebinder_users/${safeUid}/binders`;
  try {
    const batch = writeBatch(db);
    for (const binder of binders.slice(0, 50)) {
      const safeBinderId = sanitizeDocId(binder.id);
      const ref = doc(db, 'pokebinder_users', safeUid, 'binders', safeBinderId);
      batch.set(ref, {
        id: safeBinderId,
        ownerId: safeUid,
        name: binder.name.trim().slice(0, 100) || 'Minha Binder',
        size: binder.size,
        language: binder.language,
        listText: binder.listText.slice(0, 100000),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const userRef = doc(db, 'pokebinder_users', safeUid);
    const safeActiveId = activeBinderId ? sanitizeDocId(activeBinderId) : '';
    const compactTray = compactTrayForCloud(trayCards);
    if (hasUserStateDoc) {
      batch.update(userRef, {
        activeBinderId: safeActiveId,
        trayCards: compactTray,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(userRef, {
        userId: safeUid,
        activeBinderId: safeActiveId,
        trayCards: compactTray,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
