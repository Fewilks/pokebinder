import React from 'react';
import { BookOpen, ImagePlus, Info, Loader2, Trash2, Upload } from 'lucide-react';
import {
  COVER_MAX_FILE_SIZE_MB,
  COVER_RECOMMENDED_HEIGHT,
  COVER_RECOMMENDED_WIDTH,
  processBinderCoverFile,
} from '../utils/coverImage';

interface BinderCoverViewProps {
  binderName: string;
  totalCards: number;
  ownedCards: number;
  coverImage?: string;
  onUpdateCover: (dataUrl: string | undefined) => void;
  onOpenBinder: () => void;
}

export const BinderCoverView: React.FC<BinderCoverViewProps> = ({
  binderName,
  totalCards,
  ownedCards,
  coverImage,
  onUpdateCover,
  onOpenBinder,
}) => {
  const [isDraggingFile, setIsDraggingFile] = React.useState(false);
  const [isProcessing, setIsProcessing] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const inputRef = React.useRef<HTMLInputElement>(null);

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    setIsProcessing(true);
    try {
      const processed = await processBinderCoverFile(file);
      onUpdateCover(processed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar capa.');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="w-full max-w-[440px] flex flex-col items-center gap-4">
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          void handleFile(f);
          e.target.value = '';
        }}
      />

      {/* Physical 3:4 Binder Closed Cover */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          e.dataTransfer.dropEffect = 'copy';
          if (!isDraggingFile) setIsDraggingFile(true);
        }}
        onDragLeave={() => setIsDraggingFile(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDraggingFile(false);
          const file = e.dataTransfer.files?.[0];
          void handleFile(file);
        }}
        className={`relative w-full aspect-[3/4] rounded-r-2xl rounded-l-lg overflow-hidden border transition-all duration-150 shadow-[0_24px_60px_rgba(15,23,42,0.28)] dark:shadow-[0_28px_72px_rgba(0,0,0,0.85)] flex ${
          isDraggingFile
            ? 'border-amber-400 ring-4 ring-amber-400/35 scale-[1.01]'
            : 'border-slate-300 dark:border-white/15'
        }`}
      >
        {/* Left Binder Spine Leather/Rib */}
        <div
          aria-hidden="true"
          className="w-7 sm:w-9 shrink-0 bg-gradient-to-r from-slate-800 via-slate-700 to-slate-900 dark:from-[#090B10] dark:via-[#171C28] dark:to-[#0C0F16] border-r border-black/30 dark:border-white/10 flex flex-col justify-between items-center py-8"
        >
          <span className="w-2.5 h-2.5 rounded-full bg-amber-400/80 shadow-inner" />
          <span className="w-1 h-24 rounded-full bg-white/10" />
          <span className="w-2.5 h-2.5 rounded-full bg-amber-400/80 shadow-inner" />
        </div>

        {/* Cover Artwork / Drop Surface */}
        <div className="relative flex-1 bg-gradient-to-br from-slate-800 via-slate-900 to-slate-950 dark:from-[#171D2B] dark:via-[#10141E] dark:to-[#080A0F] flex flex-col justify-between">
          {coverImage ? (
            <>
              <img
                src={coverImage}
                alt={`Capa da pasta ${binderName}`}
                className="absolute inset-0 w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-black/35 pointer-events-none" />
            </>
          ) : (
            <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center pointer-events-none">
              <div className="w-14 h-14 rounded-2xl bg-amber-400/15 border border-amber-400/35 flex items-center justify-center mb-3">
                <ImagePlus className="w-7 h-7 text-amber-400" />
              </div>
              <p className="text-sm font-semibold text-white">
                Arraste uma imagem aqui
              </p>
              <p className="text-xs text-slate-300/85 mt-1 max-w-[245px] leading-relaxed">
                Tamanho ideal:{' '}
                <span className="font-mono font-semibold text-amber-300">
                  {COVER_RECOMMENDED_WIDTH} × {COVER_RECOMMENDED_HEIGHT} px
                </span>{' '}
                (proporção <span className="font-mono">3:4</span>).
              </p>
              <p className="text-[11px] text-slate-400 mt-1.5 max-w-[245px]">
                PNG, JPG ou WebP até {COVER_MAX_FILE_SIZE_MB} MB · Recorte automático centralizado.
              </p>
            </div>
          )}

          {/* Top subtle badge */}
          <div className="relative z-10 p-4 flex items-center justify-between gap-2">
            <span className="px-2.5 py-1 rounded-md bg-black/55 backdrop-blur-sm border border-white/15 font-mono text-[10px] uppercase tracking-wider text-amber-300">
              Capa 3:4
            </span>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-black/65 hover:bg-amber-400 text-white hover:text-slate-950 backdrop-blur-sm border border-white/20 text-[11px] font-semibold transition-colors cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{coverImage ? 'Trocar Capa' : 'Escolher Foto'}</span>
              </button>

              {coverImage && (
                <button
                  type="button"
                  onClick={() => onUpdateCover(undefined)}
                  title="Remover capa personalizada"
                  aria-label="Remover capa personalizada"
                  className="p-1.5 rounded-lg bg-black/65 hover:bg-rose-600 text-white backdrop-blur-sm border border-white/20 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Bottom Binder Title & Open Button */}
          <div className="relative z-10 p-4 sm:p-5 flex items-end justify-between gap-3">
            <div className="min-w-0">
              <p className="font-display text-lg sm:text-xl font-bold text-white drop-shadow truncate">
                {binderName}
              </p>
              <p className="font-mono text-xs text-slate-200/90 mt-0.5 tabular-nums">
                {ownedCards}/{totalCards} cartas
              </p>
            </div>

            <button
              type="button"
              onClick={onOpenBinder}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold shadow-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Abrir Pasta</span>
            </button>
          </div>

          {/* Drag Over & Processing Overlay */}
          {(isDraggingFile || isProcessing) && (
            <div className="absolute inset-0 z-20 bg-black/75 backdrop-blur-xs flex flex-col items-center justify-center p-4 text-center gap-2">
              {isProcessing ? (
                <>
                  <Loader2 className="w-7 h-7 text-amber-400 animate-spin" />
                  <p className="text-xs font-semibold text-white">Ajustando proporção 3:4…</p>
                </>
              ) : (
                <>
                  <ImagePlus className="w-8 h-8 text-amber-400" />
                  <p className="text-sm font-bold text-white">Solte a imagem para definir a capa</p>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="w-full rounded-xl bg-white/80 dark:bg-white/[0.03] border border-slate-200 dark:border-white/10 px-3.5 py-2.5 flex items-start gap-2.5 text-left">
        <Info className="w-4 h-4 text-amber-500 dark:text-amber-400 shrink-0 mt-0.5" />
        <div className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
          <span className="font-semibold text-slate-800 dark:text-slate-100">
            Tamanho recomendado:
          </span>{' '}
          <span className="font-mono">
            {COVER_RECOMMENDED_WIDTH} × {COVER_RECOMMENDED_HEIGHT} px
          </span>{' '}
          (ou <span className="font-mono">900 × 1200 px</span>, proporção{' '}
          <span className="font-mono">3:4</span>). Formatos PNG, JPG ou WebP até{' '}
          {COVER_MAX_FILE_SIZE_MB} MB com ajuste automático.
        </div>
      </div>

      {error && (
        <p className="text-xs text-rose-600 dark:text-rose-400 text-center">{error}</p>
      )}
    </div>
  );
};

interface BinderCoverDropzoneProps {
  coverImage?: string;
  onChange: (dataUrl: string | undefined) => void;
}

export const BinderCoverDropzone: React.FC<BinderCoverDropzoneProps> = ({
  coverImage,
  onChange,
}) => {
  const [isDraggingFile, setIsDraggingFile] = React.useState(false);
  const [isProcessing, setIsProcessing] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const inputRef = React.useRef<HTMLInputElement>(null);

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    setIsProcessing(true);
    try {
      const processed = await processBinderCoverFile(file);
      onChange(processed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao processar imagem.');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="space-y-2">
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          void handleFile(f);
          e.target.value = '';
        }}
      />

      <div
        onDragOver={(e) => {
          e.preventDefault();
          e.dataTransfer.dropEffect = 'copy';
          if (!isDraggingFile) setIsDraggingFile(true);
        }}
        onDragLeave={() => setIsDraggingFile(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDraggingFile(false);
          const f = e.dataTransfer.files?.[0];
          void handleFile(f);
        }}
        onClick={() => inputRef.current?.click()}
        className={`rounded-xl border border-dashed p-3 flex items-center gap-3.5 transition-colors cursor-pointer ${
          isDraggingFile
            ? 'border-amber-400 bg-amber-400/12'
            : 'border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#0B0D12] hover:border-amber-400/70'
        }`}
      >
        <div className="w-12 aspect-[3/4] rounded-md overflow-hidden bg-slate-200 dark:bg-[#161B26] border border-slate-300 dark:border-white/10 shrink-0 flex items-center justify-center">
          {isProcessing ? (
            <Loader2 className="w-4 h-4 text-amber-500 animate-spin" />
          ) : coverImage ? (
            <img src={coverImage} alt="Prévia da capa" className="w-full h-full object-cover" />
          ) : (
            <ImagePlus className="w-4 h-4 text-slate-400" />
          )}
        </div>

        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">
            {coverImage ? 'Capa personalizada (3:4)' : 'Arraste uma capa ou clique aqui'}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
            Ideal: <span className="font-mono">{COVER_RECOMMENDED_WIDTH}×{COVER_RECOMMENDED_HEIGHT} px</span> (3:4) · PNG, JPG ou WebP até {COVER_MAX_FILE_SIZE_MB} MB.
          </p>
        </div>

        {coverImage && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onChange(undefined);
            }}
            title="Remover capa"
            className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/15 transition-colors shrink-0 cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        )}
      </div>

      {error && <p className="text-[11px] text-rose-500">{error}</p>}
    </div>
  );
};
