export const COVER_RECOMMENDED_WIDTH = 600;
export const COVER_RECOMMENDED_HEIGHT = 800;
export const COVER_MAX_FILE_SIZE_MB = 15;

/**
 * Resizes and center-crops any dropped/uploaded image to the ideal 3:4
 * collector binder cover aspect ratio (600x800 JPEG, ~50-90 KB) so it fits
 * the physical binder cleanly and saves safely in localStorage.
 */
export async function processBinderCoverFile(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Selecione ou arraste um arquivo de imagem (PNG, JPG ou WebP).');
  }

  if (file.size > COVER_MAX_FILE_SIZE_MB * 1024 * 1024) {
    throw new Error(`A imagem excede ${COVER_MAX_FILE_SIZE_MB} MB. Escolha um arquivo menor.`);
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Não foi possível ler a imagem selecionada.'));
      image.src = objectUrl;
    });

    const targetW = 600;
    const targetH = 800; // Ideal 3:4 physical binder cover proportion
    const targetRatio = targetW / targetH;
    const srcRatio = img.naturalWidth / img.naturalHeight;

    let sx = 0;
    let sy = 0;
    let sw = img.naturalWidth;
    let sh = img.naturalHeight;

    if (srcRatio > targetRatio) {
      // Wider than 3:4 -> crop left & right evenly
      sw = Math.round(img.naturalHeight * targetRatio);
      sx = Math.round((img.naturalWidth - sw) / 2);
    } else if (srcRatio < targetRatio) {
      // Taller than 3:4 -> crop top & bottom evenly
      sh = Math.round(img.naturalWidth / targetRatio);
      sy = Math.round((img.naturalHeight - sh) / 2);
    }

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Erro ao processar imagem no navegador.');
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, targetW, targetH);

    return canvas.toDataURL('image/jpeg', 0.86);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
