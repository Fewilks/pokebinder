import React from 'react';
import { FolderPlus, Pencil, Trash2, X } from 'lucide-react';
import type {
  BinderCustomization,
  BinderGridSize,
  BinderRecord,
  CardBorderTheme,
  CardLanguage,
} from '../types/binder';
import { BINDER_GRID_SIZE_LIST } from '../utils/binderStorage';
import { BinderCoverDropzone } from './BinderCoverView';

export type BinderModalState =
  | { mode: 'create' }
  | { mode: 'rename'; binder: BinderRecord }
  | { mode: 'delete'; binder: BinderRecord }
  | null;

interface BinderManagerModalProps {
  modalState: BinderModalState;
  defaultLanguage: CardLanguage;
  getCustomization?: (binderId: string) => BinderCustomization;
  onClose: () => void;
  onCreateBinder: (params: {
    name: string;
    size: BinderGridSize;
    language: CardLanguage;
    startWithSample: boolean;
    coverImage?: string;
    borderTheme?: CardBorderTheme;
  }) => void;
  onRenameBinder: (
    binderId: string,
    name: string,
    size: BinderGridSize,
    customization?: BinderCustomization,
  ) => void;
  onDeleteBinder: (binderId: string) => void;
}

const LANGUAGE_OPTIONS: Array<{ value: CardLanguage; label: string }> = [
  { value: 'pt', label: 'Português (PT)' },
  { value: 'en', label: 'Inglês (EN)' },
  { value: 'es', label: 'Espanhol (ES)' },
  { value: 'ja', label: 'Japonês (JA)' },
];

export const BinderManagerModal: React.FC<BinderManagerModalProps> = ({
  modalState,
  defaultLanguage,
  getCustomization,
  onClose,
  onCreateBinder,
  onRenameBinder,
  onDeleteBinder,
}) => {
  const [name, setName] = React.useState('');
  const [size, setSize] = React.useState<BinderGridSize>('3x3');
  const [language, setLanguage] = React.useState<CardLanguage>(defaultLanguage);
  const [startWithSample, setStartWithSample] = React.useState(false);
  const [coverImage, setCoverImage] = React.useState<string | undefined>(undefined);
  const [borderTheme, setBorderTheme] = React.useState<CardBorderTheme>('default');

  React.useEffect(() => {
    if (!modalState) return;
    if (modalState.mode === 'create') {
      setName('');
      setSize('3x3');
      setLanguage(defaultLanguage);
      setStartWithSample(false);
      setCoverImage(undefined);
      setBorderTheme('default');
    } else if (modalState.mode === 'rename') {
      setName(modalState.binder.name);
      setSize(modalState.binder.size);
      setLanguage(modalState.binder.language);
      const existing = getCustomization?.(modalState.binder.id);
      setCoverImage(existing?.coverImage);
      setBorderTheme(existing?.borderTheme ?? 'default');
    }
  }, [modalState, defaultLanguage, getCustomization]);

  React.useEffect(() => {
    if (!modalState) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [modalState, onClose]);

  if (!modalState) return null;

  if (modalState.mode === 'delete') {
    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 dark:bg-black/80 backdrop-blur-sm p-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="binder-delete-title"
        onClick={onClose}
      >
        <div
          className="w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-2xl bg-white dark:bg-[#121620] border border-slate-200 dark:border-white/12 shadow-2xl p-5 sm:p-6 space-y-5"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-lg bg-rose-500/15 text-rose-600 dark:text-rose-400">
                <Trash2 className="w-4 h-4" />
              </div>
              <div>
                <h3 id="binder-delete-title" className="text-base font-bold text-slate-900 dark:text-white">
                  Excluir Binder
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Esta ação remove a pasta salva</p>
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

          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            Tem certeza que deseja excluir a binder{' '}
            <strong className="text-slate-900 dark:text-white">&ldquo;{modalState.binder.name}&rdquo;</strong>? A lista de cartas desta pasta será removida deste navegador.
          </p>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white bg-slate-100 hover:bg-slate-200 dark:bg-white/[0.05] dark:hover:bg-white/[0.1] border border-slate-300 dark:border-white/10 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={() => {
                onDeleteBinder(modalState.binder.id);
                onClose();
              }}
              className="px-4 py-2 rounded-lg text-xs font-semibold bg-rose-600 hover:bg-rose-500 text-white cursor-pointer"
            >
              Excluir Binder
            </button>
          </div>
        </div>
      </div>
    );
  }

  const isCreate = modalState.mode === 'create';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isCreate) {
      onCreateBinder({
        name: name.trim() || 'Nova Binder',
        size,
        language,
        startWithSample,
        coverImage,
        borderTheme,
      });
    } else if (modalState.mode === 'rename') {
      onRenameBinder(
        modalState.binder.id,
        name.trim() || modalState.binder.name,
        size,
        {
          coverImage,
          borderTheme,
        },
      );
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 dark:bg-black/80 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="binder-manager-title"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg max-h-[92dvh] overflow-y-auto rounded-2xl bg-white dark:bg-[#121620] border border-slate-200 dark:border-white/12 shadow-2xl"
      >
        <div className="px-6 py-4 border-b border-slate-200 dark:border-white/10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-amber-400/20 dark:bg-amber-400/15 text-amber-600 dark:text-amber-400">
              {isCreate ? <FolderPlus className="w-4 h-4" /> : <Pencil className="w-4 h-4" />}
            </div>
            <div>
              <h3 id="binder-manager-title" className="text-base font-bold text-slate-900 dark:text-white">
                {isCreate ? 'Criar Nova Binder' : 'Configurar Binder'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isCreate
                  ? 'Escolha o nome e o formato de bolsos por página'
                  : 'Renomeie a pasta ou altere a quantidade de bolsos por página'}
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
          {/* Binder Name */}
          <div>
            <label
              htmlFor="binder-name-input"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Nome da Binder
            </label>
            <input
              id="binder-name-input"
              type="text"
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex: Master Set 151, Trocas, Deck Charizard…"
              className="w-full px-3.5 py-2.5 rounded-lg bg-slate-50 dark:bg-[#0B0D12] border border-slate-300 dark:border-white/12 focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-400/20 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
            />
          </div>

          {/* Grid Size Picker with Visual Pocket Preview */}
          <div>
            <span className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
              Tamanho da página (bolsos)
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {BINDER_GRID_SIZE_LIST.map((cfg) => {
                const selected = size === cfg.id;
                return (
                  <button
                    key={cfg.id}
                    type="button"
                    onClick={() => setSize(cfg.id)}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex flex-col items-center gap-2 ${
                      selected
                        ? 'bg-amber-400/15 dark:bg-amber-400/12 border-amber-500 dark:border-amber-400 text-slate-900 dark:text-white ring-1 ring-amber-400/40'
                        : 'bg-slate-50 dark:bg-[#0B0D12] border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-300 hover:border-slate-400 dark:hover:border-white/25'
                    }`}
                  >
                    {/* Miniature Grid Icon */}
                    <div
                      className="grid gap-0.5 p-1 rounded bg-slate-200/80 dark:bg-black/40 border border-slate-300 dark:border-white/10"
                      style={{
                        gridTemplateColumns: `repeat(${cfg.cols}, minmax(0, 1fr))`,
                      }}
                    >
                      {Array.from({ length: cfg.slotsPerPage }, (_, idx) => (
                        <span
                          key={idx}
                          className={`w-2 h-2.5 rounded-[2px] ${
                            selected ? 'bg-amber-500 dark:bg-amber-400' : 'bg-slate-400 dark:bg-slate-600'
                          }`}
                        />
                      ))}
                    </div>

                    <div className="text-center">
                      <p className="font-mono text-xs font-bold">{cfg.label}</p>
                      <p className="text-[10px] text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
                        {cfg.slotsPerPage} bolsos
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Cover Image & Card Border Customization */}
          <div className="space-y-4 pt-1 border-t border-slate-200 dark:border-white/10">
            <div>
              <span className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Capa personalizada (proporção 3:4)
              </span>
              <BinderCoverDropzone coverImage={coverImage} onChange={setCoverImage} />
            </div>

            <div>
              <span className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Cor da borda das cartas
              </span>
              <div className="grid grid-cols-3 gap-2">
                {[
                  {
                    id: 'default' as const,
                    label: 'Original',
                    swatchClass: 'bg-gradient-to-br from-yellow-400 to-slate-400',
                  },
                  {
                    id: 'yellow' as const,
                    label: 'Amarela',
                    swatchClass: 'bg-yellow-400 ring-1 ring-amber-500/40',
                  },
                  {
                    id: 'gray' as const,
                    label: 'Cinza',
                    swatchClass: 'bg-slate-300 ring-1 ring-slate-400/50',
                  },
                ].map((opt) => {
                  const active = borderTheme === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setBorderTheme(opt.id)}
                      className={`px-3 py-2 rounded-lg border text-xs font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                        active
                          ? 'bg-amber-400/15 border-amber-500 dark:border-amber-400 text-slate-900 dark:text-white'
                          : 'bg-slate-50 dark:bg-[#0B0D12] border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300 hover:border-slate-400 dark:hover:border-white/25'
                      }`}
                    >
                      <span className={`w-3 h-3 rounded-full shrink-0 ${opt.swatchClass}`} />
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Language & Initial Template (Create mode) */}
          {isCreate && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div>
                <label
                  htmlFor="new-binder-lang"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  Idioma das cartas
                </label>
                <select
                  id="new-binder-lang"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value as CardLanguage)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#0B0D12] border border-slate-300 dark:border-white/12 focus:border-amber-400 focus:outline-none text-xs text-slate-900 dark:text-slate-100"
                >
                  {LANGUAGE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <span className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Conteúdo inicial
                </span>
                <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#0B0D12] border border-slate-200 dark:border-white/10">
                  <button
                    type="button"
                    onClick={() => setStartWithSample(false)}
                    className={`py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                      !startWithSample
                        ? 'bg-white dark:bg-[#1D2333] text-slate-900 dark:text-white shadow-xs dark:shadow-none'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    Vazia
                  </button>
                  <button
                    type="button"
                    onClick={() => setStartWithSample(true)}
                    className={`py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                      startWithSample
                        ? 'bg-white dark:bg-[#1D2333] text-slate-900 dark:text-white shadow-xs dark:shadow-none'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    Modelo 151
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="px-6 py-4 bg-slate-50 dark:bg-[#0E1118] border-t border-slate-200 dark:border-white/10 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white bg-white hover:bg-slate-100 dark:bg-white/[0.05] dark:hover:bg-white/[0.1] border border-slate-300 dark:border-white/10 cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="submit"
            className="px-4 py-2 rounded-lg text-xs font-semibold bg-amber-400 hover:bg-amber-300 text-slate-950 cursor-pointer"
          >
            {isCreate ? 'Criar Binder' : 'Salvar Alterações'}
          </button>
        </div>
      </form>
    </div>
  );
};
