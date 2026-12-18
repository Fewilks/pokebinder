import React from 'react';

export interface BinderSpreadInfo {
  /** True when rendering 2 pages side-by-side (open binder); false on Page 1 or portrait phone */
  isSpread: boolean;
  leftPage: number;
  rightPage: number | null;
  hasMissingRightPage: boolean;
  label: string;
  compactLabel: string;
}

export interface SpreadStepItem {
  targetPage: number;
  label: string;
}

function detectSpreadCapable(): boolean {
  if (typeof window === 'undefined') return true;
  const isDesktop = window.matchMedia('(min-width: 1024px)').matches;
  const isLandscapeScreen = window.matchMedia(
    '(orientation: landscape) and (min-width: 520px)',
  ).matches;
  return isDesktop || isLandscapeScreen;
}

/**
 * Returns true on desktop/tablet screens or when a mobile device is rotated to landscape.
 * Narrow portrait phones return false so they show 1 single page at a time.
 */
export function useIsSpreadCapable(): boolean {
  const [isSpreadCapable, setIsSpreadCapable] = React.useState<boolean>(() =>
    detectSpreadCapable(),
  );

  React.useEffect(() => {
    const update = () => setIsSpreadCapable(detectSpreadCapable());
    const desktopMq = window.matchMedia('(min-width: 1024px)');
    const landscapeMq = window.matchMedia(
      '(orientation: landscape) and (min-width: 520px)',
    );

    update();
    desktopMq.addEventListener('change', update);
    landscapeMq.addEventListener('change', update);
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);

    return () => {
      desktopMq.removeEventListener('change', update);
      landscapeMq.removeEventListener('change', update);
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
    };
  }, []);

  return isSpreadCapable;
}

/**
 * Models a real physical binder:
 * - Page 1 (index 0) is always shown alone (front inside page)
 * - Pages 2 & 3 (indices 1 & 2), 4 & 5 (indices 3 & 4), etc. are shown together side-by-side
 *   whenever `isSpreadCapable` is true (desktop or rotated landscape phone).
 */
export function getBinderSpread(
  currentPage: number,
  totalPages: number,
  isSpreadCapable: boolean,
): BinderSpreadInfo {
  const clampedPage = Math.max(0, Math.min(currentPage, Math.max(0, totalPages - 1)));

  if (!isSpreadCapable || clampedPage === 0) {
    return {
      isSpread: false,
      leftPage: clampedPage,
      rightPage: null,
      hasMissingRightPage: false,
      label: `Página ${clampedPage + 1} de ${totalPages}`,
      compactLabel: `Pág. ${clampedPage + 1}/${totalPages}`,
    };
  }

  // Spread pairs after Page 1: (1,2), (3,4), (5,6)...
  const leftPage = clampedPage % 2 === 1 ? clampedPage : clampedPage - 1;
  const candidateRight = leftPage + 1;
  const rightExists = candidateRight < totalPages;

  return {
    isSpread: true,
    leftPage,
    rightPage: rightExists ? candidateRight : null,
    hasMissingRightPage: !rightExists,
    label: rightExists
      ? `Páginas ${leftPage + 1} e ${candidateRight + 1} de ${totalPages}`
      : `Página ${leftPage + 1} de ${totalPages} (verso aberto)`,
    compactLabel: rightExists
      ? `Págs. ${leftPage + 1}-${candidateRight + 1}/${totalPages}`
      : `Pág. ${leftPage + 1}/${totalPages}`,
  };
}

export function getPrevSpreadPage(
  currentPage: number,
  isSpreadCapable: boolean,
): number {
  if (!isSpreadCapable) {
    return Math.max(0, currentPage - 1);
  }
  if (currentPage <= 0) return 0;
  if (currentPage <= 2) return 0;
  const leftPage = currentPage % 2 === 1 ? currentPage : currentPage - 1;
  return Math.max(0, leftPage - 2);
}

export function getNextSpreadPage(
  currentPage: number,
  totalPages: number,
  isSpreadCapable: boolean,
): number {
  if (!isSpreadCapable) {
    return Math.min(Math.max(0, totalPages - 1), currentPage + 1);
  }
  if (currentPage === 0) {
    return totalPages > 1 ? 1 : 0;
  }
  const leftPage = currentPage % 2 === 1 ? currentPage : currentPage - 1;
  const nextLeft = leftPage + 2;
  return nextLeft < totalPages ? nextLeft : leftPage;
}

export function getSpreadSteps(
  totalPages: number,
  isSpreadCapable: boolean,
): SpreadStepItem[] {
  if (!isSpreadCapable) {
    return Array.from({ length: totalPages }, (_, idx) => ({
      targetPage: idx,
      label: String(idx + 1),
    }));
  }

  const steps: SpreadStepItem[] = [{ targetPage: 0, label: '1' }];
  for (let p = 1; p < totalPages; p += 2) {
    if (p + 1 < totalPages) {
      steps.push({ targetPage: p, label: `${p + 1}-${p + 2}` });
    } else {
      steps.push({ targetPage: p, label: `${p + 1}` });
    }
  }
  return steps;
}
