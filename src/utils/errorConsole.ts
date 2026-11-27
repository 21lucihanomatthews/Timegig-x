export interface ErrorConsoleEntry {
  id: string;
  service: string;
  errorCode: string;
  errorMessage: string;
  operation: string;
  path: string | null;
  timestamp: string;
  sourceComponent: string;
  occurrenceCount: number;
}

export interface RecordErrorInput {
  service: string;
  errorCode: string;
  errorMessage: string;
  operation: string;
  path: string | null;
  sourceComponent: string;
}

interface GlobalErrorConsoleStore {
  entries: ErrorConsoleEntry[];
  record: (entry: ErrorConsoleEntry) => void;
}

declare global {
  interface Window {
    __ERROR_CONSOLE__?: GlobalErrorConsoleStore;
  }
}

const errorMap = new Map<string, ErrorConsoleEntry>();

function getOrInitGlobalStore(): GlobalErrorConsoleStore | null {
  if (typeof window === 'undefined') return null;
  if (!window.__ERROR_CONSOLE__) {
    window.__ERROR_CONSOLE__ = {
      entries: [],
      record: () => {
        // Hookable by host/devtools
      },
    };
  }
  return window.__ERROR_CONSOLE__;
}

export function extractErrorDetails(error: unknown): { errorCode: string; errorMessage: string } {
  if (error && typeof error === 'object') {
    const maybeCode = 'code' in error ? String((error as { code?: unknown }).code ?? '') : '';
    const maybeMessage =
      error instanceof Error
        ? error.message
        : 'message' in error
        ? String((error as { message?: unknown }).message ?? '')
        : String(error);

    let inferredCode = maybeCode;
    if (!inferredCode && maybeMessage.toLowerCase().includes('missing or insufficient permissions')) {
      inferredCode = 'permission-denied';
    } else if (!inferredCode && maybeMessage.toLowerCase().includes('client is offline')) {
      inferredCode = 'unavailable';
    } else if (!inferredCode) {
      inferredCode = 'unknown';
    }

    return {
      errorCode: inferredCode,
      errorMessage: maybeMessage || 'An unexpected error occurred.',
    };
  }

  return {
    errorCode: 'unknown',
    errorMessage: typeof error === 'string' && error.trim() ? error : 'An unexpected error occurred.',
  };
}

export function formatUserFriendlyError(error: unknown, fallbackMessage: string): string {
  const { errorCode, errorMessage } = extractErrorDetails(error);
  const lowerMsg = errorMessage.toLowerCase();

  if (errorCode === 'permission-denied' || lowerMsg.includes('missing or insufficient permissions')) {
    return 'Permission denied. Please verify your email and ensure the post or application is still active.';
  }
  if (errorCode === 'unauthenticated' || lowerMsg.includes('unauthenticated')) {
    return 'Please sign in to your account to continue.';
  }
  if (errorCode === 'unavailable' || lowerMsg.includes('client is offline') || lowerMsg.includes('network')) {
    return 'Network connection issue. Please check your internet connection and try again.';
  }
  if (errorCode === 'not-found') {
    return 'The requested record could not be found or was already removed.';
  }
  if (errorCode === 'failed-precondition') {
    return 'This item changed while you were viewing it. Please refresh and try again.';
  }
  if (errorCode === 'auth/popup-closed-by-user') {
    return 'Google sign-in was cancelled before completing.';
  }
  if (errorCode === 'auth/popup-blocked') {
    return 'Sign-in popup was blocked by the browser. Please allow popups and try again.';
  }
  if (errorCode === 'auth/email-already-in-use') {
    return 'An account with this email already exists. Please sign in instead.';
  }
  if (errorCode === 'auth/invalid-email') {
    return 'Please enter a valid email address.';
  }
  if (errorCode === 'auth/weak-password') {
    return 'Password must be at least 6 characters long.';
  }
  if (
    errorCode === 'auth/invalid-credential' ||
    errorCode === 'auth/wrong-password' ||
    errorCode === 'auth/user-not-found'
  ) {
    return 'Invalid email or password. Please check your credentials and try again.';
  }
  if (errorCode === 'auth/too-many-requests') {
    return 'Too many attempts. Please wait a moment and try again.';
  }
  if (errorCode === 'auth/operation-not-allowed') {
    return 'Email/Password sign-in is not enabled yet in Firebase Console Authentication settings.';
  }
  if (errorCode === 'auth/user-disabled') {
    return 'This account has been disabled.';
  }
  if (errorCode === 'auth/network-request-failed') {
    return 'Network error during authentication. Please check your connection and try again.';
  }
  if (errorCode === 'auth/account-exists-with-different-credential') {
    return 'This email is already linked to another sign-in method. Please sign in with the method you used originally (Google or Email/Password).';
  }

  return fallbackMessage || errorMessage;
}

export function recordToErrorConsole(input: RecordErrorInput): ErrorConsoleEntry {
  const key = [
    input.service,
    input.errorCode,
    input.operation,
    input.path ?? '',
    input.sourceComponent,
    input.errorMessage,
  ].join('::');

  const nowIso = new Date().toISOString();
  const existing = errorMap.get(key);

  const entry: ErrorConsoleEntry = existing
    ? {
        ...existing,
        timestamp: nowIso,
        occurrenceCount: existing.occurrenceCount + 1,
      }
    : {
        id: `err_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        service: input.service,
        errorCode: input.errorCode,
        errorMessage: input.errorMessage,
        operation: input.operation,
        path: input.path,
        timestamp: nowIso,
        sourceComponent: input.sourceComponent,
        occurrenceCount: 1,
      };

  errorMap.set(key, entry);

  const store = getOrInitGlobalStore();
  if (store) {
    const idx = store.entries.findIndex((item) => item.id === entry.id);
    if (idx >= 0) {
      store.entries[idx] = entry;
    } else {
      store.entries.push(entry);
    }
    try {
      store.record(entry);
    } catch {
      // Ignore external hook errors
    }
    try {
      window.dispatchEvent(new CustomEvent('app:error-console', { detail: entry }));
    } catch {
      // Ignore event dispatch errors
    }
  }

  console.error('[ErrorConsole]', entry);
  return entry;
}

export function getErrorConsoleEntries(): ErrorConsoleEntry[] {
  return Array.from(errorMap.values());
}
