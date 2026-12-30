import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  writeBatch,
  type DocumentData,
  type DocumentReference,
  type Unsubscribe,
} from 'firebase/firestore';
import type {
  AIConversation,
  Goal,
  Habit,
  HabitLog,
  JournalEntry,
  Project,
  Task,
  UserWorkspace,
} from '../types/compass';
import {db, handleFirestoreError, OperationType} from './firebase';

const MAX_PHOTO_DATA_URL_LENGTH = 200_000;
const SCHEMA_VERSION = 2;

export const FIRESTORE_COLLECTIONS = {
  users: 'users',
  goals: 'goals',
  projects: 'projects',
  tasks: 'tasks',
  habits: 'habits',
  habitLogs: 'habitLogs',
  journalEntries: 'journalEntries',
  aiConversations: 'aiConversations',
} as const;

const COLLECTION_LIMITS = {
  goals: 200,
  projects: 200,
  tasks: 500,
  habits: 100,
  habitLogs: 400,
  journalEntries: 300,
  aiConversations: 50,
} as const;

function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value
      .filter((item) => item !== undefined)
      .map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (val !== undefined) {
        out[key] = stripUndefinedDeep(val);
      }
    }
    return out as T;
  }
  return value;
}

function clampString(value: string | undefined, max: number, fallback = ''): string {
  const s = (value ?? fallback).trim();
  if (!s && fallback) return fallback;
  return s.length > max ? s.slice(0, max) : s;
}

function sanitizeDocId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  return cleaned || `doc_${Date.now()}`;
}

export function getHabitLogDocId(log: Pick<HabitLog, 'habitId' | 'date'>): string {
  return sanitizeDocId(`${log.habitId}_${log.date}`);
}

/**
 * Recursively strips `undefined` values and enforces blueprint boundary constraints
 * so outgoing mutations always match `firebase-blueprint.json` and `firestore.rules`.
 */
export function sanitizeWorkspaceForFirestore(ws: UserWorkspace): UserWorkspace {
  const safePhoto =
    ws.profile.photoUrl && ws.profile.photoUrl.length > MAX_PHOTO_DATA_URL_LENGTH
      ? ''
      : ws.profile.photoUrl;

  const normalized: UserWorkspace = {
    ...ws,
    profile: {
      ...ws.profile,
      displayName: clampString(ws.profile.displayName, 120, 'Explorer'),
      photoUrl: safePhoto,
    },
    goals: ws.goals.slice(0, COLLECTION_LIMITS.goals).map((g) => ({
      ...g,
      id: sanitizeDocId(g.id),
      title: clampString(g.title, 240, 'Untitled Goal'),
      description: clampString(g.description, 2000),
      targetDate: clampString(g.targetDate, 32),
      progress: Math.max(0, Math.min(100, Number(g.progress) || 0)),
      successCriteria: (g.successCriteria || []).slice(0, 50),
    })),
    projects: ws.projects.slice(0, COLLECTION_LIMITS.projects).map((p) => ({
      ...p,
      id: sanitizeDocId(p.id),
      goalId: p.goalId ? sanitizeDocId(p.goalId) : undefined,
      title: clampString(p.title, 240, 'Untitled Project'),
      description: clampString(p.description, 2000),
      targetDate: p.targetDate ? clampString(p.targetDate, 32) : undefined,
      milestones: (p.milestones || []).slice(0, 100),
      notes: clampString(p.notes, 5000),
    })),
    tasks: ws.tasks.slice(0, COLLECTION_LIMITS.tasks).map((t) => ({
      ...t,
      id: sanitizeDocId(t.id),
      title: clampString(t.title, 300, 'Untitled Action'),
      description: t.description ? clampString(t.description, 2000) : undefined,
      goalId: t.goalId ? sanitizeDocId(t.goalId) : undefined,
      projectId: t.projectId ? sanitizeDocId(t.projectId) : undefined,
      dueDate: t.dueDate ? clampString(t.dueDate, 32) : undefined,
      effortMinutes: Math.max(0, Math.min(1440, Number(t.effortMinutes) || 0)),
    })),
    habits: ws.habits.slice(0, COLLECTION_LIMITS.habits).map((h) => ({
      ...h,
      id: sanitizeDocId(h.id),
      name: clampString(h.name, 200, 'Daily Ritual'),
      targetDaysPerWeek: Math.max(1, Math.min(7, Number(h.targetDaysPerWeek) || 5)),
      reminderTime: h.reminderTime ? clampString(h.reminderTime, 16) : undefined,
    })),
    habitLogs: ws.habitLogs.slice(0, COLLECTION_LIMITS.habitLogs).map((l) => ({
      habitId: sanitizeDocId(l.habitId),
      date: clampString(l.date, 10),
      completed: Boolean(l.completed),
    })),
    journalEntries: ws.journalEntries.slice(0, COLLECTION_LIMITS.journalEntries).map((j) => ({
      ...j,
      id: sanitizeDocId(j.id),
      title: clampString(j.title, 240, 'Daily Reflection'),
      content: clampString(j.content, 20000),
      gratitude: (j.gratitude || []).slice(0, 20),
      energy: (Math.max(1, Math.min(5, Number(j.energy) || 3)) as 1 | 2 | 3 | 4 | 5),
    })),
    aiConversations: ws.aiConversations.slice(0, COLLECTION_LIMITS.aiConversations).map((c) => ({
      ...c,
      id: sanitizeDocId(c.id),
      title: clampString(c.title, 240, 'Coaching Session'),
      messages: (c.messages || []).slice(-100),
    })),
  };

  return stripUndefinedDeep(normalized);
}

export function serializeWorkspaceHash(ws: UserWorkspace): string {
  return JSON.stringify(sanitizeWorkspaceForFirestore(ws));
}

function buildRootDocPayload(ws: UserWorkspace): Record<string, unknown> {
  return stripUndefinedDeep({
    userId: ws.userId,
    profile: ws.profile,
    birthProfile: ws.birthProfile,
    vision: ws.vision,
    mindMap: ws.mindMap,
    worldMapPositions: ws.worldMapPositions,
    cachedAstrologyInsight: ws.cachedAstrologyInsight,
    schemaVersion: SCHEMA_VERSION,
  });
}

function buildGoalDocPayload(userId: string, goal: Goal): Record<string, unknown> {
  return stripUndefinedDeep({
    id: goal.id,
    userId,
    title: goal.title,
    description: goal.description,
    category: goal.category,
    horizon: goal.horizon,
    targetDate: goal.targetDate,
    priority: goal.priority,
    status: goal.status,
    progress: goal.progress,
    successCriteria: goal.successCriteria,
    createdAt: goal.createdAt,
  });
}

function buildProjectDocPayload(userId: string, project: Project): Record<string, unknown> {
  return stripUndefinedDeep({
    id: project.id,
    userId,
    goalId: project.goalId,
    title: project.title,
    description: project.description,
    status: project.status,
    targetDate: project.targetDate,
    milestones: project.milestones,
    notes: project.notes,
    createdAt: project.createdAt,
  });
}

function buildTaskDocPayload(userId: string, task: Task): Record<string, unknown> {
  return stripUndefinedDeep({
    id: task.id,
    userId,
    title: task.title,
    description: task.description,
    goalId: task.goalId,
    projectId: task.projectId,
    dueDate: task.dueDate,
    priority: task.priority,
    effortMinutes: task.effortMinutes,
    completed: task.completed,
    isTopPriority: task.isTopPriority,
    isOneStep: task.isOneStep,
    dependsOnTaskId: task.dependsOnTaskId,
    sourceNodeId: task.sourceNodeId,
    completedAt: task.completedAt,
    createdAt: task.createdAt,
  });
}

function buildHabitDocPayload(userId: string, habit: Habit): Record<string, unknown> {
  return stripUndefinedDeep({
    id: habit.id,
    userId,
    name: habit.name,
    category: habit.category,
    targetDaysPerWeek: habit.targetDaysPerWeek,
    reminderTime: habit.reminderTime,
    createdAt: habit.createdAt,
  });
}

function buildHabitLogDocPayload(userId: string, log: HabitLog): Record<string, unknown> {
  return {
    userId,
    habitId: log.habitId,
    date: log.date,
    completed: log.completed,
  };
}

function buildJournalDocPayload(userId: string, entry: JournalEntry): Record<string, unknown> {
  return stripUndefinedDeep({
    id: entry.id,
    userId,
    date: entry.date,
    type: entry.type,
    title: entry.title,
    content: entry.content,
    gratitude: entry.gratitude,
    mood: entry.mood,
    energy: entry.energy,
    createdAt: entry.createdAt,
    updatedAt: entry.updatedAt,
  });
}

function buildConversationDocPayload(
  userId: string,
  conv: AIConversation
): Record<string, unknown> {
  return stripUndefinedDeep({
    id: conv.id,
    userId,
    title: conv.title,
    messages: conv.messages,
    updatedAt: conv.updatedAt,
  });
}

function parseGoalDoc(docId: string, data: DocumentData): Goal {
  return {
    id: String(data.id || docId),
    title: String(data.title || 'Untitled Goal'),
    description: String(data.description || ''),
    category: data.category || 'Business',
    horizon: data.horizon || 'Yearly',
    targetDate: String(data.targetDate || ''),
    priority: data.priority || 'Medium',
    status: data.status || 'In Progress',
    progress: Number(data.progress || 0),
    successCriteria: Array.isArray(data.successCriteria) ? data.successCriteria : [],
    createdAt: String(data.createdAt || ''),
  };
}

function parseProjectDoc(docId: string, data: DocumentData): Project {
  return {
    id: String(data.id || docId),
    goalId: data.goalId ? String(data.goalId) : undefined,
    title: String(data.title || 'Untitled Project'),
    description: String(data.description || ''),
    status: data.status || 'Active',
    targetDate: data.targetDate ? String(data.targetDate) : undefined,
    milestones: Array.isArray(data.milestones) ? data.milestones : [],
    notes: String(data.notes || ''),
    createdAt: String(data.createdAt || ''),
  };
}

function parseTaskDoc(docId: string, data: DocumentData): Task {
  return {
    id: String(data.id || docId),
    title: String(data.title || 'Untitled Action'),
    description: data.description ? String(data.description) : undefined,
    goalId: data.goalId ? String(data.goalId) : undefined,
    projectId: data.projectId ? String(data.projectId) : undefined,
    dueDate: data.dueDate ? String(data.dueDate) : undefined,
    priority: data.priority || 'Medium',
    effortMinutes: Number(data.effortMinutes ?? 30),
    completed: Boolean(data.completed),
    isTopPriority: Boolean(data.isTopPriority),
    isOneStep: Boolean(data.isOneStep),
    dependsOnTaskId: data.dependsOnTaskId ? String(data.dependsOnTaskId) : undefined,
    sourceNodeId: data.sourceNodeId ? String(data.sourceNodeId) : undefined,
    completedAt: data.completedAt ? String(data.completedAt) : undefined,
    createdAt: String(data.createdAt || ''),
  };
}

function parseHabitDoc(docId: string, data: DocumentData): Habit {
  return {
    id: String(data.id || docId),
    name: String(data.name || 'Daily Ritual'),
    category: data.category || 'Mindfulness',
    targetDaysPerWeek: Number(data.targetDaysPerWeek ?? 5),
    reminderTime: data.reminderTime ? String(data.reminderTime) : undefined,
    createdAt: String(data.createdAt || ''),
  };
}

function parseHabitLogDoc(data: DocumentData): HabitLog {
  return {
    habitId: String(data.habitId || ''),
    date: String(data.date || ''),
    completed: Boolean(data.completed),
  };
}

function parseJournalDoc(docId: string, data: DocumentData): JournalEntry {
  return {
    id: String(data.id || docId),
    date: String(data.date || ''),
    type: data.type || 'Daily',
    title: String(data.title || 'Daily Reflection'),
    content: String(data.content || ''),
    gratitude: Array.isArray(data.gratitude) ? data.gratitude : [],
    mood: data.mood || 'Grounded',
    energy: (Number(data.energy) || 3) as 1 | 2 | 3 | 4 | 5,
    createdAt: String(data.createdAt || ''),
    updatedAt: String(data.updatedAt || ''),
  };
}

function parseConversationDoc(docId: string, data: DocumentData): AIConversation {
  return {
    id: String(data.id || docId),
    title: String(data.title || 'Coaching Session'),
    messages: Array.isArray(data.messages) ? data.messages : [],
    updatedAt: String(data.updatedAt || ''),
  };
}

type BatchOp =
  | {type: 'set'; ref: DocumentReference; data: Record<string, unknown>}
  | {type: 'delete'; ref: DocumentReference};

async function commitBatchOperations(ops: BatchOp[], path: string): Promise<void> {
  if (ops.length === 0) return;
  const CHUNK_SIZE = 400;
  try {
    for (let i = 0; i < ops.length; i += CHUNK_SIZE) {
      const chunk = ops.slice(i, i + CHUNK_SIZE);
      const batch = writeBatch(db);
      for (const op of chunk) {
        if (op.type === 'set') {
          batch.set(op.ref, op.data);
        } else {
          batch.delete(op.ref);
        }
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/**
 * Loads the user's normalized root document and all 7 subcollections in parallel.
 * Includes backward-compatible migration if a legacy single-document `workspace` exists.
 */
export async function fetchUserWorkspaceFromCloud(uid: string): Promise<UserWorkspace | null> {
  const rootPath = `users/${uid}`;
  try {
    const timeoutPromise = new Promise<never>((_, reject) => {
      window.setTimeout(() => {
        reject(
          new Error(
            'Cloud Firestore timed out. Ensure Firestore Database is created in Firebase Console.'
          )
        );
      }, 4500);
    });

    const loadAll = async (): Promise<UserWorkspace | null> => {
      const rootSnap = await getDoc(doc(db, FIRESTORE_COLLECTIONS.users, uid));
      if (!rootSnap.exists()) return null;

      const rootData = rootSnap.data();

      // Legacy v1 single-document workspace fallback -> hydrate & auto-migrate to subcollections
      if (!rootData.profile && rootData.workspace) {
        const legacyWs = sanitizeWorkspaceForFirestore(rootData.workspace as UserWorkspace);
        void saveUserWorkspaceToCloud(legacyWs, null).catch(() => undefined);
        return legacyWs;
      }

      if (!rootData.profile || !rootData.birthProfile || !rootData.vision) {
        return null;
      }

      const [
        goalsSnap,
        projectsSnap,
        tasksSnap,
        habitsSnap,
        habitLogsSnap,
        journalSnap,
        convSnap,
      ] = await Promise.all([
        getDocs(query(collection(db, 'users', uid, 'goals'), limit(COLLECTION_LIMITS.goals))),
        getDocs(query(collection(db, 'users', uid, 'projects'), limit(COLLECTION_LIMITS.projects))),
        getDocs(query(collection(db, 'users', uid, 'tasks'), limit(COLLECTION_LIMITS.tasks))),
        getDocs(query(collection(db, 'users', uid, 'habits'), limit(COLLECTION_LIMITS.habits))),
        getDocs(
          query(collection(db, 'users', uid, 'habitLogs'), limit(COLLECTION_LIMITS.habitLogs))
        ),
        getDocs(
          query(
            collection(db, 'users', uid, 'journalEntries'),
            limit(COLLECTION_LIMITS.journalEntries)
          )
        ),
        getDocs(
          query(
            collection(db, 'users', uid, 'aiConversations'),
            limit(COLLECTION_LIMITS.aiConversations)
          )
        ),
      ]);

      return {
        userId: uid,
        profile: rootData.profile,
        birthProfile: rootData.birthProfile,
        vision: rootData.vision,
        mindMap: rootData.mindMap || {nodes: [], edges: []},
        worldMapPositions: rootData.worldMapPositions || undefined,
        cachedAstrologyInsight: rootData.cachedAstrologyInsight || undefined,
        goals: goalsSnap.docs
          .map((d) => parseGoalDoc(d.id, d.data()))
          .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || '')),
        projects: projectsSnap.docs
          .map((d) => parseProjectDoc(d.id, d.data()))
          .sort((a, b) => (a.createdAt || '').localeCompare(b.createdAt || '')),
        tasks: tasksSnap.docs
          .map((d) => parseTaskDoc(d.id, d.data()))
          .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || '')),
        habits: habitsSnap.docs
          .map((d) => parseHabitDoc(d.id, d.data()))
          .sort((a, b) => (a.createdAt || '').localeCompare(b.createdAt || '')),
        habitLogs: habitLogsSnap.docs.map((d) => parseHabitLogDoc(d.data())),
        journalEntries: journalSnap.docs
          .map((d) => parseJournalDoc(d.id, d.data()))
          .sort((a, b) => (b.date || '').localeCompare(a.date || '')),
        aiConversations: convSnap.docs
          .map((d) => parseConversationDoc(d.id, d.data()))
          .sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || '')),
      };
    };

    return await Promise.race([loadAll(), timeoutPromise]);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, rootPath);
  }
}

/**
 * Quota-efficient diff sync: compares previous synced workspace against next workspace
 * and writes ONLY the modified/added/deleted documents across `users/{uid}` and its 7 subcollections.
 */
export async function saveUserWorkspaceToCloud(
  nextRaw: UserWorkspace,
  prevRaw: UserWorkspace | null = null
): Promise<void> {
  const next = sanitizeWorkspaceForFirestore(nextRaw);
  const prev = prevRaw ? sanitizeWorkspaceForFirestore(prevRaw) : null;
  const uid = next.userId;
  const ops: BatchOp[] = [];

  // 1. Root document diff (`users/{uid}`)
  const nextRoot = buildRootDocPayload(next);
  const prevRoot = prev ? buildRootDocPayload(prev) : null;
  if (!prevRoot || JSON.stringify(nextRoot) !== JSON.stringify(prevRoot)) {
    ops.push({
      type: 'set',
      ref: doc(db, 'users', uid),
      data: {...nextRoot, updatedAt: serverTimestamp()},
    });
  }

  // Helper for collection-level diffing
  const queueCollectionDiff = <T,>(
    subcollection: string,
    nextItems: T[],
    prevItems: T[] | null,
    getId: (item: T) => string,
    buildPayload: (item: T) => Record<string, unknown>,
    includeServerTimestamp: boolean
  ) => {
    const prevMap = new Map<string, string>();
    if (prevItems) {
      for (const item of prevItems) {
        const id = getId(item);
        prevMap.set(id, JSON.stringify(buildPayload(item)));
      }
    }

    const nextIds = new Set<string>();
    for (const item of nextItems) {
      const id = getId(item);
      nextIds.add(id);
      const payload = buildPayload(item);
      const serialized = JSON.stringify(payload);
      if (!prevMap.has(id) || prevMap.get(id) !== serialized) {
        ops.push({
          type: 'set',
          ref: doc(db, 'users', uid, subcollection, id),
          data: includeServerTimestamp ? {...payload, updatedAt: serverTimestamp()} : payload,
        });
      }
    }

    if (prevItems) {
      for (const id of prevMap.keys()) {
        if (!nextIds.has(id)) {
          ops.push({
            type: 'delete',
            ref: doc(db, 'users', uid, subcollection, id),
          });
        }
      }
    }
  };

  queueCollectionDiff(
    FIRESTORE_COLLECTIONS.goals,
    next.goals,
    prev?.goals ?? null,
    (g) => g.id,
    (g) => buildGoalDocPayload(uid, g),
    true
  );
  queueCollectionDiff(
    FIRESTORE_COLLECTIONS.projects,
    next.projects,
    prev?.projects ?? null,
    (p) => p.id,
    (p) => buildProjectDocPayload(uid, p),
    true
  );
  queueCollectionDiff(
    FIRESTORE_COLLECTIONS.tasks,
    next.tasks,
    prev?.tasks ?? null,
    (t) => t.id,
    (t) => buildTaskDocPayload(uid, t),
    true
  );
  queueCollectionDiff(
    FIRESTORE_COLLECTIONS.habits,
    next.habits,
    prev?.habits ?? null,
    (h) => h.id,
    (h) => buildHabitDocPayload(uid, h),
    true
  );
  queueCollectionDiff(
    FIRESTORE_COLLECTIONS.habitLogs,
    next.habitLogs,
    prev?.habitLogs ?? null,
    (l) => getHabitLogDocId(l),
    (l) => buildHabitLogDocPayload(uid, l),
    true
  );
  queueCollectionDiff(
    FIRESTORE_COLLECTIONS.journalEntries,
    next.journalEntries,
    prev?.journalEntries ?? null,
    (j) => j.id,
    (j) => buildJournalDocPayload(uid, j),
    false
  );
  queueCollectionDiff(
    FIRESTORE_COLLECTIONS.aiConversations,
    next.aiConversations,
    prev?.aiConversations ?? null,
    (c) => c.id,
    (c) => buildConversationDocPayload(uid, c),
    false
  );

  await commitBatchOperations(ops, `users/${uid}`);
}

/**
 * Live real-time listener across `users/{uid}` and its core subcollections (`goals`, `projects`, `tasks`).
 * Keeps multi-device edits synchronized while keeping listener reads tightly bounded.
 */
export function subscribeUserWorkspace(
  uid: string,
  onPatch: (updater: (prev: UserWorkspace) => UserWorkspace) => void,
  onPermissionOrSyncError: (message: string) => void
): Unsubscribe {
  const handleErr = (path: string, op: OperationType) => (error: unknown) => {
    try {
      handleFirestoreError(error, op, path);
    } catch (structuredErr) {
      onPermissionOrSyncError(
        structuredErr instanceof Error ? structuredErr.message : String(structuredErr)
      );
    }
  };

  const unsubRoot = onSnapshot(
    doc(db, 'users', uid),
    (snap) => {
      if (!snap.exists()) return;
      const data = snap.data();
      if (!data.profile || !data.birthProfile || !data.vision) return;
      onPatch((prev) => ({
        ...prev,
        profile: data.profile,
        birthProfile: data.birthProfile,
        vision: data.vision,
        mindMap: data.mindMap || prev.mindMap,
        worldMapPositions: data.worldMapPositions || undefined,
        cachedAstrologyInsight: data.cachedAstrologyInsight || undefined,
      }));
    },
    handleErr(`users/${uid}`, OperationType.GET)
  );

  const unsubGoals = onSnapshot(
    query(collection(db, 'users', uid, 'goals'), limit(COLLECTION_LIMITS.goals)),
    (snap) => {
      const goals = snap.docs
        .map((d) => parseGoalDoc(d.id, d.data()))
        .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
      onPatch((prev) => ({...prev, goals}));
    },
    handleErr(`users/${uid}/goals`, OperationType.LIST)
  );

  const unsubProjects = onSnapshot(
    query(collection(db, 'users', uid, 'projects'), limit(COLLECTION_LIMITS.projects)),
    (snap) => {
      const projects = snap.docs
        .map((d) => parseProjectDoc(d.id, d.data()))
        .sort((a, b) => (a.createdAt || '').localeCompare(b.createdAt || ''));
      onPatch((prev) => ({...prev, projects}));
    },
    handleErr(`users/${uid}/projects`, OperationType.LIST)
  );

  const unsubTasks = onSnapshot(
    query(collection(db, 'users', uid, 'tasks'), limit(COLLECTION_LIMITS.tasks)),
    (snap) => {
      const tasks = snap.docs
        .map((d) => parseTaskDoc(d.id, d.data()))
        .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
      onPatch((prev) => ({...prev, tasks}));
    },
    handleErr(`users/${uid}/tasks`, OperationType.LIST)
  );

  return () => {
    unsubRoot();
    unsubGoals();
    unsubProjects();
    unsubTasks();
  };
}

/**
 * Deletes every document across all 7 subcollections and the root `users/{uid}` document.
 */
export async function deleteUserWorkspaceFromCloud(uid: string): Promise<void> {
  const rootPath = `users/${uid}`;
  const subcollections = [
    FIRESTORE_COLLECTIONS.goals,
    FIRESTORE_COLLECTIONS.projects,
    FIRESTORE_COLLECTIONS.tasks,
    FIRESTORE_COLLECTIONS.habits,
    FIRESTORE_COLLECTIONS.habitLogs,
    FIRESTORE_COLLECTIONS.journalEntries,
    FIRESTORE_COLLECTIONS.aiConversations,
  ];

  const ops: BatchOp[] = [];
  try {
    const snapshots = await Promise.all(
      subcollections.map((sub) =>
        getDocs(query(collection(db, 'users', uid, sub), limit(500)))
      )
    );
    snapshots.forEach((snap) => {
      snap.docs.forEach((d) => {
        ops.push({type: 'delete', ref: d.ref});
      });
    });
    ops.push({type: 'delete', ref: doc(db, 'users', uid)});
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, rootPath);
  }

  await commitBatchOperations(ops, rootPath);
}

export function formatFirebaseAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as {code?: unknown}).code || '')
      : '';

  switch (code) {
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Try signing in instead.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/weak-password':
      return 'Password must be at least 6 characters.';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'Incorrect email or password. Please check your credentials or reset your password.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment and try again.';
    case 'auth/popup-closed-by-user':
      return 'Sign-in popup was closed before completing.';
    case 'auth/popup-blocked':
      return 'Your browser blocked the sign-in popup. Please allow popups for this site and try again.';
    case 'auth/configuration-not-found':
      return 'Firebase Authentication is not initialized yet for life-compass-6b66a. Open Firebase Console → Authentication → click "Get started", then enable Email/Password and Google under Sign-in method.';
    case 'auth/operation-not-allowed':
      return 'This sign-in method is not enabled yet in Firebase Console (Authentication → Sign-in method).';
    case 'auth/unauthorized-domain':
      return `Add "${typeof window !== 'undefined' ? window.location.hostname : 'this domain'}" to Firebase Console → Authentication → Settings → Authorized domains.`;
    case 'auth/network-request-failed':
      return 'Network error contacting Firebase. Check your connection and try again.';
    case 'auth/requires-recent-login':
      return 'For security, please sign out and sign back in before deleting your account.';
    default:
      return err instanceof Error ? err.message : 'Authentication failed. Please try again.';
  }
}

export function formatFirestoreUserNotice(rawMessage: string): string {
  if (rawMessage.includes('Quota exceeded')) {
    return 'Firestore daily quota reached. Changes remain saved locally and will sync once quota resets.';
  }
  if (
    rawMessage.includes('Missing or insufficient permissions') ||
    rawMessage.includes('permission-denied')
  ) {
    return 'Firestore rules blocked cloud sync for your collections. Publish firestore.rules to life-compass-6b66a to enable live cloud sync.';
  }
  if (
    rawMessage.includes('NOT_FOUND') ||
    rawMessage.includes('database (default) does not exist') ||
    rawMessage.includes('timed out') ||
    rawMessage.includes('client is offline') ||
    rawMessage.includes('ACCESS_DENIED')
  ) {
    return 'Create the Cloud Firestore database in Firebase Console for life-compass-6b66a and publish firestore.rules to enable live cloud sync. Your data is safely saved locally in the meantime.';
  }
  return 'Cloud sync paused. Your changes are still saved locally on this device.';
}
