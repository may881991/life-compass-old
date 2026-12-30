import React, {useEffect, useMemo, useState} from 'react';
import {
  ArrowUpRight,
  Check,
  CheckCircle2,
  Circle,
  Flame,
  Plus,
  Sparkles,
} from 'lucide-react';
import type {NavSection, UserWorkspace} from '../types/compass';
import {computeCurrentSky, computeNatalChart, formatISODate} from '../lib/astrology';
import {calculateHabitStreak, calculateHabitWeeklyRate, uid} from '../lib/storage';
import {WorldMindMapCanvas} from './WorldMindMapCanvas';

interface DashboardModuleProps {
  workspace: UserWorkspace;
  onUpdateWorkspace: (updater: (prev: UserWorkspace) => UserWorkspace) => void;
  onNavigate: (section: NavSection) => void;
}

const SLOT_COLORS = ['#2563EB', '#059669', '#D97706', '#E11D48', '#7C3AED', '#0891B2'];

const ProgressRing: React.FC<{
  value: number;
  color: string;
  size?: number;
}> = ({value, color, size = 38}) => {
  const strokeWidth = 3.5;
  const r = (size - strokeWidth) / 2;
  const c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(100, value));
  const offset = c - (pct / 100) * c;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="shrink-0 -rotate-90">
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke="currentColor"
        strokeOpacity="0.12"
        strokeWidth={strokeWidth}
      />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeDasharray={c}
        strokeDashoffset={offset}
        strokeLinecap="round"
      />
    </svg>
  );
};

const MiniMoonDisc: React.FC<{phaseAngle: number; size?: number}> = ({
  phaseAngle,
  size = 38,
}) => {
  const r = size / 2 - 2;
  const cx = size / 2;
  const cy = size / 2;
  const norm = ((phaseAngle % 360) + 360) % 360;
  const waxing = norm <= 180;
  const cos = Math.cos((norm * Math.PI) / 180);
  const rx = Math.abs(cos) * r;
  const litRight = waxing;
  const sweepInner = norm <= 90 || (norm > 180 && norm <= 270) ? 0 : 1;

  const path = litRight
    ? `M ${cx} ${cy - r} A ${r} ${r} 0 0 1 ${cx} ${cy + r} A ${rx} ${r} 0 0 ${sweepInner} ${cx} ${cy - r} Z`
    : `M ${cx} ${cy - r} A ${r} ${r} 0 0 0 ${cx} ${cy + r} A ${rx} ${r} 0 0 ${sweepInner ? 0 : 1} ${cx} ${cy - r} Z`;

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
      <circle cx={cx} cy={cy} r={r} fill="#0F172A" stroke="#FBBF24" strokeOpacity="0.55" strokeWidth="1.2" />
      <path d={path} fill="#FDE68A" fillOpacity="0.95" />
    </svg>
  );
};

function getLast7DaysISO(now: Date): string[] {
  const days: string[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    days.push(formatISODate(d));
  }
  return days;
}

export const DashboardModule: React.FC<DashboardModuleProps> = ({
  workspace,
  onUpdateWorkspace,
  onNavigate,
}) => {
  const [now, setNow] = useState(() => new Date());
  const [editingIntention, setEditingIntention] = useState(false);
  const [intentionDraft, setIntentionDraft] = useState(workspace.vision.dailyIntention);
  const [quickTaskTitle, setQuickTaskTitle] = useState('');
  const [quickTaskProjectId, setQuickTaskProjectId] = useState('');
  const [quickReflection, setQuickReflection] = useState('');
  const [reflectionSaved, setReflectionSaved] = useState(false);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    setIntentionDraft(workspace.vision.dailyIntention);
  }, [workspace.vision.dailyIntention]);

  const todayISO = formatISODate(now);
  const last7Days = useMemo(() => getLast7DaysISO(now), [todayISO]);
  const hour = now.getHours();
  const greeting =
    hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  const dateFormatted = now.toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
  const timeFormatted = now.toLocaleTimeString(undefined, {
    hour: '2-digit',
    minute: '2-digit',
  });

  const sky = useMemo(() => computeCurrentSky(now), [todayISO]);
  const natal = useMemo(
    () => (workspace.birthProfile.enabled ? computeNatalChart(workspace.birthProfile) : null),
    [workspace.birthProfile]
  );

  const runningProjects = workspace.projects.filter((p) => p.status === 'Active');
  const activeGoals = workspace.goals.filter((g) => g.status !== 'Completed');
  const avgGoalProgress =
    activeGoals.length > 0
      ? Math.round(activeGoals.reduce((sum, g) => sum + g.progress, 0) / activeGoals.length)
      : 0;
  const topThreeTasks = workspace.tasks.filter((t) => t.isTopPriority).slice(0, 3);
  const oneStepTask =
    workspace.tasks.find((t) => t.isOneStep && !t.completed) ||
    workspace.tasks.find((t) => t.isOneStep) ||
    topThreeTasks.find((t) => !t.completed) ||
    null;

  const completedActionsCount = workspace.tasks.filter((t) => t.completed).length;
  const totalActionsCount = workspace.tasks.length;
  const actionCompletionPct =
    totalActionsCount > 0 ? Math.round((completedActionsCount / totalActionsCount) * 100) : 0;
  const weeklyHabitRate = calculateHabitWeeklyRate(workspace.habits, workspace.habitLogs);

  const toggleTask = (taskId: string) => {
    onUpdateWorkspace((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) =>
        t.id === taskId
          ? {
              ...t,
              completed: !t.completed,
              completedAt: !t.completed ? new Date().toISOString() : undefined,
            }
          : t
      ),
    }));
  };

  const toggleHabitToday = (habitId: string) => {
    onUpdateWorkspace((prev) => {
      const exists = prev.habitLogs.find((l) => l.habitId === habitId && l.date === todayISO);
      if (exists) {
        return {
          ...prev,
          habitLogs: prev.habitLogs.map((l) =>
            l.habitId === habitId && l.date === todayISO ? {...l, completed: !l.completed} : l
          ),
        };
      }
      return {
        ...prev,
        habitLogs: [...prev.habitLogs, {habitId, date: todayISO, completed: true}],
      };
    });
  };

  const handleSaveIntention = () => {
    onUpdateWorkspace((prev) => ({
      ...prev,
      vision: {...prev.vision, dailyIntention: intentionDraft.trim() || prev.vision.dailyIntention},
    }));
    setEditingIntention(false);
  };

  const handleQuickAddPriority = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickTaskTitle.trim() || topThreeTasks.length >= 3) return;
    const linkedProject = workspace.projects.find((p) => p.id === quickTaskProjectId);
    onUpdateWorkspace((prev) => ({
      ...prev,
      tasks: [
        {
          id: uid('task'),
          title: quickTaskTitle.trim(),
          projectId: linkedProject?.id || undefined,
          goalId: linkedProject?.goalId || undefined,
          dueDate: todayISO,
          priority: 'High',
          effortMinutes: 30,
          completed: false,
          isTopPriority: true,
          isOneStep: !prev.tasks.some((t) => t.isOneStep && !t.completed),
          createdAt: new Date().toISOString(),
        },
        ...prev.tasks,
      ],
    }));
    setQuickTaskTitle('');
    setQuickTaskProjectId('');
  };

  const handleQuickReflection = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickReflection.trim()) return;
    onUpdateWorkspace((prev) => ({
      ...prev,
      journalEntries: [
        {
          id: uid('jrn'),
          date: todayISO,
          type: 'Daily',
          title: `Daily Note — ${now.toLocaleDateString(undefined, {month: 'short', day: 'numeric'})}`,
          content: quickReflection.trim(),
          gratitude: [],
          mood: 'Grounded',
          energy: 4,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
        ...prev.journalEntries,
      ],
    }));
    setQuickReflection('');
    setReflectionSaved(true);
    setTimeout(() => setReflectionSaved(false), 3000);
  };

  const getContextLabelForTask = (task: (typeof workspace.tasks)[number]): string | null => {
    if (task.projectId) {
      const proj = workspace.projects.find((p) => p.id === task.projectId);
      if (proj) return proj.title;
    }
    if (task.goalId) {
      const goal = workspace.goals.find((g) => g.id === task.goalId);
      if (goal) return goal.title;
    }
    return null;
  };

  return (
    <div className="space-y-6">
      {/* Luminous Architectural Command Header & 4-Column Pulse Strip */}
      <section className="rounded-2xl bg-white dark:bg-[#121826] border border-slate-200/90 dark:border-white/10 overflow-hidden compass-card compass-hero-gradient">
        <div className="px-6 py-6 sm:px-7 sm:py-6 flex flex-col lg:flex-row lg:items-end justify-between gap-5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-xs text-[#2563EB] dark:text-[#60A5FA] tabular-nums">
              <span>{dateFormatted}</span>
              <span aria-hidden="true">·</span>
              <span>{timeFormatted}</span>
              {natal && workspace.profile.privacy.showAstrologyOnDashboard && (
                <>
                  <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                    /
                  </span>
                  <button
                    type="button"
                    onClick={() => onNavigate('astrology')}
                    className="text-amber-600 dark:text-amber-400 hover:underline cursor-pointer"
                  >
                    {natal.sun.sign.symbol} {natal.sun.sign.name} Sun · {natal.moon.sign.symbol}{' '}
                    {natal.moon.sign.name} Moon
                  </button>
                </>
              )}
            </div>

            <h1 className="mt-2 font-sans text-3xl sm:text-[2.35rem] font-extrabold tracking-tight leading-tight text-slate-950 dark:text-white">
              {greeting},{' '}
              <span className="bg-gradient-to-r from-[#1D4ED8] via-[#2563EB] to-[#0284C7] dark:from-[#FBBF24] dark:via-[#F59E0B] dark:to-[#60A5FA] bg-clip-text text-transparent">
                {workspace.profile.displayName}.
              </span>
            </h1>

            <div className="mt-2.5 max-w-2xl">
              {editingIntention ? (
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={intentionDraft}
                    onChange={(e) => setIntentionDraft(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleSaveIntention()}
                    className="flex-1 min-w-[240px] px-3 py-1.5 text-sm rounded-lg bg-white dark:bg-[#0B0F17] border border-slate-300 dark:border-white/20 focus:outline-none focus:border-[#2563EB]"
                    autoFocus
                  />
                  <button
                    type="button"
                    onClick={handleSaveIntention}
                    className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-[#2563EB] text-white cursor-pointer"
                  >
                    Save
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingIntention(false)}
                    className="px-2.5 py-1.5 text-xs text-slate-500 dark:text-slate-400 cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setEditingIntention(true)}
                  className="text-left group cursor-pointer"
                  title="Click to edit your daily intention"
                >
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400 mr-2">
                    Today’s Intention:
                  </span>
                  <span className="text-[16px] italic font-serif text-slate-800 dark:text-amber-200 group-hover:text-[#2563EB] dark:group-hover:text-amber-300 transition-colors">
                    “{workspace.vision.dailyIntention}”
                  </span>
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('goals')}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl border border-slate-200 dark:border-white/14 bg-white dark:bg-white/[0.04] text-slate-800 dark:text-slate-100 hover:border-[#2563EB] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Projects &amp; Goals
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('coach')}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-xl bg-gradient-to-r from-[#0F172A] to-[#1E3A8A] text-white dark:from-[#2563EB] dark:to-[#0284C7] hover:opacity-95 transition-opacity whitespace-nowrap shrink-0 shadow-sm cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              Ask AI Coach
            </button>
          </div>
        </div>

        {/* 4-Column Flat Hairline-Divided Pulse Bar */}
        <div className="grid grid-cols-2 lg:grid-cols-4 border-t border-slate-200/80 dark:border-white/10 divide-y lg:divide-y-0 divide-x divide-slate-200/80 dark:divide-white/10 bg-slate-50/55 dark:bg-white/[0.02]">
          {/* Metric 1: Running Projects (6-slot visual meter) */}
          <div className="px-6 py-4 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Running Projects
              </p>
              <p className="mt-1 font-mono text-xl font-bold text-slate-950 dark:text-white tabular-nums">
                {runningProjects.length}
                <span className="text-xs font-medium text-slate-400"> / 6 slots</span>
              </p>
              <div className="mt-2 flex items-center gap-1">
                {SLOT_COLORS.map((color, idx) => (
                  <span
                    key={color}
                    className="h-1.5 w-4 rounded-full transition-opacity"
                    style={{
                      backgroundColor: idx < runningProjects.length ? color : 'rgba(148,163,184,0.28)',
                    }}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* Metric 2: 2027 Goals */}
          <div className="px-6 py-4 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                2027 Goals
              </p>
              <p className="mt-1 font-mono text-xl font-bold text-slate-950 dark:text-white tabular-nums">
                {activeGoals.length}
                <span className="text-xs font-medium text-amber-600 dark:text-amber-400 ml-1.5">
                  {avgGoalProgress}% avg
                </span>
              </p>
            </div>
            <ProgressRing value={avgGoalProgress} color="#F59E0B" />
          </div>

          {/* Metric 3: Actions Completed */}
          <div className="px-6 py-4 flex items-center justify-between gap-3">
            <div className="flex-1 min-w-0">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Actions Completed
              </p>
              <p className="mt-1 font-mono text-xl font-bold text-slate-950 dark:text-white tabular-nums">
                {completedActionsCount}
                <span className="text-xs font-medium text-slate-400">/{totalActionsCount}</span>
              </p>
              <div className="mt-2 h-1.5 w-full max-w-[130px] rounded-full bg-slate-200/80 dark:bg-white/10 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#2563EB] to-[#06B6D4] transition-all duration-300"
                  style={{width: `${Math.max(actionCompletionPct, 4)}%`}}
                />
              </div>
            </div>
          </div>

          {/* Metric 4: 7-Day Rituals */}
          <div className="px-6 py-4 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                7-Day Rituals
              </p>
              <p className="mt-1 font-mono text-xl font-bold text-slate-950 dark:text-white tabular-nums">
                {weeklyHabitRate}%
              </p>
            </div>
            <ProgressRing value={weeklyHabitRate} color="#10B981" />
          </div>
        </div>
      </section>

      {/* Dominant Focal Anchor: Living Real-World 2027 Mind Map */}
      <WorldMindMapCanvas
        workspace={workspace}
        onUpdateWorkspace={onUpdateWorkspace}
        onNavigate={onNavigate}
      />

      {/* Secondary Daily Execution Strip (3 Balanced Architectural Columns) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Column 1: One Important Step & Today's Top 3 Actions */}
        <section className="lg:col-span-5 rounded-2xl bg-white dark:bg-[#121826] border border-slate-200/90 dark:border-white/10 p-6 flex flex-col justify-between space-y-5 compass-card">
          <div>
            <div className="flex items-center justify-between gap-2 pb-3.5 border-b border-slate-200/80 dark:border-white/10">
              <div>
                <h2 className="font-sans text-lg font-bold tracking-tight text-slate-950 dark:text-white">
                  Today’s Focus Actions
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums mt-0.5">
                  {topThreeTasks.filter((t) => t.completed).length} of {topThreeTasks.length} completed
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('planner')}
                className="text-xs font-semibold text-[#2563EB] dark:text-[#60A5FA] hover:underline cursor-pointer"
              >
                Daily Planner
              </button>
            </div>

            {oneStepTask && (
              <div
                className="mt-4 p-4 rounded-xl bg-[#0F172A] text-white border border-[#3B82F6]/35 flex items-start justify-between gap-3"
                style={{
                  backgroundImage:
                    'radial-gradient(ellipse 85% 95% at 100% 0%, rgba(245, 158, 11, 0.22), transparent 60%), radial-gradient(ellipse 75% 80% at 0% 100%, rgba(37, 99, 235, 0.28), transparent 65%)',
                }}
              >
                <div className="flex items-start gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() => toggleTask(oneStepTask.id)}
                    className="mt-0.5 text-[#FBBF24] shrink-0 cursor-pointer"
                    aria-label="Toggle one important step"
                  >
                    {oneStepTask.completed ? (
                      <CheckCircle2 className="w-4.5 h-4.5 text-emerald-400" />
                    ) : (
                      <Circle className="w-4.5 h-4.5" />
                    )}
                  </button>
                  <div className="min-w-0">
                    <p className="text-[11px] font-mono font-medium text-[#FBBF24]">
                      One Important Step
                    </p>
                    <p
                      className={`mt-0.5 text-sm font-semibold leading-snug ${
                        oneStepTask.completed ? 'line-through opacity-55' : ''
                      }`}
                    >
                      {oneStepTask.title}
                    </p>
                  </div>
                </div>
              </div>
            )}

            <ul className="mt-3 divide-y divide-slate-100 dark:divide-white/10">
              {topThreeTasks
                .filter((t) => t.id !== oneStepTask?.id)
                .map((task) => {
                  const ctxLabel = getContextLabelForTask(task);
                  return (
                    <li key={task.id} className="py-3 flex items-start gap-2.5">
                      <button
                        type="button"
                        onClick={() => toggleTask(task.id)}
                        className="mt-0.5 text-[#2563EB] dark:text-[#60A5FA] cursor-pointer"
                        aria-label={`Toggle ${task.title}`}
                      >
                        {task.completed ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                        ) : (
                          <Circle className="w-4 h-4" />
                        )}
                      </button>
                      <div className="min-w-0 flex-1">
                        <p
                          className={`text-sm font-medium leading-snug ${
                            task.completed
                              ? 'line-through text-slate-400 dark:text-slate-500'
                              : 'text-slate-900 dark:text-slate-100'
                          }`}
                        >
                          {task.title}
                        </p>
                        <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                          {task.priority} · {task.effortMinutes}m
                          {ctxLabel ? ` · ${ctxLabel}` : ''}
                        </p>
                      </div>
                    </li>
                  );
                })}
            </ul>
          </div>

          {topThreeTasks.length < 3 && (
            <form
              onSubmit={handleQuickAddPriority}
              className="space-y-2 pt-3 border-t border-slate-200/80 dark:border-white/10"
            >
              <div className="flex gap-2">
                <input
                  type="text"
                  value={quickTaskTitle}
                  onChange={(e) => setQuickTaskTitle(e.target.value)}
                  placeholder="Add a concrete action for today..."
                  className="flex-1 px-3 py-1.5 text-sm rounded-lg bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-white/12 focus:outline-none focus:border-[#2563EB]"
                />
                <button
                  type="submit"
                  className="px-3.5 py-1.5 rounded-lg bg-[#2563EB] text-white hover:bg-[#1D4ED8] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add
                </button>
              </div>
              {runningProjects.length > 0 && (
                <select
                  value={quickTaskProjectId}
                  onChange={(e) => setQuickTaskProjectId(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs rounded-lg bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-white/12 text-slate-600 dark:text-slate-300"
                >
                  <option value="">Link to a running project (optional)</option>
                  {runningProjects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title}
                    </option>
                  ))}
                </select>
              )}
            </form>
          )}
        </section>

        {/* Column 2: Daily Rituals with 7-Day Rhythm Bars */}
        <section className="lg:col-span-4 rounded-2xl bg-white dark:bg-[#121826] border border-slate-200/90 dark:border-white/10 p-6 compass-card">
          <div className="flex items-center justify-between gap-2 pb-3.5 border-b border-slate-200/80 dark:border-white/10">
            <div>
              <h2 className="font-sans text-lg font-bold tracking-tight text-slate-950 dark:text-white">
                Daily Rituals
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums mt-0.5">
                7-day consistency: {weeklyHabitRate}%
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('planner')}
              className="text-xs font-semibold text-[#2563EB] dark:text-[#60A5FA] hover:underline cursor-pointer"
            >
              All Habits
            </button>
          </div>

          {workspace.habits.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
              Add calm daily habits in your Daily Planner to sustain energy across your six projects.
            </p>
          ) : (
            <ul className="mt-4 space-y-2.5">
              {workspace.habits.map((h) => {
                const done = workspace.habitLogs.some(
                  (l) => l.habitId === h.id && l.date === todayISO && l.completed
                );
                const streak = calculateHabitStreak(h.id, workspace.habitLogs);
                return (
                  <li key={h.id}>
                    <button
                      type="button"
                      onClick={() => toggleHabitToday(h.id)}
                      className={`w-full px-3.5 py-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                        done
                          ? 'bg-emerald-50/75 border-emerald-500/35 dark:bg-emerald-500/12 dark:border-emerald-400/35'
                          : 'bg-slate-50/75 dark:bg-white/[0.03] border-slate-200/80 dark:border-white/10 hover:border-blue-400/60'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2.5">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={`w-4.5 h-4.5 rounded-md flex items-center justify-center border shrink-0 transition-colors ${
                              done
                                ? 'bg-emerald-600 border-emerald-600 text-white'
                                : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-transparent'
                            }`}
                          >
                            {done && <Check className="w-3 h-3" />}
                          </span>
                          <span className="text-[13px] font-semibold text-slate-900 dark:text-slate-100 truncate">
                            {h.name}
                          </span>
                        </div>
                        <span className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums shrink-0">
                          {streak > 0 && <Flame className="w-3 h-3 text-amber-500" />}
                          {streak}d
                        </span>
                      </div>

                      {/* Real 7-day habit log rhythm ticks */}
                      <div className="mt-2 pl-7 flex items-center gap-1">
                        {last7Days.map((dayIso) => {
                          const hit = workspace.habitLogs.some(
                            (l) => l.habitId === h.id && l.date === dayIso && l.completed
                          );
                          return (
                            <span
                              key={dayIso}
                              className={`h-1 flex-1 rounded-full ${
                                hit
                                  ? 'bg-emerald-500 dark:bg-emerald-400'
                                  : 'bg-slate-200 dark:bg-white/10'
                              }`}
                            />
                          );
                        })}
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Column 3: Celestial Rhythm & Quick Reflection */}
        <section className="lg:col-span-3 space-y-5 flex flex-col justify-between">
          {workspace.profile.privacy.showAstrologyOnDashboard && (
            <div className="rounded-2xl bg-[#0F172A] text-white border border-blue-400/25 p-5 way-surface-glow compass-card">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/12">
                <div className="flex items-center gap-2.5">
                  <MiniMoonDisc phaseAngle={sky.moonPhaseAngle} size={36} />
                  <div>
                    <h2 className="font-sans text-sm font-bold tracking-tight">Celestial Rhythm</h2>
                    <p className="font-mono text-[11px] text-[#FBBF24] tabular-nums">
                      {sky.moonPhaseName} · {sky.moonIllumination}%
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('astrology')}
                  className="text-xs font-semibold text-blue-300 hover:underline cursor-pointer"
                >
                  Chart
                </button>
              </div>
              <p className="mt-3 text-xs text-slate-200/90 leading-relaxed italic font-serif">
                “{sky.moonSign.growthInvitation}.”
              </p>
            </div>
          )}

          <div className="rounded-2xl bg-white dark:bg-[#121826] border border-slate-200/90 dark:border-white/10 p-5 flex-1 compass-card">
            <div className="flex items-center justify-between gap-2 mb-3">
              <h2 className="font-sans text-sm font-bold tracking-tight text-slate-950 dark:text-white">
                Quick Reflection
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('journal')}
                className="text-xs font-semibold text-[#2563EB] dark:text-[#60A5FA] hover:underline cursor-pointer"
              >
                Journal
              </button>
            </div>
            <form onSubmit={handleQuickReflection} className="space-y-2.5">
              <textarea
                rows={3}
                value={quickReflection}
                onChange={(e) => setQuickReflection(e.target.value)}
                placeholder="Capture a quick note from today's project progress..."
                className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-white/12 focus:outline-none focus:border-[#2563EB]"
              />
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                  {reflectionSaved ? 'Saved to Journal.' : 'Private note'}
                </span>
                <button
                  type="submit"
                  className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-[#0F172A] text-white dark:bg-[#2563EB] hover:opacity-92 transition-opacity cursor-pointer"
                >
                  Save
                </button>
              </div>
            </form>
          </div>
        </section>
      </div>
    </div>
  );
};
