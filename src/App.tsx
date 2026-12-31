import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  deleteUser,
  onAuthStateChanged,
  signOut as firebaseSignOut,
  type User as FirebaseUser,
} from 'firebase/auth';
import {AlertCircle, RefreshCw, X} from 'lucide-react';
import type {UserAccount, UserWorkspace} from './types/compass';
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
import {LandingPage} from './components/LandingPage';
import {AuthModal} from './components/AuthModal';
import {OnboardingWizard} from './components/OnboardingWizard';
import {SharedWorldModule} from './components/SharedWorldModule';
import {LivingGardenWorkspace} from './components/LivingGardenWorkspace';
import {OfflineIndicator} from './components/PWAControls';

const DEMO_USER_ID = '00000000-0000-4000-8000-000000000001';
const CLOUD_SAVE_DEBOUNCE_MS = 450;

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
  const [authModalMode, setAuthModalMode] = useState<'login' | 'signup' | null>(null);
  const [publicSharedWorldOpen, setPublicSharedWorldOpen] = useState(false);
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
      <div className="min-h-screen bg-[#1B2B21] text-[#F6F1E7] flex flex-col items-center justify-center gap-3.5">
        <div className="w-12 h-12 rounded-2xl bg-[#274031] text-[#E8B86B] flex items-center justify-center shadow-lg ring-1 ring-[#E8B86B]/30">
          <CompassBrandMark className="w-6 h-6" />
        </div>
        <div className="text-center">
          <p className="font-sans text-sm font-bold tracking-tight text-white">Life Compass</p>
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#D7E4D5]/75 mt-1">
            Opening Your Garden
          </p>
        </div>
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

  return (
    <>
      <LivingGardenWorkspace
        account={account}
        workspace={workspace}
        isCloudSession={isCloudSession}
        cloudNotice={cloudNotice}
        retryingSync={retryingSync}
        onRetryCloudSync={() => void handleRetryCloudSync()}
        onDismissCloudNotice={() => setCloudNotice(null)}
        onUpdateWorkspace={handleUpdateWorkspace}
        onSignOut={() => void handleSignOut()}
        onDeleteAccount={() => void handleDeleteAccount()}
      />
      <OfflineIndicator />
    </>
  );
}
