import { jsPDF } from 'jspdf';
import type {
  BinderFilter,
  BinderGridSize,
  BinderSlot,
  CardBorderTheme,
  PokemonCardData,
} from '../types/binder';
import { BINDER_GRID_CONFIGS } from './binderStorage';

export type PdfLayoutMode = 'spread' | 'single';
export type PdfThemeMode = 'dark' | 'light';

export interface PdfExportOptions {
  binderName: string;
  gridSize: BinderGridSize;
  slots: BinderSlot[];
  totalPages: number;
  filter: BinderFilter;
  layout: PdfLayoutMode;
  paperTheme: PdfThemeMode;
  includeCover: boolean;
  includeChecklist: boolean;
  coverImage?: string;
  getSlotCard: (slot: BinderSlot | null) => PokemonCardData | null;
  getCardBorder: (slot: BinderSlot | null, card: PokemonCardData | null) => CardBorderTheme;
  onProgress?: (progress: { current: number; total: number; label: string }) => void;
  signal?: { cancelled: boolean };
}

const CARD_CANVAS_W = 325;
const CARD_CANVAS_H = 455;

function loadImageWithCors(url: string, timeoutMs = 8000): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    let settled = false;
    const timer = window.setTimeout(() => {
      if (!settled) {
        settled = true;
        resolve(null);
      }
    }, timeoutMs);

    img.onload = () => {
      if (!settled) {
        settled = true;
        window.clearTimeout(timer);
        resolve(img);
      }
    };
    img.onerror = () => {
      if (!settled) {
        settled = true;
        window.clearTimeout(timer);
        resolve(null);
      }
    };
    img.src = url;
  });
}

function isPokedexArtUrl(url: string): boolean {
  return url.includes('PokeAPI/sprites') || url.includes('pokeapi.co/');
}

function needsCorsProxyForCanvas(url: string): boolean {
  return (
    url.startsWith('https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/') ||
    url.startsWith('https://tcgplayer-cdn.tcgplayer.com/') ||
    url.startsWith('https://images.pokemontcg.io/')
  );
}

async function resolveCardImageElement(card: PokemonCardData): Promise<HTMLImageElement | null> {
  const isGithubPages =
    typeof window !== 'undefined' && window.location.hostname.endsWith('github.io');
  const isPokedexCard = card.source === 'pokedex';

  const rawCandidates = [
    card.images.large,
    card.images.small,
    ...(card.fallbackImages ?? []),
  ].filter((u): u is string => Boolean(u));

  // Only allow PokéAPI official artwork if the card itself genuinely is a Pokédex entry
  const filteredCandidates = rawCandidates.filter((u) => isPokedexCard || !isPokedexArtUrl(u));

  if (isPokedexCard) {
    const dex = card.nationalPokedexNumbers?.[0];
    if (dex && dex > 0) {
      filteredCandidates.push(
        `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${dex}.png`,
      );
    }
  }

  // Expand each URL preserving strict priority order:
  // - If a CDN lacks CORS headers for canvas export, try /api/tcg/image proxy first (instant & reliable)
  // - Otherwise try direct URL first, then /api/tcg/image proxy immediately after
  const orderedCandidates: string[] = [];
  for (const url of filteredCandidates) {
    if (url.startsWith('/api/')) {
      if (!isGithubPages) orderedCandidates.push(url);
      continue;
    }

    if (!isGithubPages && needsCorsProxyForCanvas(url)) {
      orderedCandidates.push(`/api/tcg/image?url=${encodeURIComponent(url)}`);
      orderedCandidates.push(url);
    } else {
      orderedCandidates.push(url);
      if (!isGithubPages) {
        orderedCandidates.push(`/api/tcg/image?url=${encodeURIComponent(url)}`);
      }
    }
  }

  const deduped = Array.from(new Set(orderedCandidates));
  for (const url of deduped) {
    const img = await loadImageWithCors(url);
    if (img && img.naturalWidth > 0 && img.naturalHeight > 0) {
      return img;
    }
  }

  return null;
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function renderCardToJpeg(
  card: PokemonCardData,
  img: HTMLImageElement | null,
  cardBorder: CardBorderTheme,
  isMissing: boolean,
): string | null {
  const canvas = document.createElement('canvas');
  canvas.width = CARD_CANVAS_W;
  canvas.height = CARD_CANVAS_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const W = CARD_CANVAS_W;
  const H = CARD_CANVAS_H;
  const outerRadius = 18;

  ctx.save();
  drawRoundedRectPath(ctx, 0, 0, W, H, outerRadius);
  ctx.clip();

  // Outer card background / custom border frame
  if (cardBorder === 'yellow') {
    const grad = ctx.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, '#FDE047');
    grad.addColorStop(0.5, '#EAB308');
    grad.addColorStop(1, '#CA8A04');
    ctx.fillStyle = grad;
  } else if (cardBorder === 'gray') {
    const grad = ctx.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, '#E2E8F0');
    grad.addColorStop(0.5, '#94A3B8');
    grad.addColorStop(1, '#64748B');
    ctx.fillStyle = grad;
  } else {
    ctx.fillStyle = '#131823';
  }
  ctx.fillRect(0, 0, W, H);

  const pad = cardBorder !== 'default' ? Math.round(W * 0.045) : 0;
  const innerX = pad;
  const innerY = pad;
  const innerW = W - pad * 2;
  const innerH = H - pad * 2;
  const innerRadius = cardBorder !== 'default' ? 11 : outerRadius;

  ctx.save();
  drawRoundedRectPath(ctx, innerX, innerY, innerW, innerH, innerRadius);
  ctx.clip();

  if (img) {
    if (card.source === 'pokedex') {
      ctx.fillStyle = '#181E2C';
      ctx.fillRect(innerX, innerY, innerW, innerH);
      const scale = Math.min((innerW * 0.8) / img.naturalWidth, (innerH * 0.72) / img.naturalHeight);
      const dw = img.naturalWidth * scale;
      const dh = img.naturalHeight * scale;
      ctx.drawImage(img, innerX + (innerW - dw) / 2, innerY + (innerH - dh) / 2, dw, dh);
    } else {
      // Match BinderSlotCard object-cover + 1.11x crop when custom border is applied
      const zoom = cardBorder !== 'default' ? 1.11 : 1.0;
      const baseScale = Math.max(innerW / img.naturalWidth, innerH / img.naturalHeight) * zoom;
      const dw = img.naturalWidth * baseScale;
      const dh = img.naturalHeight * baseScale;
      const dx = innerX + (innerW - dw) / 2;
      const dy = innerY + (innerH - dh) / 2;
      ctx.drawImage(img, dx, dy, dw, dh);
    }
  } else {
    // Fallback card box if network/CORS prevented loading image
    ctx.fillStyle = '#1A2030';
    ctx.fillRect(innerX, innerY, innerW, innerH);
    ctx.fillStyle = '#F8FAFC';
    ctx.font = 'bold 18px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(card.name.slice(0, 22), W / 2, H / 2 - 8);
    ctx.fillStyle = '#94A3B8';
    ctx.font = '14px monospace';
    ctx.fillText(`${card.set.id} #${card.number}`, W / 2, H / 2 + 20);
  }

  ctx.restore();

  if (cardBorder !== 'default') {
    ctx.strokeStyle = 'rgba(0,0,0,0.18)';
    ctx.lineWidth = 2;
    drawRoundedRectPath(ctx, innerX, innerY, innerW, innerH, innerRadius);
    ctx.stroke();
  }

  ctx.restore();

  // Apply B&W + subtle dim for missing cards across all browsers cleanly
  if (isMissing) {
    try {
      const imageData = ctx.getImageData(0, 0, W, H);
      const data = imageData.data;
      for (let i = 0; i < data.length; i += 4) {
        const lum = Math.round(0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]);
        // Slight contrast/dim so missing cards look clearly distinct on print/PDF
        const toned = Math.round(lum * 0.78);
        data[i] = toned;
        data[i + 1] = toned;
        data[i + 2] = toned;
      }
      ctx.putImageData(imageData, 0, 0);
    } catch {
      // If canvas becomes tainted, skip pixel loop safely
    }
  }

  try {
    return canvas.toDataURL('image/jpeg', 0.85);
  } catch {
    return null;
  }
}

function sanitizeFileName(name: string): string {
  return (
    name
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'pasta'
  );
}

export async function exportBinderToPdf(options: PdfExportOptions): Promise<boolean> {
  const {
    binderName,
    gridSize,
    slots,
    totalPages,
    filter,
    layout,
    paperTheme,
    includeCover,
    includeChecklist,
    coverImage,
    getSlotCard,
    getCardBorder,
    onProgress,
    signal,
  } = options;

  const cfg = BINDER_GRID_CONFIGS[gridSize];
  const slotsPerPage = cfg.slotsPerPage;
  const isDark = paperTheme === 'dark';

  const cardSlots = slots.filter((s) => s.kind === 'card');
  const missingSlots = cardSlots.filter((s) => s.isMissing);
  const ownedCount = cardSlots.length - missingSlots.length;
  const completionPct = cardSlots.length > 0 ? Math.round((ownedCount / cardSlots.length) * 100) : 0;

  // Build visible page indices (or all pages, filtering slots visually just like the binder)
  const visibleSlotsCount = slots.filter((s) => {
    if (s.kind !== 'card') return false;
    if (filter === 'owned') return !s.isMissing;
    if (filter === 'missing') return s.isMissing;
    return true;
  }).length;

  // Collect unique card render keys to pre-fetch & composite once
  const uniqueCardJobs = new Map<
    string,
    { card: PokemonCardData; border: CardBorderTheme; isMissing: boolean }
  >();

  for (let i = 0; i < totalPages * slotsPerPage; i++) {
    const slot = slots[i] ?? null;
    if (!slot || slot.kind !== 'card') continue;
    if (filter === 'owned' && slot.isMissing) continue;
    if (filter === 'missing' && !slot.isMissing) continue;
    const card = getSlotCard(slot);
    if (!card) continue;
    const border = getCardBorder(slot, card);
    const renderKey = `${card.id}::${border}::${slot.isMissing ? 'm' : 'o'}`;
    if (!uniqueCardJobs.has(renderKey)) {
      uniqueCardJobs.set(renderKey, { card, border, isMissing: slot.isMissing });
    }
  }

  const renderedCardDataUrls = new Map<string, string | null>();
  const rawImageCache = new Map<string, HTMLImageElement | null>();

  const jobs = Array.from(uniqueCardJobs.entries());
  for (let i = 0; i < jobs.length; i++) {
    if (signal?.cancelled) return false;
    const [renderKey, job] = jobs[i];
    onProgress?.({
      current: i + 1,
      total: Math.max(1, jobs.length),
      label: `Preparando carta ${i + 1} de ${jobs.length}: ${job.card.name}`,
    });

    let img = rawImageCache.get(job.card.id);
    if (img === undefined) {
      img = await resolveCardImageElement(job.card);
      rawImageCache.set(job.card.id, img);
    }

    const dataUrl = renderCardToJpeg(job.card, img, job.border, job.isMissing);
    renderedCardDataUrls.set(renderKey, dataUrl);
  }

  if (signal?.cancelled) return false;

  const orientation = layout === 'spread' ? 'landscape' : 'portrait';
  const doc = new jsPDF({
    orientation,
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();

  type Rgb = [number, number, number];
  const colors: {
    bg: Rgb;
    panel: Rgb;
    panelBorder: Rgb;
    pocketBg: Rgb;
    pocketBorder: Rgb;
    textPrimary: Rgb;
    textMuted: Rgb;
    accent: Rgb;
    ring: Rgb;
  } = isDark
    ? {
        bg: [11, 13, 18],
        panel: [21, 26, 37],
        panelBorder: [45, 55, 72],
        pocketBg: [15, 19, 28],
        pocketBorder: [51, 65, 85],
        textPrimary: [248, 250, 252],
        textMuted: [148, 163, 184],
        accent: [251, 191, 36],
        ring: [148, 163, 184],
      }
    : {
        bg: [255, 255, 255],
        panel: [241, 245, 249],
        panelBorder: [203, 213, 225],
        pocketBg: [255, 255, 255],
        pocketBorder: [203, 213, 225],
        textPrimary: [15, 23, 42],
        textMuted: [100, 116, 139],
        accent: [217, 119, 6],
        ring: [148, 163, 184],
      };

  const paintPageBackground = () => {
    doc.setFillColor(...colors.bg);
    doc.rect(0, 0, pageW, pageH, 'F');
  };

  let isFirstPdfPage = true;
  const ensurePdfPage = () => {
    if (isFirstPdfPage) {
      isFirstPdfPage = false;
    } else {
      doc.addPage('a4', orientation);
    }
    paintPageBackground();
  };

  // 1. Optional Cover PDF Page (3:4 ratio)
  if (includeCover) {
    ensurePdfPage();
    onProgress?.({ current: 1, total: 1, label: 'Desenhando capa da pasta…' });

    const maxCoverH = pageH - 36;
    const maxCoverW = pageW - 36;
    let coverW = maxCoverH * 0.75;
    let coverH = maxCoverH;
    if (coverW > maxCoverW) {
      coverW = maxCoverW;
      coverH = coverW / 0.75;
    }
    const cx = (pageW - coverW) / 2;
    const cy = (pageH - coverH) / 2;

    // Binder shadow/outer box
    doc.setFillColor(...colors.panel);
    doc.setDrawColor(...colors.panelBorder);
    doc.setLineWidth(0.5);
    doc.roundedRect(cx, cy, coverW, coverH, 4, 4, 'FD');

    const spineW = coverW * 0.08;
    doc.setFillColor(18, 22, 32);
    doc.rect(cx, cy, spineW, coverH, 'F');

    const artX = cx + spineW;
    const artW = coverW - spineW;
    if (coverImage) {
      try {
        doc.addImage(coverImage, 'JPEG', artX, cy, artW, coverH, undefined, 'FAST');
      } catch {
        // ignore if image fails
      }
      // Subtle bottom dark footer band over cover artwork for legibility
      doc.setFillColor(11, 13, 18);
      doc.rect(artX, cy + coverH - 22, artW, 22, 'F');
    } else {
      doc.setFillColor(23, 29, 43);
      doc.rect(artX, cy, artW, coverH, 'F');
      doc.setTextColor(251, 191, 36);
      doc.setFontSize(11);
      doc.text('pokebinder', artX + artW / 2, cy + coverH * 0.38, { align: 'center' });
    }

    doc.setTextColor(255, 255, 255);
    doc.setFontSize(18);
    doc.text(binderName, artX + 8, cy + coverH - 11.5, { maxWidth: artW - 16 });
    doc.setFontSize(10);
    doc.setTextColor(251, 191, 36);
    doc.text(
      `${ownedCount}/${cardSlots.length} cartas (${completionPct}%) · Grade ${cfg.label}`,
      artX + 8,
      cy + coverH - 5,
    );

    doc.setFontSize(8);
    doc.setTextColor(...colors.textMuted);
    doc.text('Gerado por pokebinder', pageW / 2, pageH - 8, { align: 'center' });
  }

  // Build page groups (Physical spread vs Single page per PDF sheet)
  const pageGroups: Array<{ left: number; right: number | null }> = [];
  if (layout === 'spread') {
    for (let p = 0; p < totalPages; ) {
      if (p === 0) {
        pageGroups.push({ left: 0, right: null });
        p += 1;
      } else {
        pageGroups.push({ left: p, right: p + 1 < totalPages ? p + 1 : null });
        p += 2;
      }
    }
  } else {
    for (let p = 0; p < totalPages; p++) {
      pageGroups.push({ left: p, right: null });
    }
  }

  const drawSingleSheet = (
    pageIndex: number,
    sheetX: number,
    sheetY: number,
    sheetW: number,
    sheetH: number,
  ) => {
    const startIdx = pageIndex * slotsPerPage;
    const padX = 3.5;
    const padY = 3.5;
    const gap = Math.min(3, sheetW * 0.018);

    const gridW = sheetW - padX * 2;
    const gridH = sheetH - padY * 2;
    const maxCellW = (gridW - gap * (cfg.cols - 1)) / cfg.cols;
    const maxCellH = (gridH - gap * (cfg.rows - 1)) / cfg.rows;
    let cellW = maxCellW;
    let cellH = cellW * 1.4;
    if (cellH > maxCellH) {
      cellH = maxCellH;
      cellW = cellH / 1.4;
    }

    const totalGridW = cellW * cfg.cols + gap * (cfg.cols - 1);
    const totalGridH = cellH * cfg.rows + gap * (cfg.rows - 1);
    const originX = sheetX + (sheetW - totalGridW) / 2;
    const originY = sheetY + (sheetH - totalGridH) / 2;

    for (let r = 0; r < cfg.rows; r++) {
      for (let c = 0; c < cfg.cols; c++) {
        const offset = r * cfg.cols + c;
        const globalIndex = startIdx + offset;
        const x = originX + c * (cellW + gap);
        const y = originY + r * (cellH + gap);

        const slot = slots[globalIndex] ?? null;
        const isEmpty = !slot || slot.kind === 'empty';
        const isHiddenByFilter =
          !isEmpty &&
          ((filter === 'owned' && slot.isMissing) || (filter === 'missing' && !slot.isMissing));

        if (isEmpty || isHiddenByFilter) {
          doc.setFillColor(...colors.pocketBg);
          doc.setDrawColor(...colors.pocketBorder);
          doc.setLineWidth(0.25);
          doc.roundedRect(x, y, cellW, cellH, 1.5, 1.5, 'FD');
          doc.setTextColor(...colors.textMuted);
          doc.setFontSize(7);
          doc.text(`#${String(globalIndex + 1).padStart(2, '0')}`, x + cellW / 2, y + cellH / 2, {
            align: 'center',
          });
          continue;
        }

        const card = getSlotCard(slot);
        if (!card) {
          doc.setFillColor(...colors.pocketBg);
          doc.setDrawColor(...colors.pocketBorder);
          doc.roundedRect(x, y, cellW, cellH, 1.5, 1.5, 'FD');
          doc.setTextColor(...colors.textMuted);
          doc.setFontSize(6.5);
          doc.text(slot.rawLine.slice(0, 18), x + cellW / 2, y + cellH / 2, { align: 'center' });
          continue;
        }

        const border = getCardBorder(slot, card);
        const renderKey = `${card.id}::${border}::${slot.isMissing ? 'm' : 'o'}`;
        const dataUrl = renderedCardDataUrls.get(renderKey);
        if (dataUrl) {
          doc.addImage(dataUrl, 'JPEG', x, y, cellW, cellH, undefined, 'FAST');
        } else {
          doc.setFillColor(...colors.pocketBg);
          doc.setDrawColor(...colors.pocketBorder);
          doc.roundedRect(x, y, cellW, cellH, 1.5, 1.5, 'FD');
          doc.setTextColor(...colors.textPrimary);
          doc.setFontSize(7);
          doc.text(card.name.slice(0, 18), x + cellW / 2, y + cellH / 2, { align: 'center' });
        }
      }
    }
  };

  // 2. Binder Page / Spread Sheets
  for (let gIdx = 0; gIdx < pageGroups.length; gIdx++) {
    if (signal?.cancelled) return false;
    const group = pageGroups[gIdx];
    ensurePdfPage();

    const pageTitle =
      group.right !== null
        ? `Páginas ${group.left + 1} – ${group.right + 1} de ${totalPages}`
        : `Página ${group.left + 1} de ${totalPages}`;

    onProgress?.({
      current: gIdx + 1,
      total: pageGroups.length,
      label: `Montando PDF (${pageTitle})…`,
    });

    // Top Header Strip
    doc.setTextColor(...colors.textPrimary);
    doc.setFontSize(11);
    doc.text(binderName, 12, 11.5);
    doc.setTextColor(...colors.accent);
    doc.setFontSize(9);
    doc.text(
      `${pageTitle}  ·  ${visibleSlotsCount} cartas exibidas`,
      pageW - 12,
      11.5,
      { align: 'right' },
    );

    const marginX = 10;
    const topY = 16;
    const availW = pageW - marginX * 2;
    const availH = pageH - topY - 12;

    // Binder outer container
    doc.setFillColor(...colors.panel);
    doc.setDrawColor(...colors.panelBorder);
    doc.setLineWidth(0.45);
    doc.roundedRect(marginX, topY, availW, availH, 3.5, 3.5, 'FD');

    if (layout === 'spread' && group.left > 0) {
      const spineW = 8;
      const halfW = (availW - spineW - 6) / 2;
      const innerY = topY + 5;
      const innerH = availH - 7;

      doc.setTextColor(...colors.textMuted);
      doc.setFontSize(7.5);
      doc.text(`Página ${group.left + 1}`, marginX + 5, topY + 4);
      drawSingleSheet(group.left, marginX + 2, innerY, halfW, innerH);

      // Center Spine + Metallic Rings
      const spineX = marginX + availW / 2;
      doc.setDrawColor(...colors.panelBorder);
      doc.setLineWidth(0.3);
      doc.line(spineX - spineW / 2, topY + 2, spineX - spineW / 2, topY + availH - 2);
      doc.line(spineX + spineW / 2, topY + 2, spineX + spineW / 2, topY + availH - 2);

      const ringCount = gridSize === '2x2' ? 2 : 3;
      for (let r = 0; r < ringCount; r++) {
        const ry = topY + ((r + 1) / (ringCount + 1)) * availH;
        doc.setDrawColor(...colors.ring);
        doc.setLineWidth(0.7);
        doc.roundedRect(spineX - 2.4, ry - 4, 4.8, 8, 2, 2, 'S');
      }

      if (group.right !== null) {
        doc.setTextColor(...colors.textMuted);
        doc.setFontSize(7.5);
        doc.text(`Página ${group.right + 1}`, spineX + spineW / 2 + 3, topY + 4);
        drawSingleSheet(group.right, spineX + spineW / 2 + 1, innerY, halfW, innerH);
      } else {
        doc.setTextColor(...colors.textMuted);
        doc.setFontSize(8.5);
        doc.text(
          `Página ${group.left + 2} vazia`,
          spineX + spineW / 2 + halfW / 2,
          topY + availH / 2,
          { align: 'center' },
        );
      }
    } else {
      // Single page centered inside binder folio (with subtle left spine rings)
      const spineW = 7;
      const spineX = marginX + spineW;
      doc.setDrawColor(...colors.panelBorder);
      doc.setLineWidth(0.3);
      doc.line(spineX, topY + 3, spineX, topY + availH - 3);
      const ringCount = gridSize === '2x2' ? 2 : 3;
      for (let r = 0; r < ringCount; r++) {
        const ry = topY + ((r + 1) / (ringCount + 1)) * availH;
        doc.setDrawColor(...colors.ring);
        doc.setLineWidth(0.65);
        doc.roundedRect(marginX + 1.6, ry - 4, 4, 8, 1.8, 1.8, 'S');
      }

      drawSingleSheet(group.left, spineX + 2, topY + 2, availW - spineW - 4, availH - 4);
    }

    // Footer
    doc.setFontSize(7.5);
    doc.setTextColor(...colors.textMuted);
    doc.text('pokebinder', marginX, pageH - 5);
    doc.text(`Grade ${cfg.label}`, pageW - marginX, pageH - 5, { align: 'right' });
  }

  // 3. Optional Summary & Missing Checklist Page
  if (includeChecklist) {
    ensurePdfPage();
    doc.setTextColor(...colors.textPrimary);
    doc.setFontSize(15);
    doc.text(`Resumo da Pasta — ${binderName}`, 14, 18);

    doc.setFontSize(10);
    doc.setTextColor(...colors.textMuted);
    doc.text(
      `Total: ${cardSlots.length} cartas  ·  Tenho: ${ownedCount}  ·  Faltam: ${missingSlots.length}  ·  Progresso: ${completionPct}%`,
      14,
      26,
    );

    doc.setDrawColor(...colors.panelBorder);
    doc.line(14, 30, pageW - 14, 30);

    if (missingSlots.length === 0) {
      doc.setTextColor(...colors.accent);
      doc.setFontSize(12);
      doc.text('Parabéns! Nenhuma carta faltando nesta pasta.', 14, 42);
    } else {
      doc.setTextColor(...colors.textPrimary);
      doc.setFontSize(11);
      doc.text(`Checklist de Cartas Faltantes (${missingSlots.length})`, 14, 38);

      let yCursor = 46;
      let colX = 14;
      const colWidth = (pageW - 28) / 2;

      doc.setFontSize(8.5);
      for (let i = 0; i < missingSlots.length; i++) {
        const s = missingSlots[i];
        const card = getSlotCard(s);
        const label = card
          ? `[ ] ${card.name} (${card.set.id} #${card.number})`
          : `[ ] ${s.rawLine.replace(/\s*\[(?:FALTA|X)\]\s*$/i, '')}`;

        doc.setTextColor(...colors.textPrimary);
        doc.text(label.slice(0, 48), colX, yCursor);
        yCursor += 5.4;

        if (yCursor > pageH - 16) {
          if (colX === 14) {
            colX = 14 + colWidth;
            yCursor = 46;
          } else {
            ensurePdfPage();
            doc.setTextColor(...colors.textMuted);
            doc.setFontSize(9);
            doc.text(`Checklist de Cartas Faltantes (continuação) — ${binderName}`, 14, 16);
            colX = 14;
            yCursor = 24;
            doc.setFontSize(8.5);
          }
        }
      }
    }
  }

  const fileName = `${sanitizeFileName(binderName)}-pokebinder.pdf`;
  doc.save(fileName);
  return true;
}
