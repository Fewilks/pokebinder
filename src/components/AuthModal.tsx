import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Cloud,
  CloudOff,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  LogIn,
  LogOut,
  Mail,
  RefreshCw,
  ShieldCheck,
  UploadCloud,
  User as UserIcon,
  UserPlus,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { getPokebinderDisplayEmail } from '../firebase';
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
  onClearAuthError: () => void;
  onLogin: (email: string, pin: string) => Promise<void>;
  onRegister: (email: string, pin: string, displayName: string) => Promise<void>;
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
  onClearAuthError,
  onLogin,
  onRegister,
  onSignOut,
  onForceSyncUpload,
  onForceSyncDownload,
}) => {
  const [mode, setMode] = React.useState<'login' | 'register'>('login');
  const [displayName, setDisplayName] = React.useState('');
  const [email, setEmail] = React.useState('');
  const [pin, setPin] = React.useState('');
  const [showPin, setShowPin] = React.useState(false);
  const [localError, setLocalError] = React.useState<string | null>(null);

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setLocalError('Informe um e-mail válido.');
      return;
    }
    if (!/^\d{4}$/.test(pin)) {
      setLocalError('A senha deve ter exatamente 4 dígitos numéricos.');
      return;
    }
    setLocalError(null);
    if (mode === 'login') {
      await onLogin(trimmedEmail, pin);
    } else {
      await onRegister(trimmedEmail, pin, displayName.trim());
    }
  };

  const displayedError = localError || authError;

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
                {user ? 'Conta & Nuvem Firebase' : 'Entrar ou Cadastrar'}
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
              <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#0B0D12] border border-slate-200 dark:border-white/10">
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setLocalError(null);
                    onClearAuthError();
                  }}
                  className={`py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                    mode === 'login'
                      ? 'bg-white dark:bg-[#1D2333] text-slate-900 dark:text-white shadow-xs dark:shadow-none'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>Entrar</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('register');
                    setLocalError(null);
                    onClearAuthError();
                  }}
                  className={`py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                    mode === 'register'
                      ? 'bg-amber-400 text-slate-950'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Cadastrar</span>
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-3.5">
                {mode === 'register' && (
                  <div>
                    <label
                      htmlFor="modal-display-name"
                      className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                    >
                      Nome ou Apelido (opcional)
                    </label>
                    <div className="relative">
                      <UserIcon className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="modal-display-name"
                        type="text"
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        placeholder="Ex: Treinador"
                        className="w-full pl-9 pr-3 py-2 rounded-lg bg-slate-50 dark:bg-[#0B0D12] border border-slate-300 dark:border-white/12 focus:border-amber-400 focus:outline-none text-sm text-slate-900 dark:text-white"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label
                    htmlFor="modal-email"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                  >
                    E-mail
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="modal-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (localError) setLocalError(null);
                        if (authError) onClearAuthError();
                      }}
                      placeholder="seuemail@exemplo.com"
                      className="w-full pl-9 pr-3 py-2 rounded-lg bg-slate-50 dark:bg-[#0B0D12] border border-slate-300 dark:border-white/12 focus:border-amber-400 focus:outline-none text-sm text-slate-900 dark:text-white"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="modal-pin"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                  >
                    Senha numérica (4 dígitos)
                  </label>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="modal-pin"
                      type={showPin ? 'text' : 'password'}
                      inputMode="numeric"
                      maxLength={4}
                      required
                      value={pin}
                      onChange={(e) => {
                        setPin(e.target.value.replace(/\D/g, '').slice(0, 4));
                        if (localError) setLocalError(null);
                        if (authError) onClearAuthError();
                      }}
                      placeholder="••••"
                      className="w-full pl-9 pr-10 py-2 rounded-lg bg-slate-50 dark:bg-[#0B0D12] border border-slate-300 dark:border-white/12 focus:border-amber-400 focus:outline-none text-sm font-mono tracking-[0.45em] text-slate-900 dark:text-white"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPin((p) => !p)}
                      aria-label={showPin ? 'Ocultar senha' : 'Mostrar senha'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                    >
                      {showPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {displayedError && (
                  <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-start gap-2 text-xs text-rose-700 dark:text-rose-200">
                    <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                    <p className="leading-relaxed">{displayedError}</p>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isSigningIn}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-60 text-slate-950 text-sm font-semibold transition-colors cursor-pointer"
                >
                  {isSigningIn ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>{mode === 'login' ? 'Entrando…' : 'Cadastrando…'}</span>
                    </>
                  ) : mode === 'login' ? (
                    <>
                      <LogIn className="w-4 h-4" />
                      <span>Entrar e Sincronizar</span>
                    </>
                  ) : (
                    <>
                      <UserPlus className="w-4 h-4" />
                      <span>Cadastrar e Sincronizar</span>
                    </>
                  )}
                </button>
              </form>

              <p className="text-[11px] text-center text-slate-500 dark:text-slate-400 flex items-center justify-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                <span>Suas {binderCount} pastas locais atuais serão enviadas para a nuvem.</span>
              </p>
            </>
          ) : (
            <>
              {/* Signed-In User Card */}
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#0B0D12] border border-slate-200 dark:border-white/10 flex items-center gap-3.5">
                <div className="w-11 h-11 rounded-full bg-amber-400/20 text-amber-600 dark:text-amber-300 font-bold flex items-center justify-center shrink-0">
                  {(memberProfile?.nickname || user.displayName || user.email || 'U').charAt(0).toUpperCase()}
                </div>

                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                    {memberProfile?.nickname || user.displayName || 'Treinador'}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    {getPokebinderDisplayEmail(user.email)}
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
