import React from 'react';
import {
  AlertTriangle,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  LogIn,
  Mail,
  Moon,
  ShieldCheck,
  Sun,
  User as UserIcon,
  UserPlus,
} from 'lucide-react';
import type { ThemeMode } from '../types/binder';

interface LoginScreenProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
  binderCount: number;
  authError: string | null;
  isSubmitting: boolean;
  onClearAuthError: () => void;
  onLogin: (email: string, pin: string) => Promise<void>;
  onRegister: (email: string, pin: string, displayName: string) => Promise<void>;
  onContinueOffline: () => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({
  theme,
  onToggleTheme,
  binderCount,
  authError,
  isSubmitting,
  onClearAuthError,
  onLogin,
  onRegister,
  onContinueOffline,
}) => {
  const [mode, setMode] = React.useState<'login' | 'register'>('login');
  const [displayName, setDisplayName] = React.useState('');
  const [email, setEmail] = React.useState('');
  const [pin, setPin] = React.useState('');
  const [showPin, setShowPin] = React.useState(false);
  const [localError, setLocalError] = React.useState<string | null>(null);

  const switchMode = (next: 'login' | 'register') => {
    setMode(next);
    setLocalError(null);
    onClearAuthError();
  };

  const handlePinChange = (raw: string) => {
    const digits = raw.replace(/\D/g, '').slice(0, 4);
    setPin(digits);
    if (localError) setLocalError(null);
    if (authError) onClearAuthError();
  };

  const handleEmailChange = (val: string) => {
    setEmail(val);
    if (localError) setLocalError(null);
    if (authError) onClearAuthError();
  };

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
    <div className="min-h-screen flex flex-col bg-[#f3f5f9] dark:bg-[#0B0D12] text-slate-900 dark:text-slate-100 transition-colors bg-[radial-gradient(circle_at_top,_rgba(245,158,11,0.12),_transparent_55%)] dark:bg-[radial-gradient(circle_at_top,_rgba(245,158,11,0.08),_transparent_55%)]">
      {/* Minimal Top Bar */}
      <header className="h-14 sm:h-16 px-4 sm:px-6 flex items-center justify-between max-w-6xl w-full mx-auto">
        <div className="inline-flex items-center gap-2.5">
          <span
            aria-hidden="true"
            className="w-8 h-8 rounded-lg bg-amber-400/20 dark:bg-amber-400/12 border border-amber-500/40 dark:border-amber-400/35 flex items-center justify-center"
          >
            <svg viewBox="0 0 20 20" className="w-4 h-4 text-amber-600 dark:text-amber-400" fill="currentColor">
              <rect x="2" y="2" width="4.5" height="6.5" rx="1" />
              <rect x="7.75" y="2" width="4.5" height="6.5" rx="1" />
              <rect x="13.5" y="2" width="4.5" height="6.5" rx="1" opacity="0.55" />
              <rect x="2" y="10.5" width="4.5" height="6.5" rx="1" />
              <rect x="7.75" y="10.5" width="4.5" height="6.5" rx="1" opacity="0.4" />
              <rect x="13.5" y="10.5" width="4.5" height="6.5" rx="1" />
            </svg>
          </span>
          <span className="flex flex-col leading-none">
            <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white">
              pokebinder
            </span>
            <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400 tracking-wide">
              Estúdio de Pastas TCG
            </span>
          </span>
        </div>

        <button
          type="button"
          onClick={onToggleTheme}
          title={theme === 'dark' ? 'Alternar para modo Dia' : 'Alternar para modo Noite'}
          aria-label={theme === 'dark' ? 'Alternar para modo Dia' : 'Alternar para modo Noite'}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-slate-100 dark:bg-white/[0.06] dark:hover:bg-white/[0.12] text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-white/10 text-xs font-medium transition-colors cursor-pointer shadow-xs dark:shadow-none"
        >
          {theme === 'dark' ? (
            <>
              <Sun className="w-4 h-4 text-amber-400 shrink-0" />
              <span>Dia</span>
            </>
          ) : (
            <>
              <Moon className="w-4 h-4 text-slate-700 shrink-0" />
              <span>Noite</span>
            </>
          )}
        </button>
      </header>

      {/* Centered Auth Card */}
      <main className="flex-1 flex items-center justify-center px-4 py-6 sm:py-10">
        <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#121620] border border-slate-200 dark:border-white/12 shadow-[0_24px_64px_rgba(15,23,42,0.12)] dark:shadow-[0_24px_64px_rgba(0,0,0,0.65)] overflow-hidden">
          <div className="px-6 pt-6 pb-5 border-b border-slate-200 dark:border-white/10">
            <h1 className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
              {mode === 'login' ? 'Acessar suas Pastas' : 'Criar Conta na Nuvem'}
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              {mode === 'login'
                ? 'Entre com seu e-mail e senha numérica de 4 dígitos para sincronizar suas binders em qualquer aparelho.'
                : 'Cadastre seu e-mail e escolha um PIN de 4 dígitos para salvar suas coleções automaticamente.'}
            </p>

            {/* Mode Tabs */}
            <div
              className="mt-4 grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#0B0D12] border border-slate-200 dark:border-white/10"
              role="tablist"
              aria-label="Modo de acesso"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'login'}
                onClick={() => switchMode('login')}
                className={`py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  mode === 'login'
                    ? 'bg-white dark:bg-[#1D2333] text-slate-900 dark:text-white shadow-xs dark:shadow-none'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Entrar</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'register'}
                onClick={() => switchMode('register')}
                className={`py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  mode === 'register'
                    ? 'bg-amber-400 text-slate-950 shadow-xs dark:shadow-none'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>Cadastrar</span>
              </button>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="p-6 space-y-4">
            {mode === 'register' && (
              <div>
                <label
                  htmlFor="login-display-name"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  Nome ou Apelido <span className="text-slate-400 font-normal">(opcional)</span>
                </label>
                <div className="relative">
                  <UserIcon className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="login-display-name"
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Ex: Ash, Treinador..."
                    autoComplete="name"
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-slate-50 dark:bg-[#0B0D12] border border-slate-300 dark:border-white/12 focus:border-amber-400 focus:outline-none text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-600"
                  />
                </div>
              </div>
            )}

            <div>
              <label
                htmlFor="login-email"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                E-mail
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="login-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => handleEmailChange(e.target.value)}
                  placeholder="seuemail@exemplo.com"
                  autoComplete="email"
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-slate-50 dark:bg-[#0B0D12] border border-slate-300 dark:border-white/12 focus:border-amber-400 focus:outline-none text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-600"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="login-pin"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Senha numérica (4 dígitos)
                </label>
                <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                  {pin.length}/4 dígitos
                </span>
              </div>

              <div className="relative">
                <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="login-pin"
                  type={showPin ? 'text' : 'password'}
                  inputMode="numeric"
                  pattern="\d{4}"
                  maxLength={4}
                  required
                  value={pin}
                  onChange={(e) => handlePinChange(e.target.value)}
                  placeholder="••••"
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  className="w-full pl-9 pr-10 py-2.5 rounded-xl bg-slate-50 dark:bg-[#0B0D12] border border-slate-300 dark:border-white/12 focus:border-amber-400 focus:outline-none text-sm font-mono tracking-[0.45em] text-slate-900 dark:text-white placeholder:tracking-[0.45em] placeholder:text-slate-400 dark:placeholder:text-slate-600"
                />
                <button
                  type="button"
                  onClick={() => setShowPin((prev) => !prev)}
                  aria-label={showPin ? 'Ocultar senha' : 'Mostrar senha'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                >
                  {showPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>

              {/* 4-dot visual PIN progress */}
              <div className="mt-2 flex items-center gap-2" aria-hidden="true">
                {[0, 1, 2, 3].map((idx) => (
                  <span
                    key={idx}
                    className={`h-1.5 flex-1 rounded-full transition-colors ${
                      idx < pin.length
                        ? 'bg-amber-400'
                        : 'bg-slate-200 dark:bg-white/10'
                    }`}
                  />
                ))}
              </div>
            </div>

            {displayedError && (
              <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-start gap-2.5 text-xs text-rose-700 dark:text-rose-200">
                <AlertTriangle className="w-4 h-4 text-rose-500 dark:text-rose-400 shrink-0 mt-0.5" />
                <p className="leading-relaxed">{displayedError}</p>
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-60 text-slate-950 text-sm font-semibold transition-colors cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{mode === 'login' ? 'Entrando…' : 'Cadastrando…'}</span>
                </>
              ) : mode === 'login' ? (
                <>
                  <LogIn className="w-4 h-4" />
                  <span>Entrar na minha Pasta</span>
                </>
              ) : (
                <>
                  <UserPlus className="w-4 h-4" />
                  <span>Cadastrar e Abrir Pasta</span>
                </>
              )}
            </button>

            <div className="pt-2 border-t border-slate-200 dark:border-white/10 space-y-2.5 text-center">
              <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                <span>
                  {binderCount > 0
                    ? `${binderCount} ${binderCount === 1 ? 'pasta local será mantida' : 'pastas locais serão mantidas'} ao entrar.`
                    : 'Sincronização automática no Firebase em qualquer aparelho.'}
                </span>
              </p>

              <button
                type="button"
                onClick={onContinueOffline}
                className="text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white underline underline-offset-4 transition-colors cursor-pointer"
              >
                Continuar sem login (somente neste aparelho)
              </button>
            </div>
          </form>
        </div>
      </main>
    </div>
  );
};
