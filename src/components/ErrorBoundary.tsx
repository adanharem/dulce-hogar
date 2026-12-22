import React from 'react';
import { RefreshCw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex h-full w-full flex-col items-center justify-center bg-[#1b0d12] p-6 text-center text-[#fff8f0]">
          <div className="max-w-sm rounded-3xl border border-white/15 bg-white/5 p-6 shadow-2xl">
            <h2 className="font-display text-xl font-bold">Algo salió inesperado</h2>
            <p className="mt-2 text-xs text-rose-100/80">
              Recarga la página para volver a tu casita de jengibre. Tu sala y decoración están guardadas.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-4 inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-rose-500 to-amber-500 px-5 py-2.5 text-xs font-extrabold text-white shadow-lg"
            >
              <RefreshCw className="h-4 w-4" />
              Recargar aplicación
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
