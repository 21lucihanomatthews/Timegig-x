import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import {
  collection,
  getDocsFromServer,
  getFirestore,
  limit,
  query,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import {
  ErrorConsoleEntry,
  extractErrorDetails,
  formatUserFriendlyError,
  recordToErrorConsole,
} from './utils/errorConsole';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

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

function buildFirestoreErrorInfo(
  error: unknown,
  operationType: OperationType,
  path: string | null
): FirestoreErrorInfo {
  return {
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
}

export function reportFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
  sourceComponent: string,
  fallbackMessage?: string
): { entry: ErrorConsoleEntry; userMessage: string } {
  const errInfo = buildFirestoreErrorInfo(error, operationType, path);
  const { errorCode, errorMessage } = extractErrorDetails(error);

  console.error('Firestore Error: ', JSON.stringify(errInfo));

  const entry = recordToErrorConsole({
    service: 'Firestore',
    errorCode,
    errorMessage,
    operation: operationType,
    path,
    sourceComponent,
  });

  const userMessage = formatUserFriendlyError(
    error,
    fallbackMessage ?? 'Unable to complete the database operation. Please try again.'
  );

  return { entry, userMessage };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
  sourceComponent = 'Firestore'
): never {
  const errInfo = buildFirestoreErrorInfo(error, operationType, path);
  const { errorCode, errorMessage } = extractErrorDetails(error);

  recordToErrorConsole({
    service: 'Firestore',
    errorCode,
    errorMessage,
    operation: operationType,
    path,
    sourceComponent,
  });

  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocsFromServer(
      query(collection(db, 'posts'), where('status', '==', 'live'), limit(1))
    );
  } catch (error) {
    const { errorCode, errorMessage } = extractErrorDetails(error);
    recordToErrorConsole({
      service: 'Firestore',
      errorCode,
      errorMessage,
      operation: OperationType.LIST,
      path: 'posts',
      sourceComponent: 'firebase:testConnection',
    });
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();
