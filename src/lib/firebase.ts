import { deleteApp, initializeApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  getAuth,
  GoogleAuthProvider,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const googleAuthProvider = new GoogleAuthProvider();
googleAuthProvider.setCustomParameters({ prompt: 'select_account' });
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

export {
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
};

export interface ProvisionAuthUserResult {
  status: 'created' | 'already_exists' | 'provider_disabled' | 'error';
  uid?: string;
  message?: string;
}

/**
 * Creates a Firebase Auth email/password account using an isolated secondary app instance
 * so the active Super Admin session is not signed out.
 */
export async function createSecondaryAuthUser(
  email: string,
  password: string,
  displayName: string
): Promise<ProvisionAuthUserResult> {
  const secondaryApp = initializeApp(firebaseConfig, `memberProvision-${Date.now()}`);
  const secondaryAuth = getAuth(secondaryApp);
  try {
    const cred = await createUserWithEmailAndPassword(secondaryAuth, email, password);
    if (displayName.trim()) {
      await updateProfile(cred.user, { displayName: displayName.trim() }).catch(() => undefined);
    }
    await sendEmailVerification(cred.user).catch(() => undefined);
    await signOut(secondaryAuth).catch(() => undefined);
    return { status: 'created', uid: cred.user.uid };
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code || '';
    if (code === 'auth/email-already-in-use') {
      return {
        status: 'already_exists',
        message: 'Account already exists in Firebase Auth; role grant has been attached to their email.',
      };
    }
    if (code === 'auth/operation-not-allowed') {
      return {
        status: 'provider_disabled',
        message: 'Email/Password sign-in is disabled in Firebase Console. Role grant saved for Google sign-in.',
      };
    }
    return {
      status: 'error',
      message: err instanceof Error ? err.message : 'Unable to create auth password login.',
    };
  } finally {
    await deleteApp(secondaryApp).catch(() => undefined);
  }
}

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

export async function testFirestoreConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
    return false;
  }
}

testFirestoreConnection();
