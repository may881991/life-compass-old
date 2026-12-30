import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {AnimatePresence, motion} from 'framer-motion';
import {
  deleteUser,
  onAuthStateChanged,
  signOut as firebaseSignOut,
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  AlertCircle,
  BookOpen,
  CalendarCheck,
  Compass,
  Globe,
  Home,
  LogOut,
  Menu,
  Moon,
  RefreshCw,
  Settings,
  Sparkles,
  Sun,
  Target,
  X,
} from 'lucide-react';
import type {NavSection, UserAccount, UserWorkspace} from './types/compass';
import {auth} from './lib/firebase';
import {
  deleteUserWorkspaceFromCloud,
  fetchUserWorkspaceFromCloud,
  formatFirebaseAuthError,
  formatFirestoreUserNotice,
  saveUserWorkspaceToCloud,
  serializeWorkspaceHash,
  subscribeUserWorkspace,
} from './lib/firebaseWorkspace';
import {
  clearMappedUserUuid,
  createBlankWorkspace,
  createDemoWorkspace,
  deleteAccountAndWorkspace,
  generateUuid,
  getMappedUserUuid,
  getSessionUserId,
  hashPassword,
  isValidUuid,
  loadAccounts,
  loadWorkspace,
  saveAccounts,
  saveWorkspace,
  setMappedUserUuid,
  setSessionUserId,
} from './lib/storage';
import {computeCurrentSky, formatISODate} from './lib/astrology';
import {LandingPage} from './components/LandingPage';
import {AuthModal} from './components/AuthModal';
import {OnboardingWizard} from './components/OnboardingWizard';
import {DashboardModule} from './components/DashboardModule';
import {AstrologyModule} from './components/AstrologyModule';
import {VisionModule} from './components/VisionModule';
import {GoalsProjectsModule} from './components/GoalsProjectsModule';
import {DailyPlannerModule} from './components/DailyPlannerModule';
import {JournalModule} from './components/JournalModule';
import {AICoachModule} from './components/AICoachModule';
import {SettingsModule} from './components/SettingsModule';
import {SharedWorldModule} from './components/SharedWorldModule';
import {OfflineIndicator, PWAInstallButton} from './components/PWAControls';

const DEMO_USER_ID = '00000000-0000-4000-8000-000000000001';
const CLOUD_SAVE_DEBOUNCE_MS = 450;

const NAV_ITEMS: Array<{
  id: NavSection;
  label: string;
  group: 'plan' | 'reflect' | 'system';
  icon: React.ComponentType<{className?: string}>;
}> = [
  {id: 'home', label: 'Home', group: 'plan', icon: Home},
  {id: 'vision', label: 'My Vision', group: 'plan', icon: Compass},
  {id: 'goals', label: 'Goals & Projects', group: 'plan', icon: Target},
  {id: 'planner', label: 'Daily Planner', group: 'plan', icon: CalendarCheck},
  {id: 'world', label: 'Shared World', group: 'reflect', icon: Globe},
  {id: 'astrology', label: 'My Astrology', group: 'reflect', icon: Moon},
  {id: 'journal', label: 'Journal', group: 'reflect', icon: BookOpen},
  {id: 'coach', label: 'AI Life Coach', group: 'reflect', icon: Sparkles},
  {id: 'settings', label: 'Settings', group: 'system', icon: Settings},
];

const CompassBrandMark: React.FC<{className?: string}> = ({className = 'w-5 h-5'}) => (
  <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
    <circle cx="14" cy="14" r="11.5" stroke="currentColor" strokeOpacity="0.45" strokeWidth="1" />
    <circle cx="14" cy="14" r="2.2" fill="currentColor" />
    <path
      d="M14 2.5L15.6 11.4L14 14L12.4 11.4L14 2.5Z"
      fill="currentColor"
    />
    <path
      d="M14 25.5L12.4 16.6L14 14L15.6 16.6L14 25.5Z"
      fill="currentColor"
      fillOpacity="0.4"
    />
    <path d="M2.5 14H9.5M18.5 14H25.5" stroke="currentColor" strokeOpacity="0.55" strokeWidth="1" />
  </svg>
);

function extractFirebaseIdentity(fbUser: FirebaseUser) {
  const providerProfile = fbUser.providerData?.find(
    (p) => p?.email || p?.displayName || p?.photoURL
  );
  return {
    email: fbUser.email || providerProfile?.email || '',
    displayName: fbUser.displayName || providerProfile?.displayName || '',
    photoURL: fbUser.photoURL || providerProfile?.photoURL || '',
    createdAt: fbUser.metadata.creationTime || new Date().toISOString(),
  };
}

function mapFirebaseUserToAccount(fbUser: FirebaseUser, userUuid: string): UserAccount {
  const identity = extractFirebaseIdentity(fbUser);
  return {
    id: userUuid,
    authUid: fbUser.uid,
    email: identity.email,
    passwordHash: '',
    emailVerified: fbUser.emailVerified,
    createdAt: identity.createdAt,
  };
}

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [isCloudSession, setIsCloudSession] = useState(false);
  const [cloudListenersReady, setCloudListenersReady] = useState(false);
  const [account, setAccount] = useState<UserAccount | null>(null);
  const [workspace, setWorkspace] = useState<UserWorkspace | null>(null);
  const [activeNav, setActiveNav] = useState<NavSection>('home');
  const [authModalMode, setAuthModalMode] = useState<'login' | 'signup' | null>(null);
  const [publicSharedWorldOpen, setPublicSharedWorldOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [cloudNotice, setCloudNotice] = useState<string | null>(null);
  const [retryingSync, setRetryingSync] = useState(false);

  const lastSyncedHashRef = useRef<string>('');
  const lastSyncedWorkspaceRef = useRef<UserWorkspace | null>(null);
  const pendingSaveTimerRef = useRef<number | null>(null);
  const pendingWorkspaceRef = useRef<UserWorkspace | null>(null);
  const latestWorkspaceRef = useRef<UserWorkspace | null>(null);
  const isSavingToCloudRef = useRef<boolean>(false);
  const hasCloudWriteErrorRef = useRef<boolean>(false);
  const writeQueueRef = useRef<Promise<void>>(Promise.resolve());
  const inFlightHydrationRef = useRef<{uid: string; promise: Promise<void>} | null>(null);
  const hydratedUidRef = useRef<string | null>(null);
  const pendingDisplayNameRef = useRef<string | undefined>(undefined);

  latestWorkspaceRef.current = workspace;

  const todayISO = formatISODate(new Date());
  const headerSky = useMemo(() => computeCurrentSky(new Date()), [todayISO]);

  const clearPendingCloudSave = useCallback(() => {
    if (pendingSaveTimerRef.current !== null) {
      window.clearTimeout(pendingSaveTimerRef.current);
      pendingSaveTimerRef.current = null;
    }
    pendingWorkspaceRef.current = null;
  }, []);

  const persistWorkspaceToCloudNow = useCallback(
    async (ws: UserWorkspace, forceFullWrite = false): Promise<boolean> => {
      let succeeded = true;
      const runSave = async () => {
        const hash = serializeWorkspaceHash(ws);
        if (!forceFullWrite && hash === lastSyncedHashRef.current && !hasCloudWriteErrorRef.current) {
          return;
        }
        isSavingToCloudRef.current = true;
        try {
          await saveUserWorkspaceToCloud(
            ws,
            forceFullWrite ? null : lastSyncedWorkspaceRef.current
          );
          lastSyncedHashRef.current = hash;
          lastSyncedWorkspaceRef.current = ws;
          hasCloudWriteErrorRef.current = false;
          setCloudNotice(null);
          setCloudListenersReady(true);
        } catch (err) {
          succeeded = false;
          hasCloudWriteErrorRef.current = true;
          setCloudNotice(
            formatFirestoreUserNotice(err instanceof Error ? err.message : String(err))
          );
        } finally {
          isSavingToCloudRef.current = false;
        }
      };

      // Serialize all Firestore writes through a single chain so diffs never race
      const chained = writeQueueRef.current.then(runSave, runSave);
      writeQueueRef.current = chained;
      await chained;
      return succeeded;
    },
    []
  );

  const scheduleCloudSave = useCallback(
    (ws: UserWorkspace) => {
      pendingWorkspaceRef.current = ws;
      if (pendingSaveTimerRef.current !== null) {
        window.clearTimeout(pendingSaveTimerRef.current);
      }
      pendingSaveTimerRef.current = window.setTimeout(() => {
        const latest = pendingWorkspaceRef.current;
        pendingSaveTimerRef.current = null;
        pendingWorkspaceRef.current = null;
        if (latest) {
          void persistWorkspaceToCloudNow(latest);
        }
      }, CLOUD_SAVE_DEBOUNCE_MS);
    },
    [persistWorkspaceToCloudNow]
  );

  const handleRetryCloudSync = useCallback(async () => {
    const current = latestWorkspaceRef.current;
    if (!current || !isCloudSession) return;
    setRetryingSync(true);
    try {
      clearPendingCloudSave();
      await persistWorkspaceToCloudNow(current, true);
    } finally {
      setRetryingSync(false);
    }
  }, [clearPendingCloudSave, isCloudSession, persistWorkspaceToCloudNow]);

  const hydrateCloudUser = useCallback(
    async (fbUser: FirebaseUser, preferredDisplayName?: string) => {
      if (preferredDisplayName) {
        pendingDisplayNameRef.current = preferredDisplayName;
      }

      // Deduplicate concurrent hydration calls from onAuthStateChanged + AuthModal
      if (inFlightHydrationRef.current?.uid === fbUser.uid) {
        await inFlightHydrationRef.current.promise;
        return;
      }

      // If this exact Firebase Auth UID is already hydrated in memory, just update displayName if newly set
      if (
        hydratedUidRef.current === fbUser.uid &&
        (latestWorkspaceRef.current?.authUid === fbUser.uid ||
          latestWorkspaceRef.current?.userId === fbUser.uid)
      ) {
        const desiredName = preferredDisplayName || pendingDisplayNameRef.current;
        if (
          desiredName &&
          latestWorkspaceRef.current.profile.displayName !== desiredName
        ) {
          const updated: UserWorkspace = {
            ...latestWorkspaceRef.current,
            profile: {
              ...latestWorkspaceRef.current.profile,
              displayName: desiredName,
            },
          };
          saveWorkspace(updated);
          setWorkspace(updated);
          await persistWorkspaceToCloudNow(updated);
        }
        setAuthModalMode(null);
        return;
      }

      const task = (async () => {
        setCloudListenersReady(false);
        const identity = extractFirebaseIdentity(fbUser);
        const fallbackName =
          preferredDisplayName ||
          pendingDisplayNameRef.current ||
          identity.displayName ||
          identity.email.split('@')[0] ||
          'Explorer';
        pendingDisplayNameRef.current = undefined;

        // Ensure fresh Firebase Auth ID token is ready before Firestore reads/writes (important after Google popup)
        await fbUser.getIdToken().catch(() => undefined);

        let resolvedWorkspace: UserWorkspace | null = null;
        let confirmedNotFoundInCloud = false;
        let fetchErrored = false;
        let needsMetadataBackfill = false;

        const attemptFetch = async () => fetchUserWorkspaceFromCloud(fbUser.uid);

        try {
          let result;
          try {
            result = await attemptFetch();
          } catch (firstErr) {
            // Retry once with a force-refreshed token in case the Google OAuth token hadn't propagated yet
            await fbUser.getIdToken(true).catch(() => undefined);
            result = await attemptFetch();
            void firstErr;
          }

          if (result.status === 'found') {
            const backfilledEmail = result.workspace.email || identity.email || undefined;
            const backfilledCreatedAt = result.workspace.createdAt || identity.createdAt;
            const backfilledPhotoUrl =
              result.workspace.profile.photoUrl || identity.photoURL || '';
            const backfilledAuthUid = result.workspace.authUid || fbUser.uid;
            needsMetadataBackfill =
              backfilledEmail !== result.workspace.email ||
              backfilledCreatedAt !== result.workspace.createdAt ||
              backfilledPhotoUrl !== result.workspace.profile.photoUrl ||
              backfilledAuthUid !== result.workspace.authUid;

            resolvedWorkspace = {
              ...result.workspace,
              authUid: backfilledAuthUid,
              email: backfilledEmail,
              createdAt: backfilledCreatedAt,
              profile: {
                ...result.workspace.profile,
                photoUrl: backfilledPhotoUrl,
              },
            };
            if (isValidUuid(resolvedWorkspace.userId)) {
              setMappedUserUuid(fbUser.uid, resolvedWorkspace.userId);
            }
            lastSyncedHashRef.current = serializeWorkspaceHash(result.workspace);
            lastSyncedWorkspaceRef.current = result.workspace;
            hasCloudWriteErrorRef.current = false;
            setCloudNotice(null);
          } else {
            confirmedNotFoundInCloud = true;
          }
        } catch (err) {
          fetchErrored = true;
          hasCloudWriteErrorRef.current = true;
          setCloudNotice(
            formatFirestoreUserNotice(err instanceof Error ? err.message : String(err))
          );
        }

        if (!resolvedWorkspace) {
          const existingUuid = getMappedUserUuid(fbUser.uid);
          const userUuid = existingUuid || generateUuid();
          setMappedUserUuid(fbUser.uid, userUuid);

          const cached =
            (existingUuid ? loadWorkspace(existingUuid) : null) || loadWorkspace(fbUser.uid);
          if (cached) {
            resolvedWorkspace = {
              ...cached,
              userId: isValidUuid(cached.userId) ? cached.userId : userUuid,
              authUid: fbUser.uid,
              email: cached.email || identity.email || undefined,
              createdAt: cached.createdAt || identity.createdAt,
              profile: {
                ...cached.profile,
                displayName:
                  cached.profile.displayName && cached.profile.displayName !== 'Explorer'
                    ? cached.profile.displayName
                    : fallbackName,
                photoUrl: cached.profile.photoUrl || identity.photoURL || '',
              },
            };
          } else {
            resolvedWorkspace = createBlankWorkspace(userUuid, fallbackName, fbUser.uid);
            resolvedWorkspace = {
              ...resolvedWorkspace,
              email: identity.email || undefined,
              createdAt: identity.createdAt,
              profile: {
                ...resolvedWorkspace.profile,
                photoUrl: identity.photoURL || resolvedWorkspace.profile.photoUrl,
              },
            };
          }
        }

        const mappedAccount = mapFirebaseUserToAccount(fbUser, resolvedWorkspace.userId);

        saveWorkspace(resolvedWorkspace);
        hydratedUidRef.current = fbUser.uid;
        setSessionUserId(null);
        setAccount(mappedAccount);
        setWorkspace(resolvedWorkspace);
        setIsCloudSession(true);

        // Create the initial Firestore users/{uuid} document BEFORE enabling realtime listeners
        // and closing AuthModal so Google/Email users are immediately persisted in `users`.
        if (confirmedNotFoundInCloud && !fetchErrored) {
          await persistWorkspaceToCloudNow(resolvedWorkspace, true);
        } else if (!fetchErrored) {
          if (needsMetadataBackfill) {
            await persistWorkspaceToCloudNow(resolvedWorkspace, false);
          }
          setCloudListenersReady(true);
        }

        setAuthModalMode(null);
      })();

      inFlightHydrationRef.current = {uid: fbUser.uid, promise: task};
      try {
        await task;
      } finally {
        if (inFlightHydrationRef.current?.uid === fbUser.uid) {
          inFlightHydrationRef.current = null;
        }
      }
    },
    [persistWorkspaceToCloudNow]
  );

  // Firebase Auth readiness gate & session hydration
  useEffect(() => {
    let active = true;

    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (!active) return;

      if (fbUser) {
        await hydrateCloudUser(fbUser);
        if (active) setAuthReady(true);
        return;
      }

      clearPendingCloudSave();
      hydratedUidRef.current = null;
      lastSyncedHashRef.current = '';
      lastSyncedWorkspaceRef.current = null;
      hasCloudWriteErrorRef.current = false;
      setCloudListenersReady(false);
      setIsCloudSession(false);
      setCloudNotice(null);

      // Preserve explicit local demo session if active
      const localSessionId = getSessionUserId();
      if (localSessionId === DEMO_USER_ID) {
        const accounts = loadAccounts();
        const demoAcc = accounts.find((a) => a.id === DEMO_USER_ID);
        const demoWs = demoAcc ? loadWorkspace(demoAcc.id) : null;
        if (demoAcc && demoWs) {
          setAccount(demoAcc);
          setWorkspace(demoWs);
          if (active) setAuthReady(true);
          return;
        }
      }

      setAccount(null);
      setWorkspace(null);
      if (active) setAuthReady(true);
    });

    return () => {
      active = false;
      unsubscribe();
      clearPendingCloudSave();
    };
  }, [clearPendingCloudSave, hydrateCloudUser]);

  // Flush any pending cloud save immediately if user hides or closes the browser tab
  useEffect(() => {
    if (!isCloudSession) return;
    const flushNow = () => {
      if (pendingWorkspaceRef.current) {
        const toFlush = pendingWorkspaceRef.current;
        clearPendingCloudSave();
        void persistWorkspaceToCloudNow(toFlush);
      }
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        flushNow();
      }
    };
    window.addEventListener('pagehide', flushNow);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      window.removeEventListener('pagehide', flushNow);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [clearPendingCloudSave, isCloudSession, persistWorkspaceToCloudNow]);

  // Real-time Firestore listeners gated on authReady, active cloud UID, AND initial root hydration
  const cloudUid = isCloudSession ? account?.id : undefined;
  useEffect(() => {
    if (!authReady || !cloudUid || !cloudListenersReady) return;

    const shouldIgnoreIncoming = () =>
      isSavingToCloudRef.current ||
      hasCloudWriteErrorRef.current ||
      pendingSaveTimerRef.current !== null ||
      pendingWorkspaceRef.current !== null;

    const unsubscribe = subscribeUserWorkspace(
      cloudUid,
      (patchWorkspace) => {
        if (shouldIgnoreIncoming()) return;
        setWorkspace((prev) => {
          if (!prev) return prev;
          const merged = patchWorkspace(prev);
          const incomingHash = serializeWorkspaceHash(merged);
          if (incomingHash === lastSyncedHashRef.current) return prev;
          lastSyncedHashRef.current = incomingHash;
          lastSyncedWorkspaceRef.current = merged;
          saveWorkspace(merged);
          return merged;
        });
      },
      (errMessage) => {
        setCloudNotice(formatFirestoreUserNotice(errMessage));
      },
      shouldIgnoreIncoming
    );

    return unsubscribe;
  }, [authReady, cloudUid, cloudListenersReady]);

  // Sync Tailwind v4 .dark class on <html>
  useEffect(() => {
    const isDark = workspace?.profile.theme === 'dark';
    document.documentElement.classList.toggle('dark', Boolean(isDark));
  }, [workspace?.profile.theme]);

  const handleUpdateWorkspace = useCallback(
    (updater: (prev: UserWorkspace) => UserWorkspace) => {
      setWorkspace((prev) => {
        if (!prev) return prev;
        const next = updater(prev);
        saveWorkspace(next);
        if (isCloudSession) {
          scheduleCloudSave(next);
        }
        return next;
      });
    },
    [isCloudSession, scheduleCloudSave]
  );

  const handleFirebaseAuthenticated = useCallback(
    async (fbUser: FirebaseUser, preferredDisplayName?: string) => {
      await hydrateCloudUser(fbUser, preferredDisplayName);
      setActiveNav('home');
    },
    [hydrateCloudUser]
  );

  const handleLaunchDemo = () => {
    const demoEmail = 'elena@lifecompass.demo';
    const accounts = loadAccounts();
    let demoAcc = accounts.find((a) => a.email === demoEmail);
    if (!demoAcc || !isValidUuid(demoAcc.id)) {
      demoAcc = {
        id: DEMO_USER_ID,
        email: demoEmail,
        passwordHash: hashPassword('demo1234'),
        emailVerified: true,
        createdAt: demoAcc?.createdAt || new Date().toISOString(),
      };
      saveAccounts([...accounts.filter((a) => a.email !== demoEmail), demoAcc]);
    }
    let demoWs = loadWorkspace(demoAcc.id);
    if (!demoWs) {
      demoWs = createDemoWorkspace(demoAcc.id);
      saveWorkspace(demoWs);
    }
    clearPendingCloudSave();
    hasCloudWriteErrorRef.current = false;
    setCloudListenersReady(false);
    setIsCloudSession(false);
    setCloudNotice(null);
    setSessionUserId(demoAcc.id);
    setAccount(demoAcc);
    setWorkspace(demoWs);
    setAuthModalMode(null);
    setActiveNav('home');
  };

  const handleSignOut = async () => {
    if (isCloudSession) {
      const toFlush = pendingWorkspaceRef.current || latestWorkspaceRef.current;
      clearPendingCloudSave();
      if (toFlush) {
        await persistWorkspaceToCloudNow(toFlush);
      }
      await writeQueueRef.current.catch(() => undefined);
    } else {
      clearPendingCloudSave();
    }

    if (isCloudSession) {
      try {
        await firebaseSignOut(auth);
      } catch {
        // Proceed with local state cleanup
      }
    }

    hydratedUidRef.current = null;
    hasCloudWriteErrorRef.current = false;
    setCloudListenersReady(false);
    setSessionUserId(null);
    setIsCloudSession(false);
    setCloudNotice(null);
    setAccount(null);
    setWorkspace(null);
    setMobileNavOpen(false);
    document.documentElement.classList.remove('dark');
  };

  const handleDeleteAccount = async () => {
    if (!account) return;
    clearPendingCloudSave();

    if (isCloudSession) {
      try {
        await deleteUserWorkspaceFromCloud(account.id);
      } catch (err) {
        setCloudNotice(formatFirestoreUserNotice(err instanceof Error ? err.message : String(err)));
      }
      if (auth.currentUser) {
        try {
          await deleteUser(auth.currentUser);
        } catch (err) {
          setCloudNotice(formatFirebaseAuthError(err));
          return;
        }
      }
    }

    if (account.authUid) {
      clearMappedUserUuid(account.authUid);
    }
    deleteAccountAndWorkspace(account.id);
    hydratedUidRef.current = null;
    hasCloudWriteErrorRef.current = false;
    setCloudListenersReady(false);
    setIsCloudSession(false);
    setCloudNotice(null);
    setAccount(null);
    setWorkspace(null);
    document.documentElement.classList.remove('dark');
  };

  // Auth hydration gate
  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F6F8FB] dark:bg-[#0B0F17] text-[#0F172A] dark:text-[#F1F5F9] compass-canvas-wash flex flex-col items-center justify-center gap-3">
        <div className="w-12 h-12 rounded-2xl bg-[#0F172A] text-[#FBBF24] flex items-center justify-center shadow-lg">
          <CompassBrandMark className="w-6 h-6 animate-pulse" />
        </div>
        <p className="font-sans text-sm font-bold tracking-tight text-[#0F172A]/80 dark:text-[#F1F5F9]/80">
          Life Compass
        </p>
      </div>
    );
  }

  // Unauthenticated Landing Page (or Public Shared World)
  if (!account || !workspace) {
    if (publicSharedWorldOpen) {
      return (
        <>
          <SharedWorldModule
            standalone
            onExitStandalone={() => setPublicSharedWorldOpen(false)}
            onOpenAuth={(mode) => setAuthModalMode(mode)}
          />
          {authModalMode && (
            <AuthModal
              initialMode={authModalMode}
              onClose={() => setAuthModalMode(null)}
              onPrepareDisplayName={(displayName) => {
                pendingDisplayNameRef.current = displayName;
              }}
              onFirebaseAuthenticated={async (fbUser, displayName) => {
                setPublicSharedWorldOpen(false);
                await handleFirebaseAuthenticated(fbUser, displayName);
              }}
              onLaunchDemo={() => {
                setPublicSharedWorldOpen(false);
                handleLaunchDemo();
              }}
            />
          )}
          <OfflineIndicator />
        </>
      );
    }

    return (
      <>
        <LandingPage
          onOpenAuth={(mode) => setAuthModalMode(mode)}
          onLaunchDemo={handleLaunchDemo}
          onOpenSharedWorld={() => setPublicSharedWorldOpen(true)}
        />
        {authModalMode && (
          <AuthModal
            initialMode={authModalMode}
            onClose={() => setAuthModalMode(null)}
            onPrepareDisplayName={(displayName) => {
              pendingDisplayNameRef.current = displayName;
            }}
            onFirebaseAuthenticated={handleFirebaseAuthenticated}
            onLaunchDemo={handleLaunchDemo}
          />
        )}
        <OfflineIndicator />
      </>
    );
  }

  // New User Onboarding Flow
  if (!workspace.profile.onboardingCompleted) {
    return (
      <>
        {cloudNotice && (
          <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 w-[min(92vw,680px)] p-3.5 rounded-xl bg-white border border-amber-500/40 text-xs text-slate-900 shadow-lg flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5 leading-relaxed">
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <span>{cloudNotice}</span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {isCloudSession && (
                <button
                  type="button"
                  onClick={() => void handleRetryCloudSync()}
                  disabled={retryingSync}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-900 text-white text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`w-3 h-3 ${retryingSync ? 'animate-spin' : ''}`} />
                  Retry Sync
                </button>
              )}
              <button
                type="button"
                onClick={() => setCloudNotice(null)}
                className="p-1 rounded-md hover:bg-black/5 cursor-pointer"
                aria-label="Dismiss notice"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
        <OnboardingWizard
          workspace={workspace}
          onComplete={(updated) => {
            saveWorkspace(updated);
            setWorkspace(updated);
            setActiveNav('home');
            if (isCloudSession) {
              clearPendingCloudSave();
              void persistWorkspaceToCloudNow(updated, true);
            }
          }}
        />
        <OfflineIndicator />
      </>
    );
  }

  const currentNavLabel = NAV_ITEMS.find((i) => i.id === activeNav)?.label || 'Home';
  const planNav = NAV_ITEMS.filter((i) => i.group === 'plan');
  const reflectNav = NAV_ITEMS.filter((i) => i.group === 'reflect');
  const systemNav = NAV_ITEMS.filter((i) => i.group === 'system');

  const sidebarActiveProjects = workspace.projects.filter((p) => p.status === 'Active').length;
  const sidebarActiveGoals = workspace.goals.filter((g) => g.status !== 'Completed');
  const sidebarGoalAvg =
    sidebarActiveGoals.length > 0
      ? Math.round(
          sidebarActiveGoals.reduce((sum, g) => sum + g.progress, 0) / sidebarActiveGoals.length
        )
      : 0;

  const renderNavButton = (item: (typeof NAV_ITEMS)[number]) => {
    const Icon = item.icon;
    const active = activeNav === item.id;
    return (
      <button
        key={item.id}
        type="button"
        onClick={() => {
          setActiveNav(item.id);
          setMobileNavOpen(false);
        }}
        className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl text-[13.5px] font-medium transition-all duration-150 whitespace-nowrap cursor-pointer ${
          active
            ? 'bg-gradient-to-r from-[#2563EB]/25 via-[#2563EB]/14 to-transparent text-white border border-[#60A5FA]/25 shadow-xs'
            : 'text-slate-300/80 hover:text-white hover:bg-white/[0.06] border border-transparent'
        }`}
      >
        <span className="flex items-center gap-3 min-w-0">
          <Icon
            className={`w-4 h-4 shrink-0 transition-colors ${
              active ? 'text-[#FBBF24]' : 'text-slate-400'
            }`}
          />
          <span className="truncate">{item.label}</span>
        </span>
        {item.id === 'goals' && sidebarActiveProjects > 0 && (
          <span className="font-mono text-[11px] tabular-nums text-slate-400">
            {sidebarActiveProjects}
          </span>
        )}
      </button>
    );
  };

  const renderSidebarContent = () => (
    <div
      className="flex flex-col h-full bg-[#0C1222] text-slate-100"
      style={{
        backgroundImage:
          'radial-gradient(ellipse 95% 40% at 0% 0%, rgba(37, 99, 235, 0.24), transparent 62%), radial-gradient(ellipse 80% 35% at 100% 100%, rgba(245, 158, 11, 0.14), transparent 62%)',
      }}
    >
      <div className="h-16 px-5 flex items-center justify-between border-b border-white/10">
        <button
          type="button"
          onClick={() => {
            setActiveNav('home');
            setMobileNavOpen(false);
          }}
          className="flex items-center gap-3 text-left whitespace-nowrap shrink-0 cursor-pointer group"
        >
          <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#2563EB] to-[#0EA5E9] flex items-center justify-center shadow-md shadow-blue-950/50 ring-1 ring-white/20">
            <CompassBrandMark className="w-4.5 h-4.5 text-white transition-transform duration-300 group-hover:rotate-45" />
          </span>
          <span className="font-sans text-[16px] font-bold tracking-tight text-white">
            Life Compass
          </span>
        </button>
        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-slate-300 hover:bg-white/10"
          aria-label="Close navigation menu"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav className="flex-1 px-3 py-5 space-y-5 overflow-y-auto" aria-label="Workspace Navigation">
        <div>
          <p className="px-3.5 pb-1.5 text-[11px] font-semibold text-slate-400/80">
            Goals &amp; Actions
          </p>
          <div className="space-y-1">{planNav.map(renderNavButton)}</div>
        </div>

        <div className="pt-3 border-t border-white/10">
          <p className="px-3.5 pb-1.5 text-[11px] font-semibold text-slate-400/80">
            Reflection &amp; Rhythm
          </p>
          <div className="space-y-1">{reflectNav.map(renderNavButton)}</div>
        </div>

        <div className="pt-3 border-t border-white/10">
          <div className="space-y-1">{systemNav.map(renderNavButton)}</div>
        </div>
      </nav>

      {/* Live 2027 Horizon Readiness Block */}
      <div className="mx-3 mb-3 p-3.5 rounded-xl bg-white/[0.045] border border-white/10">
        <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
          <span className="text-slate-300 font-medium">2027 Horizon</span>
          <span className="text-[#FBBF24] font-semibold">{sidebarGoalAvg}%</span>
        </div>
        <div className="mt-2 h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#3B82F6] via-[#06B6D4] to-[#F59E0B] transition-all duration-300"
            style={{width: `${Math.max(sidebarGoalAvg, 4)}%`}}
          />
        </div>
        <p className="mt-2 text-[11px] text-slate-400 font-mono tabular-nums">
          {sidebarActiveProjects} running · {sidebarActiveGoals.length}{' '}
          {sidebarActiveGoals.length === 1 ? 'goal' : 'goals'}
        </p>
      </div>

      <div className="p-4 border-t border-white/10 space-y-3 bg-black/20">
        <PWAInstallButton variant="sidebar" />
        <div className="flex items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-2.5 min-w-0">
            {workspace.profile.photoUrl ? (
              <img
                src={workspace.profile.photoUrl}
                alt={workspace.profile.displayName}
                referrerPolicy="no-referrer"
                className="w-8 h-8 rounded-full object-cover ring-2 ring-[#3B82F6]/45 shrink-0"
              />
            ) : (
              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#1E3A8A] to-[#2563EB] ring-1 ring-white/20 text-white font-sans text-xs font-bold flex items-center justify-center shrink-0">
                {workspace.profile.displayName.slice(0, 2).toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <p className="text-xs font-semibold truncate text-white">
                {workspace.profile.displayName}
              </p>
              <p className="text-[11px] text-slate-400 truncate">{account.email}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void handleSignOut()}
            title="Sign out"
            className="p-1.5 rounded-lg text-slate-400 hover:text-amber-300 hover:bg-white/10 shrink-0 cursor-pointer transition-colors"
            aria-label="Sign out"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
        <p className="px-1 pt-2 border-t border-white/10 text-[10px] text-slate-400/80 leading-snug">
          Powered by North Star IT Solution
        </p>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F6F8FB] text-[#0F172A] dark:bg-[#0B0F17] dark:text-[#F1F5F9] compass-canvas-wash">
      {/* Desktop Sidebar (256px) */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen border-r border-slate-200/80 dark:border-white/10">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Slide-Over Sidebar */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-68 max-w-[82vw] h-full shadow-2xl">{renderSidebarContent()}</div>
          <div
            className="flex-1 bg-slate-950/65 backdrop-blur-xs"
            onClick={() => setMobileNavOpen(false)}
          />
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Contextual Workspace Top Header */}
        <header className="sticky top-0 z-20 h-14 px-4 sm:px-8 flex items-center justify-between gap-4 bg-white/80 dark:bg-[#0B0F17]/82 backdrop-blur-md border-b border-slate-200/80 dark:border-white/10">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-1.5 rounded-lg text-slate-900 dark:text-slate-100 hover:bg-slate-900/5 dark:hover:bg-white/10"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="text-sm font-bold tracking-tight text-slate-900 dark:text-white truncate">
              {currentNavLabel}
            </span>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <button
              type="button"
              onClick={() => setActiveNav('astrology')}
              className="hidden md:inline-flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 hover:text-[#2563EB] dark:hover:text-[#60A5FA] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title="Open My Astrology"
            >
              <span>{headerSky.moonPhaseName}</span>
              <span aria-hidden="true">·</span>
              <span>
                Moon in {headerSky.moonSign.name} {headerSky.moonSign.symbol}
              </span>
            </button>
            <button
              type="button"
              onClick={() =>
                handleUpdateWorkspace((prev) => ({
                  ...prev,
                  profile: {
                    ...prev.profile,
                    theme: prev.profile.theme === 'dark' ? 'light' : 'dark',
                  },
                }))
              }
              className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-900/6 dark:hover:bg-white/10 transition-colors cursor-pointer"
              aria-label="Toggle light and dark theme"
              title="Toggle theme"
            >
              {workspace.profile.theme === 'dark' ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </button>
          </div>
        </header>

        {/* Active Module Viewport */}
        <main className="flex-1 px-4 sm:px-8 lg:px-10 py-7 max-w-[1360px] w-full mx-auto">
          {cloudNotice && (
            <div className="mb-6 p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/35 border border-amber-500/35 text-xs text-slate-900 dark:text-slate-100 flex flex-wrap sm:flex-nowrap items-start justify-between gap-3">
              <div className="flex items-start gap-2.5 leading-relaxed">
                <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <span>{cloudNotice}</span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {isCloudSession && (
                  <button
                    type="button"
                    onClick={() => void handleRetryCloudSync()}
                    disabled={retryingSync}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-slate-900 text-white dark:bg-amber-400 dark:text-slate-950 text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3 h-3 ${retryingSync ? 'animate-spin' : ''}`} />
                    {retryingSync ? 'Syncing...' : 'Retry Sync'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setCloudNotice(null)}
                  className="p-1 rounded-md hover:bg-current/10 shrink-0 cursor-pointer"
                  aria-label="Dismiss notice"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          <AnimatePresence mode="wait">
            <motion.div
              key={activeNav}
              initial={{opacity: 0, y: 6}}
              animate={{opacity: 1, y: 0}}
              exit={{opacity: 0, y: -4}}
              transition={{duration: 0.16, ease: [0.16, 1, 0.3, 1]}}
            >
              {activeNav === 'home' && (
                <DashboardModule
                  workspace={workspace}
                  onUpdateWorkspace={handleUpdateWorkspace}
                  onNavigate={setActiveNav}
                />
              )}
              {activeNav === 'world' && (
                <SharedWorldModule defaultVisitorName={workspace.profile.displayName} />
              )}
              {activeNav === 'astrology' && (
                <AstrologyModule
                  workspace={workspace}
                  onUpdateWorkspace={handleUpdateWorkspace}
                />
              )}
              {activeNav === 'vision' && (
                <VisionModule
                  workspace={workspace}
                  onUpdateWorkspace={handleUpdateWorkspace}
                  onNavigate={setActiveNav}
                />
              )}
              {activeNav === 'goals' && (
                <GoalsProjectsModule
                  workspace={workspace}
                  onUpdateWorkspace={handleUpdateWorkspace}
                />
              )}
              {activeNav === 'planner' && (
                <DailyPlannerModule
                  workspace={workspace}
                  onUpdateWorkspace={handleUpdateWorkspace}
                />
              )}
              {activeNav === 'journal' && (
                <JournalModule
                  workspace={workspace}
                  onUpdateWorkspace={handleUpdateWorkspace}
                />
              )}
              {activeNav === 'coach' && (
                <AICoachModule
                  workspace={workspace}
                  onUpdateWorkspace={handleUpdateWorkspace}
                />
              )}
              {activeNav === 'settings' && (
                <SettingsModule
                  account={account}
                  workspace={workspace}
                  onUpdateWorkspace={handleUpdateWorkspace}
                  onSignOut={() => void handleSignOut()}
                  onDeleteAccount={() => void handleDeleteAccount()}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      <OfflineIndicator />
    </div>
  );
}
