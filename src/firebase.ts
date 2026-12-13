import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  type Auth,
  type User,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  setDoc,
  type Firestore,
} from 'firebase/firestore';
import { getStorage, type FirebaseStorage } from 'firebase/storage';
import type { EdificeSnapshot } from './types/himara';

export const FIREBASE_PROJECT_NAME = 'Himara Boutique';
export const CLOUDFLARE_PROJECT_NAME = 'Cloudflare Dashboard Pro';

export interface FirebasePublicClientConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
}

const envConfig: FirebasePublicClientConfig = {
  apiKey: (import.meta.env.VITE_FIREBASE_API_KEY || '').trim(),
  authDomain: (import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || '').trim(),
  projectId: (import.meta.env.VITE_FIREBASE_PROJECT_ID || '').trim(),
  storageBucket: (import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || '').trim(),
  messagingSenderId: (import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '').trim(),
  appId: (import.meta.env.VITE_FIREBASE_APP_ID || '').trim(),
};

let activeConfig: FirebasePublicClientConfig = { ...envConfig };
let cachedApp: FirebaseApp | null = null;
let cachedAuth: Auth | null = null;
let cachedDb: Firestore | null = null;
let cachedStorage: FirebaseStorage | null = null;

export const googleProvider = new GoogleAuthProvider();

export function getFirebaseConfig(): FirebasePublicClientConfig {
  return { ...activeConfig };
}

export function isFirebaseConfigured(): boolean {
  return Boolean(activeConfig.apiKey && activeConfig.projectId);
}

function ensureFirebaseServices(): {
  app: FirebaseApp;
  auth: Auth;
  db: Firestore;
  storage: FirebaseStorage;
} | null {
  if (!isFirebaseConfigured()) {
    return null;
  }
  if (!cachedApp) {
    cachedApp = getApps().length ? getApp() : initializeApp(activeConfig);
    cachedAuth = getAuth(cachedApp);
    cachedDb = (() => {
      try {
        return initializeFirestore(cachedApp, {
          experimentalAutoDetectLongPolling: true,
        });
      } catch {
        return getFirestore(cachedApp);
      }
    })();
    cachedStorage = getStorage(cachedApp);
  }
  return {
    app: cachedApp,
    auth: cachedAuth!,
    db: cachedDb!,
    storage: cachedStorage!,
  };
}

export function configureFirebaseFromPublicConfig(
  incoming?: Partial<FirebasePublicClientConfig> | null
): Auth | null {
  if (incoming && incoming.apiKey && incoming.projectId && !isFirebaseConfigured()) {
    activeConfig = {
      apiKey: incoming.apiKey.trim(),
      authDomain: (incoming.authDomain || `${incoming.projectId}.firebaseapp.com`).trim(),
      projectId: incoming.projectId.trim(),
      storageBucket: (incoming.storageBucket || `${incoming.projectId}.firebasestorage.app`).trim(),
      messagingSenderId: (incoming.messagingSenderId || '').trim(),
      appId: (incoming.appId || '').trim(),
    };
  }
  return ensureFirebaseServices()?.auth ?? null;
}

export function getFirebaseAuthInstance(): Auth | null {
  return ensureFirebaseServices()?.auth ?? null;
}

export const firebaseConfig = activeConfig;
export const auth: Auth | null = ensureFirebaseServices()?.auth ?? null;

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
  const currentAuth = getFirebaseAuthInstance();
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: currentAuth?.currentUser?.uid,
      email: currentAuth?.currentUser?.email,
      emailVerified: currentAuth?.currentUser?.emailVerified,
      isAnonymous: currentAuth?.currentUser?.isAnonymous,
      tenantId: currentAuth?.currentUser?.tenantId,
      providerInfo:
        currentAuth?.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testFirebaseConnection(): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return false;
  }
  const services = ensureFirebaseServices();
  if (!services) return false;
  try {
    await getDocFromServer(doc(services.db, 'test', 'connection'));
    return true;
  } catch {
    return false;
  }
}

export async function signInWithHimaraGoogle(): Promise<User> {
  const services = ensureFirebaseServices();
  if (!services) {
    throw new Error(
      "La variable FIREBASE_WEB_API_KEY (ou VITE_FIREBASE_API_KEY) n'est pas configurée sur le serveur."
    );
  }
  const result = await signInWithPopup(services.auth, googleProvider);
  return result.user;
}

export async function signOutFromHimara(): Promise<void> {
  const services = ensureFirebaseServices();
  if (!services) return;
  await signOut(services.auth);
}

const EDIFICE_COLLECTION = 'himara_edifice';
const EDIFICE_DOC_ID = 'main';

export async function saveEdificeToFirestore(snapshot: EdificeSnapshot): Promise<void> {
  const services = ensureFirebaseServices();
  if (!services) {
    throw new Error(
      "La variable FIREBASE_WEB_API_KEY (ou VITE_FIREBASE_API_KEY) n'est pas configurée sur le serveur."
    );
  }
  const docPath = `${EDIFICE_COLLECTION}/${EDIFICE_DOC_ID}`;
  try {
    const cleanSnapshot = JSON.parse(JSON.stringify(snapshot)) as EdificeSnapshot;
    await setDoc(
      doc(services.db, EDIFICE_COLLECTION, EDIFICE_DOC_ID),
      {
        ...cleanSnapshot,
        updatedAtIso: new Date().toISOString(),
        updatedByEmail: services.auth.currentUser?.email || null,
      },
      { merge: true }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, docPath);
  }
}

export async function loadEdificeFromFirestore(options?: {
  silent?: boolean;
}): Promise<Partial<EdificeSnapshot> | null> {
  const services = ensureFirebaseServices();
  if (!services) {
    if (options?.silent) return null;
    throw new Error(
      "La variable FIREBASE_WEB_API_KEY (ou VITE_FIREBASE_API_KEY) n'est pas configurée sur le serveur."
    );
  }
  const docPath = `${EDIFICE_COLLECTION}/${EDIFICE_DOC_ID}`;
  try {
    const snap = await getDoc(doc(services.db, EDIFICE_COLLECTION, EDIFICE_DOC_ID));
    if (!snap.exists()) return null;
    return snap.data() as Partial<EdificeSnapshot>;
  } catch (error) {
    if (options?.silent) {
      return null;
    }
    handleFirestoreError(error, OperationType.GET, docPath);
  }
}
