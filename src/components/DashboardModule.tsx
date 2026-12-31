import React, {useEffect, useMemo, useState} from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Circle,
  Compass,
  Droplets,
  Flame,
  Globe,
  Layers,
  Plus,
  Sparkles,
  Trees,
} from 'lucide-react';
import type {NavSection, UserWorkspace} from '../types/compass';
import {computeCurrentSky, computeNatalChart, formatISODate} from '../lib/astrology';
import {calculateHabitStreak, calculateHabitWeeklyRate, uid} from '../lib/storage';
import {LivingWorldPlayground} from './LivingWorldPlayground';
import {WorldMindMapCanvas} from './WorldMindMapCanvas';

interface DashboardModuleProps {
  workspace: UserWorkspace;
  onUpdateWorkspace: (updater: (prev: UserWorkspace) => UserWorkspace) => void;
  onNavigate: (section: NavSection) => void;
}

type HomeViewMode = 'world' | 'mindmap' | 'rhythm';

function getLast7DaysISO(now: Date): string[] {
  const days: string[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    days.push(formatISODate(d));
  }
  return days;
}

export const DashboardModule: React.FC<DashboardModuleProps> = ({
  workspace,
  onUpdateWorkspace,
  onNavigate,
}) => {
  const [viewMode, setViewMode] = useState<HomeViewMode>('world');
  const [now, setNow] = useState(() => new Date());
  const [editingIntention, setEditingIntention] = useState(false);
  const [intentionDraft, setIntentionDraft] = useState(workspace.vision.dailyIntention);
  const [quickTaskTitle, setQuickTaskTitle] = useState('');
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

  const sky = useMemo(() => computeCurrentSky(now), [todayISO]);
  const natal = useMemo(
    () => (workspace.birthProfile.enabled ? computeNatalChart(workspace.birthProfile) : null),
    [workspace.birthProfile]
  );

  const activeGoals = workspace.goals.filter((g) => g.status !== 'Completed');
  const topThreeTasks = workspace.tasks.filter((t) => t.isTopPriority).slice(0, 3);
  const oneStepTask =
    workspace.tasks.find((t) => t.isOneStep && !t.completed) ||
    workspace.tasks.find((t) => t.isOneStep) ||
    topThreeTasks.find((t) => !t.completed) ||
    null;

  const isHabitDoneToday = (habitId: string) =>
    workspace.habitLogs.some((l) => l.habitId === habitId && l.date === todayISO && l.completed);

  const toggleHabitToday = (habitId: string) => {
    onUpdateWorkspace((prev) => {
      const exists = prev.habitLogs.some((l) => l.habitId === habitId && l.date === todayISO);
      const nextLogs = exists
        ? prev.habitLogs.map((l) =>
            l.habitId === habitId && l.date === todayISO ? {...l, completed: !l.completed} : l
          )
        : [...prev.habitLogs, {habitId, date: todayISO, completed: true}];
      return {...prev, habitLogs: nextLogs};
    });
  };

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

  const saveIntention = () => {
    onUpdateWorkspace((prev) => ({
      ...prev,
      vision: {...prev.vision, dailyIntention: intentionDraft.trim()},
    }));
    setEditingIntention(false);
  };

  const addQuickTask = (e: React.FormEvent) => {
    e.preventDefault();
    const title = quickTaskTitle.trim();
    if (!title) return;
    onUpdateWorkspace((prev) => ({
      ...prev,
      tasks: [
        {
          id: uid('task'),
          title,
          dueDate: todayISO,
          priority: 'Medium',
          effortMinutes: 25,
          completed: false,
          isTopPriority: topThreeTasks.length < 3,
          isOneStep: !oneStepTask,
          createdAt: new Date().toISOString(),
        },
        ...prev.tasks,
      ],
    }));
    setQuickTaskTitle('');
  };

  const saveQuickReflection = (e: React.FormEvent) => {
    e.preventDefault();
    const text = quickReflection.trim();
    if (!text) return;
    const nowIso = new Date().toISOString();
    onUpdateWorkspace((prev) => ({
      ...prev,
      journalEntries: [
        {
          id: uid('jrn'),
          date: todayISO,
          type: 'Daily',
          title: `Daily Reflection · ${todayISO}`,
          content: text,
          gratitude: [],
          mood: 'Grounded',
          energy: 4,
          createdAt: nowIso,
          updatedAt: nowIso,
        },
        ...prev.journalEntries,
      ],
    }));
    setQuickReflection('');
    setReflectionSaved(true);
    window.setTimeout(() => setReflectionSaved(false), 2600);
  };

  return (
    <div className="space-y-6">
      {/* Compact Living World Header & Mode Switcher */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400">
            {dateFormatted} · Road to 2027
          </p>
          <h1 className="mt-1 font-sans text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            {greeting}, {workspace.profile.displayName.split(' ')[0]}.
          </h1>
          <div className="mt-1.5 flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
            {editingIntention ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  saveIntention();
                }}
                className="flex items-center gap-2 w-full max-w-lg"
              >
                <input
                  type="text"
                  value={intentionDraft}
                  onChange={(e) => setIntentionDraft(e.target.value)}
                  placeholder="Set today's intention..."
                  className="flex-1 px-2.5 py-1 text-xs rounded-lg bg-white dark:bg-[#0B1328] border border-slate-300 dark:border-white/15 focus:outline-none focus:border-sky-500"
                  autoFocus
                />
                <button
                  type="submit"
                  className="px-2.5 py-1 rounded-lg bg-slate-900 text-white dark:bg-[#F5B971] dark:text-[#040814] text-xs font-semibold cursor-pointer"
                >
                  Save
                </button>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => setEditingIntention(true)}
                className="text-left hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer truncate max-w-2xl"
                title="Click to edit today's intention"
              >
                <span className="italic">
                  “{workspace.vision.dailyIntention || 'Tap to set today’s quiet intention...'}”
                </span>
              </button>
            )}
          </div>
        </div>

        {/* Clean Segmented Switcher: Living World (Default) | Mind Map | Daily Rhythm */}
        <div className="inline-flex items-center p-1 rounded-xl bg-slate-200/75 dark:bg-[#081229] border border-slate-300/60 dark:border-white/10 shrink-0 self-start md:self-auto">
          <button
            type="button"
            onClick={() => setViewMode('world')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              viewMode === 'world'
                ? 'bg-[#081229] text-white dark:bg-[#F5B971] dark:text-[#040814] shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Trees className="w-3.5 h-3.5" />
            <span>My Living World</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('mindmap')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              viewMode === 'mindmap'
                ? 'bg-[#081229] text-white dark:bg-[#F5B971] dark:text-[#040814] shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Mind Map</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('rhythm')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              viewMode === 'rhythm'
                ? 'bg-[#081229] text-white dark:bg-[#F5B971] dark:text-[#040814] shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Compass className="w-3.5 h-3.5" />
            <span>Daily Rhythm</span>
          </button>
        </div>
      </div>

      {/* MODE 1 (DEFAULT): THE INTERACTIVE LIVING 2027 WORLD PLAYGROUND */}
      {viewMode === 'world' && (
        <div className="space-y-5">
          <LivingWorldPlayground
            workspace={workspace}
            onUpdateWorkspace={onUpdateWorkspace}
            onNavigate={onNavigate}
          />

          {/* Compact Daily Discipline & One-Step Quick Strip below the playground */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Quick Seed Watering Strip */}
            <div className="lg:col-span-8 p-4 rounded-2xl bg-white dark:bg-[#081229] border border-slate-200/80 dark:border-white/10 compass-card">
              <div className="flex items-center justify-between gap-2 mb-3">
                <div className="flex items-center gap-2">
                  <Droplets className="w-4 h-4 text-emerald-500" />
                  <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                    Today’s Daily Discipline Seeds
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('planner')}
                  className="text-xs font-medium text-sky-600 dark:text-[#7DD3FC] hover:underline cursor-pointer"
                >
                  Open Planner
                </button>
              </div>

              {workspace.habits.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                  {workspace.habits.slice(0, 6).map((habit) => {
                    const done = isHabitDoneToday(habit.id);
                    const streak = calculateHabitStreak(habit.id, workspace.habitLogs);
                    return (
                      <button
                        key={habit.id}
                        type="button"
                        onClick={() => toggleHabitToday(habit.id)}
                        className={`p-3 rounded-xl border text-left transition-all flex items-center justify-between gap-2 cursor-pointer ${
                          done
                            ? 'bg-emerald-50 dark:bg-emerald-500/14 border-emerald-300 dark:border-emerald-400/40'
                            : 'bg-slate-50/70 dark:bg-white/[0.03] border-slate-200 dark:border-white/10 hover:border-emerald-400/60'
                        }`}
                      >
                        <div className="min-w-0">
                          <p
                            className={`text-xs font-semibold truncate ${
                              done
                                ? 'text-emerald-900 dark:text-emerald-100'
                                : 'text-slate-800 dark:text-slate-100'
                            }`}
                          >
                            {habit.name}
                          </p>
                          <p className="mt-0.5 text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 flex items-center gap-1">
                            <Flame className="w-3 h-3 text-amber-500" />
                            <span>{streak}d streak</span>
                          </p>
                        </div>
                        <span
                          className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${
                            done
                              ? 'bg-emerald-500 text-white'
                              : 'border border-slate-300 dark:border-white/25 text-sky-500 dark:text-[#7DD3FC]'
                          }`}
                        >
                          {done ? <Check className="w-3.5 h-3.5" /> : <Droplets className="w-3.5 h-3.5" />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Use <strong className="text-slate-800 dark:text-white">Seed Habit</strong> inside
                  your world above to plant your first daily discipline (like a daily workout).
                </p>
              )}
            </div>

            {/* Today's One Step + Shared World Card */}
            <div className="lg:col-span-4 p-4 rounded-2xl bg-white dark:bg-[#081229] border border-slate-200/80 dark:border-white/10 compass-card flex flex-col justify-between gap-3">
              <div>
                <p className="text-[11px] font-mono uppercase tracking-wider text-amber-600 dark:text-[#F5B971]">
                  One Important Step
                </p>
                {oneStepTask ? (
                  <button
                    type="button"
                    onClick={() => toggleTask(oneStepTask.id)}
                    className="mt-2 w-full text-left flex items-start gap-2.5 group cursor-pointer"
                  >
                    {oneStepTask.completed ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                    ) : (
                      <Circle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5 group-hover:scale-110 transition-transform" />
                    )}
                    <span
                      className={`text-xs font-medium leading-relaxed ${
                        oneStepTask.completed
                          ? 'line-through text-slate-400'
                          : 'text-slate-800 dark:text-slate-100'
                      }`}
                    >
                      {oneStepTask.title}
                    </span>
                  </button>
                ) : (
                  <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                    All caught up for today!
                  </p>
                )}
              </div>

              <div className="pt-3 border-t border-slate-200/75 dark:border-white/10 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => onNavigate('world')}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-700 dark:text-[#7DD3FC] hover:underline cursor-pointer"
                >
                  <Globe className="w-3.5 h-3.5" />
                  <span>Visit Shared World</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('coach')}
                  className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                  <span>AI Coach</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODE 2: INTERACTIVE WORLD MIND MAP */}
      {viewMode === 'mindmap' && (
        <WorldMindMapCanvas
          workspace={workspace}
          onUpdateWorkspace={onUpdateWorkspace}
          onNavigate={onNavigate}
        />
      )}

      {/* MODE 3: CLEAN DAILY RHYTHM OVERVIEW */}
      {viewMode === 'rhythm' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Focus Actions */}
          <div className="lg:col-span-7 space-y-5">
            <div className="p-6 rounded-2xl bg-white dark:bg-[#081229] border border-slate-200/80 dark:border-white/10 compass-card">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Today’s Focus Actions
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigate('planner')}
                  className="inline-flex items-center gap-1 text-xs font-medium text-sky-600 dark:text-[#7DD3FC] hover:underline cursor-pointer"
                >
                  <span>Full Planner</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="space-y-2">
                {workspace.tasks.slice(0, 6).map((task) => (
                  <button
                    key={task.id}
                    type="button"
                    onClick={() => toggleTask(task.id)}
                    className="w-full text-left p-3 rounded-xl border border-slate-200/75 dark:border-white/10 hover:bg-slate-50 dark:hover:bg-white/[0.04] flex items-center justify-between gap-3 cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      {task.completed ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                      ) : (
                        <Circle className="w-4 h-4 text-slate-400 shrink-0" />
                      )}
                      <span
                        className={`text-sm truncate ${
                          task.completed
                            ? 'line-through text-slate-400'
                            : 'text-slate-800 dark:text-slate-100'
                        }`}
                      >
                        {task.title}
                      </span>
                    </span>
                    <span className="font-mono text-[11px] text-slate-400 shrink-0 tabular-nums">
                      {task.effortMinutes}m
                    </span>
                  </button>
                ))}
              </div>

              <form onSubmit={addQuickTask} className="mt-4 flex gap-2">
                <input
                  type="text"
                  value={quickTaskTitle}
                  onChange={(e) => setQuickTaskTitle(e.target.value)}
                  placeholder="Add a clear next action for today..."
                  className="flex-1 px-3.5 py-2.5 text-sm rounded-xl bg-slate-50 dark:bg-[#040814] border border-slate-200 dark:border-white/12 focus:outline-none focus:border-sky-500"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-900 text-white dark:bg-[#F5B971] dark:text-[#040814] text-xs font-semibold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add</span>
                </button>
              </form>
            </div>

            {/* 7-Day Habit Consistency */}
            <div className="p-6 rounded-2xl bg-white dark:bg-[#081229] border border-slate-200/80 dark:border-white/10 compass-card">
              <h2 className="text-base font-bold text-slate-900 dark:text-white mb-4">
                7-Day Discipline Rituals
              </h2>
              <div className="space-y-3">
                {workspace.habits.map((habit) => {
                  const rate = calculateHabitWeeklyRate([habit], workspace.habitLogs);
                  return (
                    <div
                      key={habit.id}
                      className="flex items-center justify-between gap-3 py-2 border-b border-slate-100 dark:border-white/8 last:border-b-0"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-800 dark:text-slate-100 truncate">
                          {habit.name}
                        </p>
                        <p className="text-[11px] font-mono text-slate-500 tabular-nums">
                          {rate}% weekly consistency
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {last7Days.map((iso) => {
                          const done = workspace.habitLogs.some(
                            (l) => l.habitId === habit.id && l.date === iso && l.completed
                          );
                          const isToday = iso === todayISO;
                          return (
                            <button
                              key={iso}
                              type="button"
                              disabled={!isToday}
                              onClick={() => isToday && toggleHabitToday(habit.id)}
                              className={`w-6 h-6 rounded-md text-[10px] font-mono flex items-center justify-center ${
                                done
                                  ? 'bg-emerald-500 text-white'
                                  : 'bg-slate-100 dark:bg-white/8 text-slate-400'
                              } ${isToday ? 'ring-1 ring-sky-400 cursor-pointer' : 'cursor-default'}`}
                            >
                              {done ? '✓' : '·'}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right Column: Goals, Sky & Quick Journal */}
          <div className="lg:col-span-5 space-y-5">
            <div className="p-6 rounded-2xl bg-white dark:bg-[#081229] border border-slate-200/80 dark:border-white/10 compass-card">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  2027 Goals ({activeGoals.length})
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigate('goals')}
                  className="text-xs font-medium text-sky-600 dark:text-[#7DD3FC] hover:underline cursor-pointer"
                >
                  Manage
                </button>
              </div>
              <div className="space-y-3">
                {activeGoals.slice(0, 4).map((g) => (
                  <div key={g.id} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                        {g.title}
                      </span>
                      <span className="font-mono text-slate-500 tabular-nums">{g.progress}%</span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-white/10 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-sky-400"
                        style={{width: `${Math.max(g.progress, 4)}%`}}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {workspace.profile.privacy.showAstrologyOnDashboard && (
              <div className="p-6 rounded-2xl bg-white dark:bg-[#081229] border border-slate-200/80 dark:border-white/10 compass-card">
                <p className="text-[11px] font-mono uppercase tracking-wider text-sky-600 dark:text-[#7DD3FC]">
                  Celestial Rhythm
                </p>
                <p className="mt-1.5 text-sm font-bold text-slate-900 dark:text-white">
                  {sky.moonPhaseName} · Moon in {sky.moonSign.name} {sky.moonSign.symbol}
                </p>
                {natal && (
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    {natal.sun.sign.symbol} {natal.sun.sign.name} Sun · {natal.moon.sign.symbol}{' '}
                    {natal.moon.sign.name} Moon
                  </p>
                )}
              </div>
            )}

            <form
              onSubmit={saveQuickReflection}
              className="p-6 rounded-2xl bg-white dark:bg-[#081229] border border-slate-200/80 dark:border-white/10 compass-card space-y-3"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  Quick Evening Reflection
                </h2>
                {reflectionSaved && (
                  <span className="text-xs font-medium text-emerald-500">Saved to Journal</span>
                )}
              </div>
              <textarea
                rows={3}
                value={quickReflection}
                onChange={(e) => setQuickReflection(e.target.value)}
                placeholder="What small discipline are you proud of today?"
                className="w-full px-3.5 py-2.5 text-xs rounded-xl bg-slate-50 dark:bg-[#040814] border border-slate-200 dark:border-white/12 focus:outline-none focus:border-sky-500 leading-relaxed"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-slate-900 text-white dark:bg-[#F5B971] dark:text-[#040814] text-xs font-semibold cursor-pointer"
              >
                Save Reflection
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
