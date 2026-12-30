import {
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import type {UserWorkspace} from '../types/compass';
import {db, handleFirestoreError, OperationType} from './firebase';

const MAX_PHOTO_DATA_URL_LENGTH = 200_000;

/**
 * Recursively strips `undefined` values because Firestore rejects them,
 * and caps oversized embedded photo data URLs so documents stay well below 1 MiB.
 */
export function sanitizeWorkspaceForFirestore(ws: UserWorkspace): UserWorkspace {
  const safePhoto =
    ws.profile.photoUrl && ws.profile.photoUrl.length > MAX_PHOTO_DATA_URL_LENGTH
      ? ''
      : ws.profile.photoUrl;

  const trimmedWorkspace: UserWorkspace = {
    ...ws,
    profile: {
      ...ws.profile,
      photoUrl: safePhoto,
    },
  };

  return stripUndefinedDeep(trimmedWorkspace) as UserWorkspace;
}

function stripUndefinedDeep(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value
      .filter((item) => item !== undefined)
      .map((item) => stripUndefinedDeep(item));
  }
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (val !== undefined) {
        out[key] = stripUndefinedDeep(val);
      }
    }
    return out;
  }
  return value;
}

export function serializeWorkspaceHash(ws: UserWorkspace): string {
  return JSON.stringify(sanitizeWorkspaceForFirestore(ws));
}

export async function fetchUserWorkspaceFromCloud(uid: string): Promise<UserWorkspace | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    const data = snap.data() as {workspace?: UserWorkspace} | undefined;
    return data?.workspace ?? null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveUserWorkspaceToCloud(ws: UserWorkspace): Promise<void> {
  const path = `users/${ws.userId}`;
  const cleanWorkspace = sanitizeWorkspaceForFirestore(ws);
  try {
    await setDoc(
      doc(db, 'users', ws.userId),
      {
        userId: ws.userId,
        workspace: cleanWorkspace,
        updatedAt: serverTimestamp(),
      },
      {merge: true}
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeUserWorkspace(
  uid: string,
  onWorkspace: (ws: UserWorkspace) => void,
  onPermissionOrSyncError: (message: string) => void
): Unsubscribe {
  const path = `users/${uid}`;
  return onSnapshot(
    doc(db, 'users', uid),
    (snap) => {
      if (!snap.exists()) return;
      const data = snap.data() as {workspace?: UserWorkspace} | undefined;
      if (data?.workspace) {
        onWorkspace(data.workspace);
      }
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (structuredErr) {
        onPermissionOrSyncError(
          structuredErr instanceof Error ? structuredErr.message : String(structuredErr)
        );
      }
    }
  );
}

export async function deleteUserWorkspaceFromCloud(uid: string): Promise<void> {
  const path = `users/${uid}`;
  try {
    await deleteDoc(doc(db, 'users', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function formatFirebaseAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as {code?: unknown}).code || '')
      : '';

  switch (code) {
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Try signing in instead.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/weak-password':
      return 'Password must be at least 6 characters.';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'Incorrect email or password. Please check your credentials or reset your password.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment and try again.';
    case 'auth/popup-closed-by-user':
      return 'Sign-in popup was closed before completing.';
    case 'auth/popup-blocked':
      return 'Your browser blocked the sign-in popup. Please allow popups for this site and try again.';
    case 'auth/configuration-not-found':
      return 'Firebase Authentication is not initialized yet for life-compass-6b66a. Open Firebase Console → Authentication → click "Get started", then enable Email/Password and Google under Sign-in method.';
    case 'auth/operation-not-allowed':
      return 'This sign-in method is not enabled yet in Firebase Console (Authentication → Sign-in method).';
    case 'auth/unauthorized-domain':
      return `Add "${typeof window !== 'undefined' ? window.location.hostname : 'this domain'}" to Firebase Console → Authentication → Settings → Authorized domains.`;
    case 'auth/network-request-failed':
      return 'Network error contacting Firebase. Check your connection and try again.';
    case 'auth/requires-recent-login':
      return 'For security, please sign out and sign back in before deleting your account.';
    default:
      return err instanceof Error ? err.message : 'Authentication failed. Please try again.';
  }
}

export function formatFirestoreUserNotice(rawMessage: string): string {
  if (rawMessage.includes('Quota exceeded')) {
    return 'Firestore daily quota reached. Changes remain saved locally and will sync once quota resets.';
  }
  if (rawMessage.includes('Missing or insufficient permissions') || rawMessage.includes('permission-denied')) {
    return 'Firestore rules blocked cloud sync for your user document. Publish the rules in firestore.rules to your Firebase project (life-compass-6b66a) to enable live cloud sync.';
  }
  if (rawMessage.includes('NOT_FOUND') || rawMessage.includes('database (default) does not exist')) {
    return 'Create the Cloud Firestore database in Firebase Console for life-compass-6b66a to enable live cloud sync.';
  }
  return 'Cloud sync paused. Your changes are still saved locally on this device.';
}
