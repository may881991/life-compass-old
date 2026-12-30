import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
  type DocumentData,
  type DocumentReference,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  GOAL_CATEGORIES,
  HABIT_CATEGORIES,
  type AIConversation,
  type Goal,
  type GoalCategory,
  type GoalHorizon,
  type GoalStatus,
  type Habit,
  type HabitCategory,
  type HabitLog,
  type JournalEntry,
  type JournalEntryType,
  type MoodType,
  type PriorityLevel,
  type Project,
  type Task,
  type UserWorkspace,
} from '../types/compass';
import {auth, db, handleFirestoreError, OperationType} from './firebase';

const MAX_PHOTO_DATA_URL_LENGTH = 140_000;
const MAX_VISION_IMAGE_DATA_URL_LENGTH = 140_000;
const SCHEMA_VERSION = 2;
const CLOUD_FETCH_TIMEOUT_MS = 10_000;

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

const VALID_GOAL_CATEGORIES = new Set<string>(GOAL_CATEGORIES);
const VALID_GOAL_HORIZONS = new Set<string>(['Yearly', 'Quarterly', 'Monthly', 'Weekly']);
const VALID_PRIORITIES = new Set<string>(['High', 'Medium', 'Low']);
const VALID_GOAL_STATUSES = new Set<string>([
  'Not Started',
  'In Progress',
  'On Track',
  'At Risk',
  'Completed',
]);
const VALID_PROJECT_STATUSES = new Set<string>(['Active', 'Paused', 'Completed']);
const VALID_HABIT_CATEGORIES = new Set<string>(HABIT_CATEGORIES);
const VALID_JOURNAL_TYPES = new Set<string>([
  'Daily',
  'Gratitude',
  'Weekly Review',
  'Monthly Reflection',
]);
const VALID_MOODS = new Set<string>(['Grounded', 'Inspired', 'Calm', 'Stretched', 'Reflective']);

function stripNullishDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value
      .filter((item) => item !== undefined && item !== null)
      .map((item) => stripNullishDeep(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (val !== undefined && val !== null) {
        out[key] = stripNullishDeep(val);
      }
    }
    return out as T;
  }
  return value;
}

function clampString(value: string | undefined | null, max: number, fallback = ''): string {
  const s = String(value ?? fallback).trim();
  if (!s && fallback) return fallback;
  return s.length > max ? s.slice(0, max) : s;
}

function sanitizeOptionalString(value: string | undefined | null, max: number): string | undefined {
  if (value === undefined || value === null) return undefined;
  const s = String(value).trim();
  if (!s) return undefined;
  return s.length > max ? s.slice(0, max) : s;
}

function sanitizeDocId(raw: string): string {
  const cleaned = String(raw || '')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 128);
  return cleaned || `doc_${Date.now()}`;
}

function pickEnum<T extends string>(val: unknown, allowed: Set<string>, fallback: T): T {
  return typeof val === 'string' && allowed.has(val) ? (val as T) : fallback;
}

export function getHabitLogDocId(log: Pick<HabitLog, 'habitId' | 'date'>): string {
  return sanitizeDocId(`${log.habitId}_${log.date}`);
}

/**
 * Recursively strips null/undefined values and enforces every blueprint & security-rule
 * constraint so outgoing mutations always pass `firestore.rules` cleanly.
 */
export function sanitizeWorkspaceForFirestore(ws: UserWorkspace): UserWorkspace {
  const safePhoto =
    ws.profile.photoUrl && ws.profile.photoUrl.length > MAX_PHOTO_DATA_URL_LENGTH
      ? ''
      : ws.profile.photoUrl || '';

  const safeVisionBoard = (ws.vision?.visionBoard || []).slice(0, 24).map((item) => {
    const safeImage =
      item.imageUrl &&
      item.imageUrl.startsWith('data:') &&
      item.imageUrl.length > MAX_VISION_IMAGE_DATA_URL_LENGTH
        ? undefined
        : sanitizeOptionalString(item.imageUrl, MAX_VISION_IMAGE_DATA_URL_LENGTH);

    return {
      id: sanitizeDocId(item.id),
      title: clampString(item.title, 160, 'Vision Anchor'),
      caption: clampString(item.caption, 400),
      category: pickEnum<GoalCategory>(item.category, VALID_GOAL_CATEGORIES, 'Personal Development'),
      imageUrl: safeImage,
    };
  });

  // Deduplicate habitLogs by deterministic ID and keep only valid YYYY-MM-DD dates
  const dedupedLogs = new Map<string, HabitLog>();
  for (const rawLog of ws.habitLogs || []) {
    const habitId = sanitizeDocId(rawLog.habitId);
    const date = clampString(rawLog.date, 10);
    if (!habitId || date.length !== 10) continue;
    dedupedLogs.set(`${habitId}_${date}`, {
      habitId,
      date,
      completed: Boolean(rawLog.completed),
    });
  }

  const normalized: UserWorkspace = {
    ...ws,
    userId: String(ws.userId || '').trim(),
    authUid: sanitizeOptionalString(ws.authUid, 128),
    email: sanitizeOptionalString(ws.email, 320),
    createdAt: sanitizeOptionalString(ws.createdAt, 64),
    profile: {
      ...ws.profile,
      displayName: clampString(ws.profile.displayName, 120, 'Explorer'),
      photoUrl: safePhoto,
    },
    vision: {
      visionStatement: clampString(ws.vision?.visionStatement, 2000),
      missionStatement: clampString(ws.vision?.missionStatement, 2000),
      coreValues: (ws.vision?.coreValues || [])
        .map((v) => clampString(v, 80))
        .filter(Boolean)
        .slice(0, 12),
      dailyIntention: clampString(ws.vision?.dailyIntention, 500),
      visionBoard: safeVisionBoard,
    },
    goals: (ws.goals || []).slice(0, COLLECTION_LIMITS.goals).map((g) => ({
      ...g,
      id: sanitizeDocId(g.id),
      title: clampString(g.title, 240, 'Untitled Goal'),
      description: clampString(g.description, 2000),
      category: pickEnum<GoalCategory>(g.category, VALID_GOAL_CATEGORIES, 'Business'),
      horizon: pickEnum<GoalHorizon>(g.horizon, VALID_GOAL_HORIZONS, 'Yearly'),
      targetDate: clampString(g.targetDate, 32),
      priority: pickEnum<PriorityLevel>(g.priority, VALID_PRIORITIES, 'Medium'),
      status: pickEnum<GoalStatus>(g.status, VALID_GOAL_STATUSES, 'In Progress'),
      progress: Math.max(0, Math.min(100, Math.round(Number(g.progress) || 0))),
      successCriteria: (g.successCriteria || []).slice(0, 50),
      createdAt: clampString(g.createdAt, 64, new Date().toISOString()),
    })),
    projects: (ws.projects || []).slice(0, COLLECTION_LIMITS.projects).map((p) => ({
      ...p,
      id: sanitizeDocId(p.id),
      goalId: p.goalId ? sanitizeDocId(p.goalId) : undefined,
      title: clampString(p.title, 240, 'Untitled Project'),
      description: clampString(p.description, 2000),
      status: pickEnum<'Active' | 'Paused' | 'Completed'>(
        p.status,
        VALID_PROJECT_STATUSES,
        'Active'
      ),
      targetDate: sanitizeOptionalString(p.targetDate, 32),
      milestones: (p.milestones || []).slice(0, 100),
      notes: clampString(p.notes, 5000),
      createdAt: clampString(p.createdAt, 64, new Date().toISOString()),
    })),
    tasks: (ws.tasks || []).slice(0, COLLECTION_LIMITS.tasks).map((t) => ({
      ...t,
      id: sanitizeDocId(t.id),
      title: clampString(t.title, 300, 'Untitled Action'),
      description: sanitizeOptionalString(t.description, 2000),
      goalId: t.goalId ? sanitizeDocId(t.goalId) : undefined,
      projectId: t.projectId ? sanitizeDocId(t.projectId) : undefined,
      dueDate: sanitizeOptionalString(t.dueDate, 32),
      priority: pickEnum<PriorityLevel>(t.priority, VALID_PRIORITIES, 'Medium'),
      effortMinutes: Math.max(0, Math.min(1440, Math.round(Number(t.effortMinutes) || 0))),
      completed: Boolean(t.completed),
      isTopPriority: Boolean(t.isTopPriority),
      isOneStep: Boolean(t.isOneStep),
      dependsOnTaskId: t.dependsOnTaskId ? sanitizeDocId(t.dependsOnTaskId) : undefined,
      sourceNodeId: t.sourceNodeId ? sanitizeDocId(t.sourceNodeId) : undefined,
      completedAt: sanitizeOptionalString(t.completedAt, 64),
      createdAt: clampString(t.createdAt, 64, new Date().toISOString()),
    })),
    habits: (ws.habits || []).slice(0, COLLECTION_LIMITS.habits).map((h) => ({
      ...h,
      id: sanitizeDocId(h.id),
      name: clampString(h.name, 200, 'Daily Ritual'),
      category: pickEnum<HabitCategory>(h.category, VALID_HABIT_CATEGORIES, 'Mindfulness'),
      targetDaysPerWeek: Math.max(1, Math.min(7, Math.round(Number(h.targetDaysPerWeek) || 5))),
      reminderTime: sanitizeOptionalString(h.reminderTime, 16),
      createdAt: clampString(h.createdAt, 64, new Date().toISOString()),
    })),
    habitLogs: Array.from(dedupedLogs.values()).slice(0, COLLECTION_LIMITS.habitLogs),
    journalEntries: (ws.journalEntries || [])
      .slice(0, COLLECTION_LIMITS.journalEntries)
      .map((j) => ({
        ...j,
        id: sanitizeDocId(j.id),
        date: clampString(j.date, 32, new Date().toISOString().slice(0, 10)),
        type: pickEnum<JournalEntryType>(j.type, VALID_JOURNAL_TYPES, 'Daily'),
        title: clampString(j.title, 240, 'Daily Reflection'),
        content: clampString(j.content, 20000),
        gratitude: (j.gratitude || []).map((g) => clampString(g, 300)).filter(Boolean).slice(0, 20),
        mood: pickEnum<MoodType>(j.mood, VALID_MOODS, 'Grounded'),
        energy: Math.max(1, Math.min(5, Math.round(Number(j.energy) || 3))) as 1 | 2 | 3 | 4 | 5,
        createdAt: clampString(j.createdAt, 64, new Date().toISOString()),
        updatedAt: clampString(j.updatedAt, 64, new Date().toISOString()),
      })),
    aiConversations: (ws.aiConversations || [])
      .slice(0, COLLECTION_LIMITS.aiConversations)
      .map((c) => ({
        ...c,
        id: sanitizeDocId(c.id),
        title: clampString(c.title, 240, 'Coaching Session'),
        messages: (c.messages || []).slice(-100),
        updatedAt: clampString(c.updatedAt, 64, new Date().toISOString()),
      })),
  };

  return stripNullishDeep(normalized);
}

export function serializeWorkspaceHash(ws: UserWorkspace): string {
  return JSON.stringify(sanitizeWorkspaceForFirestore(ws));
}

function buildRootDocPayload(ws: UserWorkspace): Record<string, unknown> {
  return stripNullishDeep({
    userId: ws.userId,
    authUid: ws.authUid || auth.currentUser?.uid,
    email: ws.email,
    createdAt: ws.createdAt,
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
  return stripNullishDeep({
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
  return stripNullishDeep({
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
  return stripNullishDeep({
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
  return stripNullishDeep({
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
  return stripNullishDeep({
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
  return stripNullishDeep({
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
    category: pickEnum<GoalCategory>(data.category, VALID_GOAL_CATEGORIES, 'Business'),
    horizon: pickEnum<GoalHorizon>(data.horizon, VALID_GOAL_HORIZONS, 'Yearly'),
    targetDate: String(data.targetDate || ''),
    priority: pickEnum<PriorityLevel>(data.priority, VALID_PRIORITIES, 'Medium'),
    status: pickEnum<GoalStatus>(data.status, VALID_GOAL_STATUSES, 'In Progress'),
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
    status: pickEnum<'Active' | 'Paused' | 'Completed'>(
      data.status,
      VALID_PROJECT_STATUSES,
      'Active'
    ),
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
    priority: pickEnum<PriorityLevel>(data.priority, VALID_PRIORITIES, 'Medium'),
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
    category: pickEnum<HabitCategory>(data.category, VALID_HABIT_CATEGORIES, 'Mindfulness'),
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
    type: pickEnum<JournalEntryType>(data.type, VALID_JOURNAL_TYPES, 'Daily'),
    title: String(data.title || 'Daily Reflection'),
    content: String(data.content || ''),
    gratitude: Array.isArray(data.gratitude) ? data.gratitude : [],
    mood: pickEnum<MoodType>(data.mood, VALID_MOODS, 'Grounded'),
    energy: (Math.max(1, Math.min(5, Number(data.energy) || 3))) as 1 | 2 | 3 | 4 | 5,
    createdAt: String(data.createdAt || ''),
    updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : '',
  };
}

function parseConversationDoc(docId: string, data: DocumentData): AIConversation {
  return {
    id: String(data.id || docId),
    title: String(data.title || 'Coaching Session'),
    messages: Array.isArray(data.messages) ? data.messages : [],
    updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : '',
  };
}

type BatchOp =
  | {type: 'set'; ref: DocumentReference; data: Record<string, unknown>; path: string}
  | {type: 'delete'; ref: DocumentReference; path: string};

async function commitBatchOperations(ops: BatchOp[], fallbackPath: string): Promise<void> {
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
    const affectedPaths = Array.from(new Set(ops.map((o) => o.path))).slice(0, 5).join(', ');
    handleFirestoreError(error, OperationType.WRITE, affectedPaths || fallbackPath);
  }
}

export type CloudFetchResult =
  | {status: 'found'; workspace: UserWorkspace}
  | {status: 'not_found'};

/**
 * Loads the user's normalized root document and all 7 subcollections in parallel.
 * Queries `users` by `authUid == fbAuthUid` (so `users/{userId}` uses a standard UUID/GUID),
 * with automatic fallback to any legacy document keyed directly by `fbAuthUid`.
 */
export async function fetchUserWorkspaceFromCloud(fbAuthUid: string): Promise<CloudFetchResult> {
  const rootPath = `users?authUid=${fbAuthUid}`;
  let timeoutHandle: number | null = null;
  try {
    const timeoutPromise = new Promise<never>((_, reject) => {
      timeoutHandle = window.setTimeout(() => {
        reject(
          new Error(
            'Cloud Firestore timed out. Ensure Firestore Database is created in Firebase Console.'
          )
        );
      }, CLOUD_FETCH_TIMEOUT_MS);
    });

    const loadAll = async (): Promise<CloudFetchResult> => {
      if (auth.currentUser && auth.currentUser.uid === fbAuthUid) {
        await auth.currentUser.getIdToken().catch(() => undefined);
      }

      // 1. Primary lookup: find user's UUID document by Firebase Auth UID (`authUid`)
      let resolvedUserId: string | null = null;
      let rootData: DocumentData | null = null;

      const byAuthSnap = await getDocs(
        query(
          collection(db, FIRESTORE_COLLECTIONS.users),
          where('authUid', '==', fbAuthUid),
          limit(1)
        )
      );

      if (!byAuthSnap.empty) {
        const matched = byAuthSnap.docs[0];
        resolvedUserId = matched.id;
        rootData = matched.data();
      } else {
        // 2. Legacy fallback: check if an older document was keyed directly by Firebase Auth UID
        const legacySnap = await getDoc(doc(db, FIRESTORE_COLLECTIONS.users, fbAuthUid));
        if (legacySnap.exists()) {
          resolvedUserId = legacySnap.id;
          rootData = legacySnap.data();
        }
      }

      if (!resolvedUserId || !rootData) return {status: 'not_found'};

      // Legacy v1 single-document workspace fallback -> hydrate & auto-migrate to subcollections
      if (!rootData.profile && rootData.workspace) {
        const legacyWs = sanitizeWorkspaceForFirestore({
          ...(rootData.workspace as UserWorkspace),
          userId: resolvedUserId,
          authUid: fbAuthUid,
        });
        void saveUserWorkspaceToCloud(legacyWs, null).catch(() => undefined);
        return {status: 'found', workspace: legacyWs};
      }

      if (!rootData.profile || !rootData.birthProfile || !rootData.vision) {
        return {status: 'not_found'};
      }

      const docUserId = resolvedUserId;

      const [
        goalsSnap,
        projectsSnap,
        tasksSnap,
        habitsSnap,
        habitLogsSnap,
        journalSnap,
        convSnap,
      ] = await Promise.all([
        getDocs(query(collection(db, 'users', docUserId, 'goals'), limit(COLLECTION_LIMITS.goals))),
        getDocs(
          query(collection(db, 'users', docUserId, 'projects'), limit(COLLECTION_LIMITS.projects))
        ),
        getDocs(query(collection(db, 'users', docUserId, 'tasks'), limit(COLLECTION_LIMITS.tasks))),
        getDocs(
          query(collection(db, 'users', docUserId, 'habits'), limit(COLLECTION_LIMITS.habits))
        ),
        getDocs(
          query(collection(db, 'users', docUserId, 'habitLogs'), limit(COLLECTION_LIMITS.habitLogs))
        ),
        getDocs(
          query(
            collection(db, 'users', docUserId, 'journalEntries'),
            limit(COLLECTION_LIMITS.journalEntries)
          )
        ),
        getDocs(
          query(
            collection(db, 'users', docUserId, 'aiConversations'),
            limit(COLLECTION_LIMITS.aiConversations)
          )
        ),
      ]);

      return {
        status: 'found',
        workspace: {
          userId: docUserId,
          authUid: typeof rootData.authUid === 'string' ? rootData.authUid : fbAuthUid,
          email: typeof rootData.email === 'string' ? rootData.email : undefined,
          createdAt: typeof rootData.createdAt === 'string' ? rootData.createdAt : undefined,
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
        },
      };
    };

    return await Promise.race([loadAll(), timeoutPromise]);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, rootPath);
  } finally {
    if (timeoutHandle !== null) {
      window.clearTimeout(timeoutHandle);
    }
  }
}

function assertCloudOwnership(ws: UserWorkspace): string {
  const currentAuthUid = auth.currentUser?.uid;
  const expectedAuthUid = ws.authUid || ws.userId;
  if (!currentAuthUid || currentAuthUid !== expectedAuthUid) {
    throw new Error(
      `Skipped Firestore save: authenticated user (${currentAuthUid || 'none'}) does not match workspace owner (${expectedAuthUid}).`
    );
  }
  if (!ws.userId) {
    throw new Error('Skipped Firestore save: workspace userId (UUID) is missing.');
  }
  return currentAuthUid;
}

/**
 * Writes ONLY the root `users/{userId}` (UUID) document independently so that creating a user record
 * on Google or Email sign-in can never be rolled back by a subcollection batch error.
 */
export async function ensureUserRootDocument(wsRaw: UserWorkspace): Promise<void> {
  const currentAuthUid = assertCloudOwnership(wsRaw);
  const ws = sanitizeWorkspaceForFirestore({
    ...wsRaw,
    authUid: currentAuthUid,
  });
  const uid = ws.userId;

  await auth.currentUser?.getIdToken().catch(() => undefined);

  const rootPayload = buildRootDocPayload(ws);
  const rootPath = `users/${uid}`;
  try {
    await setDoc(doc(db, FIRESTORE_COLLECTIONS.users, uid), {
      ...rootPayload,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, rootPath);
  }
}

/**
 * Quota-efficient diff sync: compares previous synced workspace against next workspace
 * and writes ONLY the modified/added/deleted documents across `users/{userId}` (UUID) and its 7 subcollections.
 * The root `users/{userId}` document is written first and independently so subcollection issues
 * never block or roll back creating the user profile in the `users` collection.
 */
export async function saveUserWorkspaceToCloud(
  nextRaw: UserWorkspace,
  prevRaw: UserWorkspace | null = null
): Promise<void> {
  const currentAuthUid = assertCloudOwnership(nextRaw);
  const next = sanitizeWorkspaceForFirestore({
    ...nextRaw,
    authUid: currentAuthUid,
  });
  const prev = prevRaw
    ? sanitizeWorkspaceForFirestore({
        ...prevRaw,
        authUid: prevRaw.authUid || currentAuthUid,
      })
    : null;
  const uid = next.userId;

  await auth.currentUser?.getIdToken().catch(() => undefined);

  // 1. Root document diff (`users/{userId}`) — written independently before subcollection batch
  const nextRoot = buildRootDocPayload(next);
  const prevRoot = prev ? buildRootDocPayload(prev) : null;
  if (!prevRoot || JSON.stringify(nextRoot) !== JSON.stringify(prevRoot)) {
    const rootPath = `users/${uid}`;
    try {
      await setDoc(doc(db, FIRESTORE_COLLECTIONS.users, uid), {
        ...nextRoot,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, rootPath);
    }
  }

  const ops: BatchOp[] = [];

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
      if (nextIds.has(id)) continue;
      nextIds.add(id);
      const payload = buildPayload(item);
      const serialized = JSON.stringify(payload);
      if (!prevMap.has(id) || prevMap.get(id) !== serialized) {
        ops.push({
          type: 'set',
          ref: doc(db, 'users', uid, subcollection, id),
          data: includeServerTimestamp ? {...payload, updatedAt: serverTimestamp()} : payload,
          path: `users/${uid}/${subcollection}/${id}`,
        });
      }
    }

    if (prevItems) {
      for (const id of prevMap.keys()) {
        if (!nextIds.has(id)) {
          ops.push({
            type: 'delete',
            ref: doc(db, 'users', uid, subcollection, id),
            path: `users/${uid}/${subcollection}/${id}`,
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
 * Live real-time listener across `users/{uid}` and all 7 subcollections.
 * Guards against clobbering local edits while a local save is queued or in-flight.
 */
export function subscribeUserWorkspace(
  uid: string,
  onPatch: (updater: (prev: UserWorkspace) => UserWorkspace) => void,
  onPermissionOrSyncError: (message: string) => void,
  shouldIgnoreIncoming?: () => boolean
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

  const safeApply = (
    hasPendingWrites: boolean,
    updater: (prev: UserWorkspace) => UserWorkspace
  ) => {
    if (hasPendingWrites || shouldIgnoreIncoming?.()) return;
    onPatch(updater);
  };

  const unsubRoot = onSnapshot(
    doc(db, 'users', uid),
    (snap) => {
      if (!snap.exists()) return;
      const data = snap.data();
      if (!data.profile || !data.birthProfile || !data.vision) return;
      safeApply(snap.metadata.hasPendingWrites, (prev) => ({
        ...prev,
        authUid: typeof data.authUid === 'string' ? data.authUid : prev.authUid,
        email: typeof data.email === 'string' ? data.email : prev.email,
        createdAt: typeof data.createdAt === 'string' ? data.createdAt : prev.createdAt,
        profile: {
          ...data.profile,
          onboardingCompleted:
            prev.profile.onboardingCompleted || Boolean(data.profile.onboardingCompleted),
        },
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
      safeApply(snap.metadata.hasPendingWrites, (prev) => ({...prev, goals}));
    },
    handleErr(`users/${uid}/goals`, OperationType.LIST)
  );

  const unsubProjects = onSnapshot(
    query(collection(db, 'users', uid, 'projects'), limit(COLLECTION_LIMITS.projects)),
    (snap) => {
      const projects = snap.docs
        .map((d) => parseProjectDoc(d.id, d.data()))
        .sort((a, b) => (a.createdAt || '').localeCompare(b.createdAt || ''));
      safeApply(snap.metadata.hasPendingWrites, (prev) => ({...prev, projects}));
    },
    handleErr(`users/${uid}/projects`, OperationType.LIST)
  );

  const unsubTasks = onSnapshot(
    query(collection(db, 'users', uid, 'tasks'), limit(COLLECTION_LIMITS.tasks)),
    (snap) => {
      const tasks = snap.docs
        .map((d) => parseTaskDoc(d.id, d.data()))
        .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
      safeApply(snap.metadata.hasPendingWrites, (prev) => ({...prev, tasks}));
    },
    handleErr(`users/${uid}/tasks`, OperationType.LIST)
  );

  const unsubHabits = onSnapshot(
    query(collection(db, 'users', uid, 'habits'), limit(COLLECTION_LIMITS.habits)),
    (snap) => {
      const habits = snap.docs
        .map((d) => parseHabitDoc(d.id, d.data()))
        .sort((a, b) => (a.createdAt || '').localeCompare(b.createdAt || ''));
      safeApply(snap.metadata.hasPendingWrites, (prev) => ({...prev, habits}));
    },
    handleErr(`users/${uid}/habits`, OperationType.LIST)
  );

  const unsubHabitLogs = onSnapshot(
    query(collection(db, 'users', uid, 'habitLogs'), limit(COLLECTION_LIMITS.habitLogs)),
    (snap) => {
      const habitLogs = snap.docs.map((d) => parseHabitLogDoc(d.data()));
      safeApply(snap.metadata.hasPendingWrites, (prev) => ({...prev, habitLogs}));
    },
    handleErr(`users/${uid}/habitLogs`, OperationType.LIST)
  );

  const unsubJournal = onSnapshot(
    query(collection(db, 'users', uid, 'journalEntries'), limit(COLLECTION_LIMITS.journalEntries)),
    (snap) => {
      const journalEntries = snap.docs
        .map((d) => parseJournalDoc(d.id, d.data()))
        .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
      safeApply(snap.metadata.hasPendingWrites, (prev) => ({...prev, journalEntries}));
    },
    handleErr(`users/${uid}/journalEntries`, OperationType.LIST)
  );

  const unsubConversations = onSnapshot(
    query(
      collection(db, 'users', uid, 'aiConversations'),
      limit(COLLECTION_LIMITS.aiConversations)
    ),
    (snap) => {
      const aiConversations = snap.docs
        .map((d) => parseConversationDoc(d.id, d.data()))
        .sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
      safeApply(snap.metadata.hasPendingWrites, (prev) => ({...prev, aiConversations}));
    },
    handleErr(`users/${uid}/aiConversations`, OperationType.LIST)
  );

  return () => {
    unsubRoot();
    unsubGoals();
    unsubProjects();
    unsubTasks();
    unsubHabits();
    unsubHabitLogs();
    unsubJournal();
    unsubConversations();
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
        ops.push({type: 'delete', ref: d.ref, path: d.ref.path});
      });
    });
    ops.push({type: 'delete', ref: doc(db, 'users', uid), path: rootPath});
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
  let detailPath = '';
  try {
    const parsed = JSON.parse(rawMessage) as {path?: string; error?: string};
    if (parsed.path) detailPath = ` (${parsed.path})`;
  } catch {
    // Raw message is plain text
  }

  if (rawMessage.includes('Quota exceeded')) {
    return 'Firestore daily quota reached. Changes remain saved locally and will sync once quota resets.';
  }
  if (
    rawMessage.includes('Missing or insufficient permissions') ||
    rawMessage.includes('permission-denied') ||
    rawMessage.includes('PERMISSION_DENIED')
  ) {
    return `Firestore security rules blocked saving${detailPath}. Copy the latest firestore.rules from this project into Firebase Console → Firestore Database → Rules and click Publish, then click Retry Sync.`;
  }
  if (
    rawMessage.includes('NOT_FOUND') ||
    rawMessage.includes('database (default) does not exist') ||
    rawMessage.includes('timed out') ||
    rawMessage.includes('client is offline') ||
    rawMessage.includes('ACCESS_DENIED')
  ) {
    return 'Could not reach Cloud Firestore for life-compass-6b66a. Verify your Firestore Database is created and firestore.rules is published, then click Retry Sync.';
  }
  if (rawMessage.includes('exceeds the maximum allowed size')) {
    return 'An uploaded image exceeded Firestore document limits. Try a smaller image and click Retry Sync.';
  }
  return `Cloud sync paused${detailPath}. Changes are saved on this device—click Retry Sync to push to Firestore.`;
}
