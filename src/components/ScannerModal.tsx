import React from 'react';
import {
  Camera,
  Loader2,
  Upload,
  X,
  Check,
  AlertTriangle,
  RefreshCw,
} from 'lucide-react';
import { parseBinderText } from '../utils/binderParser';
import { fetchCardForSlot } from '../services/pokemonTcgApi';
import type { PokemonCardData } from '../types/binder';

interface ScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentPageNumber: number;
  onAppendLines: (lines: string[]) => void;
  onReplaceCurrentPage: (lines: string[]) => void;
}

interface PreviewSlotItem {
  line: string;
  loading: boolean;
  card: PokemonCardData | null;
}

export const ScannerModal: React.FC<ScannerModalProps> = ({
  isOpen,
  onClose,
  currentPageNumber,
  onAppendLines,
  onReplaceCurrentPage,
}) => {
  const [previewUrl, setPreviewUrl] = React.useState<string | null>(null);
  const [imageBase64, setImageBase64] = React.useState<string | null>(null);
  const [mimeType, setMimeType] = React.useState<string>('image/jpeg');
  const [isScanning, setIsScanning] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [detectedLines, setDetectedLines] = React.useState<string[] | null>(null);
  const [previewCards, setPreviewCards] = React.useState<PreviewSlotItem[]>([]);
  const [isDraggingFile, setIsDraggingFile] = React.useState(false);
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);

  React.useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const resolvePreviewThumbnails = React.useCallback(async (lines: string[]) => {
    const initial: PreviewSlotItem[] = lines.map((line) => ({
      line,
      loading: !/^(VAZIO|-|EMPTY)$/i.test(line.trim()),
      card: null,
    }));
    setPreviewCards(initial);

    await Promise.all(
      lines.map(async (line, idx) => {
        const parsed = parseBinderText(line);
        const slot = parsed[0];
        if (!slot || slot.kind === 'empty') {
          setPreviewCards((prev) =>
            prev.map((item, i) => (i === idx ? { ...item, loading: false, card: null } : item)),
          );
          return;
        }
        try {
          const entry = await fetchCardForSlot(slot);
          setPreviewCards((prev) =>
            prev.map((item, i) =>
              i === idx ? { ...item, loading: false, card: entry.card } : item,
            ),
          );
        } catch {
          setPreviewCards((prev) =>
            prev.map((item, i) => (i === idx ? { ...item, loading: false, card: null } : item)),
          );
        }
      }),
    );
  }, []);

  const handleFileSelected = (file: File) => {
    if (!file.type.startsWith('image/')) {
      setErrorMsg('Envie um arquivo de imagem válido (PNG, JPG ou WEBP).');
      return;
    }

    setErrorMsg(null);
    setDetectedLines(null);
    setPreviewCards([]);
    setMimeType(file.type || 'image/jpeg');

    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      setPreviewUrl(result);
      setImageBase64(result);
    };
    reader.readAsDataURL(file);
  };

  const handleScan = async () => {
    if (!imageBase64) return;
    setIsScanning(true);
    setErrorMsg(null);

    try {
      const response = await fetch('/api/scan-binder', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64,
          mimeType,
        }),
      });

      const contentType = response.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        throw new Error(
          'O leitor por foto (IA) requer o servidor backend ativo com GEMINI_API_KEY e não está disponível em hospedagem estática (GitHub Pages).',
        );
      }

      const data = (await response.json()) as {
        lines?: string[];
        error?: string;
      };

      if (!response.ok || !Array.isArray(data.lines)) {
        throw new Error(data.error || 'Falha ao processar a foto.');
      }

      const nineLines = Array.from({ length: 9 }, (_, i) => data.lines?.[i] || 'VAZIO');
      setDetectedLines(nineLines);
      void resolvePreviewThumbnails(nineLines);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Não foi possível analisar a imagem. Tente novamente.',
      );
    } finally {
      setIsScanning(false);
    }
  };

  const handleLineEdit = (index: number, value: string) => {
    if (!detectedLines) return;
    const next = [...detectedLines];
    next[index] = value;
    setDetectedLines(next);
  };

  const handleRefreshThumbnails = () => {
    if (detectedLines) {
      void resolvePreviewThumbnails(detectedLines);
    }
  };

  const handleReset = () => {
    setPreviewUrl(null);
    setImageBase64(null);
    setDetectedLines(null);
    setPreviewCards([]);
    setErrorMsg(null);
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 dark:bg-black/80 backdrop-blur-sm p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="scanner-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[92dvh] overflow-y-auto rounded-2xl bg-white dark:bg-[#121620] border border-slate-200 dark:border-white/12 shadow-2xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="px-4 sm:px-6 py-4 border-b border-slate-200 dark:border-white/10 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-amber-400/20 dark:bg-amber-400/15 border border-amber-500/35 dark:border-amber-400/30 flex items-center justify-center shrink-0">
              <Camera className="w-4 h-4 text-amber-600 dark:text-amber-400" />
            </div>
            <div>
              <h2 id="scanner-modal-title" className="text-base font-semibold text-slate-900 dark:text-white">
                Escanear Foto da Binder (Beta)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Envie uma foto nítida de uma página 3x3 real para identificar os 9 bolsos automaticamente.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar scanner"
            className="p-2 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-4 sm:p-6 space-y-6">
          {!previewUrl ? (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDraggingFile(true);
              }}
              onDragLeave={() => setIsDraggingFile(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDraggingFile(false);
                const file = e.dataTransfer.files?.[0];
                if (file) handleFileSelected(file);
              }}
              onClick={() => fileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-xl p-10 flex flex-col items-center justify-center text-center cursor-pointer transition-colors ${
                isDraggingFile
                  ? 'border-amber-500 dark:border-amber-400 bg-amber-400/10'
                  : 'border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#0B0D12] hover:border-amber-500 dark:hover:border-amber-400/50 hover:bg-slate-100 dark:hover:bg-[#0E1119]'
              }`}
            >
              <Upload className="w-9 h-9 text-amber-500 dark:text-amber-400 mb-3" />
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                Clique para selecionar ou arraste a foto da página 3x3
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">
                Formatos aceitos: PNG, JPG ou WEBP · Boa iluminação ajuda a ler o código e arte da carta
              </p>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleFileSelected(file);
                }}
              />
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
              {/* Left: Uploaded Image + Trigger */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Foto enviada</span>
                  <button
                    type="button"
                    onClick={handleReset}
                    className="text-xs text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white underline cursor-pointer"
                  >
                    Trocar imagem
                  </button>
                </div>

                <div className="rounded-xl overflow-hidden bg-slate-100 dark:bg-[#0B0D12] border border-slate-200 dark:border-white/10 aspect-[4/4.5] flex items-center justify-center">
                  <img
                    src={previewUrl}
                    alt="Pré-visualização da página 3x3 da binder"
                    className="max-h-full max-w-full object-contain"
                  />
                </div>

                <button
                  type="button"
                  disabled={isScanning}
                  onClick={handleScan}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 disabled:opacity-60 text-slate-950 text-sm font-semibold transition-colors cursor-pointer"
                >
                  {isScanning ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Analisando 9 bolsos…</span>
                    </>
                  ) : (
                    <>
                      <Camera className="w-4 h-4" />
                      <span>{detectedLines ? 'Escanear Novamente' : 'Identificar Cartas com IA'}</span>
                    </>
                  )}
                </button>
              </div>

              {/* Right: Preview 3x3 Results & Editable List */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Resultado dos 9 bolsos (da esquerda para direita)
                  </span>
                  {detectedLines && (
                    <button
                      type="button"
                      onClick={handleRefreshThumbnails}
                      className="inline-flex items-center gap-1 text-xs text-amber-600 dark:text-amber-400 hover:text-amber-700 dark:hover:text-amber-300 cursor-pointer"
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span>Atualizar preview</span>
                    </button>
                  )}
                </div>

                {errorMsg && (
                  <div className="p-3.5 rounded-lg bg-rose-500/10 border border-rose-500/30 flex items-start gap-2.5 text-xs text-rose-700 dark:text-rose-200">
                    <AlertTriangle className="w-4 h-4 text-rose-500 dark:text-rose-400 shrink-0 mt-0.5" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                {!detectedLines && !isScanning && !errorMsg && (
                  <div className="rounded-xl bg-slate-50 dark:bg-[#0B0D12] border border-slate-200 dark:border-white/10 p-6 text-center text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    Clique em <strong className="text-slate-900 dark:text-slate-200">&ldquo;Identificar Cartas com IA&rdquo;</strong> para detectar automaticamente os códigos <code className="font-mono text-amber-600 dark:text-amber-400">SET_ID NUMERO</code> de cada bolso e conferir antes de adicionar à sua pasta.
                  </div>
                )}

                {isScanning && (
                  <div className="grid grid-cols-3 gap-2">
                    {Array.from({ length: 9 }, (_, i) => (
                      <div
                        key={i}
                        className="aspect-[2.5/3.5] rounded-lg bg-slate-100 dark:bg-[#0B0D12] border border-slate-200 dark:border-white/10 flex flex-col items-center justify-center animate-pulse"
                      >
                        <Loader2 className="w-4 h-4 text-amber-500 dark:text-amber-400 animate-spin" />
                        <span className="mt-1 font-mono text-[10px] text-slate-500">
                          Bolso {i + 1}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {detectedLines && !isScanning && (
                  <>
                    {/* Mini 3x3 Visual Confirmation Grid */}
                    <div className="grid grid-cols-3 gap-2">
                      {detectedLines.map((line, idx) => {
                        const preview = previewCards[idx];
                        const isVazio = /^(VAZIO|-|EMPTY)$/i.test(line.trim());
                        return (
                          <div
                            key={idx}
                            className="aspect-[2.5/3.5] rounded-lg bg-slate-100 dark:bg-[#0B0D12] border border-slate-200 dark:border-white/10 overflow-hidden relative flex items-center justify-center"
                          >
                            {isVazio ? (
                              <span className="font-mono text-[10px] text-slate-500">VAZIO</span>
                            ) : preview?.loading ? (
                              <Loader2 className="w-4 h-4 text-amber-500 dark:text-amber-400 animate-spin" />
                            ) : preview?.card ? (
                              <img
                                src={preview.card.images.small}
                                alt={preview.card.name}
                                referrerPolicy="no-referrer"
                                onError={(e) => {
                                  const img = e.currentTarget;
                                  const fallback = preview.card?.fallbackImages?.[0];
                                  if (fallback && img.src !== fallback && !img.dataset.retried) {
                                    img.dataset.retried = '1';
                                    img.src = fallback;
                                  }
                                }}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <span className="font-mono text-[10px] text-slate-500 dark:text-slate-400 px-1 text-center break-all">
                                {line}
                              </span>
                            )}
                            <span className="absolute top-1 left-1 px-1 rounded bg-black/75 font-mono text-[9px] text-slate-200 tabular-nums">
                              {idx + 1}
                            </span>
                          </div>
                        );
                      })}
                    </div>

                    {/* Editable 9-slot code inputs */}
                    <div className="grid grid-cols-3 gap-2">
                      {detectedLines.map((line, idx) => (
                        <input
                          key={idx}
                          type="text"
                          value={line}
                          onChange={(e) => handleLineEdit(idx, e.target.value)}
                          aria-label={`Slot ${idx + 1}`}
                          className="w-full px-2 py-1.5 rounded-md bg-slate-50 dark:bg-[#0B0D12] border border-slate-300 dark:border-white/12 focus:border-amber-400 focus:outline-none font-mono text-[11px] text-slate-900 dark:text-slate-100"
                        />
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          onAppendLines(detectedLines);
                          onClose();
                        }}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
                      >
                        <Check className="w-4 h-4" />
                        <span>Adicionar à minha Binder</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          onReplaceCurrentPage(detectedLines);
                          onClose();
                        }}
                        className="inline-flex items-center justify-center px-3.5 py-2.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-white/[0.06] dark:hover:bg-white/[0.12] text-slate-900 dark:text-slate-100 text-xs font-medium border border-slate-300 dark:border-white/10 transition-colors whitespace-nowrap cursor-pointer"
                      >
                        Substituir Página {currentPageNumber}
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
