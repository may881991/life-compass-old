import type {
  DashboardWidgetConfig,
  Habit,
  HabitLog,
  UserAccount,
  UserWorkspace,
} from '../types/compass';
import {formatISODate} from './astrology';

const ACCOUNTS_KEY = 'life_compass_accounts_v1';
const SESSION_KEY = 'life_compass_session_v1';
const WORKSPACE_PREFIX = 'life_compass_ws_v1_';
const AUTH_UID_MAP_PREFIX = 'life_compass_auth_uuid_v1_';
const BIRTHDAY_SYNC_KEY = 'life_compass_bday_19910808_v1_';

export const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isValidUuid(value: string | undefined | null): boolean {
  return typeof value === 'string' && UUID_REGEX.test(value.trim());
}

export function generateUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  // RFC 4122 v4 fallback using crypto.getRandomValues when available
  const bytes = new Uint8Array(16);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 16; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function getMappedUserUuid(authUid: string): string | null {
  try {
    const val = localStorage.getItem(`${AUTH_UID_MAP_PREFIX}${authUid}`);
    return val && isValidUuid(val) ? val : null;
  } catch {
    return null;
  }
}

export function setMappedUserUuid(authUid: string, userUuid: string): void {
  try {
    if (authUid && isValidUuid(userUuid)) {
      localStorage.setItem(`${AUTH_UID_MAP_PREFIX}${authUid}`, userUuid);
    }
  } catch {
    // Ignore storage quota errors
  }
}

export function clearMappedUserUuid(authUid: string): void {
  try {
    if (authUid) {
      localStorage.removeItem(`${AUTH_UID_MAP_PREFIX}${authUid}`);
    }
  } catch {
    // Ignore storage errors
  }
}

export const DEFAULT_DASHBOARD_WIDGETS: DashboardWidgetConfig[] = [
  {id: 'oneStep', label: 'One Important Step', visible: true},
  {id: 'topPriorities', label: "Today's Top 3 Priorities", visible: true},
  {id: 'activeGoals', label: 'Active Goals & Progress', visible: true},
  {id: 'habits', label: 'Daily Habit Check-In', visible: true},
  {id: 'deadlines', label: 'Upcoming Deadlines', visible: true},
  {id: 'astrology', label: 'Astrology Highlights', visible: true},
  {id: 'reflection', label: 'Daily Reflection', visible: true},
];

export const HERO_IMAGE_PATH = '/src/assets/images/hero_way_to_live_1798545732614.jpg';
export const EARTH_SPACE_HERO_IMAGE = '/src/assets/images/hero_earth_space_horizon_1798645861684.jpg';
export const VOYAGE_OBSERVATORY_IMAGE = '/src/assets/images/voyage_2027_observatory_1798645861684.jpg';
export const STRATOSPHERE_AURORA_IMAGE = '/src/assets/images/stratosphere_aurora_limb_1798645862754.jpg';
export const VISION_SERENITY_IMAGE = '/src/assets/images/vision_mindful_morning_1798545732902.jpg';
export const VISION_MASTERY_IMAGE = '/src/assets/images/vision_craft_atelier_1798545732842.jpg';

export function uid(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

// Lightweight deterministic hash for local multi-account isolation
export function hashPassword(raw: string): string {
  let h = 2166136261;
  const salted = `lc_salt_2026::${raw}`;
  for (let i = 0; i < salted.length; i++) {
    h ^= salted.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `h_${(h >>> 0).toString(16)}`;
}

export function loadAccounts(): UserAccount[] {
  try {
    const raw = localStorage.getItem(ACCOUNTS_KEY);
    return raw ? (JSON.parse(raw) as UserAccount[]) : [];
  } catch {
    return [];
  }
}

export function saveAccounts(accounts: UserAccount[]): void {
  localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
}

export function getSessionUserId(): string | null {
  return localStorage.getItem(SESSION_KEY);
}

export function setSessionUserId(userId: string | null): void {
  if (userId) {
    localStorage.setItem(SESSION_KEY, userId);
  } else {
    localStorage.removeItem(SESSION_KEY);
  }
}

export function loadWorkspace(userId: string): UserWorkspace | null {
  try {
    const raw = localStorage.getItem(`${WORKSPACE_PREFIX}${userId}`);
    if (!raw) return null;
    let ws = JSON.parse(raw) as UserWorkspace;
    let dirty = false;

    // One-time sync for the user's requested birthday (8.8.1991) on existing saved workspaces
    const syncFlag = `${BIRTHDAY_SYNC_KEY}${userId}`;
    if (!localStorage.getItem(syncFlag)) {
      const hasLocation = Boolean(ws.birthProfile?.city && ws.birthProfile.city !== 'London');
      ws = {
        ...ws,
        birthProfile: {
          enabled: true,
          birthDate: '1991-08-08',
          birthTime: ws.birthProfile?.birthTime || '09:30',
          birthTimeUnknown: ws.birthProfile?.birthTimeUnknown ?? false,
          city: hasLocation ? ws.birthProfile.city : 'Yangon',
          country: hasLocation ? ws.birthProfile.country : 'Myanmar',
          latitude: hasLocation ? ws.birthProfile.latitude : 16.8661,
          longitude: hasLocation ? ws.birthProfile.longitude : 96.1951,
          utcOffsetHours: hasLocation ? ws.birthProfile.utcOffsetHours : 6.5,
        },
        profile: {
          ...ws.profile,
          privacy: {
            ...ws.profile.privacy,
            showAstrologyOnDashboard: true,
          },
        },
        cachedAstrologyInsight: undefined,
      };
      localStorage.setItem(syncFlag, '1');
      dirty = true;
    }

    // Refresh legacy vision board stock paths to the new Way to Live photography
    if (ws.vision?.visionBoard) {
      const updatedBoard = ws.vision.visionBoard.map((item) => {
        if (item.imageUrl?.includes('vision_board_serenity_')) {
          dirty = true;
          return {...item, imageUrl: VISION_SERENITY_IMAGE};
        }
        if (item.imageUrl?.includes('vision_board_mastery_')) {
          dirty = true;
          return {...item, imageUrl: VISION_MASTERY_IMAGE};
        }
        return item;
      });
      if (dirty) {
        ws = {...ws, vision: {...ws.vision, visionBoard: updatedBoard}};
      }
    }

    if (dirty) {
      saveWorkspace(ws);
    }
    return ws;
  } catch {
    return null;
  }
}

export function saveWorkspace(ws: UserWorkspace): void {
  localStorage.setItem(`${WORKSPACE_PREFIX}${ws.userId}`, JSON.stringify(ws));
}

export function deleteAccountAndWorkspace(userId: string): void {
  const accounts = loadAccounts().filter((a) => a.id !== userId);
  saveAccounts(accounts);
  localStorage.removeItem(`${WORKSPACE_PREFIX}${userId}`);
  if (getSessionUserId() === userId) {
    setSessionUserId(null);
  }
}

function addDaysISO(daysOffset: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  return formatISODate(d);
}

export function createBlankWorkspace(
  userId: string,
  displayName: string,
  authUid?: string
): UserWorkspace {
  const detectedTz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  return {
    userId,
    authUid,
    profile: {
      displayName: displayName || 'Explorer',
      photoUrl: '',
      language: 'English',
      timezone: detectedTz,
      plan: 'premium',
      interests: [],
      onboardingCompleted: false,
      theme: 'light',
      dashboardWidgets: DEFAULT_DASHBOARD_WIDGETS.map((w) => ({...w})),
      privacy: {
        aiAccessVision: true,
        aiAccessGoals: true,
        aiAccessTasks: true,
        aiAccessHabits: true,
        aiAccessJournal: false,
        aiAccessAstrology: true,
        showAstrologyOnDashboard: true,
      },
      notifications: {
        dailyReminder: true,
        dailyReminderTime: '08:00',
        habitReminders: true,
        moonPhaseAlerts: true,
        goalDeadlines: true,
      },
    },
    birthProfile: {
      enabled: true,
      birthDate: '1991-08-08',
      birthTime: '09:30',
      birthTimeUnknown: false,
      city: 'Yangon',
      country: 'Myanmar',
      latitude: 16.8661,
      longitude: 96.1951,
      utcOffsetHours: 6.5,
    },
    vision: {
      visionStatement: '',
      missionStatement: '',
      coreValues: ['Clarity', 'Consistency', 'Wellbeing'],
      dailyIntention: 'Move with quiet focus on what matters most today.',
      visionBoard: [
        {
          id: uid('vb'),
          title: 'Calm Daily Rhythm',
          caption: 'Protect unhurried morning space for clarity and steady craft.',
          category: 'Health & Wellbeing',
          imageUrl: VISION_SERENITY_IMAGE,
        },
        {
          id: uid('vb'),
          title: 'Deep Creative Work',
          caption: 'Build enduring work with thoughtful structure and patience.',
          category: 'Career',
          imageUrl: VISION_MASTERY_IMAGE,
        },
      ],
    },
    goals: [],
    projects: [],
    tasks: [],
    mindMap: {
      nodes: [
        {id: 'node_vision', type: 'vision', label: 'My Life Vision', subtitle: 'North Star', x: 340, y: 40},
      ],
      edges: [],
    },
    habits: [
      {
        id: uid('hab'),
        name: 'Morning Meditation (10 min)',
        category: 'Mindfulness',
        targetDaysPerWeek: 6,
        reminderTime: '07:30',
        createdAt: new Date().toISOString(),
      },
      {
        id: uid('hab'),
        name: 'Evening Reflection Journal',
        category: 'Reflection',
        targetDaysPerWeek: 5,
        reminderTime: '21:00',
        createdAt: new Date().toISOString(),
      },
    ],
    habitLogs: [],
    journalEntries: [],
    aiConversations: [],
  };
}

export function createDemoWorkspace(userId: string): UserWorkspace {
  const goal1Id = 'goal_2027_business';
  const goal2Id = 'goal_2027_product';
  const goal3Id = 'goal_2027_health';
  const goal4Id = 'goal_2027_finance';
  const proj1Id = 'proj_running_1';
  const proj2Id = 'proj_running_2';
  const proj3Id = 'proj_running_3';
  const proj4Id = 'proj_running_4';
  const proj5Id = 'proj_running_5';
  const proj6Id = 'proj_running_6';
  const hab1Id = 'hab_demo_meditation';
  const hab2Id = 'hab_demo_reading';
  const hab3Id = 'hab_demo_movement';
  const hab4Id = 'hab_demo_journal';

  const recentHabitLogs: HabitLog[] = [];
  for (let i = 1; i <= 10; i++) {
    const dayStr = addDaysISO(-i);
    if (i !== 4) recentHabitLogs.push({habitId: hab1Id, date: dayStr, completed: true});
    if (i % 2 === 1 || i <= 5) recentHabitLogs.push({habitId: hab2Id, date: dayStr, completed: true});
    if (i % 3 !== 0) recentHabitLogs.push({habitId: hab3Id, date: dayStr, completed: true});
    if (i <= 6) recentHabitLogs.push({habitId: hab4Id, date: dayStr, completed: true});
  }
  recentHabitLogs.push({habitId: hab1Id, date: addDaysISO(0), completed: true});

  const detectedTz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';

  return {
    userId,
    profile: {
      displayName: 'Elena Vance',
      photoUrl: '',
      language: 'English',
      timezone: detectedTz,
      plan: 'premium',
      interests: ['Business', 'Career', 'Finance', 'Health & Wellbeing'],
      onboardingCompleted: true,
      theme: 'light',
      dashboardWidgets: DEFAULT_DASHBOARD_WIDGETS.map((w) => ({...w})),
      privacy: {
        aiAccessVision: true,
        aiAccessGoals: true,
        aiAccessTasks: true,
        aiAccessHabits: true,
        aiAccessJournal: true,
        aiAccessAstrology: true,
        showAstrologyOnDashboard: true,
      },
      notifications: {
        dailyReminder: true,
        dailyReminderTime: '08:00',
        habitReminders: true,
        moonPhaseAlerts: true,
        goalDeadlines: true,
      },
    },
    birthProfile: {
      enabled: true,
      birthDate: '1991-08-08',
      birthTime: '09:30',
      birthTimeUnknown: false,
      city: 'Yangon',
      country: 'Myanmar',
      latitude: 16.8661,
      longitude: 96.1951,
      utcOffsetHours: 6.5,
    },
    vision: {
      visionStatement:
        'Lead six focused projects into 2027 with calm systems, sustainable energy, and measurable weekly execution.',
      missionStatement:
        'Turn long-term 2027 goals into visible projects, clear milestones, and three decisive daily actions.',
      coreValues: ['Clarity', 'Execution', 'Craftsmanship', 'Autonomy', 'Vitality'],
      dailyIntention: 'Move my highest-leverage 2027 project forward before noon.',
      visionBoard: [
        {
          id: 'vb_demo_1',
          title: 'Stillness & Vitality',
          caption: 'Morning sun, quiet movement, and unhurried presence before the day begins.',
          category: 'Health & Wellbeing',
          imageUrl: VISION_SERENITY_IMAGE,
        },
        {
          id: 'vb_demo_2',
          title: '2027 Portfolio Mastery',
          caption: 'Steer six active initiatives cleanly from concept to shipped milestones.',
          category: 'Business',
          imageUrl: VISION_MASTERY_IMAGE,
        },
      ],
    },
    goals: [
      {
        id: goal1Id,
        title: 'Scale North Star Practice in 2027',
        description:
          'Deliver repeatable client outcomes across core IT & digital projects with clear quarterly retainers.',
        category: 'Business',
        horizon: 'Yearly',
        targetDate: '2027-09-30',
        priority: 'High',
        status: 'On Track',
        progress: 62,
        successCriteria: [
          {id: 'sc1', text: 'Deliver 3 flagship client launches cleanly', done: true},
          {id: 'sc2', text: 'Standardize onboarding & delivery playbook', done: true},
          {id: 'sc3', text: 'Secure 4 retained 2027 partner accounts', done: false},
        ],
        createdAt: addDaysISO(-42),
      },
      {
        id: goal2Id,
        title: 'Ship Two Flagship Products by Q3 2027',
        description:
          'Bring Life Compass and companion tools from beta into steady real-world user adoption.',
        category: 'Career',
        horizon: 'Yearly',
        targetDate: '2027-08-31',
        priority: 'High',
        status: 'In Progress',
        progress: 54,
        successCriteria: [
          {id: 'sc4', text: 'Complete Firebase cloud testing & v1 launch', done: true},
          {id: 'sc5', text: 'Reach 500 active weekly planners', done: false},
        ],
        createdAt: addDaysISO(-30),
      },
      {
        id: goal3Id,
        title: '2027 Sustainable Energy & Fitness Rhythm',
        description:
          'Protect physical stamina while running six concurrent projects through consistent training and sleep.',
        category: 'Health & Wellbeing',
        horizon: 'Yearly',
        targetDate: '2027-12-31',
        priority: 'High',
        status: 'On Track',
        progress: 58,
        successCriteria: [
          {id: 'sc6', text: 'Complete 4 weekly training sessions', done: true},
          {id: 'sc7', text: 'Average 7.5h sleep across every quarter', done: false},
        ],
        createdAt: addDaysISO(-25),
      },
      {
        id: goal4Id,
        title: 'Build 12-Month 2027 Financial Runway',
        description:
          'Separate project operating reserves from long-term savings with automated monthly allocations.',
        category: 'Finance',
        horizon: 'Yearly',
        targetDate: '2027-11-30',
        priority: 'Medium',
        status: 'On Track',
        progress: 74,
        successCriteria: [
          {id: 'sc8', text: 'Automate monthly reserve transfers', done: true},
          {id: 'sc9', text: 'Close Q2 revenue & margin review', done: false},
        ],
        createdAt: addDaysISO(-18),
      },
    ],
    projects: [
      {
        id: proj1Id,
        goalId: goal2Id,
        title: 'Project 01 · Life Compass App Launch',
        description: 'Finalize real Firebase testing, mind-map dashboard, and public release.',
        status: 'Active',
        targetDate: '2027-03-15',
        milestones: [
          {id: 'ms1', title: 'Connect Firebase Auth & Firestore sync', completed: true, dueDate: addDaysISO(-2)},
          {id: 'ms2', title: 'Complete beta user testing cohort', completed: false, dueDate: '2027-02-15'},
          {id: 'ms3', title: 'Public v1.0 launch announcement', completed: false, dueDate: '2027-03-15'},
        ],
        notes: 'Keep every workflow tied directly from 2027 goals to daily actions.',
        createdAt: addDaysISO(-24),
      },
      {
        id: proj2Id,
        goalId: goal1Id,
        title: 'Project 02 · Client Platform Delivery',
        description: 'Lead architecture, sprint delivery, and QA sign-off for enterprise client portal.',
        status: 'Active',
        targetDate: '2027-04-30',
        milestones: [
          {id: 'ms4', title: 'Sign off core API & data architecture', completed: true, dueDate: addDaysISO(-6)},
          {id: 'ms5', title: 'Deliver staging release for UAT', completed: false, dueDate: '2027-03-20'},
        ],
        notes: 'Weekly Friday milestone review with stakeholders.',
        createdAt: addDaysISO(-20),
      },
      {
        id: proj3Id,
        goalId: goal1Id,
        title: 'Project 03 · Brand & Web Presence',
        description: 'Refresh positioning, case studies, and service inquiry funnel for 2027 clients.',
        status: 'Active',
        targetDate: '2027-05-15',
        milestones: [
          {id: 'ms6', title: 'Publish updated service catalog', completed: true, dueDate: addDaysISO(-4)},
          {id: 'ms7', title: 'Write 3 client impact stories', completed: false, dueDate: '2027-04-10'},
        ],
        notes: 'Lead with real project outcomes and delivery speed.',
        createdAt: addDaysISO(-18),
      },
      {
        id: proj4Id,
        goalId: goal2Id,
        title: 'Project 04 · AI Workflow Automation Suite',
        description: 'Build internal automation templates to speed up reporting and client onboarding.',
        status: 'Active',
        targetDate: '2027-06-30',
        milestones: [
          {id: 'ms8', title: 'Map repetitive weekly ops workflows', completed: true, dueDate: addDaysISO(-3)},
          {id: 'ms9', title: 'Deploy automated weekly brief generator', completed: false, dueDate: '2027-05-01'},
        ],
        notes: 'Aim to recover 6 hours per week across active projects.',
        createdAt: addDaysISO(-14),
      },
      {
        id: proj5Id,
        goalId: goal4Id,
        title: 'Project 05 · 2027 Treasury & Cashflow System',
        description: 'Track project budgets, milestone invoicing, and automated reserve allocations.',
        status: 'Active',
        targetDate: '2027-07-31',
        milestones: [
          {id: 'ms10', title: 'Consolidate Q1–Q4 invoice schedule', completed: true, dueDate: addDaysISO(-5)},
          {id: 'ms11', title: 'Hit 6-month operating buffer milestone', completed: false, dueDate: '2027-06-15'},
        ],
        notes: 'Review cashflow every first Monday of the month.',
        createdAt: addDaysISO(-12),
      },
      {
        id: proj6Id,
        goalId: goal3Id,
        title: 'Project 06 · 2027 Vitality & Endurance Block',
        description: 'Structured morning strength, mobility, and aerobic stamina schedule.',
        status: 'Active',
        targetDate: '2027-10-15',
        milestones: [
          {id: 'ms12', title: 'Establish 4x/week morning training habit', completed: true, dueDate: addDaysISO(-8)},
          {id: 'ms13', title: 'Complete spring 10K endurance benchmark', completed: false, dueDate: '2027-05-25'},
        ],
        notes: 'Protect sleep so decision quality stays sharp across all 6 projects.',
        createdAt: addDaysISO(-10),
      },
    ],
    tasks: [
      {
        id: 'task_demo_1',
        title: 'Complete live Firebase sign-in & Firestore sync QA pass',
        description: 'Verify new account creation, reload sync, and workspace persistence.',
        goalId: goal2Id,
        projectId: proj1Id,
        dueDate: addDaysISO(0),
        priority: 'High',
        effortMinutes: 45,
        completed: false,
        isTopPriority: true,
        isOneStep: true,
        createdAt: addDaysISO(-2),
      },
      {
        id: 'task_demo_2',
        title: 'Review staging deliverables & UAT checklist with client team',
        goalId: goal1Id,
        projectId: proj2Id,
        dueDate: addDaysISO(1),
        priority: 'High',
        effortMinutes: 35,
        completed: false,
        isTopPriority: true,
        isOneStep: false,
        createdAt: addDaysISO(-1),
      },
      {
        id: 'task_demo_3',
        title: 'Outline case study #1 metrics for 2027 brand refresh',
        goalId: goal1Id,
        projectId: proj3Id,
        dueDate: addDaysISO(0),
        priority: 'Medium',
        effortMinutes: 30,
        completed: false,
        isTopPriority: true,
        isOneStep: false,
        createdAt: addDaysISO(-1),
      },
      {
        id: 'task_demo_4',
        title: 'Draft automation trigger spec for weekly client briefs',
        goalId: goal2Id,
        projectId: proj4Id,
        dueDate: addDaysISO(2),
        priority: 'Medium',
        effortMinutes: 25,
        completed: false,
        isTopPriority: false,
        isOneStep: false,
        createdAt: addDaysISO(-1),
      },
      {
        id: 'task_demo_5',
        title: 'Reconcile monthly project invoices & reserve transfer',
        goalId: goal4Id,
        projectId: proj5Id,
        dueDate: addDaysISO(3),
        priority: 'High',
        effortMinutes: 20,
        completed: false,
        isTopPriority: false,
        isOneStep: false,
        createdAt: addDaysISO(-1),
      },
      {
        id: 'task_demo_6',
        title: '40-minute morning zone-2 endurance run',
        goalId: goal3Id,
        projectId: proj6Id,
        dueDate: addDaysISO(0),
        priority: 'Medium',
        effortMinutes: 40,
        completed: true,
        isTopPriority: false,
        isOneStep: false,
        completedAt: addDaysISO(0),
        createdAt: addDaysISO(-2),
      },
    ],
    mindMap: {
      nodes: [
        {id: 'mm_vision', type: 'vision', label: 'Independent Creative Life', subtitle: 'North Star Vision', x: 320, y: 20},
        {id: 'mm_g1', type: 'goal', label: 'Design Advisory Studio', subtitle: 'Business · 64%', linkedId: goal1Id, x: 80, y: 170},
        {id: 'mm_g2', type: 'goal', label: 'Endurance & Sleep Rhythm', subtitle: 'Health · 52%', linkedId: goal2Id, x: 350, y: 170},
        {id: 'mm_g3', type: 'goal', label: '6-Month Runway Reserve', subtitle: 'Finance · 78%', linkedId: goal3Id, x: 610, y: 170},
        {id: 'mm_p1', type: 'project', label: 'Positioning & Website', subtitle: 'Project', linkedId: proj1Id, x: 40, y: 330},
        {id: 'mm_idea1', type: 'idea', label: 'Publish Quarterly Essay Series', subtitle: 'Convert to task anytime', x: 240, y: 330},
        {id: 'mm_p2', type: 'project', label: '12-Week Trail 10K Block', subtitle: 'Project', linkedId: proj2Id, x: 470, y: 330},
      ],
      edges: [
        {id: 'e1', source: 'mm_vision', target: 'mm_g1'},
        {id: 'e2', source: 'mm_vision', target: 'mm_g2'},
        {id: 'e3', source: 'mm_vision', target: 'mm_g3'},
        {id: 'e4', source: 'mm_g1', target: 'mm_p1'},
        {id: 'e5', source: 'mm_g1', target: 'mm_idea1'},
        {id: 'e6', source: 'mm_g2', target: 'mm_p2'},
      ],
    },
    habits: [
      {id: hab1Id, name: 'Morning Stillness (10 min)', category: 'Mindfulness', targetDaysPerWeek: 7, reminderTime: '07:15', createdAt: addDaysISO(-30)},
      {id: hab2Id, name: 'Read 20 Pages (Non-Fiction)', category: 'Learning', targetDaysPerWeek: 5, reminderTime: '21:15', createdAt: addDaysISO(-30)},
      {id: hab3Id, name: 'Outdoor Movement / Trail Walk', category: 'Movement', targetDaysPerWeek: 5, reminderTime: '17:30', createdAt: addDaysISO(-25)},
      {id: hab4Id, name: 'Evening Gratitude Check-In', category: 'Reflection', targetDaysPerWeek: 6, reminderTime: '21:45', createdAt: addDaysISO(-20)},
    ],
    habitLogs: recentHabitLogs,
    journalEntries: [
      {
        id: 'j_demo_1',
        date: addDaysISO(-1),
        type: 'Daily',
        title: 'Protecting the First 90 Minutes',
        content:
          'Keeping my phone in another room until 9:30 AM completely changed the texture of the day. Finishing the retainer guide early gave me calm energy for the afternoon run instead of playing catch-up.',
        gratitude: [
          'Crisp morning light over the desk',
          'Honest feedback from a trusted peer on my studio positioning',
          'A restorative 8-hour night of sleep',
        ],
        mood: 'Grounded',
        energy: 4,
        createdAt: new Date(Date.now() - 86400000).toISOString(),
        updatedAt: new Date(Date.now() - 86400000).toISOString(),
      },
      {
        id: 'j_demo_2',
        date: addDaysISO(-5),
        type: 'Weekly Review',
        title: 'Week in Review — Clarity Over Volume',
        content:
          'When I capped my daily list to three true priorities, completion rose from roughly half to nearly every commitment. Next week I want to simplify my proposal deck and keep Tuesday mornings completely meeting-free.',
        gratitude: [
          'Steady habit streak in morning stillness',
          'Long Sunday walk with no headphones',
          'Clear financial runway visibility',
        ],
        mood: 'Reflective',
        energy: 4,
        createdAt: new Date(Date.now() - 5 * 86400000).toISOString(),
        updatedAt: new Date(Date.now() - 5 * 86400000).toISOString(),
      },
    ],
    aiConversations: [
      {
        id: 'conv_demo_1',
        title: 'Clarifying Q1 Studio Focus',
        updatedAt: new Date(Date.now() - 3600 * 1000 * 18).toISOString(),
        messages: [
          {
            id: 'msg_1',
            role: 'user',
            content: 'I feel pulled between writing case studies and doing outreach for my studio. What is the calmest next step?',
            timestamp: new Date(Date.now() - 3600 * 1000 * 18).toISOString(),
          },
          {
            id: 'msg_2',
            role: 'assistant',
            content:
              'You only need one strong flagship case study before opening warm conversations.\n\n1. **Finish one clear narrative first** (45 minutes today): outline the client problem, the structural change you led, and the concrete result.\n2. **Keep outreach human and small**: once that single page is readable, send a brief personal note to three past collaborators asking how their quarter is shaping up.\n3. **Protect your pacing**: cap today at three priorities so studio work does not crowd out your trail run.',
            timestamp: new Date(Date.now() - 3600 * 1000 * 18 + 2000).toISOString(),
          },
        ],
      },
    ],
  };
}

export function calculateHabitStreak(habitId: string, logs: HabitLog[]): number {
  const completedDates = new Set(
    logs.filter((l) => l.habitId === habitId && l.completed).map((l) => l.date)
  );
  let streak = 0;
  const cursor = new Date();
  const todayStr = formatISODate(cursor);

  // If today is not yet logged, start checking from yesterday so active streaks don't drop prematurely
  if (!completedDates.has(todayStr)) {
    cursor.setDate(cursor.getDate() - 1);
  }

  while (completedDates.has(formatISODate(cursor))) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export function calculateHabitWeeklyRate(habits: Habit[], logs: HabitLog[]): number {
  if (habits.length === 0) return 0;
  const last7 = new Set<string>();
  for (let i = 0; i < 7; i++) {
    last7.add(addDaysISO(-i));
  }
  const totalTarget = habits.reduce((acc, h) => acc + h.targetDaysPerWeek, 0);
  if (totalTarget === 0) return 0;
  const completed = logs.filter((l) => l.completed && last7.has(l.date)).length;
  return Math.min(100, Math.round((completed / totalTarget) * 100));
}

export function exportWorkspaceToICS(ws: UserWorkspace): string {
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//LIFE COMPASS//Personal Planning//EN',
    'CALSCALE:GREGORIAN',
  ];

  const cleanDate = (iso: string) => iso.replace(/-/g, '');
  const escapeText = (t: string) => t.replace(/[,;\\]/g, '\\$&').replace(/\n/g, '\\n');

  ws.goals.forEach((g) => {
    if (!g.targetDate) return;
    lines.push(
      'BEGIN:VEVENT',
      `UID:goal-${g.id}@lifecompass`,
      `DTSTART;VALUE=DATE:${cleanDate(g.targetDate)}`,
      `SUMMARY:${escapeText(`[Goal] ${g.title}`)}`,
      `DESCRIPTION:${escapeText(g.description || g.category)}`,
      'END:VEVENT'
    );
  });

  ws.tasks.forEach((t) => {
    if (!t.dueDate || t.completed) return;
    lines.push(
      'BEGIN:VEVENT',
      `UID:task-${t.id}@lifecompass`,
      `DTSTART;VALUE=DATE:${cleanDate(t.dueDate)}`,
      `SUMMARY:${escapeText(`${t.isOneStep ? '[One Step] ' : ''}${t.title}`)}`,
      `DESCRIPTION:${escapeText(`Priority: ${t.priority} · Est. ${t.effortMinutes} min`)}`,
      'END:VEVENT'
    );
  });

  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}
