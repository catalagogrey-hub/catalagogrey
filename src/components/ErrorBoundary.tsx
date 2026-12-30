import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import type { FirestoreErrorInfo } from '../firebase';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
  isPermissionError: boolean;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = {
      hasError: false,
      message: '',
      isPermissionError: false,
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let message = 'Ocurrió un problema inesperado al cargar la tienda.';
    let isPermissionError = false;

    try {
      const parsed = JSON.parse(error.message) as Partial<FirestoreErrorInfo>;
      if (parsed && typeof parsed.error === 'string' && parsed.operationType) {
        if (parsed.error.toLowerCase().includes('permission')) {
          isPermissionError = true;
          message = 'No tienes permisos suficientes para realizar esta acción.';
        } else if (parsed.error.toLowerCase().includes('quota')) {
          message =
            'Se alcanzó temporalmente el límite diario de la base de datos. Intenta nuevamente más tarde.';
        } else {
          message = parsed.error;
        }
      }
    } catch {
      if (error.message) {
        message = error.message;
      }
    }

    return {
      hasError: true,
      message,
      isPermissionError,
    };
  }

  componentDidCatch(error: Error) {
    console.error('Grey Beauty ErrorBoundary caught:', error);
  }

  handleReload = () => {
    this.setState({ hasError: false, message: '', isPermissionError: false });
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FCF9FA] px-4 text-[#2D2226]">
        <div className="w-full max-w-md rounded-2xl border border-[#EFE6E9] bg-white p-6 sm:p-8 text-center shadow-lg">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#F7EEF1] text-[#8C4D62]">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <h1 className="mt-4 font-serif text-2xl font-semibold text-[#5A2638]">
            {this.state.isPermissionError ? 'Acceso restringido' : 'Algo salió mal'}
          </h1>
          <p className="mt-2 text-sm text-[#6E565F] leading-relaxed">
            {this.state.message}
          </p>
          <button
            type="button"
            onClick={this.handleReload}
            className="mt-6 inline-flex h-11 items-center justify-center gap-2 rounded-full bg-[#9A6B78] px-6 text-xs font-semibold uppercase tracking-wider text-white hover:bg-[#825461] transition-colors"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Recargar página</span>
          </button>
        </div>
      </div>
    );
  }
}
