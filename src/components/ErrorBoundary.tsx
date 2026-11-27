import React, { Component, ErrorInfo, ReactNode } from 'react';
import { extractErrorDetails, recordToErrorConsole } from '../utils/errorConsole';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    errorMessage: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      errorMessage: error.message || 'An unexpected error occurred.',
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    const { errorCode, errorMessage } = extractErrorDetails(error);
    recordToErrorConsole({
      service: 'App',
      errorCode,
      errorMessage,
      operation: 'render',
      path: null,
      sourceComponent: 'ErrorBoundary',
    });
    console.error('Uncaught error:', error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="w-screen h-screen bg-slate-950 text-white flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white/10 backdrop-blur-xl border border-white/20 rounded-3xl p-6 space-y-4">
            <h2 className="text-lg font-semibold text-rose-300">Something went wrong</h2>
            <p className="text-xs text-white/80 break-words">{this.state.errorMessage}</p>
            <button
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-xs font-medium text-white cursor-pointer"
            >
              Reload App
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
