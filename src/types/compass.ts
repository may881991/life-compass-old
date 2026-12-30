export type NavSection =
  | 'home'
  | 'world'
  | 'astrology'
  | 'vision'
  | 'goals'
  | 'planner'
  | 'journal'
  | 'coach'
  | 'settings';

export type GoalCategory =
  | 'Career'
  | 'Business'
  | 'Finance'
  | 'Health & Wellbeing'
  | 'Relationships'
  | 'Education'
  | 'Personal Development'
  | 'Spiritual Growth';

export const GOAL_CATEGORIES: GoalCategory[] = [
  'Career',
  'Business',
  'Finance',
  'Health & Wellbeing',
  'Relationships',
  'Education',
  'Personal Development',
  'Spiritual Growth',
];

export type GoalHorizon = 'Yearly' | 'Quarterly' | 'Monthly' | 'Weekly';

export type PriorityLevel = 'High' | 'Medium' | 'Low';

export type GoalStatus = 'Not Started' | 'In Progress' | 'On Track' | 'At Risk' | 'Completed';

export type HabitCategory =
  | 'Mindfulness'
  | 'Movement'
  | 'Learning'
  | 'Reflection'
  | 'Sleep & Rest'
  | 'Focus';

export const HABIT_CATEGORIES: HabitCategory[] = [
  'Mindfulness',
  'Movement',
  'Learning',
  'Reflection',
  'Sleep & Rest',
  'Focus',
];

export type MoodType = 'Grounded' | 'Inspired' | 'Calm' | 'Stretched' | 'Reflective';

export type JournalEntryType =
  | 'Daily'
  | 'Gratitude'
  | 'Weekly Review'
  | 'Monthly Reflection';

export interface UserAccount {
  id: string; // RFC 4122 UUID/GUID matching workspace.userId
  authUid?: string; // Firebase Auth UID for cloud sessions
  email: string;
  passwordHash: string;
  emailVerified: boolean;
  createdAt: string;
}

export interface DashboardWidgetConfig {
  id:
    | 'oneStep'
    | 'topPriorities'
    | 'activeGoals'
    | 'habits'
    | 'deadlines'
    | 'astrology'
    | 'reflection';
  label: string;
  visible: boolean;
}

export interface PrivacySettings {
  aiAccessVision: boolean;
  aiAccessGoals: boolean;
  aiAccessTasks: boolean;
  aiAccessHabits: boolean;
  aiAccessJournal: boolean;
  aiAccessAstrology: boolean;
  showAstrologyOnDashboard: boolean;
}

export interface NotificationPrefs {
  dailyReminder: boolean;
  dailyReminderTime: string;
  habitReminders: boolean;
  moonPhaseAlerts: boolean;
  goalDeadlines: boolean;
}

export interface UserProfile {
  displayName: string;
  photoUrl: string;
  language: string;
  timezone: string;
  plan: 'free' | 'premium';
  interests: GoalCategory[];
  onboardingCompleted: boolean;
  theme: 'light' | 'dark';
  dashboardWidgets: DashboardWidgetConfig[];
  privacy: PrivacySettings;
  notifications: NotificationPrefs;
}

export interface BirthProfile {
  enabled: boolean;
  birthDate: string; // YYYY-MM-DD
  birthTime: string; // HH:mm
  birthTimeUnknown: boolean;
  city: string;
  country: string;
  latitude: number;
  longitude: number;
  utcOffsetHours: number;
}

export interface VisionBoardItem {
  id: string;
  title: string;
  caption: string;
  category: GoalCategory;
  imageUrl?: string;
}

export interface LifeVision {
  visionStatement: string;
  missionStatement: string;
  coreValues: string[];
  dailyIntention: string;
  visionBoard: VisionBoardItem[];
}

export interface SuccessCriterion {
  id: string;
  text: string;
  done: boolean;
}

export interface Goal {
  id: string;
  title: string;
  description: string;
  category: GoalCategory;
  horizon: GoalHorizon;
  targetDate: string;
  priority: PriorityLevel;
  status: GoalStatus;
  progress: number;
  successCriteria: SuccessCriterion[];
  createdAt: string;
}

export interface Milestone {
  id: string;
  title: string;
  completed: boolean;
  dueDate?: string;
}

export interface Project {
  id: string;
  goalId?: string;
  title: string;
  description: string;
  status: 'Active' | 'Paused' | 'Completed';
  targetDate?: string;
  milestones: Milestone[];
  notes: string;
  createdAt: string;
}

export interface Task {
  id: string;
  title: string;
  description?: string;
  goalId?: string;
  projectId?: string;
  dueDate?: string;
  priority: PriorityLevel;
  effortMinutes: number;
  completed: boolean;
  isTopPriority: boolean;
  isOneStep: boolean;
  dependsOnTaskId?: string;
  sourceNodeId?: string;
  completedAt?: string;
  createdAt: string;
}

export interface MindMapNodeRecord {
  id: string;
  type: 'vision' | 'goal' | 'project' | 'idea' | 'task';
  label: string;
  subtitle?: string;
  linkedId?: string;
  x: number;
  y: number;
}

export interface MindMapEdgeRecord {
  id: string;
  source: string;
  target: string;
}

export interface MindMapState {
  nodes: MindMapNodeRecord[];
  edges: MindMapEdgeRecord[];
}

export interface Habit {
  id: string;
  name: string;
  category: HabitCategory;
  targetDaysPerWeek: number;
  reminderTime?: string;
  createdAt: string;
}

export interface HabitLog {
  habitId: string;
  date: string; // YYYY-MM-DD
  completed: boolean;
}

export interface JournalEntry {
  id: string;
  date: string; // YYYY-MM-DD
  type: JournalEntryType;
  title: string;
  content: string;
  gratitude: string[];
  mood: MoodType;
  energy: 1 | 2 | 3 | 4 | 5;
  createdAt: string;
  updatedAt: string;
}

export interface CoachMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

export interface AIConversation {
  id: string;
  title: string;
  updatedAt: string;
  messages: CoachMessage[];
}

export interface CachedAstrologyInsight {
  dateKey: string;
  dailyTheme: string;
  dailyReflection: string;
  monthlyOverview: string;
  journalQuestion: string;
}

export interface UserWorkspace {
  userId: string; // RFC 4122 UUID/GUID
  authUid?: string; // Firebase Auth UID linking cloud ownership
  email?: string;
  createdAt?: string;
  profile: UserProfile;
  birthProfile: BirthProfile;
  vision: LifeVision;
  goals: Goal[];
  projects: Project[];
  tasks: Task[];
  mindMap: MindMapState;
  habits: Habit[];
  habitLogs: HabitLog[];
  journalEntries: JournalEntry[];
  aiConversations: AIConversation[];
  cachedAstrologyInsight?: CachedAstrologyInsight;
  worldMapPositions?: Record<string, {x: number; y: number}>;
}
