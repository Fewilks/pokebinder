import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Cloud,
  CloudOff,
  Loader2,
  LogIn,
  LogOut,
  RefreshCw,
  ShieldCheck,
  UploadCloud,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type { MemberProfileSummary } from '../services/cloudBinders';

export type CloudSyncStatus = 'local' | 'syncing' | 'synced' | 'error';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: User | null;
  memberProfile: MemberProfileSummary | null;
  syncStatus: CloudSyncStatus;
  syncError: string | null;
  authError: string | null;
  isSigningIn: boolean;
  binderCount: number;
  onSignInGoogle: () => void;
  onSignOut: () => void;
  onForceSyncUpload: () => void;
  onForceSyncDownload: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  user,
  memberProfile,
  syncStatus,
  syncError,
  authError,
  isSigningIn,
  binderCount,
  onSignInGoogle,
  onSignOut,
  onForceSyncUpload,
  onForceSyncDownload,
}) => {
  React.useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const isPermissionDenied = Boolean(
    syncError && /Missing or insufficient permissions|PERMISSION_DENIED/i.test(syncError),
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 dark:bg-black/80 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-2xl bg-white dark:bg-[#121620] border border-slate-200 dark:border-white/12 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-slate-200 dark:border-white/10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-amber-400/20 dark:bg-amber-400/15 text-amber-600 dark:text-amber-400">
              {user ? <Cloud className="w-4 h-4" /> : <LogIn className="w-4 h-4" />}
            </div>
            <div>
              <h3 id="auth-modal-title" className="text-base font-bold text-slate-900 dark:text-white">
                {user ? 'Conta & Nuvem Firebase' : 'Entrar para Salvar na Nuvem'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Sincronize suas pastas entre celular e computador
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {!user ? (
            <>
              <div className="rounded-xl bg-slate-50 dark:bg-[#0B0D12] border border-slate-200 dark:border-white/10 p-4 space-y-2.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                <p className="font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
                  <span>Suas binders disponíveis em qualquer dispositivo</span>
                </p>
                <p>
                  Ao entrar com sua conta Google, todas as suas pastas ({binderCount} atuais neste navegador), cartas faltantes e bandeja ficam salvas no banco Firebase e sincronizam automaticamente quando você acessar de outro aparelho.
                </p>
              </div>

              {authError && (
                <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-start gap-2.5 text-xs text-rose-700 dark:text-rose-200">
                  <AlertTriangle className="w-4 h-4 text-rose-500 dark:text-rose-400 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="font-semibold">Não foi possível concluir o login</p>
                    <p className="leading-relaxed">{authError}</p>
                  </div>
                </div>
              )}

              <button
                type="button"
                disabled={isSigningIn}
                onClick={onSignInGoogle}
                className="w-full inline-flex items-center justify-center gap-2.5 px-4 py-3 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-60 text-slate-950 text-sm font-semibold transition-colors cursor-pointer"
              >
                {isSigningIn ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Conectando com Google…</span>
                  </>
                ) : (
                  <>
                    <LogIn className="w-4 h-4" />
                    <span>Entrar com Google</span>
                  </>
                )}
              </button>

              <p className="text-[11px] text-center text-slate-500 dark:text-slate-400">
                Suas pastas locais existentes serão preservadas e enviadas para sua conta na nuvem.
              </p>
            </>
          ) : (
            <>
              {/* Signed-In User Card */}
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#0B0D12] border border-slate-200 dark:border-white/10 flex items-center gap-3.5">
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName ?? 'Avatar'}
                    referrerPolicy="no-referrer"
                    className="w-11 h-11 rounded-full border border-amber-400/50 object-cover shrink-0"
                  />
                ) : (
                  <div className="w-11 h-11 rounded-full bg-amber-400/20 text-amber-600 dark:text-amber-300 font-bold flex items-center justify-center shrink-0">
                    {(user.displayName || user.email || 'U').charAt(0).toUpperCase()}
                  </div>
                )}

                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                    {memberProfile?.nickname || user.displayName || 'Treinador'}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    {user.email}
                  </p>
                  {memberProfile && (
                    <p className="text-[11px] font-mono text-amber-600 dark:text-amber-300 mt-0.5 truncate">
                      Team Spirits · {memberProfile.role}
                    </p>
                  )}
                </div>
              </div>

              {/* Sync Status Box */}
              <div className="p-3.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-white/[0.02] flex items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2">
                  {syncStatus === 'syncing' && (
                    <>
                      <Loader2 className="w-4 h-4 text-amber-500 animate-spin shrink-0" />
                      <span className="text-slate-700 dark:text-slate-200 font-medium">
                        Sincronizando com Firebase…
                      </span>
                    </>
                  )}
                  {syncStatus === 'synced' && (
                    <>
                      <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                      <span className="text-emerald-700 dark:text-emerald-300 font-medium">
                        Tudo salvo na nuvem ({binderCount} {binderCount === 1 ? 'pasta' : 'pastas'})
                      </span>
                    </>
                  )}
                  {syncStatus === 'error' && (
                    <>
                      <CloudOff className="w-4 h-4 text-rose-500 shrink-0" />
                      <span className="text-rose-600 dark:text-rose-300 font-medium">
                        Falha na sincronização
                      </span>
                    </>
                  )}
                  {syncStatus === 'local' && (
                    <>
                      <Cloud className="w-4 h-4 text-slate-400 shrink-0" />
                      <span className="text-slate-600 dark:text-slate-400">
                        Conectado
                      </span>
                    </>
                  )}
                </div>
              </div>

              {syncError && (
                <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-700 dark:text-rose-200 space-y-1.5">
                  <p className="font-semibold flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0" />
                    <span>
                      {isPermissionDenied
                        ? 'Permissão pendente nas regras do Firestore'
                        : 'Erro ao sincronizar'}
                    </span>
                  </p>
                  <p className="leading-relaxed">
                    {isPermissionDenied
                      ? 'Seu projeto team-spirits-d89e1 ainda não autorizou a coleção pokebinder_users. Copie e publique as regras do arquivo firestore.rules no Firebase Console.'
                      : syncError}
                  </p>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={onForceSyncUpload}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-white/[0.06] dark:hover:bg-white/[0.12] text-slate-800 dark:text-slate-100 border border-slate-300 dark:border-white/10 text-xs font-medium transition-colors cursor-pointer"
                >
                  <UploadCloud className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400" />
                  <span>Enviar p/ Nuvem</span>
                </button>
                <button
                  type="button"
                  onClick={onForceSyncDownload}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-white/[0.06] dark:hover:bg-white/[0.12] text-slate-800 dark:text-slate-100 border border-slate-300 dark:border-white/10 text-xs font-medium transition-colors cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5 text-emerald-500 dark:text-emerald-400" />
                  <span>Atualizar da Nuvem</span>
                </button>
              </div>

              <button
                type="button"
                onClick={onSignOut}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-300 border border-rose-500/25 text-xs font-semibold transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>Sair da Conta</span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
