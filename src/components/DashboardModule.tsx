import React, {useEffect, useMemo, useState} from 'react';
import {
  ArrowUpRight,
  Check,
  CheckCircle2,
  Circle,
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

const MiniMoonDisc: React.FC<{phaseAngle: number; size?: number}> = ({
  phaseAngle,
  size = 34,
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
      <circle cx={cx} cy={cy} r={r} fill="#18231C" stroke="#D59E5E" strokeOpacity="0.45" strokeWidth="1" />
      <path d={path} fill="#E6B87A" fillOpacity="0.9" />
    </svg>
  );
};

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
  const topThreeTasks = workspace.tasks.filter((t) => t.isTopPriority).slice(0, 3);
  const oneStepTask =
    workspace.tasks.find((t) => t.isOneStep && !t.completed) ||
    workspace.tasks.find((t) => t.isOneStep) ||
    topThreeTasks.find((t) => !t.completed) ||
    null;

  const completedActionsCount = workspace.tasks.filter((t) => t.completed).length;
  const totalActionsCount = workspace.tasks.length;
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
    <div className="space-y-7">
      {/* Compact Editorial Greeting & 2027 Real-World Pulse Header */}
      <div className="pb-6 border-b border-[#1F241E]/12 dark:border-[#F2EDE4]/12 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
          <div>
            <p className="font-mono text-xs text-[#B87B3E] dark:text-[#D59E5E] tabular-nums">
              {dateFormatted} · {timeFormatted}
            </p>
            <h1 className="mt-1.5 font-sans text-3xl sm:text-[2.35rem] font-bold tracking-tight leading-tight text-[#1F241E] dark:text-[#F2EDE4]">
              {greeting},{' '}
              <span className="text-[#213026] dark:text-[#E6B87A]">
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
                    className="flex-1 min-w-[240px] px-3 py-1.5 text-sm rounded-lg bg-[#FCFBF8] dark:bg-[#1F1D19] border border-[#1F241E]/20 dark:border-[#F2EDE4]/20 focus:outline-none focus:border-[#B87B3E]"
                    autoFocus
                  />
                  <button
                    type="button"
                    onClick={handleSaveIntention}
                    className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#213026] text-[#F2EDE4] dark:bg-[#D59E5E] dark:text-[#18231C] cursor-pointer"
                  >
                    Save
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingIntention(false)}
                    className="px-2.5 py-1.5 text-xs text-[#1F241E]/65 dark:text-[#F2EDE4]/65 cursor-pointer"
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
                  <span className="text-xs font-medium text-[#1F241E]/52 dark:text-[#F2EDE4]/52 mr-2">
                    Today’s Intention:
                  </span>
                  <span className="text-base italic font-serif text-[#213026] dark:text-[#E6B87A] group-hover:underline">
                    “{workspace.vision.dailyIntention}”
                  </span>
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('goals')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-[#1F241E]/16 dark:border-[#F2EDE4]/16 bg-[#FCFBF8] dark:bg-[#1F1D19] hover:border-[#B87B3E] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Projects &amp; Goals
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('coach')}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-[#213026] text-[#F2EDE4] dark:bg-[#D59E5E] dark:text-[#18231C] hover:opacity-92 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Ask AI Coach
            </button>
          </div>
        </div>

        {/* Clean Unboxed Real-World Pulse Metrics */}
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#1F241E]/65 dark:text-[#F2EDE4]/65 font-mono tabular-nums">
          <span>
            Running Projects:{' '}
            <strong className="text-[#1F241E] dark:text-[#F2EDE4]">{runningProjects.length}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            2027 Goals:{' '}
            <strong className="text-[#1F241E] dark:text-[#F2EDE4]">{activeGoals.length}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Actions Completed:{' '}
            <strong className="text-[#1F241E] dark:text-[#F2EDE4]">
              {completedActionsCount}/{totalActionsCount}
            </strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            7-Day Rituals:{' '}
            <strong className="text-[#1F241E] dark:text-[#F2EDE4]">{weeklyHabitRate}%</strong>
          </span>
          {natal && workspace.profile.privacy.showAstrologyOnDashboard && (
            <>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => onNavigate('astrology')}
                className="text-[#B87B3E] dark:text-[#D59E5E] hover:underline cursor-pointer"
              >
                {natal.sun.sign.symbol} {natal.sun.sign.name} Sun · {natal.moon.sign.symbol}{' '}
                {natal.moon.sign.name} Moon
              </button>
            </>
          )}
        </div>
      </div>

      {/* Dominant Focal Anchor: Living Real-World 2027 Mind Map */}
      <WorldMindMapCanvas
        workspace={workspace}
        onUpdateWorkspace={onUpdateWorkspace}
        onNavigate={onNavigate}
      />

      {/* Secondary Daily Execution Strip (3 Balanced Columns) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Column 1: One Important Step & Today's Top 3 Actions */}
        <section className="lg:col-span-5 rounded-2xl bg-[#FCFBF8] dark:bg-[#1F1D19] border border-[#1F241E]/10 dark:border-[#F2EDE4]/10 p-6 flex flex-col justify-between space-y-5">
          <div>
            <div className="flex items-center justify-between gap-2 pb-3.5 border-b border-[#1F241E]/10 dark:border-[#F2EDE4]/10">
              <div>
                <h2 className="font-sans text-lg font-bold tracking-tight">Today’s Focus Actions</h2>
                <p className="text-xs text-[#1F241E]/55 dark:text-[#F2EDE4]/55 font-mono tabular-nums mt-0.5">
                  {topThreeTasks.filter((t) => t.completed).length} of {topThreeTasks.length} completed
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('planner')}
                className="text-xs font-medium text-[#B87B3E] dark:text-[#D59E5E] hover:underline cursor-pointer"
              >
                Daily Planner
              </button>
            </div>

            {oneStepTask && (
              <div className="mt-4 p-4 rounded-xl bg-[#213026] text-[#F2EDE4] border border-[#D59E5E]/25 flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5 min-w-0">
                  <button
                    type="button"
                    onClick={() => toggleTask(oneStepTask.id)}
                    className="mt-0.5 text-[#E6B87A] shrink-0 cursor-pointer"
                    aria-label="Toggle one important step"
                  >
                    {oneStepTask.completed ? (
                      <CheckCircle2 className="w-4 h-4 text-[#95AD95]" />
                    ) : (
                      <Circle className="w-4 h-4" />
                    )}
                  </button>
                  <div className="min-w-0">
                    <p className="text-[11px] font-mono text-[#E6B87A]">One Important Step</p>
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

            <ul className="mt-3 divide-y divide-[#1F241E]/8 dark:divide-[#F2EDE4]/8">
              {topThreeTasks
                .filter((t) => t.id !== oneStepTask?.id)
                .map((task) => {
                  const ctxLabel = getContextLabelForTask(task);
                  return (
                    <li key={task.id} className="py-2.5 flex items-start gap-2.5">
                      <button
                        type="button"
                        onClick={() => toggleTask(task.id)}
                        className="mt-0.5 text-[#213026] dark:text-[#D59E5E] cursor-pointer"
                        aria-label={`Toggle ${task.title}`}
                      >
                        {task.completed ? (
                          <CheckCircle2 className="w-4 h-4 text-[#6D826E] dark:text-[#95AD95]" />
                        ) : (
                          <Circle className="w-4 h-4" />
                        )}
                      </button>
                      <div className="min-w-0 flex-1">
                        <p
                          className={`text-sm font-medium leading-snug ${
                            task.completed
                              ? 'line-through text-[#1F241E]/45 dark:text-[#F2EDE4]/45'
                              : ''
                          }`}
                        >
                          {task.title}
                        </p>
                        <p className="text-[11px] font-mono text-[#1F241E]/55 dark:text-[#F2EDE4]/55 mt-0.5 truncate">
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
            <form onSubmit={handleQuickAddPriority} className="space-y-2 pt-2 border-t border-[#1F241E]/8 dark:border-[#F2EDE4]/8">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={quickTaskTitle}
                  onChange={(e) => setQuickTaskTitle(e.target.value)}
                  placeholder="Add a concrete action for today..."
                  className="flex-1 px-3 py-1.5 text-sm rounded-lg bg-[#F5F1E9] dark:bg-[#151412] border border-[#1F241E]/12 dark:border-[#F2EDE4]/12 focus:outline-none focus:border-[#B87B3E]"
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 rounded-lg bg-[#213026] text-[#F2EDE4] dark:bg-[#D59E5E] dark:text-[#18231C] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add
                </button>
              </div>
              {runningProjects.length > 0 && (
                <select
                  value={quickTaskProjectId}
                  onChange={(e) => setQuickTaskProjectId(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs rounded-lg bg-[#F5F1E9] dark:bg-[#151412] border border-[#1F241E]/12 dark:border-[#F2EDE4]/12 text-[#1F241E]/75 dark:text-[#F2EDE4]/75"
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

        {/* Column 2: Daily Rituals */}
        <section className="lg:col-span-4 rounded-2xl bg-[#FCFBF8] dark:bg-[#1F1D19] border border-[#1F241E]/10 dark:border-[#F2EDE4]/10 p-6">
          <div className="flex items-center justify-between gap-2 pb-3.5 border-b border-[#1F241E]/10 dark:border-[#F2EDE4]/10">
            <div>
              <h2 className="font-sans text-lg font-bold tracking-tight">Daily Rituals</h2>
              <p className="text-xs text-[#1F241E]/55 dark:text-[#F2EDE4]/55 font-mono tabular-nums mt-0.5">
                7-day consistency: {weeklyHabitRate}%
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('planner')}
              className="text-xs font-medium text-[#B87B3E] dark:text-[#D59E5E] hover:underline cursor-pointer"
            >
              All Habits
            </button>
          </div>

          {workspace.habits.length === 0 ? (
            <p className="mt-4 text-sm text-[#1F241E]/65 dark:text-[#F2EDE4]/65">
              Add calm daily habits in your Daily Planner to sustain energy across your six projects.
            </p>
          ) : (
            <ul className="mt-4 space-y-2">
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
                      className={`w-full px-3 py-2.5 rounded-xl border text-left flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                        done
                          ? 'bg-[#6D826E]/14 border-[#6D826E]/40 dark:bg-[#95AD95]/14 dark:border-[#95AD95]/35'
                          : 'bg-[#F5F1E9]/65 dark:bg-[#151412]/70 border-[#1F241E]/10 dark:border-[#F2EDE4]/10 hover:border-[#B87B3E]/55'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`w-4 h-4 rounded-sm flex items-center justify-center border shrink-0 transition-colors ${
                            done
                              ? 'bg-[#213026] border-[#213026] text-[#E6B87A] dark:bg-[#95AD95] dark:border-[#95AD95] dark:text-[#151412]'
                              : 'border-[#1F241E]/25 dark:border-[#F2EDE4]/25'
                          }`}
                        >
                          {done && <Check className="w-3 h-3" />}
                        </span>
                        <span className="text-xs font-medium truncate">{h.name}</span>
                      </div>
                      <span className="font-mono text-[11px] text-[#6D826E] dark:text-[#D59E5E] tabular-nums shrink-0">
                        {streak}d
                      </span>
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
            <div className="rounded-2xl bg-[#1C2820] text-[#F2EDE4] border border-[#D59E5E]/22 p-5 way-surface-glow">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#F2EDE4]/12">
                <div className="flex items-center gap-2.5">
                  <MiniMoonDisc phaseAngle={sky.moonPhaseAngle} size={32} />
                  <div>
                    <h2 className="font-sans text-sm font-bold tracking-tight">Celestial Rhythm</h2>
                    <p className="font-mono text-[11px] text-[#E6B87A] tabular-nums">
                      {sky.moonPhaseName} · {sky.moonIllumination}%
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('astrology')}
                  className="text-xs text-[#E6B87A] hover:underline cursor-pointer"
                >
                  Chart
                </button>
              </div>
              <p className="mt-3 text-xs text-[#F2EDE4]/78 leading-relaxed italic font-serif">
                “{sky.moonSign.growthInvitation}.”
              </p>
            </div>
          )}

          <div className="rounded-2xl bg-[#FCFBF8] dark:bg-[#1F1D19] border border-[#1F241E]/10 dark:border-[#F2EDE4]/10 p-5 flex-1">
            <div className="flex items-center justify-between gap-2 mb-3">
              <h2 className="font-sans text-sm font-bold tracking-tight">Quick Reflection</h2>
              <button
                type="button"
                onClick={() => onNavigate('journal')}
                className="text-xs font-medium text-[#B87B3E] dark:text-[#D59E5E] hover:underline cursor-pointer"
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
                className="w-full px-3 py-2 text-sm rounded-xl bg-[#F5F1E9] dark:bg-[#151412] border border-[#1F241E]/12 dark:border-[#F2EDE4]/12 focus:outline-none focus:border-[#B87B3E]"
              />
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] text-[#6D826E] dark:text-[#95AD95]">
                  {reflectionSaved ? 'Saved to Journal.' : 'Private note'}
                </span>
                <button
                  type="submit"
                  className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#213026] text-[#F2EDE4] dark:bg-[#D59E5E] dark:text-[#18231C] cursor-pointer"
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
