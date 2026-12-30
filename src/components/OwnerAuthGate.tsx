import React from 'react';
import { ArrowLeft, Lock, LogOut, ShieldAlert, Loader2 } from 'lucide-react';
import type { User } from 'firebase/auth';

interface OwnerAuthGateProps {
  authReady: boolean;
  user: User | null;
  isAuthorized: boolean;
  authError: string | null;
  isSigningIn: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  onBackToStore: () => void;
}

export const OwnerAuthGate: React.FC<OwnerAuthGateProps> = ({
  authReady,
  user,
  isAuthorized,
  authError,
  isSigningIn,
  onSignIn,
  onSignOut,
  onBackToStore,
}) => {
  if (authReady && isAuthorized) return null;

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#FCF9FA] px-4 py-10 text-[#2D2226]">
      <div className="w-full max-w-md rounded-2xl border border-[#EFE6E9] bg-white p-6 sm:p-8 shadow-[0_14px_40px_rgba(106,53,72,0.08)] text-center">
        <p className="font-serif text-2xl font-bold text-[#6A3548]">
          Grey Beauty<span className="text-[#B07A8B]">.</span>
        </p>

        {!authReady ? (
          <div className="py-10 flex flex-col items-center gap-3 text-[#7D666E]">
            <Loader2 className="h-6 w-6 animate-spin text-[#9A6B78]" />
            <p className="text-sm">Verificando acceso...</p>
          </div>
        ) : user && !isAuthorized ? (
          <div className="mt-5 space-y-4">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#FBECEF] text-[#B4536F]">
              <ShieldAlert className="h-6 w-6" />
            </div>
            <div>
              <h1 className="font-serif text-2xl font-semibold text-[#5A2638]">
                Acceso restringido
              </h1>
              <p className="mt-2 text-sm text-[#6E565F] leading-relaxed">
                El inventario es privado y solo puede administrarse con la cuenta autorizada de la dueña.
              </p>
              <p className="mt-2 text-xs text-[#8C6E78] break-all">
                Sesión actual: <span className="font-semibold text-[#5A2638]">{user.email}</span>
              </p>
            </div>

            <div className="pt-2 space-y-2.5">
              <button
                type="button"
                onClick={onSignOut}
                className="w-full h-11 rounded-full bg-[#9A6B78] hover:bg-[#825461] text-white text-xs font-semibold uppercase tracking-wider inline-flex items-center justify-center gap-2 transition-colors"
              >
                <LogOut className="h-4 w-4" />
                <span>Cerrar sesión y cambiar de cuenta</span>
              </button>
              <button
                type="button"
                onClick={onBackToStore}
                className="w-full h-10 rounded-full border border-[#E6D1D8] text-xs font-semibold text-[#6A3548] hover:bg-[#F7EEF1] inline-flex items-center justify-center gap-1.5 transition-colors"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Volver a la tienda</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-5 space-y-4">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#F7EEF1] text-[#7C4256]">
              <Lock className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-serif text-2xl font-semibold text-[#5A2638]">
                Panel de Inventario
              </h1>
              <p className="mt-2 text-sm text-[#6E565F] leading-relaxed">
                Inicia sesión con la cuenta de Google de la tienda para editar productos, precios y stock en Firebase.
              </p>
            </div>

            {authError && (
              <p className="rounded-xl border border-[#F2CFD9] bg-[#FDF2F5] px-3.5 py-2.5 text-xs text-[#9E3958]">
                {authError}
              </p>
            )}

            <div className="pt-2 space-y-2.5">
              <button
                type="button"
                disabled={isSigningIn}
                onClick={onSignIn}
                className="w-full h-11 rounded-full bg-[#6A3548] hover:bg-[#522435] disabled:opacity-60 text-white text-xs font-semibold uppercase tracking-wider inline-flex items-center justify-center gap-2 transition-colors"
              >
                {isSigningIn && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{isSigningIn ? 'Abriendo Google...' : 'Iniciar sesión con Google'}</span>
              </button>
              <button
                type="button"
                onClick={onBackToStore}
                className="w-full h-10 rounded-full border border-[#E6D1D8] text-xs font-semibold text-[#6A3548] hover:bg-[#F7EEF1] inline-flex items-center justify-center gap-1.5 transition-colors"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Volver a la tienda</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
