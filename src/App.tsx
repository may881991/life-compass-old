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
  createBlankWorkspace,
  createDemoWorkspace,
  deleteAccountAndWorkspace,
  getSessionUserId,
  hashPassword,
  loadAccounts,
  loadWorkspace,
  saveAccounts,
  saveWorkspace,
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
import {OfflineIndicator, PWAInstallButton} from './components/PWAControls';

const DEMO_USER_ID = 'usr_demo_elena';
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

function mapFirebaseUserToAccount(fbUser: FirebaseUser): UserAccount {
  return {
    id: fbUser.uid,
    email: fbUser.email || '',
    passwordHash: '',
    emailVerified: fbUser.emailVerified,
    createdAt: fbUser.metadata.creationTime || new Date().toISOString(),
  };
}

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [isCloudSession, setIsCloudSession] = useState(false);
  const [account, setAccount] = useState<UserAccount | null>(null);
  const [workspace, setWorkspace] = useState<UserWorkspace | null>(null);
  const [activeNav, setActiveNav] = useState<NavSection>('home');
  const [authModalMode, setAuthModalMode] = useState<'login' | 'signup' | null>(null);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [cloudNotice, setCloudNotice] = useState<string | null>(null);
  const [retryingSync, setRetryingSync] = useState(false);

  const lastSyncedHashRef = useRef<string>('');
  const lastSyncedWorkspaceRef = useRef<UserWorkspace | null>(null);
  const pendingSaveTimerRef = useRef<number | null>(null);
  const pendingWorkspaceRef = useRef<UserWorkspace | null>(null);
  const latestWorkspaceRef = useRef<UserWorkspace | null>(null);
  const isSavingToCloudRef = useRef<boolean>(false);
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
    async (ws: UserWorkspace, forceFullWrite = false) => {
      const runSave = async () => {
        const hash = serializeWorkspaceHash(ws);
        if (!forceFullWrite && hash === lastSyncedHashRef.current) return;
        isSavingToCloudRef.current = true;
        try {
          await saveUserWorkspaceToCloud(
            ws,
            forceFullWrite ? null : lastSyncedWorkspaceRef.current
          );
          lastSyncedHashRef.current = hash;
          lastSyncedWorkspaceRef.current = ws;
          setCloudNotice(null);
        } catch (err) {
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

      // If this exact UID is already hydrated in memory, just update displayName if newly set
      if (hydratedUidRef.current === fbUser.uid && latestWorkspaceRef.current?.userId === fbUser.uid) {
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
        const mappedAccount = mapFirebaseUserToAccount(fbUser);
        const fallbackName =
          preferredDisplayName ||
          pendingDisplayNameRef.current ||
          fbUser.displayName ||
          fbUser.email?.split('@')[0] ||
          'Explorer';
        pendingDisplayNameRef.current = undefined;

        let resolvedWorkspace: UserWorkspace | null = null;
        let confirmedNotFoundInCloud = false;
        let fetchErrored = false;

        try {
          const result = await fetchUserWorkspaceFromCloud(fbUser.uid);
          if (result.status === 'found') {
            resolvedWorkspace = {
              ...result.workspace,
              email: result.workspace.email || fbUser.email || undefined,
              createdAt:
                result.workspace.createdAt ||
                fbUser.metadata.creationTime ||
                new Date().toISOString(),
            };
            lastSyncedHashRef.current = serializeWorkspaceHash(resolvedWorkspace);
            lastSyncedWorkspaceRef.current = resolvedWorkspace;
            setCloudNotice(null);
          } else {
            confirmedNotFoundInCloud = true;
          }
        } catch (err) {
          fetchErrored = true;
          setCloudNotice(
            formatFirestoreUserNotice(err instanceof Error ? err.message : String(err))
          );
        }

        if (!resolvedWorkspace) {
          const cached = loadWorkspace(fbUser.uid);
          if (cached) {
            resolvedWorkspace = {
              ...cached,
              email: cached.email || fbUser.email || undefined,
              createdAt:
                cached.createdAt || fbUser.metadata.creationTime || new Date().toISOString(),
              profile: {
                ...cached.profile,
                displayName:
                  cached.profile.displayName && cached.profile.displayName !== 'Explorer'
                    ? cached.profile.displayName
                    : fallbackName,
              },
            };
          } else {
            resolvedWorkspace = createBlankWorkspace(fbUser.uid, fallbackName);
            resolvedWorkspace = {
              ...resolvedWorkspace,
              email: fbUser.email || undefined,
              createdAt: fbUser.metadata.creationTime || new Date().toISOString(),
              profile: {
                ...resolvedWorkspace.profile,
                photoUrl: fbUser.photoURL || resolvedWorkspace.profile.photoUrl,
              },
            };
          }
        }

        saveWorkspace(resolvedWorkspace);
        hydratedUidRef.current = fbUser.uid;
        setSessionUserId(null);
        setAccount(mappedAccount);
        setWorkspace(resolvedWorkspace);
        setIsCloudSession(true);
        setAuthModalMode(null);

        // Only auto-create the initial Firestore user document when Firestore confirmed it
        // does not exist yet (never overwrite existing cloud data after a read failure/timeout).
        if (confirmedNotFoundInCloud && !fetchErrored) {
          await persistWorkspaceToCloudNow(resolvedWorkspace, true);
        }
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

  // Real-time Firestore listeners gated on authReady & active cloud UID
  const cloudUid = isCloudSession ? account?.id : undefined;
  useEffect(() => {
    if (!authReady || !cloudUid) return;

    const shouldIgnoreIncoming = () =>
      isSavingToCloudRef.current ||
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
        setCloudNotice(null);
      },
      (errMessage) => {
        setCloudNotice(formatFirestoreUserNotice(errMessage));
      },
      shouldIgnoreIncoming
    );

    return unsubscribe;
  }, [authReady, cloudUid]);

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
    if (!demoAcc) {
      demoAcc = {
        id: DEMO_USER_ID,
        email: demoEmail,
        passwordHash: hashPassword('demo1234'),
        emailVerified: true,
        createdAt: new Date().toISOString(),
      };
      saveAccounts([...accounts, demoAcc]);
    }
    let demoWs = loadWorkspace(demoAcc.id);
    if (!demoWs) {
      demoWs = createDemoWorkspace(demoAcc.id);
      saveWorkspace(demoWs);
    }
    clearPendingCloudSave();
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

    deleteAccountAndWorkspace(account.id);
    setIsCloudSession(false);
    setCloudNotice(null);
    setAccount(null);
    setWorkspace(null);
    document.documentElement.classList.remove('dark');
  };

  // Auth hydration gate
  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F5F1E9] text-[#1F241E] flex flex-col items-center justify-center gap-3">
        <CompassBrandMark className="w-7 h-7 text-[#213026] animate-pulse" />
        <p className="font-sans text-sm font-semibold tracking-tight text-[#1F241E]/75">
          Life Compass
        </p>
      </div>
    );
  }

  // Unauthenticated Landing Page
  if (!account || !workspace) {
    return (
      <>
        <LandingPage
          onOpenAuth={(mode) => setAuthModalMode(mode)}
          onLaunchDemo={handleLaunchDemo}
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
          <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 w-[min(92vw,680px)] p-3.5 rounded-xl bg-[#FCFBF8] border border-[#B87B3E]/45 text-xs text-[#1F241E] shadow-lg flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5 leading-relaxed">
              <AlertCircle className="w-4 h-4 text-[#B87B3E] shrink-0 mt-0.5" />
              <span>{cloudNotice}</span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {isCloudSession && (
                <button
                  type="button"
                  onClick={() => void handleRetryCloudSync()}
                  disabled={retryingSync}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#213026] text-[#F2EDE4] text-[11px] font-semibold cursor-pointer disabled:opacity-50"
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
        className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all duration-150 whitespace-nowrap cursor-pointer ${
          active
            ? 'bg-[#2B3E31] text-[#E6B87A]'
            : 'text-[#F2EDE4]/74 hover:text-[#F2EDE4] hover:bg-[#F2EDE4]/[0.06]'
        }`}
      >
        <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#E6B87A]' : 'opacity-75'}`} />
        <span>{item.label}</span>
      </button>
    );
  };

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full bg-[#1C2820] text-[#F2EDE4]">
      <div className="h-16 px-5 flex items-center justify-between border-b border-[#F2EDE4]/10">
        <button
          type="button"
          onClick={() => {
            setActiveNav('home');
            setMobileNavOpen(false);
          }}
          className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 cursor-pointer group"
        >
          <CompassBrandMark className="w-5 h-5 text-[#D59E5E] transition-transform duration-300 group-hover:rotate-45" />
          <span className="font-sans text-[16px] font-bold tracking-tight text-[#F2EDE4]">
            Life Compass
          </span>
        </button>
        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-[#F2EDE4]/70 hover:bg-[#F2EDE4]/10"
          aria-label="Close navigation menu"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav className="flex-1 px-3 py-5 space-y-5 overflow-y-auto" aria-label="Workspace Navigation">
        <div>
          <p className="px-3.5 pb-1.5 text-[11px] font-medium text-[#F2EDE4]/42">
            Goals &amp; Actions
          </p>
          <div className="space-y-0.5">{planNav.map(renderNavButton)}</div>
        </div>

        <div className="pt-3 border-t border-[#F2EDE4]/10">
          <p className="px-3.5 pb-1.5 text-[11px] font-medium text-[#F2EDE4]/42">
            Reflection & Rhythm
          </p>
          <div className="space-y-0.5">{reflectNav.map(renderNavButton)}</div>
        </div>

        <div className="pt-3 border-t border-[#F2EDE4]/10">
          <div className="space-y-0.5">{systemNav.map(renderNavButton)}</div>
        </div>
      </nav>

      <div className="p-4 border-t border-[#F2EDE4]/10 space-y-3 bg-[#17221B]">
        <PWAInstallButton variant="sidebar" />
        <div className="flex items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-2.5 min-w-0">
            {workspace.profile.photoUrl ? (
              <img
                src={workspace.profile.photoUrl}
                alt={workspace.profile.displayName}
                referrerPolicy="no-referrer"
                className="w-8 h-8 rounded-full object-cover border border-[#D59E5E]/40 shrink-0"
              />
            ) : (
              <div className="w-8 h-8 rounded-full bg-[#2B3E31] border border-[#D59E5E]/35 text-[#E6B87A] font-sans text-xs font-semibold flex items-center justify-center shrink-0">
                {workspace.profile.displayName.slice(0, 2).toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <p className="text-xs font-medium truncate text-[#F2EDE4]">
                {workspace.profile.displayName}
              </p>
              <p className="text-[11px] text-[#F2EDE4]/50 truncate">{account.email}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void handleSignOut()}
            title="Sign out"
            className="p-1.5 rounded-lg text-[#F2EDE4]/55 hover:text-[#E6B87A] hover:bg-[#F2EDE4]/6 shrink-0 cursor-pointer"
            aria-label="Sign out"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
        <p className="px-1 pt-2 border-t border-[#F2EDE4]/8 text-[10px] text-[#F2EDE4]/45 leading-snug">
          Powered by North Star IT Solution
        </p>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F5F1E9] text-[#1F241E] dark:bg-[#151412] dark:text-[#F2EDE4] way-linen-wash">
      {/* Desktop Sidebar (256px) */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen border-r border-[#1F241E]/10 dark:border-[#F2EDE4]/10">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Slide-Over Sidebar */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-68 max-w-[82vw] h-full shadow-2xl">{renderSidebarContent()}</div>
          <div
            className="flex-1 bg-[#151412]/65 backdrop-blur-xs"
            onClick={() => setMobileNavOpen(false)}
          />
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Contextual Workspace Top Header */}
        <header className="sticky top-0 z-20 h-14 px-4 sm:px-8 flex items-center justify-between gap-4 bg-[#F5F1E9]/90 dark:bg-[#151412]/90 backdrop-blur-md border-b border-[#1F241E]/10 dark:border-[#F2EDE4]/10">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-1.5 rounded-lg text-[#1F241E] dark:text-[#F2EDE4] hover:bg-[#1F241E]/8 dark:hover:bg-[#F2EDE4]/8"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="text-sm font-semibold tracking-tight text-[#1F241E] dark:text-[#F2EDE4] truncate">
              {currentNavLabel}
            </span>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <button
              type="button"
              onClick={() => setActiveNav('astrology')}
              className="hidden md:inline-flex items-center gap-2 text-xs text-[#1F241E]/65 dark:text-[#F2EDE4]/65 hover:text-[#B87B3E] dark:hover:text-[#D59E5E] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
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
              className="p-2 rounded-lg text-[#1F241E]/70 dark:text-[#F2EDE4]/75 hover:bg-[#1F241E]/8 dark:hover:bg-[#F2EDE4]/8 transition-colors cursor-pointer"
              aria-label="Toggle light and dark theme"
              title="Toggle theme"
            >
              {workspace.profile.theme === 'dark' ? (
                <Sun className="w-4 h-4 text-[#D59E5E]" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </button>
          </div>
        </header>

        {/* Active Module Viewport */}
        <main className="flex-1 px-4 sm:px-8 lg:px-10 py-8 max-w-[1320px] w-full mx-auto">
          {cloudNotice && (
            <div className="mb-6 p-3.5 rounded-xl bg-[#D59E5E]/15 border border-[#B87B3E]/35 text-xs text-[#1F241E] dark:text-[#F2EDE4] flex flex-wrap sm:flex-nowrap items-start justify-between gap-3">
              <div className="flex items-start gap-2.5 leading-relaxed">
                <AlertCircle className="w-4 h-4 text-[#B87B3E] dark:text-[#D59E5E] shrink-0 mt-0.5" />
                <span>{cloudNotice}</span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {isCloudSession && (
                  <button
                    type="button"
                    onClick={() => void handleRetryCloudSync()}
                    disabled={retryingSync}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#213026] text-[#F2EDE4] dark:bg-[#D59E5E] dark:text-[#18231C] text-[11px] font-semibold cursor-pointer disabled:opacity-50"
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
