import React from 'react';
import {
  BarChart3,
  Cloud,
  FolderPlus,
  Layers,
  LogIn,
  Moon,
  Pencil,
  ShoppingBag,
  Sun,
  Trash2,
} from 'lucide-react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import type {
  BinderCustomization,
  BinderFilter,
  BinderGridSize,
  BinderRecord,
  BinderSlot,
  CardBorderTheme,
  CardCondition,
  CardLanguage,
  PokemonCardData,
  ThemeMode,
  TrayCardItem,
} from './types/binder';
import {
  clearSlotToEmpty,
  DEFAULT_BINDER_TEXT,
  parseBinderText,
  serializeBinderSlots,
  swapOrMoveBinderSlot,
  toggleSlotMissingState,
} from './utils/binderParser';
import {
  BINDER_GRID_CONFIGS,
  BINDER_GRID_SIZE_LIST,
  type BinderCustomizationMap,
  createBinderRecord,
  getCardBorderKey,
  loadBinderCustomizations,
  loadBindersState,
  loadTrayState,
  resolveCardBorder,
  resolveCardCondition,
  resolveCustomLigaPrice,
  saveBinderCustomizations,
  saveBindersState,
  saveTrayState,
} from './utils/binderStorage';
import {
  clearCardCache,
  fetchCardForSlot,
  getBinderLineForCard,
  getCachedCard,
  getSlotCacheKey,
  primeCardCache,
} from './services/pokemonTcgApi';
import { ListEditorSidebar } from './components/ListEditorSidebar';
import { BinderGrid } from './components/BinderGrid';
import type { SlotRenderState } from './components/BinderSlotCard';
import { CardInspectModal } from './components/CardInspectModal';
import { BinderManagerModal, type BinderModalState } from './components/BinderManagerModal';
import { CardTrayBar } from './components/CardTrayBar';
import { FullPageBinderView } from './components/FullPageBinderView';
import { MissingLinksModal } from './components/MissingLinksModal';
import { PdfExportModal } from './components/PdfExportModal';
import { BinderStatsModal } from './components/BinderStatsModal';
import { AuthModal, type CloudSyncStatus } from './components/AuthModal';
import { LoginScreen } from './components/LoginScreen';
import { useIsSpreadCapable, getBinderSpread } from './hooks/useSpreadLayout';
import {
  auth,
  getPokebinderDisplayEmail,
  registerWithEmailAndPin,
  signInWithEmailAndPin,
  signOutUser,
} from './firebase';
import {
  compactTrayForCloud,
  deleteBinderFromCloud,
  fetchMemberProfile,
  loadCloudBindersSnapshot,
  saveBinderToCloud,
  saveUserStateToCloud,
  subscribeToCloudBinders,
  uploadLocalBindersBatch,
  type MemberProfileSummary,
} from './services/cloudBinders';

const THEME_STORAGE_KEY = 'pokebinder_theme_v1';

function getInitialTheme(): ThemeMode {
  try {
    return localStorage.getItem(THEME_STORAGE_KEY) === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

function getBinderSyncHash(b: BinderRecord): string {
  return JSON.stringify([b.name, b.size, b.language, b.listText]);
}

function getUserStateSyncHash(activeId: string, tray: TrayCardItem[]): string {
  return JSON.stringify([activeId, compactTrayForCloud(tray)]);
}

function formatFirebaseAuthError(err: unknown): string {
  const code =
    err && typeof err === 'object' && 'code' in err
      ? String((err as { code?: unknown }).code ?? '')
      : '';
  const message = err instanceof Error ? err.message : String(err);

  if (
    code === 'auth/invalid-credential' ||
    code === 'auth/wrong-password' ||
    code === 'auth/user-not-found'
  ) {
    return 'E-mail ou senha de 4 dígitos incorretos.';
  }
  if (code === 'auth/email-already-in-use') {
    return 'Este e-mail já está cadastrado. Use a aba "Entrar".';
  }
  if (code === 'auth/invalid-email') {
    return 'E-mail inválido. Verifique o endereço digitado.';
  }
  if (code === 'auth/weak-password') {
    return 'A senha deve conter exatamente 4 dígitos numéricos.';
  }
  if (code === 'auth/too-many-requests') {
    return 'Muitas tentativas seguidas. Aguarde alguns instantes e tente novamente.';
  }
  if (code === 'auth/operation-not-allowed' || message.includes('auth/operation-not-allowed')) {
    return 'Ative o provedor "E-mail/senha" no Firebase Console (Authentication → Sign-in method) para permitir login e cadastro.';
  }
  if (code === 'auth/unauthorized-domain' || message.includes('auth/unauthorized-domain')) {
    const host = typeof window !== 'undefined' ? window.location.hostname : '';
    return `O domínio "${host}" não está autorizado no Firebase Auth. Adicione-o em Firebase Console → Authentication → Settings → Authorized domains.`;
  }
  return message || 'Erro inesperado ao autenticar.';
}

export default function App() {
  const initialVault = React.useMemo(() => loadBindersState(), []);
  const [binders, setBinders] = React.useState<BinderRecord[]>(initialVault.binders);
  const [activeBinderId, setActiveBinderId] = React.useState<string>(
    initialVault.activeBinderId,
  );

  const activeBinder = React.useMemo(
    () => binders.find((b) => b.id === activeBinderId) ?? binders[0],
    [binders, activeBinderId],
  );

  const editorText = activeBinder.listText;
  const language = activeBinder.language;
  const gridSize = activeBinder.size;
  const slotsPerPage = BINDER_GRID_CONFIGS[gridSize].slotsPerPage;

  const [slots, setSlots] = React.useState<BinderSlot[]>(() =>
    parseBinderText(initialVault.binders.find((b) => b.id === initialVault.activeBinderId)?.listText ?? initialVault.binders[0].listText),
  );
  const [sidebarTab, setSidebarTab] = React.useState<'list' | 'search'>('search');
  const [isSyncing, setIsSyncing] = React.useState(false);
  const [currentPage, setCurrentPage] = React.useState(0);
  const [extraEmptyPages, setExtraEmptyPages] = React.useState(0);
  const [filter, setFilter] = React.useState<BinderFilter>('all');
  const [mobilePanel, setMobilePanel] = React.useState<'binder' | 'editor' | 'search'>('binder');
  const [isCoverOpen, setIsCoverOpen] = React.useState(false);
  const [customizations, setCustomizations] = React.useState<BinderCustomizationMap>(() =>
    loadBinderCustomizations(),
  );
  const [isFullPageOpen, setIsFullPageOpen] = React.useState(false);
  const [isPdfExportOpen, setIsPdfExportOpen] = React.useState(false);
  const [isStatsOpen, setIsStatsOpen] = React.useState(false);
  const [isMissingLinksOpen, setIsMissingLinksOpen] = React.useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = React.useState(false);
  const [theme, setTheme] = React.useState<ThemeMode>(getInitialTheme);
  const [binderModal, setBinderModal] = React.useState<BinderModalState>(null);
  const [inspected, setInspected] = React.useState<{
    card: PokemonCardData;
    slot: BinderSlot | null;
    globalIndex: number | null;
  } | null>(null);
  const [cacheNotice, setCacheNotice] = React.useState<string | null>(null);
  const [cacheEpoch, setCacheEpoch] = React.useState(0);

  // Firebase Auth & Cloud Sync State
  const [authReady, setAuthReady] = React.useState(false);
  const [currentUser, setCurrentUser] = React.useState<User | null>(null);
  const [offlineGuestMode, setOfflineGuestMode] = React.useState(false);
  const [memberProfile, setMemberProfile] = React.useState<MemberProfileSummary | null>(null);
  const [syncStatus, setSyncStatus] = React.useState<CloudSyncStatus>('local');
  const [syncError, setSyncError] = React.useState<string | null>(null);
  const [authError, setAuthError] = React.useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = React.useState(false);
  const isSpreadCapable = useIsSpreadCapable();

  const [cardStates, setCardStates] = React.useState<Record<string, SlotRenderState>>({});
  const [trayCards, setTrayCards] = React.useState<TrayCardItem[]>(() => loadTrayState());
  const cardStatesRef = React.useRef<Record<string, SlotRenderState>>({});
  const debounceRef = React.useRef<number | null>(null);
  const skipNextDebounceRef = React.useRef(false);

  // Cloud Sync Tracking Refs
  const bindersRef = React.useRef<BinderRecord[]>(binders);
  const activeBinderIdRef = React.useRef<string>(activeBinderId);
  const trayCardsRef = React.useRef<TrayCardItem[]>(trayCards);
  bindersRef.current = binders;
  activeBinderIdRef.current = activeBinderId;
  trayCardsRef.current = trayCards;

  const initialCloudLoadedRef = React.useRef(false);
  const hasCloudUserDocRef = React.useRef(false);
  const knownCloudBinderIdsRef = React.useRef<Set<string>>(new Set());
  const lastSyncedBinderHashesRef = React.useRef<Map<string, string>>(new Map());
  const lastSyncedUserStateHashRef = React.useRef<string>('');
  const hasPendingCloudUploadRef = React.useRef(false);
  const cloudWriteTimerRef = React.useRef<number | null>(null);

  React.useEffect(() => {
    const isDark = theme === 'dark';
    document.documentElement.classList.toggle('dark', isDark);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  React.useEffect(() => {
    saveTrayState(trayCards);
  }, [trayCards]);

  React.useEffect(() => {
    saveBinderCustomizations(customizations);
  }, [customizations]);

  const activeCustomization = customizations[activeBinder.id] ?? {};
  const activeBorderTheme: CardBorderTheme = activeCustomization.borderTheme ?? 'default';

  const updateBinderCustomization = React.useCallback(
    (binderId: string, patch: BinderCustomization) => {
      setCustomizations((prev) => ({
        ...prev,
        [binderId]: {
          ...prev[binderId],
          ...patch,
        },
      }));
    },
    [],
  );

  const getCardBorderForActive = React.useCallback(
    (slot: BinderSlot | null, card: PokemonCardData | null): CardBorderTheme =>
      resolveCardBorder(activeCustomization, slot, card),
    [activeCustomization],
  );

  const handleSetIndividualCardBorder = React.useCallback(
    (border: CardBorderTheme | null, slot: BinderSlot | null, card: PokemonCardData | null) => {
      const key = getCardBorderKey(slot, card);
      if (!key) return;
      setCustomizations((prev) => {
        const currentBinder = prev[activeBinder.id] ?? {};
        const nextCardBorders = { ...(currentBinder.cardBorders ?? {}) };
        if (border === null) {
          delete nextCardBorders[key];
        } else {
          nextCardBorders[key] = border;
        }
        return {
          ...prev,
          [activeBinder.id]: {
            ...currentBinder,
            cardBorders: nextCardBorders,
          },
        };
      });
    },
    [activeBinder.id],
  );

  const handleCycleIndividualCardBorder = React.useCallback(
    (slot: BinderSlot, card: PokemonCardData) => {
      const order: CardBorderTheme[] = ['default', 'yellow', 'gray'];
      const current = resolveCardBorder(activeCustomization, slot, card);
      const next = order[(order.indexOf(current) + 1) % order.length];
      handleSetIndividualCardBorder(next === activeBorderTheme ? null : next, slot, card);
    },
    [activeCustomization, activeBorderTheme, handleSetIndividualCardBorder],
  );

  const getCardConditionForActive = React.useCallback(
    (slot: BinderSlot | null, card: PokemonCardData | null): CardCondition | null =>
      resolveCardCondition(activeCustomization, slot, card),
    [activeCustomization],
  );

  const handleSetIndividualCardCondition = React.useCallback(
    (condition: CardCondition | null, slot: BinderSlot | null, card: PokemonCardData | null) => {
      const key = getCardBorderKey(slot, card);
      if (!key) return;
      setCustomizations((prev) => {
        const currentBinder = prev[activeBinder.id] ?? {};
        const nextConditions = { ...(currentBinder.cardConditions ?? {}) };
        if (condition === null) {
          delete nextConditions[key];
        } else {
          nextConditions[key] = condition;
        }
        return {
          ...prev,
          [activeBinder.id]: {
            ...currentBinder,
            cardConditions: nextConditions,
          },
        };
      });
    },
    [activeBinder.id],
  );

  const handleBatchSetUngradedAsNm = React.useCallback(
    (items: Array<{ slot: BinderSlot; card: PokemonCardData | null }>) => {
      if (items.length === 0) return;
      setCustomizations((prev) => {
        const currentBinder = prev[activeBinder.id] ?? {};
        const nextConditions = { ...(currentBinder.cardConditions ?? {}) };
        for (const item of items) {
          const key = getCardBorderKey(item.slot, item.card);
          if (key && !nextConditions[key]) {
            nextConditions[key] = 'NM';
          }
        }
        return {
          ...prev,
          [activeBinder.id]: {
            ...currentBinder,
            cardConditions: nextConditions,
          },
        };
      });
    },
    [activeBinder.id],
  );

  const handleSetCustomLigaPrice = React.useCallback(
    (priceBrl: number | null, slot: BinderSlot | null, card: PokemonCardData | null) => {
      const key = getCardBorderKey(slot, card);
      if (!key) return;
      setCustomizations((prev) => {
        const currentBinder = prev[activeBinder.id] ?? {};
        const nextPrices = { ...(currentBinder.customLigaPrices ?? {}) };
        if (priceBrl === null) {
          delete nextPrices[key];
        } else {
          nextPrices[key] = priceBrl;
        }
        return {
          ...prev,
          [activeBinder.id]: {
            ...currentBinder,
            customLigaPrices: nextPrices,
          },
        };
      });
    },
    [activeBinder.id],
  );

  // Auth Readiness Gate
  React.useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);
      setAuthReady(true);
      if (!user) {
        initialCloudLoadedRef.current = false;
        hasCloudUserDocRef.current = false;
        knownCloudBinderIdsRef.current = new Set();
        lastSyncedBinderHashesRef.current = new Map();
        lastSyncedUserStateHashRef.current = '';
        hasPendingCloudUploadRef.current = false;
        if (cloudWriteTimerRef.current !== null) {
          window.clearTimeout(cloudWriteTimerRef.current);
          cloudWriteTimerRef.current = null;
        }
        setMemberProfile(null);
        setSyncStatus('local');
        setSyncError(null);
      }
    });
    return unsub;
  }, []);

  const hydrateTrayFromCompact = React.useCallback(
    (
      compact: Array<{ uid: string; line: string; cacheKey: string; isMissing: boolean }>,
      lang: CardLanguage,
    ): TrayCardItem[] => {
      return compact.map((item) => {
        const cached = item.cacheKey ? getCachedCard(item.cacheKey, lang)?.card ?? null : null;
        return {
          uid: item.uid,
          line: item.line,
          cacheKey: item.cacheKey,
          isMissing: item.isMissing,
          card: cached,
        };
      });
    },
    [],
  );

  const applyCloudSnapshot = React.useCallback(
    (
      cloudBinders: BinderRecord[],
      cloudActiveBinderId: string,
      cloudTray: Array<{ uid: string; line: string; cacheKey: string; isMissing: boolean }>,
      hasUserDoc: boolean,
    ) => {
      const nextHashes = new Map<string, string>();
      const nextIds = new Set<string>();
      cloudBinders.forEach((b) => {
        nextIds.add(b.id);
        nextHashes.set(b.id, getBinderSyncHash(b));
      });
      knownCloudBinderIdsRef.current = nextIds;
      lastSyncedBinderHashesRef.current = nextHashes;
      hasCloudUserDocRef.current = hasUserDoc;

      const targetActive =
        cloudBinders.find((b) => b.id === cloudActiveBinderId) ?? cloudBinders[0];

      const hydratedTray = hydrateTrayFromCompact(
        cloudTray,
        targetActive?.language ?? 'pt',
      );
      lastSyncedUserStateHashRef.current = getUserStateSyncHash(
        targetActive?.id ?? '',
        hydratedTray,
      );

      if (debounceRef.current !== null) {
        window.clearTimeout(debounceRef.current);
        debounceRef.current = null;
      }
      skipNextDebounceRef.current = true;
      setBinders(cloudBinders);
      if (targetActive) {
        setActiveBinderId(targetActive.id);
        setSlots(parseBinderText(targetActive.listText));
      }
      setTrayCards(hydratedTray);
      setExtraEmptyPages(0);
      setIsSyncing(false);
    },
    [hydrateTrayFromCompact],
  );

  // Initial Cloud Load + Live Multi-Device Sync (gated on authReady && uid)
  const uid = currentUser?.uid ?? null;
  React.useEffect(() => {
    if (!authReady || !uid) return;
    let cancelled = false;
    let unsubSnapshot: (() => void) | null = null;

    setSyncStatus('syncing');
    setSyncError(null);

    void fetchMemberProfile(uid).then((profile) => {
      if (!cancelled) setMemberProfile(profile);
    });

    loadCloudBindersSnapshot(uid)
      .then(async (snapshot) => {
        if (cancelled) return;

        if (snapshot.binders.length > 0) {
          applyCloudSnapshot(
            snapshot.binders,
            snapshot.activeBinderId,
            snapshot.trayCards,
            snapshot.hasUserStateDoc,
          );
        } else {
          // First login: push existing local binders into user's cloud collection
          const localBinders = bindersRef.current;
          const localActive = activeBinderIdRef.current;
          const localTray = trayCardsRef.current;
          await uploadLocalBindersBatch(
            uid,
            localBinders,
            localActive,
            localTray,
            snapshot.hasUserStateDoc,
          );
          if (cancelled) return;

          const nextHashes = new Map<string, string>();
          const nextIds = new Set<string>();
          localBinders.forEach((b) => {
            nextIds.add(b.id);
            nextHashes.set(b.id, getBinderSyncHash(b));
          });
          knownCloudBinderIdsRef.current = nextIds;
          lastSyncedBinderHashesRef.current = nextHashes;
          hasCloudUserDocRef.current = true;
          lastSyncedUserStateHashRef.current = getUserStateSyncHash(localActive, localTray);
        }

        if (cancelled) return;
        initialCloudLoadedRef.current = true;
        setSyncStatus('synced');

        // Live sync listener for cross-device updates
        unsubSnapshot = subscribeToCloudBinders(uid, {
          onBindersChange: (remoteBinders) => {
            if (cancelled || hasPendingCloudUploadRef.current || remoteBinders.length === 0) {
              return;
            }
            const remoteChanged =
              remoteBinders.length !== bindersRef.current.length ||
              remoteBinders.some((rb) => {
                const localMatch = bindersRef.current.find((lb) => lb.id === rb.id);
                return !localMatch || getBinderSyncHash(localMatch) !== getBinderSyncHash(rb);
              });

            if (!remoteChanged) return;

            const nextHashes = new Map<string, string>();
            const nextIds = new Set<string>();
            remoteBinders.forEach((b) => {
              nextIds.add(b.id);
              nextHashes.set(b.id, getBinderSyncHash(b));
            });
            knownCloudBinderIdsRef.current = nextIds;
            lastSyncedBinderHashesRef.current = nextHashes;

            const nextActive =
              remoteBinders.find((b) => b.id === activeBinderIdRef.current) ?? remoteBinders[0];

            if (debounceRef.current !== null) {
              window.clearTimeout(debounceRef.current);
              debounceRef.current = null;
            }
            skipNextDebounceRef.current = true;
            setBinders(remoteBinders);
            if (nextActive) {
              setActiveBinderId(nextActive.id);
              setSlots(parseBinderText(nextActive.listText));
            }
            setSyncStatus('synced');
          },
          onUserStateChange: (remoteState) => {
            if (cancelled || hasPendingCloudUploadRef.current) return;
            hasCloudUserDocRef.current = true;

            const currentActive = bindersRef.current.find((b) => b.id === remoteState.activeBinderId);
            const hydratedTray = hydrateTrayFromCompact(
              remoteState.trayCards,
              currentActive?.language ?? 'pt',
            );
            const remoteHash = getUserStateSyncHash(
              remoteState.activeBinderId || activeBinderIdRef.current,
              hydratedTray,
            );

            if (remoteHash === lastSyncedUserStateHashRef.current) return;
            lastSyncedUserStateHashRef.current = remoteHash;

            if (currentActive && currentActive.id !== activeBinderIdRef.current) {
              skipNextDebounceRef.current = true;
              setActiveBinderId(currentActive.id);
              setSlots(parseBinderText(currentActive.listText));
            }
            setTrayCards(hydratedTray);
          },
          onError: (err) => {
            if (cancelled) return;
            setSyncStatus('error');
            setSyncError(err.message);
          },
        });
      })
      .catch((err) => {
        if (cancelled) return;
        setSyncStatus('error');
        setSyncError(err instanceof Error ? err.message : String(err));
      });

    return () => {
      cancelled = true;
      if (unsubSnapshot) unsubSnapshot();
    };
  }, [authReady, uid, applyCloudSnapshot, hydrateTrayFromCompact]);

  // Debounced Cloud Save (>= 1.2s, skipping no-op writes for quota efficiency)
  React.useEffect(() => {
    if (!authReady || !uid || !initialCloudLoadedRef.current) return;

    const dirtyBinders = binders.filter(
      (b) => lastSyncedBinderHashesRef.current.get(b.id) !== getBinderSyncHash(b),
    );
    const currentUserStateHash = getUserStateSyncHash(activeBinder.id, trayCards);
    const isUserStateDirty = currentUserStateHash !== lastSyncedUserStateHashRef.current;

    if (dirtyBinders.length === 0 && !isUserStateDirty) return;

    hasPendingCloudUploadRef.current = true;
    setSyncStatus('syncing');

    if (cloudWriteTimerRef.current !== null) {
      window.clearTimeout(cloudWriteTimerRef.current);
    }

    cloudWriteTimerRef.current = window.setTimeout(async () => {
      cloudWriteTimerRef.current = null;
      try {
        for (const binder of dirtyBinders) {
          const isNew = !knownCloudBinderIdsRef.current.has(binder.id);
          await saveBinderToCloud(uid, binder, isNew);
          knownCloudBinderIdsRef.current.add(binder.id);
          lastSyncedBinderHashesRef.current.set(binder.id, getBinderSyncHash(binder));
        }

        if (isUserStateDirty) {
          const isNewUserDoc = !hasCloudUserDocRef.current;
          await saveUserStateToCloud(uid, activeBinder.id, trayCards, isNewUserDoc);
          hasCloudUserDocRef.current = true;
          lastSyncedUserStateHashRef.current = currentUserStateHash;
        }

        hasPendingCloudUploadRef.current = false;
        setSyncStatus('synced');
        setSyncError(null);
      } catch (err) {
        hasPendingCloudUploadRef.current = false;
        setSyncStatus('error');
        setSyncError(err instanceof Error ? err.message : String(err));
      }
    }, 1200);

    return () => {
      if (cloudWriteTimerRef.current !== null) {
        window.clearTimeout(cloudWriteTimerRef.current);
        cloudWriteTimerRef.current = null;
      }
    };
  }, [authReady, uid, binders, activeBinder.id, trayCards]);

  const updateActiveBinder = React.useCallback(
    (patch: Partial<Pick<BinderRecord, 'name' | 'size' | 'language' | 'listText'>>) => {
      setBinders((prev) =>
        prev.map((b) =>
          b.id === activeBinder.id ? { ...b, ...patch, updatedAt: Date.now() } : b,
        ),
      );
    },
    [activeBinder.id],
  );

  const setEditorText = React.useCallback(
    (nextText: string) => {
      updateActiveBinder({ listText: nextText });
    },
    [updateActiveBinder],
  );

  const setLanguage = React.useCallback(
    (nextLang: CardLanguage) => {
      updateActiveBinder({ language: nextLang });
    },
    [updateActiveBinder],
  );

  // Persist all binders & active binder ID to localStorage
  React.useEffect(() => {
    saveBindersState(binders, activeBinder.id);
  }, [binders, activeBinder.id]);

  // Debounced sync from textarea to binder slots
  React.useEffect(() => {
    if (skipNextDebounceRef.current) {
      skipNextDebounceRef.current = false;
      setIsSyncing(false);
      return;
    }

    setIsSyncing(true);
    if (debounceRef.current !== null) {
      window.clearTimeout(debounceRef.current);
    }

    debounceRef.current = window.setTimeout(() => {
      setSlots(parseBinderText(editorText));
      setIsSyncing(false);
      debounceRef.current = null;
    }, 280);

    return () => {
      if (debounceRef.current !== null) {
        window.clearTimeout(debounceRef.current);
      }
    };
  }, [editorText]);

  // Commit immediate slot changes (e.g., Drag & Drop, Toggle Missing) back to textarea
  const commitSlotsUpdate = React.useCallback(
    (nextSlots: BinderSlot[]) => {
      if (debounceRef.current !== null) {
        window.clearTimeout(debounceRef.current);
        debounceRef.current = null;
      }
      skipNextDebounceRef.current = true;
      setSlots(nextSlots);
      setEditorText(serializeBinderSlots(nextSlots));
      setIsSyncing(false);
    },
    [setEditorText],
  );

  // Resolve card images for all active slots using local cache + tcgdexRuntime + fallbacks
  React.useEffect(() => {
    let cancelled = false;
    const uniqueSlotsByScopedKey = new Map<string, BinderSlot>();

    for (const slot of slots) {
      if (slot.kind === 'card' && slot.cacheKey) {
        const scopedKey = getSlotCacheKey(slot.cacheKey, language);
        if (!uniqueSlotsByScopedKey.has(scopedKey)) {
          uniqueSlotsByScopedKey.set(scopedKey, slot);
        }
      }
    }

    const immediateUpdates: Record<string, SlotRenderState> = {};
    const keysToFetch: Array<{ scopedKey: string; slot: BinderSlot }> = [];

    for (const [scopedKey, slot] of uniqueSlotsByScopedKey.entries()) {
      const existing = cardStatesRef.current[scopedKey];
      if (!existing || existing.status === 'idle') {
        const cached = getCachedCard(slot.cacheKey, language);
        if (cached && cached.status === 'success' && cached.card) {
          immediateUpdates[scopedKey] = {
            status: cached.status,
            card: cached.card,
          };
        } else {
          immediateUpdates[scopedKey] = { status: 'loading', card: null };
          keysToFetch.push({ scopedKey, slot });
        }
      }
    }

    if (Object.keys(immediateUpdates).length > 0) {
      cardStatesRef.current = { ...cardStatesRef.current, ...immediateUpdates };
      setCardStates((prev) => ({ ...prev, ...immediateUpdates }));
    }

    if (keysToFetch.length === 0) return;

    keysToFetch.forEach(({ scopedKey, slot }) => {
      fetchCardForSlot(slot, false, language)
        .then((entry) => {
          if (cancelled) return;
          const resolvedState: SlotRenderState = {
            status: entry.status,
            card: entry.card,
          };
          cardStatesRef.current = { ...cardStatesRef.current, [scopedKey]: resolvedState };
          setCardStates((prev) => ({
            ...prev,
            [scopedKey]: resolvedState,
          }));
        })
        .catch(() => {
          if (cancelled) return;
          const errorState: SlotRenderState = {
            status: 'error',
            card: null,
          };
          cardStatesRef.current = { ...cardStatesRef.current, [scopedKey]: errorState };
          setCardStates((prev) => ({
            ...prev,
            [scopedKey]: errorState,
          }));
        });
    });

    return () => {
      cancelled = true;
    };
  }, [slots, language, cacheEpoch]);

  const handleRetryFetch = React.useCallback(
    (slot: BinderSlot) => {
      if (!slot.cacheKey) return;
      const scopedKey = getSlotCacheKey(slot.cacheKey, language);
      const loadingState: SlotRenderState = { status: 'loading', card: null };
      cardStatesRef.current = { ...cardStatesRef.current, [scopedKey]: loadingState };
      setCardStates((prev) => ({
        ...prev,
        [scopedKey]: loadingState,
      }));
      fetchCardForSlot(slot, true, language)
        .then((entry) => {
          const nextState: SlotRenderState = {
            status: entry.status,
            card: entry.card,
          };
          cardStatesRef.current = { ...cardStatesRef.current, [scopedKey]: nextState };
          setCardStates((prev) => ({
            ...prev,
            [scopedKey]: nextState,
          }));
        })
        .catch(() => {
          const errState: SlotRenderState = { status: 'error', card: null };
          cardStatesRef.current = { ...cardStatesRef.current, [scopedKey]: errState };
          setCardStates((prev) => ({
            ...prev,
            [scopedKey]: errState,
          }));
        });
    },
    [language],
  );

  const getSlotState = React.useCallback(
    (slot: BinderSlot | null): SlotRenderState => {
      if (!slot || slot.kind === 'empty' || !slot.cacheKey) {
        return { status: 'idle', card: null };
      }
      const scopedKey = getSlotCacheKey(slot.cacheKey, language);
      return cardStates[scopedKey] ?? { status: 'loading', card: null };
    },
    [cardStates, language],
  );

  // Page count calculations
  const computedPagesFromSlots = Math.max(1, Math.ceil(slots.length / slotsPerPage));
  const totalPages = Math.max(computedPagesFromSlots, computedPagesFromSlots + extraEmptyPages);

  React.useEffect(() => {
    if (currentPage >= totalPages) {
      setCurrentPage(Math.max(0, totalPages - 1));
    }
  }, [currentPage, totalPages]);

  // Collection KPI stats
  const cardSlots = slots.filter((s) => s.kind === 'card');
  const existingCacheKeys = React.useMemo(
    () => new Set(cardSlots.map((s) => s.cacheKey).filter(Boolean)),
    [cardSlots],
  );
  const totalCards = cardSlots.length;
  const missingCards = cardSlots.filter((s) => s.isMissing).length;
  const ownedCards = totalCards - missingCards;
  const completionPct = totalCards > 0 ? Math.round((ownedCards / totalCards) * 100) : 0;

  const missingSlotsList = React.useMemo(() => {
    const out: Array<{
      slot: BinderSlot;
      globalIndex: number;
      card: PokemonCardData | null;
    }> = [];
    slots.forEach((slot, globalIndex) => {
      if (slot.kind === 'card' && slot.isMissing) {
        const scopedKey = slot.cacheKey ? getSlotCacheKey(slot.cacheKey, language) : '';
        const card = (scopedKey ? cardStates[scopedKey]?.card : null) ?? null;
        out.push({ slot, globalIndex, card });
      }
    });
    return out;
  }, [slots, cardStates, language]);

  // Keep inspected modal synced if user toggles Tenho/Falta while inspecting
  const inspectedSlot =
    inspected && inspected.globalIndex !== null && slots[inspected.globalIndex]
      ? slots[inspected.globalIndex]
      : inspected?.slot ?? null;

  const handleSwapSlots = (fromIndex: number, toIndex: number) => {
    const updated = swapOrMoveBinderSlot(slots, fromIndex, toIndex);
    commitSlotsUpdate(updated);
    setExtraEmptyPages(0);
  };

  const handleToggleMissing = (index: number) => {
    const updated = toggleSlotMissingState(slots, index);
    commitSlotsUpdate(updated);
  };

  const handleClearSlot = (index: number) => {
    const updated = clearSlotToEmpty(slots, index);
    commitSlotsUpdate(updated);
  };

  const buildTrayItemFromSlot = React.useCallback(
    (slot: BinderSlot): TrayCardItem | null => {
      if (slot.kind !== 'card') return null;
      const baseLine =
        slot.setId && slot.cardNumber
          ? `${slot.setId} ${slot.cardNumber}`
          : slot.cardName ?? slot.rawLine.replace(/\s*\[(?:FALTA|X)\]\s*$/i, '').trim();
      const scopedKey = slot.cacheKey ? getSlotCacheKey(slot.cacheKey, language) : '';
      const resolvedCard =
        (scopedKey ? cardStatesRef.current[scopedKey]?.card : null) ??
        (slot.cacheKey ? getCachedCard(slot.cacheKey, language)?.card : null) ??
        null;

      return {
        uid: `tray-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        line: baseLine,
        cacheKey: slot.cacheKey,
        isMissing: slot.isMissing,
        card: resolvedCard,
      };
    },
    [language],
  );

  const handleMoveToTray = (index: number) => {
    const target = slots[index];
    if (!target || target.kind !== 'card') return;
    const item = buildTrayItemFromSlot(target);
    if (!item) return;

    setTrayCards((prev) => [item, ...prev]);
    const updated = clearSlotToEmpty(slots, index);
    commitSlotsUpdate(updated);
  };

  const primeTrayItemCardState = (slot: BinderSlot, card: PokemonCardData | null) => {
    if (!card || !slot.cacheKey) return;
    primeCardCache(slot.cacheKey, card, language);
    const scopedKey = getSlotCacheKey(slot.cacheKey, language);
    const readyState: SlotRenderState = { status: 'success', card };
    cardStatesRef.current = { ...cardStatesRef.current, [scopedKey]: readyState };
    setCardStates((prev) => ({ ...prev, [scopedKey]: readyState }));
  };

  const handleDropFromTray = (trayUid: string, targetIndex: number) => {
    const trayItem = trayCards.find((t) => t.uid === trayUid);
    if (!trayItem) return;

    const formattedLine = trayItem.isMissing
      ? `${trayItem.line} [FALTA]`
      : trayItem.line;
    const parsedSlot = parseBinderText(formattedLine)[0];
    if (!parsedSlot) return;

    const nextSlots = [...slots];
    while (nextSlots.length <= targetIndex) {
      nextSlots.push({
        uid: `slot-pad-${nextSlots.length}-${Date.now()}`,
        kind: 'empty',
        rawLine: 'VAZIO',
        cacheKey: '',
        isMissing: false,
      });
    }

    const displaced = nextSlots[targetIndex];
    const displacedTrayItem =
      displaced && displaced.kind === 'card' ? buildTrayItemFromSlot(displaced) : null;

    nextSlots[targetIndex] = {
      ...parsedSlot,
      uid: `slot-tray-${Date.now()}-${targetIndex}`,
    };

    primeTrayItemCardState(nextSlots[targetIndex], trayItem.card);
    commitSlotsUpdate(nextSlots);

    setTrayCards((prev) => {
      const remaining = prev.filter((t) => t.uid !== trayUid);
      return displacedTrayItem ? [displacedTrayItem, ...remaining] : remaining;
    });
  };

  const handlePlaceTrayCardOnCurrentPage = (trayUid: string) => {
    const trayItem = trayCards.find((t) => t.uid === trayUid);
    if (!trayItem) return;

    const formattedLine = trayItem.isMissing
      ? `${trayItem.line} [FALTA]`
      : trayItem.line;
    const parsedSlot = parseBinderText(formattedLine)[0];
    if (!parsedSlot) return;

    const spread = getBinderSpread(currentPage, totalPages, isSpreadCapable);
    const pagesToScan =
      spread.isSpread && spread.rightPage !== null
        ? [spread.leftPage, spread.rightPage]
        : [spread.leftPage];

    let targetIndex = -1;
    for (const pIdx of pagesToScan) {
      const pageStart = pIdx * slotsPerPage;
      const pageEnd = pageStart + slotsPerPage;
      for (let i = pageStart; i < pageEnd; i++) {
        if (!slots[i] || slots[i].kind === 'empty') {
          targetIndex = i;
          break;
        }
      }
      if (targetIndex !== -1) break;
    }

    const nextSlots = [...slots];
    if (targetIndex !== -1) {
      while (nextSlots.length <= targetIndex) {
        nextSlots.push({
          uid: `slot-pad-${nextSlots.length}-${Date.now()}`,
          kind: 'empty',
          rawLine: 'VAZIO',
          cacheKey: '',
          isMissing: false,
        });
      }
      nextSlots[targetIndex] = {
        ...parsedSlot,
        uid: `slot-tray-${Date.now()}-${targetIndex}`,
      };
    } else {
      targetIndex = nextSlots.length;
      nextSlots.push({
        ...parsedSlot,
        uid: `slot-tray-${Date.now()}-${targetIndex}`,
      });
      setCurrentPage(Math.max(0, Math.ceil(nextSlots.length / slotsPerPage) - 1));
    }

    primeTrayItemCardState(nextSlots[targetIndex], trayItem.card);
    commitSlotsUpdate(nextSlots);
    setTrayCards((prev) => prev.filter((t) => t.uid !== trayUid));
  };

  const handleToggleTrayItemMissing = (trayUid: string) => {
    setTrayCards((prev) =>
      prev.map((item) =>
        item.uid === trayUid ? { ...item, isMissing: !item.isMissing } : item,
      ),
    );
  };

  const handleRemoveTrayItem = (trayUid: string) => {
    setTrayCards((prev) => prev.filter((item) => item.uid !== trayUid));
  };

  const handleClearTray = () => {
    setTrayCards([]);
  };

  const handleMoveSlotToPage = (fromIndex: number, targetPage: number) => {
    const sourceSlot = slots[fromIndex];
    if (!sourceSlot || sourceSlot.kind !== 'card') return;

    const nextSlots = clearSlotToEmpty(slots, fromIndex);
    const targetStart = targetPage * slotsPerPage;
    const targetEnd = targetStart + slotsPerPage;

    let destIndex = -1;
    for (let i = targetStart; i < targetEnd; i++) {
      if (!nextSlots[i] || nextSlots[i].kind === 'empty') {
        destIndex = i;
        break;
      }
    }

    if (destIndex === -1) {
      destIndex = Math.max(nextSlots.length, targetStart);
    }

    while (nextSlots.length <= destIndex) {
      nextSlots.push({
        uid: `slot-pad-${nextSlots.length}-${Date.now()}`,
        kind: 'empty',
        rawLine: 'VAZIO',
        cacheKey: '',
        isMissing: false,
      });
    }

    nextSlots[destIndex] = {
      ...sourceSlot,
      uid: `slot-moved-${Date.now()}-${destIndex}`,
    };

    commitSlotsUpdate(nextSlots);
    setCurrentPage(Math.floor(destIndex / slotsPerPage));
    setExtraEmptyPages(0);
  };

  const handleAddEmptyPage = () => {
    const padLines = Array.from({ length: slotsPerPage }, () => 'VAZIO').join('\n');
    const nextText = editorText.trim() ? `${editorText.trim()}\n${padLines}` : padLines;
    skipNextDebounceRef.current = true;
    setEditorText(nextText);
    const nextSlots = parseBinderText(nextText);
    setSlots(nextSlots);
    const targetPage = Math.max(0, Math.ceil(nextSlots.length / slotsPerPage) - 1);
    setCurrentPage(targetPage);
  };

  const handleRestoreSample = () => {
    skipNextDebounceRef.current = true;
    setEditorText(DEFAULT_BINDER_TEXT);
    setSlots(parseBinderText(DEFAULT_BINDER_TEXT));
    setCurrentPage(0);
    setExtraEmptyPages(0);
    setFilter('all');
  };

  const handleClearAll = () => {
    skipNextDebounceRef.current = true;
    setEditorText('');
    setSlots([]);
    setCurrentPage(0);
    setExtraEmptyPages(0);
  };

  const handleClearCache = () => {
    clearCardCache();
    cardStatesRef.current = {};
    setCardStates({});
    setCacheEpoch((n) => n + 1);
    setCacheNotice('Cache limpo — recarregando');
    setTimeout(() => setCacheNotice(null), 2500);
  };

  const handleSelectBinder = (targetId: string) => {
    const found = binders.find((b) => b.id === targetId);
    if (!found || found.id === activeBinder.id) return;
    if (debounceRef.current !== null) {
      window.clearTimeout(debounceRef.current);
      debounceRef.current = null;
    }
    skipNextDebounceRef.current = true;
    setActiveBinderId(found.id);
    setSlots(parseBinderText(found.listText));
    setCurrentPage(0);
    setExtraEmptyPages(0);
    setFilter('all');
    setIsCoverOpen(false);
    setIsSyncing(false);
  };

  const handleCreateBinder = (params: {
    name: string;
    size: BinderGridSize;
    language: CardLanguage;
    startWithSample: boolean;
    coverImage?: string;
    borderTheme?: CardBorderTheme;
  }) => {
    const initialText = params.startWithSample ? DEFAULT_BINDER_TEXT : '';
    const newBinder = createBinderRecord({
      name: params.name,
      size: params.size,
      language: params.language,
      listText: initialText,
    });
    if (debounceRef.current !== null) {
      window.clearTimeout(debounceRef.current);
      debounceRef.current = null;
    }
    skipNextDebounceRef.current = true;
    setBinders((prev) => [...prev, newBinder]);
    if (params.coverImage || (params.borderTheme && params.borderTheme !== 'default')) {
      updateBinderCustomization(newBinder.id, {
        coverImage: params.coverImage,
        borderTheme: params.borderTheme ?? 'default',
      });
    }
    setActiveBinderId(newBinder.id);
    setSlots(parseBinderText(initialText));
    setCurrentPage(0);
    setExtraEmptyPages(0);
    setFilter('all');
    setIsCoverOpen(Boolean(params.coverImage));
    setIsSyncing(false);
  };

  const handleRenameBinder = (
    binderId: string,
    name: string,
    size: BinderGridSize,
    customization?: BinderCustomization,
  ) => {
    setBinders((prev) =>
      prev.map((b) =>
        b.id === binderId ? { ...b, name, size, updatedAt: Date.now() } : b,
      ),
    );
    if (customization) {
      updateBinderCustomization(binderId, customization);
    }
    if (binderId === activeBinder.id) {
      setExtraEmptyPages(0);
    }
  };

  const handleDeleteBinder = (binderId: string) => {
    if (binders.length <= 1) return;
    const remaining = binders.filter((b) => b.id !== binderId);
    if (remaining.length === 0) return;

    if (binderId === activeBinder.id) {
      const fallback = remaining[0];
      skipNextDebounceRef.current = true;
      setActiveBinderId(fallback.id);
      setSlots(parseBinderText(fallback.listText));
      setCurrentPage(0);
      setExtraEmptyPages(0);
      setFilter('all');
      setIsCoverOpen(false);
    }
    setBinders(remaining);
    setCustomizations((prev) => {
      if (!prev[binderId]) return prev;
      const next = { ...prev };
      delete next[binderId];
      return next;
    });

    if (currentUser && knownCloudBinderIdsRef.current.has(binderId)) {
      knownCloudBinderIdsRef.current.delete(binderId);
      lastSyncedBinderHashesRef.current.delete(binderId);
      void deleteBinderFromCloud(currentUser.uid, binderId).catch((err) => {
        setSyncStatus('error');
        setSyncError(err instanceof Error ? err.message : String(err));
      });
    }
  };

  const handleLoginEmailPin = async (email: string, pin: string) => {
    setIsSigningIn(true);
    setAuthError(null);
    try {
      await signInWithEmailAndPin(email, pin);
      setOfflineGuestMode(false);
      setIsAuthModalOpen(false);
    } catch (err) {
      setAuthError(formatFirebaseAuthError(err));
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleRegisterEmailPin = async (email: string, pin: string, displayName: string) => {
    setIsSigningIn(true);
    setAuthError(null);
    try {
      await registerWithEmailAndPin(email, pin, displayName);
      setOfflineGuestMode(false);
      setIsAuthModalOpen(false);
    } catch (err) {
      setAuthError(formatFirebaseAuthError(err));
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await signOutUser();
      setOfflineGuestMode(false);
      setIsAuthModalOpen(false);
    } catch (err) {
      setAuthError(formatFirebaseAuthError(err));
    }
  };

  const handleForceSyncUpload = async () => {
    if (!currentUser) return;
    setSyncStatus('syncing');
    setSyncError(null);
    try {
      await uploadLocalBindersBatch(
        currentUser.uid,
        binders,
        activeBinder.id,
        trayCards,
        hasCloudUserDocRef.current,
      );
      const nextHashes = new Map<string, string>();
      const nextIds = new Set<string>();
      binders.forEach((b) => {
        nextIds.add(b.id);
        nextHashes.set(b.id, getBinderSyncHash(b));
      });
      knownCloudBinderIdsRef.current = nextIds;
      lastSyncedBinderHashesRef.current = nextHashes;
      hasCloudUserDocRef.current = true;
      lastSyncedUserStateHashRef.current = getUserStateSyncHash(activeBinder.id, trayCards);
      setSyncStatus('synced');
    } catch (err) {
      setSyncStatus('error');
      setSyncError(err instanceof Error ? err.message : String(err));
    }
  };

  const handleForceSyncDownload = async () => {
    if (!currentUser) return;
    setSyncStatus('syncing');
    setSyncError(null);
    try {
      const snapshot = await loadCloudBindersSnapshot(currentUser.uid);
      if (snapshot.binders.length > 0) {
        applyCloudSnapshot(
          snapshot.binders,
          snapshot.activeBinderId,
          snapshot.trayCards,
          snapshot.hasUserStateDoc,
        );
      }
      setSyncStatus('synced');
    } catch (err) {
      setSyncStatus('error');
      setSyncError(err instanceof Error ? err.message : String(err));
    }
  };

  const handleChangeGridSize = (nextSize: BinderGridSize) => {
    if (nextSize === gridSize) return;
    updateActiveBinder({ size: nextSize });
    setExtraEmptyPages(0);
  };

  const handleAddCatalogCard = (card: PokemonCardData, isMissing: boolean) => {
    const line = getBinderLineForCard(card);
    const formattedLine = isMissing ? `${line} [FALTA]` : line;
    const parsedNewSlot = parseBinderText(formattedLine)[0];

    let targetIndex = -1;
    if (!isCoverOpen) {
      const spread = getBinderSpread(currentPage, totalPages, isSpreadCapable);
      const visiblePages =
        spread.isSpread && spread.rightPage !== null
          ? [spread.leftPage, spread.rightPage]
          : [spread.leftPage];
      for (const pIdx of visiblePages) {
        const start = pIdx * slotsPerPage;
        const end = start + slotsPerPage;
        for (let i = start; i < end && i < slots.length; i++) {
          if (slots[i]?.kind === 'empty') {
            targetIndex = i;
            break;
          }
        }
        if (targetIndex !== -1) break;
      }
    }

    if (targetIndex === -1) {
      targetIndex = slots.findIndex((s) => s.kind === 'empty');
    }

    const nextSlots = [...slots];
    const resolvedIndex = targetIndex !== -1 ? targetIndex : nextSlots.length;
    const addedSlot: BinderSlot = {
      ...(parsedNewSlot ?? {
        uid: `slot-add-${Date.now()}-${resolvedIndex}`,
        kind: 'card',
        rawLine: formattedLine,
        cacheKey: `name:${card.name.toLowerCase()}`,
        cardName: card.name,
        isMissing,
      }),
      uid: `slot-add-${Date.now()}-${resolvedIndex}`,
    };

    if (targetIndex !== -1) {
      nextSlots[targetIndex] = addedSlot;
    } else {
      nextSlots.push(addedSlot);
    }

    if (addedSlot.cacheKey) {
      primeCardCache(addedSlot.cacheKey, card, language);
      const scopedKey = getSlotCacheKey(addedSlot.cacheKey, language);
      const readyState: SlotRenderState = { status: 'success', card };
      cardStatesRef.current = { ...cardStatesRef.current, [scopedKey]: readyState };
      setCardStates((prev) => ({ ...prev, [scopedKey]: readyState }));
    }

    commitSlotsUpdate(nextSlots);
    setExtraEmptyPages(0);
    setIsCoverOpen(false);
    if ((filter === 'owned' && isMissing) || (filter === 'missing' && !isMissing)) {
      setFilter('all');
    }
    const targetPage = Math.floor(resolvedIndex / slotsPerPage);
    setCurrentPage(targetPage);
  };



  const openSearchPanel = () => {
    setSidebarTab('search');
    setMobilePanel('search');
  };

  const openListPanel = () => {
    setSidebarTab('list');
    setMobilePanel('editor');
  };

  const sidebarVisibleOnMobile = mobilePanel === 'editor' || mobilePanel === 'search';

  if (!authReady) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#f3f5f9] dark:bg-[#0B0D12] text-slate-900 dark:text-slate-100 gap-3">
        <div className="w-10 h-10 rounded-xl bg-amber-400/20 border border-amber-500/40 flex items-center justify-center animate-pulse">
          <Layers className="w-5 h-5 text-amber-500" />
        </div>
        <p className="font-display text-sm font-semibold text-slate-600 dark:text-slate-300">
          Carregando pokebinder…
        </p>
      </div>
    );
  }

  if (!currentUser && !offlineGuestMode) {
    return (
      <LoginScreen
        theme={theme}
        onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
        binderCount={binders.length}
        authError={authError}
        isSubmitting={isSigningIn}
        onClearAuthError={() => setAuthError(null)}
        onLogin={handleLoginEmailPin}
        onRegister={handleRegisterEmailPin}
        onContinueOffline={() => {
          setAuthError(null);
          setOfflineGuestMode(true);
        }}
      />
    );
  }

  return (
    <div className="min-h-screen overflow-x-hidden flex flex-col bg-[#f3f5f9] dark:bg-[#0B0D12] text-slate-900 dark:text-slate-100 transition-colors">
      {/* Top Bar Contract: 3 zones */}
      <header className="h-14 sm:h-16 px-3 sm:px-6 border-b border-slate-200 dark:border-white/10 bg-white/95 dark:bg-[#0E1118]/95 backdrop-blur-sm flex items-center justify-between gap-2 sm:gap-6 sticky top-0 z-40">
        {/* Zone 1: Creative Brand Emblem + Wordmark */}
        <a
          href="#binder-workspace"
          className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 group"
        >
          <span
            aria-hidden="true"
            className="w-8 h-8 rounded-lg bg-amber-400/20 dark:bg-amber-400/12 border border-amber-500/40 dark:border-amber-400/35 flex items-center justify-center group-hover:bg-amber-400/30 transition-colors"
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
            <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400 tracking-wide hidden sm:block">
              Estúdio de Pastas TCG
            </span>
          </span>
        </a>

        {/* Zone 2: Concise single-line navigation links */}
        <nav
          aria-label="Navegação principal"
          className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-400"
        >
          <a
            href="#binder-workspace"
            onClick={() => setMobilePanel('binder')}
            className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            Minha Pasta
          </a>
          <button
            type="button"
            onClick={openSearchPanel}
            className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Buscar Cartas
          </button>
          <button
            type="button"
            onClick={openListPanel}
            className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Lista de Texto
          </button>
          <button
            type="button"
            onClick={handleClearCache}
            className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {cacheNotice ?? 'Limpar Cache'}
          </button>
        </nav>

        {/* Zone 3: Account Sync + Theme Toggle (Noite/Dia) + Primary Action */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setIsAuthModalOpen(true)}
            title={
              currentUser
                ? `Conta conectada: ${getPokebinderDisplayEmail(currentUser.email) || currentUser.displayName || ''}`
                : 'Entrar com e-mail e PIN de 4 dígitos para salvar na nuvem'
            }
            aria-label={currentUser ? 'Conta e sincronização na nuvem' : 'Entrar ou cadastrar'}
            className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              currentUser
                ? 'bg-emerald-500/10 hover:bg-emerald-500/20 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                : 'bg-slate-100 hover:bg-slate-200 dark:bg-white/[0.06] dark:hover:bg-white/[0.12] text-slate-700 dark:text-slate-200 border-slate-300 dark:border-white/10'
            }`}
          >
            {currentUser ? (
              <>
                {currentUser.photoURL ? (
                  <img
                    src={currentUser.photoURL}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="w-4 h-4 rounded-full object-cover shrink-0"
                  />
                ) : (
                  <Cloud className="w-4 h-4 shrink-0" />
                )}
                <span className="hidden md:inline max-w-[110px] truncate">
                  {memberProfile?.nickname || currentUser.displayName?.split(' ')[0] || 'Conta'}
                </span>
                <span
                  aria-hidden="true"
                  className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                    syncStatus === 'error'
                      ? 'bg-rose-500'
                      : syncStatus === 'syncing'
                      ? 'bg-amber-400 animate-pulse'
                      : 'bg-emerald-500'
                  }`}
                />
              </>
            ) : (
              <>
                <LogIn className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                <span>Entrar</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
            title={theme === 'dark' ? 'Alternar para modo Dia' : 'Alternar para modo Noite'}
            aria-label={theme === 'dark' ? 'Alternar para modo Dia' : 'Alternar para modo Noite'}
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-white/[0.06] dark:hover:bg-white/[0.12] text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-white/10 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {theme === 'dark' ? (
              <>
                <Sun className="w-4 h-4 text-amber-400 shrink-0" />
                <span className="hidden sm:inline">Dia</span>
              </>
            ) : (
              <>
                <Moon className="w-4 h-4 text-slate-700 shrink-0" />
                <span className="hidden sm:inline">Noite</span>
              </>
            )}
          </button>
        </div>
      </header>

      {/* Mobile Panel Switcher */}
      <div className="lg:hidden border-b border-slate-200 dark:border-white/10 bg-white dark:bg-[#0E1118] px-4 py-2">
        <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 dark:bg-[#0B0D12] border border-slate-200 dark:border-white/10 rounded-lg">
          <button
            type="button"
            onClick={() => setMobilePanel('binder')}
            className={`py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
              mobilePanel === 'binder'
                ? 'bg-white dark:bg-[#1D2333] text-slate-900 dark:text-white shadow-xs dark:shadow-none'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            Pasta {BINDER_GRID_CONFIGS[gridSize].label}
          </button>
          <button
            type="button"
            onClick={() => {
              setSidebarTab('search');
              setMobilePanel('search');
            }}
            className={`py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
              mobilePanel === 'search'
                ? 'bg-amber-400 text-slate-950'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            Buscar Cartas
          </button>
          <button
            type="button"
            onClick={() => {
              setSidebarTab('list');
              setMobilePanel('editor');
            }}
            className={`py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
              mobilePanel === 'editor'
                ? 'bg-white dark:bg-[#1D2333] text-slate-900 dark:text-white shadow-xs dark:shadow-none'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            Lista
          </button>
        </div>
      </div>

      {/* Main Workspace */}
      <main
        id="binder-workspace"
        className="flex-1 flex flex-col lg:flex-row max-w-[1600px] w-full mx-auto"
      >
        <div className={`${sidebarVisibleOnMobile ? 'flex' : 'hidden'} lg:flex`}>
          <ListEditorSidebar
            textValue={editorText}
            onTextChange={setEditorText}
            language={language}
            onLanguageChange={setLanguage}
            activeTab={sidebarTab}
            onTabChange={(tab) => {
              setSidebarTab(tab);
              if (mobilePanel !== 'binder') {
                setMobilePanel(tab === 'search' ? 'search' : 'editor');
              }
            }}
            onAddCardFromCatalog={handleAddCatalogCard}
            onInspectCatalogCard={(card) =>
              setInspected({ card, slot: null, globalIndex: null })
            }
            onViewBinder={() => setMobilePanel('binder')}
            existingCacheKeys={existingCacheKeys}
            onRestoreSample={handleRestoreSample}
            onAddEmptyPage={handleAddEmptyPage}
            onClearAll={handleClearAll}
            slotsPerPage={slotsPerPage}
            isSyncing={isSyncing}
          />
        </div>

        <section
          aria-label="Visualização da pasta"
          className={`${
            mobilePanel === 'binder' ? 'flex' : 'hidden'
          } lg:flex flex-1 flex-col items-center justify-start px-3 sm:px-6 lg:px-8 py-4 sm:py-6 bg-[radial-gradient(circle_at_top,_rgba(245,158,11,0.08),_transparent_55%)] dark:bg-[radial-gradient(circle_at_top,_rgba(245,158,11,0.06),_transparent_55%)]`}
        >
          {/* Unified Binder Studio Control Card */}
          <div className="w-full max-w-[920px] mb-4 rounded-xl bg-white dark:bg-[#10141D] border border-slate-200 dark:border-white/10 shadow-sm dark:shadow-none overflow-hidden">
            {/* Row 1: Binder Selector + Actions + Grid Size */}
            <div className="p-3 flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 shrink-0">
                  <Layers className="w-4 h-4 text-amber-500 dark:text-amber-400" />
                  <label htmlFor="active-binder-select" className="font-medium text-slate-700 dark:text-slate-300">
                    Pasta:
                  </label>
                </div>

                <select
                  id="active-binder-select"
                  value={activeBinder.id}
                  onChange={(e) => handleSelectBinder(e.target.value)}
                  className="flex-1 min-w-[135px] sm:flex-initial sm:min-w-[165px] sm:max-w-[250px] px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-[#0B0D12] border border-slate-300 dark:border-white/12 focus:border-amber-400 focus:outline-none text-xs font-medium text-slate-900 dark:text-white"
                >
                  {binders.map((b) => {
                    const cfg = BINDER_GRID_CONFIGS[b.size];
                    return (
                      <option key={b.id} value={b.id}>
                        {b.name} ({cfg.label})
                      </option>
                    );
                  })}
                </select>

                <button
                  type="button"
                  onClick={() => setBinderModal({ mode: 'create' })}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <FolderPlus className="w-3.5 h-3.5" />
                  <span>Nova Binder</span>
                </button>

                <button
                  type="button"
                  onClick={() => setBinderModal({ mode: 'rename', binder: activeBinder })}
                  title="Renomear ou configurar binder"
                  aria-label="Renomear ou configurar binder"
                  className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-white/[0.04] dark:hover:bg-white/[0.1] text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white border border-slate-300 dark:border-white/10 transition-colors cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>

                {binders.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setBinderModal({ mode: 'delete', binder: activeBinder })}
                    title="Excluir binder atual"
                    aria-label="Excluir binder atual"
                    className="p-1.5 rounded-lg bg-slate-100 hover:bg-rose-500/20 dark:bg-white/[0.04] text-slate-600 dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-300 border border-slate-300 dark:border-white/10 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Grid Size & Card Border Quick Switchers */}
              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">Borda:</span>
                  <div
                    className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-[#0B0D12] border border-slate-200 dark:border-white/10"
                    role="group"
                    aria-label="Cor da borda das cartas"
                  >
                    {[
                      { id: 'default' as const, label: 'Orig', title: 'Borda original da carta', dot: null },
                      { id: 'yellow' as const, label: 'Amarela', title: 'Borda amarela clássica', dot: 'bg-yellow-400' },
                      { id: 'gray' as const, label: 'Cinza', title: 'Borda cinza prateada', dot: 'bg-slate-400' },
                    ].map((opt) => {
                      const isActive = activeBorderTheme === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() =>
                            updateBinderCustomization(activeBinder.id, { borderTheme: opt.id })
                          }
                          title={opt.title}
                          className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                            isActive
                              ? 'bg-white dark:bg-[#1D2333] text-slate-900 dark:text-white font-semibold border border-amber-500/40 dark:border-amber-400/30 shadow-xs dark:shadow-none'
                              : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                          }`}
                        >
                          {opt.dot && <span className={`w-2 h-2 rounded-full ${opt.dot}`} />}
                          <span>{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">Grade:</span>
                  <div
                    className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-[#0B0D12] border border-slate-200 dark:border-white/10"
                    role="group"
                    aria-label="Tamanho da página da binder"
                  >
                    {BINDER_GRID_SIZE_LIST.map((cfg) => {
                      const isActive = gridSize === cfg.id;
                      return (
                        <button
                          key={cfg.id}
                          type="button"
                          onClick={() => handleChangeGridSize(cfg.id)}
                          title={cfg.description}
                          className={`px-2 sm:px-2.5 py-1 rounded-md font-mono text-xs transition-colors whitespace-nowrap cursor-pointer ${
                            isActive
                              ? 'bg-white dark:bg-[#1D2333] text-amber-700 dark:text-amber-300 font-semibold border border-amber-500/40 dark:border-amber-400/30 shadow-xs dark:shadow-none'
                              : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                          }`}
                        >
                          {cfg.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            {/* Row 2: Collection KPIs + Missing Links Button + Filter Tabs */}
            <div className="px-3 py-2 bg-slate-50 dark:bg-[#0D1017] border-t border-slate-200 dark:border-white/8 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                <span className="text-slate-600 dark:text-slate-300 font-mono tabular-nums">
                  <strong className="text-slate-900 dark:text-white">{totalCards}</strong> cartas
                </span>
                <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                  ·
                </span>
                <span className="text-emerald-600 dark:text-emerald-400 font-mono tabular-nums">
                  <strong>{ownedCards}</strong> Tenho
                </span>
                <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                  ·
                </span>
                <span className="text-rose-600 dark:text-rose-400 font-mono tabular-nums">
                  <strong>{missingCards}</strong> Faltam
                </span>
                <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                  ·
                </span>
                <span className="text-amber-600 dark:text-amber-300 font-mono tabular-nums font-semibold">
                  {completionPct}%
                </span>

                <button
                  type="button"
                  onClick={() => setIsStatsOpen(true)}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-200/80 hover:bg-amber-400 dark:bg-white/[0.08] dark:hover:bg-amber-400 text-slate-800 dark:text-slate-100 hover:text-slate-950 border border-slate-300 dark:border-white/10 text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer"
                  title="Abrir painel de estatísticas de raridades, tipos, qualidades e média NM"
                >
                  <BarChart3 className="w-3 h-3 shrink-0" />
                  <span>Estatísticas</span>
                </button>

                {missingCards > 0 && (
                  <button
                    type="button"
                    onClick={() => setIsMissingLinksOpen(true)}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-400/20 hover:bg-amber-400 text-amber-800 dark:text-amber-300 hover:text-slate-950 border border-amber-500/35 dark:border-amber-400/30 text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer"
                    title="Abrir links diretos para procurar cartas faltando na LigaPokémon"
                  >
                    <ShoppingBag className="w-3 h-3 shrink-0" />
                    <span>Links Faltantes ({missingCards})</span>
                  </button>
                )}
              </div>

              {/* Quick Filter Tabs */}
              <div
                className="inline-flex items-center p-0.5 bg-slate-100 dark:bg-[#0B0D12] border border-slate-200 dark:border-white/10 rounded-lg self-start sm:self-auto"
                role="tablist"
                aria-label="Filtrar cartas da pasta"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={filter === 'all'}
                  onClick={() => setFilter('all')}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    filter === 'all'
                      ? 'bg-white dark:bg-[#1D2333] text-slate-900 dark:text-white shadow-xs dark:shadow-none'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  Todas
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={filter === 'owned'}
                  onClick={() => setFilter('owned')}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    filter === 'owned'
                      ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  Tenho
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={filter === 'missing'}
                  onClick={() => setFilter('missing')}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    filter === 'missing'
                      ? 'bg-rose-500/20 text-rose-700 dark:text-rose-300'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  Faltantes
                </button>
              </div>
            </div>

            {/* Thin Progress Bar anchored to bottom of Studio Control Card */}
            <div
              className="h-1 w-full bg-slate-200 dark:bg-white/[0.06]"
              role="progressbar"
              aria-valuenow={completionPct}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Progresso da coleção"
            >
              <div
                className="h-full bg-gradient-to-r from-emerald-500 to-amber-400 transition-all duration-300"
                style={{ width: `${completionPct}%` }}
              />
            </div>
          </div>

          {/* Empty Binder Quick-Start Hint */}
          {totalCards === 0 && (
            <div className="w-full max-w-[920px] mb-4 px-4 py-2.5 rounded-xl bg-amber-400/15 dark:bg-amber-400/8 border border-amber-500/30 dark:border-amber-400/20 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-slate-700 dark:text-slate-300">
                Esta pasta está vazia — busque cartas ao lado ou cole sua lista em texto.
              </span>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={openSearchPanel}
                  className="px-2.5 py-1 rounded-md bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold cursor-pointer"
                >
                  Buscar Cartas
                </button>
                <button
                  type="button"
                  onClick={handleRestoreSample}
                  className="px-2.5 py-1 rounded-md bg-white hover:bg-slate-100 dark:bg-white/[0.06] dark:hover:bg-white/[0.12] text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-white/10 cursor-pointer"
                >
                  Modelo 151
                </button>
              </div>
            </div>
          )}

          <CardTrayBar
            items={trayCards}
            currentPageNumber={currentPage + 1}
            onPlaceOnCurrentPage={handlePlaceTrayCardOnCurrentPage}
            onToggleTrayItemMissing={handleToggleTrayItemMissing}
            onRemoveTrayItem={handleRemoveTrayItem}
            onClearTray={handleClearTray}
          />

          <BinderGrid
            binderName={activeBinder.name}
            totalCards={totalCards}
            ownedCards={ownedCards}
            slots={slots}
            gridSize={gridSize}
            cardBorder={activeBorderTheme}
            getCardBorder={getCardBorderForActive}
            getCardCondition={getCardConditionForActive}
            onCycleCardBorder={handleCycleIndividualCardBorder}
            coverImage={activeCustomization.coverImage}
            isCoverOpen={isCoverOpen}
            onToggleCover={setIsCoverOpen}
            onUpdateCover={(dataUrl) =>
              updateBinderCustomization(activeBinder.id, { coverImage: dataUrl })
            }
            currentPage={currentPage}
            totalPages={totalPages}
            onPageChange={setCurrentPage}
            onAddPage={handleAddEmptyPage}
            onOpenFullPage={() => setIsFullPageOpen(true)}
            onOpenPdfExport={() => setIsPdfExportOpen(true)}
            getSlotState={getSlotState}
            filter={filter}
            onSwapSlots={handleSwapSlots}
            onDropFromTray={handleDropFromTray}
            onToggleMissing={handleToggleMissing}
            onMoveToTray={handleMoveToTray}
            onClearSlot={handleClearSlot}
            onRetryFetch={handleRetryFetch}
            onInspectCard={(card, slot, globalIndex) =>
              setInspected({ card, slot, globalIndex })
            }
          />
        </section>
      </main>

      {/* Presentation Mode (Slideshow + Cover + Fullscreen) */}
      <FullPageBinderView
        isOpen={isFullPageOpen}
        binderName={activeBinder.name}
        gridSize={gridSize}
        slots={slots}
        currentPage={currentPage}
        totalPages={totalPages}
        totalCards={totalCards}
        ownedCards={ownedCards}
        coverImage={activeCustomization.coverImage}
        startOnCover={isCoverOpen}
        filter={filter}
        cardBorder={activeBorderTheme}
        getCardBorder={getCardBorderForActive}
        onFilterChange={setFilter}
        onPageChange={setCurrentPage}
        onOpenPdfExport={() => setIsPdfExportOpen(true)}
        onClose={() => setIsFullPageOpen(false)}
        getSlotState={getSlotState}
        onInspectCard={(card, slot, globalIndex) =>
          setInspected({ card, slot, globalIndex })
        }
      />

      {/* High-Res Card Inspect Modal */}
      <CardInspectModal
        card={inspected?.card ?? null}
        slot={inspectedSlot}
        globalIndex={inspected?.globalIndex ?? null}
        totalPages={totalPages}
        cardBorder={
          inspected ? getCardBorderForActive(inspectedSlot, inspected.card) : activeBorderTheme
        }
        cardBorderOverride={
          inspected
            ? (activeCustomization.cardBorders?.[
                getCardBorderKey(inspectedSlot, inspected.card)
              ] ?? null)
            : null
        }
        cardCondition={
          inspected ? getCardConditionForActive(inspectedSlot, inspected.card) : null
        }
        customLigaPrice={
          inspected
            ? resolveCustomLigaPrice(activeCustomization, inspectedSlot, inspected.card)
            : null
        }
        onChangeCardBorder={handleSetIndividualCardBorder}
        onChangeCardCondition={handleSetIndividualCardCondition}
        onChangeCustomLigaPrice={handleSetCustomLigaPrice}
        onClose={() => setInspected(null)}
        onToggleMissing={handleToggleMissing}
        onMoveToTray={handleMoveToTray}
        onMoveToPage={handleMoveSlotToPage}
        onClearSlot={handleClearSlot}
        onAddFromPreview={(card, isMissing) =>
          handleAddCatalogCard(card, isMissing)
        }
      />

      {/* Create / Rename / Delete Binder Modal */}
      <BinderManagerModal
        modalState={binderModal}
        defaultLanguage={language}
        getCustomization={(binderId) => customizations[binderId] ?? {}}
        onClose={() => setBinderModal(null)}
        onCreateBinder={handleCreateBinder}
        onRenameBinder={handleRenameBinder}
        onDeleteBinder={handleDeleteBinder}
      />

      {/* Missing Cards Marketplace Links Modal */}
      <MissingLinksModal
        isOpen={isMissingLinksOpen}
        onClose={() => setIsMissingLinksOpen(false)}
        binderName={activeBinder.name}
        missingSlots={missingSlotsList}
      />

      {/* Detailed Binder Analytics & NM Valuation Modal */}
      <BinderStatsModal
        isOpen={isStatsOpen}
        onClose={() => setIsStatsOpen(false)}
        binderName={activeBinder.name}
        slots={slots}
        customization={activeCustomization}
        getSlotCard={(slot) =>
          getSlotState(slot).card ??
          (slot?.cacheKey ? getCachedCard(slot.cacheKey, language)?.card ?? null : null)
        }
        onSetCardCondition={handleSetIndividualCardCondition}
        onBatchSetUngradedAsNm={handleBatchSetUngradedAsNm}
        onSetCustomLigaPrice={handleSetCustomLigaPrice}
        onInspectCard={(card, slot, globalIndex) =>
          setInspected({ card, slot, globalIndex })
        }
      />

      {/* Binder PDF Exporter Modal */}
      <PdfExportModal
        isOpen={isPdfExportOpen}
        onClose={() => setIsPdfExportOpen(false)}
        binderName={activeBinder.name}
        gridSize={gridSize}
        slots={slots}
        totalPages={totalPages}
        currentFilter={filter}
        coverImage={activeCustomization.coverImage}
        getSlotCard={(slot) =>
          getSlotState(slot).card ??
          (slot?.cacheKey ? getCachedCard(slot.cacheKey, language)?.card ?? null : null)
        }
        getCardBorder={getCardBorderForActive}
      />

      {/* Email + 4-Digit PIN Login & Firebase Cloud Sync Modal */}
      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        user={currentUser}
        memberProfile={memberProfile}
        syncStatus={syncStatus}
        syncError={syncError}
        authError={authError}
        isSigningIn={isSigningIn}
        binderCount={binders.length}
        onClearAuthError={() => setAuthError(null)}
        onLogin={handleLoginEmailPin}
        onRegister={handleRegisterEmailPin}
        onSignOut={handleSignOut}
        onForceSyncUpload={handleForceSyncUpload}
        onForceSyncDownload={handleForceSyncDownload}
      />
    </div>
  );
}
