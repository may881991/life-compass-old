import React, {useEffect, useMemo, useState} from 'react';
import {
  Calendar as CalendarIcon,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Download,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  Star,
  Target,
  Trash2,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  HABIT_CATEGORIES,
  type HabitCategory,
  type PriorityLevel,
  type UserWorkspace,
} from '../types/compass';
import {computeCurrentSky, formatISODate} from '../lib/astrology';
import {
  calculateHabitStreak,
  calculateHabitWeeklyRate,
  exportWorkspaceToICS,
  uid,
} from '../lib/storage';

interface DailyPlannerModuleProps {
  workspace: UserWorkspace;
  onUpdateWorkspace: (updater: (prev: UserWorkspace) => UserWorkspace) => void;
}

type PlannerTab = 'today' | 'habits' | 'calendar';

export const DailyPlannerModule: React.FC<DailyPlannerModuleProps> = ({
  workspace,
  onUpdateWorkspace,
}) => {
  const [tab, setTab] = useState<PlannerTab>('today');
  const todayISO = formatISODate(new Date());

  // Task creation state
  const [taskTitle, setTaskTitle] = useState('');
  const [taskPriority, setTaskPriority] = useState<PriorityLevel>('Medium');
  const [taskEffort, setTaskEffort] = useState(30);
  const [taskDue, setTaskDue] = useState(todayISO);
  const [taskGoalId, setTaskGoalId] = useState('');
  const [taskProjectId, setTaskProjectId] = useState('');
  const [taskFilter, setTaskFilter] = useState<'all' | 'open' | 'done'>('open');
  const [priorityWarning, setPriorityWarning] = useState('');

  // Focus Timer for One-Step Focus
  const [focusMinutes, setFocusMinutes] = useState(25);
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [timerRunning, setTimerRunning] = useState(false);

  // AI Daily Plan recommendation
  const [aiEnergy, setAiEnergy] = useState(3);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');
  const [aiSuggestion, setAiSuggestion] = useState<{
    dailyIntention: string;
    oneImportantStep: string;
    recommendedPriorities: Array<{title: string; reason: string; effortMinutes: number}>;
    pacingNote: string;
  } | null>(null);

  // Habit creation state
  const [habitName, setHabitName] = useState('');
  const [habitCategory, setHabitCategory] = useState<HabitCategory>('Mindfulness');
  const [habitTargetDays, setHabitTargetDays] = useState(5);
  const [habitReminder, setHabitReminder] = useState('08:00');

  // Calendar state
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [selectedCalDate, setSelectedCalDate] = useState(todayISO);

  useEffect(() => {
    if (!timerRunning) return;
    const id = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [timerRunning]);

  const setTimerPreset = (mins: number) => {
    setTimerRunning(false);
    setFocusMinutes(mins);
    setSecondsLeft(mins * 60);
  };

  const formattedTimer = `${String(Math.floor(secondsLeft / 60)).padStart(2, '0')}:${String(
    secondsLeft % 60
  ).padStart(2, '0')}`;

  const topThreeTasks = workspace.tasks.filter((t) => t.isTopPriority);
  const oneStepTask =
    workspace.tasks.find((t) => t.isOneStep && !t.completed) ||
    workspace.tasks.find((t) => t.isOneStep) ||
    null;

  const filteredTasks = workspace.tasks.filter((t) => {
    if (taskFilter === 'open') return !t.completed;
    if (taskFilter === 'done') return t.completed;
    return true;
  });

  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim()) return;
    onUpdateWorkspace((prev) => ({
      ...prev,
      tasks: [
        {
          id: uid('task'),
          title: taskTitle.trim(),
          goalId: taskGoalId || undefined,
          projectId: taskProjectId || undefined,
          dueDate: taskDue || undefined,
          priority: taskPriority,
          effortMinutes: Math.max(5, Number(taskEffort) || 25),
          completed: false,
          isTopPriority: false,
          isOneStep: false,
          createdAt: new Date().toISOString(),
        },
        ...prev.tasks,
      ],
    }));
    setTaskTitle('');
    setTaskGoalId('');
  };

  const toggleTaskDone = (id: string) => {
    onUpdateWorkspace((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) =>
        t.id === id
          ? {
              ...t,
              completed: !t.completed,
              completedAt: !t.completed ? new Date().toISOString() : undefined,
            }
          : t
      ),
    }));
  };

  const toggleTopPriority = (id: string) => {
    setPriorityWarning('');
    const target = workspace.tasks.find((t) => t.id === id);
    if (!target) return;
    if (!target.isTopPriority && topThreeTasks.length >= 3) {
      setPriorityWarning(
        'LIFE COMPASS caps daily main priorities at 3 to prevent overwhelm. Unstar one priority before adding another.'
      );
      return;
    }
    onUpdateWorkspace((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) =>
        t.id === id ? {...t, isTopPriority: !t.isTopPriority} : t
      ),
    }));
  };

  const setAsOneStep = (id: string) => {
    onUpdateWorkspace((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => ({
        ...t,
        isOneStep: t.id === id,
      })),
    }));
  };

  const deleteTask = (id: string) => {
    onUpdateWorkspace((prev) => ({
      ...prev,
      tasks: prev.tasks.filter((t) => t.id !== id),
    }));
  };

  const requestAIDailyPlan = async () => {
    setAiLoading(true);
    setAiError('');
    try {
      const res = await fetch('/api/coach/daily-plan', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          energyLevel: aiEnergy,
          authorizedContext: {
            userName: workspace.profile.displayName,
            vision: workspace.profile.privacy.aiAccessVision ? workspace.vision : undefined,
            goals: workspace.profile.privacy.aiAccessGoals ? workspace.goals : undefined,
            tasks: workspace.profile.privacy.aiAccessTasks ? workspace.tasks : undefined,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not generate daily plan.');
      setAiSuggestion(data);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Unable to reach AI Coach.');
    } finally {
      setAiLoading(false);
    }
  };

  const applyAISuggestion = () => {
    if (!aiSuggestion) return;
    onUpdateWorkspace((prev) => {
      const resetExisting = prev.tasks.map((t) => ({
        ...t,
        isTopPriority: false,
        isOneStep: false,
      }));
      const created = (aiSuggestion.recommendedPriorities || []).slice(0, 3).map((rec, i) => ({
        id: uid('task'),
        title: rec.title,
        description: rec.reason,
        dueDate: todayISO,
        priority: (i === 0 ? 'High' : 'Medium') as PriorityLevel,
        effortMinutes: rec.effortMinutes || 30,
        completed: false,
        isTopPriority: true,
        isOneStep: i === 0,
        createdAt: new Date().toISOString(),
      }));
      return {
        ...prev,
        vision: {
          ...prev.vision,
          dailyIntention: aiSuggestion.dailyIntention || prev.vision.dailyIntention,
        },
        tasks: [...created, ...resetExisting],
      };
    });
    setAiSuggestion(null);
  };

  // Habits helpers
  const last7Days = useMemo(() => {
    const arr: Array<{iso: string; weekday: string; dayNum: number}> = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      arr.push({
        iso: formatISODate(d),
        weekday: d.toLocaleDateString(undefined, {weekday: 'short'}),
        dayNum: d.getDate(),
      });
    }
    return arr;
  }, [todayISO]);

  const habitChartData = useMemo(() => {
    const data: Array<{day: string; completed: number}> = [];
    for (let i = 13; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const iso = formatISODate(d);
      const count = workspace.habitLogs.filter((l) => l.date === iso && l.completed).length;
      data.push({
        day: d.toLocaleDateString(undefined, {month: 'numeric', day: 'numeric'}),
        completed: count,
      });
    }
    return data;
  }, [workspace.habitLogs, todayISO]);

  const toggleHabitDay = (habitId: string, dateIso: string) => {
    onUpdateWorkspace((prev) => {
      const existing = prev.habitLogs.find((l) => l.habitId === habitId && l.date === dateIso);
      if (existing) {
        return {
          ...prev,
          habitLogs: prev.habitLogs.map((l) =>
            l.habitId === habitId && l.date === dateIso ? {...l, completed: !l.completed} : l
          ),
        };
      }
      return {
        ...prev,
        habitLogs: [...prev.habitLogs, {habitId, date: dateIso, completed: true}],
      };
    });
  };

  const handleAddHabit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!habitName.trim()) return;
    onUpdateWorkspace((prev) => ({
      ...prev,
      habits: [
        ...prev.habits,
        {
          id: uid('hab'),
          name: habitName.trim(),
          category: habitCategory,
          targetDaysPerWeek: habitTargetDays,
          reminderTime: habitReminder,
          createdAt: new Date().toISOString(),
        },
      ],
    }));
    setHabitName('');
  };

  const deleteHabit = (id: string) => {
    onUpdateWorkspace((prev) => ({
      ...prev,
      habits: prev.habits.filter((h) => h.id !== id),
      habitLogs: prev.habitLogs.filter((l) => l.habitId !== id),
    }));
  };

  // Calendar helpers
  const sky = useMemo(() => computeCurrentSky(new Date()), [todayISO]);
  const moonByDate = useMemo(() => {
    const map: Record<string, string> = {};
    sky.upcomingMoonQuarters.forEach((m) => {
      map[m.dateStr] = `${m.name} (${m.sign.symbol})`;
    });
    return map;
  }, [sky]);

  const calendarDays = useMemo(() => {
    const year = calendarMonth.getFullYear();
    const month = calendarMonth.getMonth();
    const firstDayOfWeek = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: Array<{iso: string | null; dayNum?: number}> = [];
    for (let i = 0; i < firstDayOfWeek; i++) cells.push({iso: null});
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({iso: formatISODate(new Date(year, month, d)), dayNum: d});
    }
    return cells;
  }, [calendarMonth]);

  const eventsOnDate = (iso: string) => {
    const tasks = workspace.tasks.filter((t) => t.dueDate === iso);
    const goals = workspace.goals.filter((g) => g.targetDate === iso);
    const milestones = workspace.projects.flatMap((p) =>
      p.milestones.filter((m) => m.dueDate === iso).map((m) => ({...m, projectTitle: p.title}))
    );
    const moon = moonByDate[iso];
    return {tasks, goals, milestones, moon};
  };

  const handleDownloadICS = () => {
    const content = exportWorkspaceToICS(workspace);
    const blob = new Blob([content], {type: 'text/calendar;charset=utf-8'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `life-compass-${todayISO}.ics`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const completedTodayCount = workspace.tasks.filter(
    (t) => t.completed && t.dueDate === todayISO
  ).length;
  const totalTodayCount = workspace.tasks.filter(
    (t) => t.dueDate === todayISO || t.isTopPriority
  ).length;

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#1F241E]/10 dark:border-[#F2EDE4]/10">
        <div>
          <p className="text-xs font-medium tracking-widest text-[#B87B3E] dark:text-[#D59E5E]">
            Execution · Rituals · Schedule
          </p>
          <h1 className="mt-1 font-sans text-3xl sm:text-4xl font-bold tracking-tight">Daily Planner</h1>
          <p className="mt-1.5 text-sm text-[#1F241E]/65 dark:text-[#F2EDE4]/65">
            Focus on three main priorities, build consistent habits, and keep your calendar clear.
          </p>
        </div>

        <div className="inline-flex items-center p-1 rounded-xl bg-[#1F241E]/6 dark:bg-[#1F1D19] self-start md:self-auto">
          {(
            [
              ['today', 'Daily Focus'],
              ['habits', 'Habit Tracker'],
              ['calendar', 'Calendar'],
            ] as Array<[PlannerTab, string]>
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tab === key
                  ? 'bg-[#FCFBF8] dark:bg-[#213026] text-[#1F241E] dark:text-[#E6B87A] shadow-xs'
                  : 'text-[#1F241E]/70 dark:text-[#F2EDE4]/70 hover:text-[#1F241E] dark:hover:text-[#F2EDE4]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {tab === 'today' && (
        <div className="space-y-8">
          {/* One-Step Focus Session + AI Planner */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 rounded-2xl bg-[#213026] text-[#F2EDE4] border border-[#D59E5E]/25 p-6 sm:p-7 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between text-xs text-[#D59E5E]">
                  <span>One-Step Focus Session</span>
                  <span className="font-mono tabular-nums text-[#F2EDE4]/65">
                    Today progress: {completedTodayCount}/{Math.max(1, totalTodayCount)}
                  </span>
                </div>
                {oneStepTask ? (
                  <h2 className="mt-3 font-sans text-2xl sm:text-3xl font-bold tracking-tight">
                    {oneStepTask.title}
                  </h2>
                ) : (
                  <p className="mt-3 text-sm text-[#F2EDE4]/70">
                    Click the target icon beside any task below to anchor your One Important Step.
                  </p>
                )}
              </div>

              <div className="mt-6 pt-5 border-t border-[#F2EDE4]/10 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <span className="font-mono text-3xl font-medium text-[#D59E5E] tabular-nums">
                    {formattedTimer}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {[15, 25, 45].map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setTimerPreset(m)}
                        className={`px-2 py-1 text-[11px] font-mono rounded border cursor-pointer ${
                          focusMinutes === m
                            ? 'border-[#D59E5E] text-[#D59E5E]'
                            : 'border-[#F2EDE4]/15 text-[#F2EDE4]/60'
                        }`}
                      >
                        {m}m
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setTimerRunning((r) => !r)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#D59E5E] text-[#18231C] hover:bg-[#c89151] cursor-pointer"
                  >
                    {timerRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    {timerRunning ? 'Pause' : 'Start Focus'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setTimerPreset(focusMinutes)}
                    className="p-2 rounded-lg border border-[#F2EDE4]/15 text-[#F2EDE4]/75 hover:bg-[#F2EDE4]/10 cursor-pointer"
                    aria-label="Reset focus timer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {/* AI Daily Priority Recommender */}
            <div className="lg:col-span-5 rounded-2xl bg-[#FCFBF8] dark:bg-[#1F1D19] border border-[#1F241E]/10 dark:border-[#F2EDE4]/10 p-6 flex flex-col justify-between">
              <div>
                <h3 className="font-sans text-xl font-bold tracking-tight">AI Daily Focus Assistant</h3>
                <p className="mt-1 text-xs text-[#1F241E]/65 dark:text-[#F2EDE4]/65 leading-relaxed">
                  Share today’s energy level to get up to 3 realistic priorities matched to your goals.
                </p>

                <div className="mt-4">
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span>Current Energy</span>
                    <span className="font-mono tabular-nums">{aiEnergy}/5</span>
                  </div>
                  <div className="flex gap-2">
                    {[1, 2, 3, 4, 5].map((lvl) => (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => setAiEnergy(lvl)}
                        className={`flex-1 py-1.5 text-xs font-mono rounded-lg border cursor-pointer ${
                          aiEnergy === lvl
                            ? 'bg-[#213026] text-[#E6B87A] border-[#213026] dark:bg-[#D59E5E] dark:text-[#18231C]'
                            : 'border-[#1F241E]/15 dark:border-[#F2EDE4]/15'
                        }`}
                      >
                        {lvl}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {aiError && (
                <p className="mt-3 text-xs text-red-700 dark:text-red-300">{aiError}</p>
              )}

              <button
                type="button"
                onClick={requestAIDailyPlan}
                disabled={aiLoading}
                className="mt-5 w-full inline-flex items-center justify-center gap-2 py-2.5 text-xs font-semibold rounded-lg bg-[#213026] text-[#F2EDE4] dark:bg-[#D59E5E] dark:text-[#18231C] hover:opacity-90 disabled:opacity-60 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                {aiLoading ? 'Designing Today’s Plan...' : 'Recommend Top 3 Priorities'}
              </button>
            </div>
          </div>

          {aiSuggestion && (
            <div className="rounded-2xl bg-[#213026] text-[#F2EDE4] p-6 border border-[#D59E5E]/35 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs text-[#D59E5E]">Recommended Daily Plan</p>
                  <p className="font-serif italic text-xl mt-0.5">“{aiSuggestion.dailyIntention}”</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setAiSuggestion(null)}
                    className="px-3 py-1.5 text-xs text-[#F2EDE4]/70 hover:text-[#F2EDE4] cursor-pointer"
                  >
                    Dismiss
                  </button>
                  <button
                    type="button"
                    onClick={applyAISuggestion}
                    className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#D59E5E] text-[#18231C] cursor-pointer"
                  >
                    Apply to Today
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
                {aiSuggestion.recommendedPriorities.map((p, idx) => (
                  <div key={idx} className="p-4 rounded-xl bg-[#1F241E] border border-[#F2EDE4]/10">
                    <p className="text-xs font-mono text-[#D59E5E]">
                      Priority 0{idx + 1} · {p.effortMinutes} min
                    </p>
                    <p className="mt-1 text-sm font-medium">{p.title}</p>
                    <p className="mt-1 text-xs text-[#F2EDE4]/65">{p.reason}</p>
                  </div>
                ))}
              </div>
              <p className="text-xs text-[#95AD95]">{aiSuggestion.pacingNote}</p>
            </div>
          )}

          {/* Add Task Bar + Task List */}
          <div className="rounded-2xl bg-[#FCFBF8] dark:bg-[#1F1D19] border border-[#1F241E]/10 dark:border-[#F2EDE4]/10 p-6 space-y-6">
            <form onSubmit={handleAddTask} className="grid grid-cols-1 md:grid-cols-12 gap-3">
              <input
                type="text"
                value={taskTitle}
                onChange={(e) => setTaskTitle(e.target.value)}
                placeholder="Add a concrete task..."
                className="md:col-span-5 px-3.5 py-2.5 text-sm rounded-xl bg-[#F5F1E9] dark:bg-[#151412] border border-[#1F241E]/12 dark:border-[#F2EDE4]/12 focus:outline-none focus:border-[#B87B3E]"
              />
              <select
                value={taskPriority}
                onChange={(e) => setTaskPriority(e.target.value as PriorityLevel)}
                className="md:col-span-2 px-3 py-2.5 text-xs rounded-xl bg-[#F5F1E9] dark:bg-[#151412] border border-[#1F241E]/12 dark:border-[#F2EDE4]/12"
              >
                <option value="High">High Priority</option>
                <option value="Medium">Medium Priority</option>
                <option value="Low">Low Priority</option>
              </select>
              <input
                type="date"
                value={taskDue}
                onChange={(e) => setTaskDue(e.target.value)}
                className="md:col-span-2 px-3 py-2.5 text-xs rounded-xl bg-[#F5F1E9] dark:bg-[#151412] border border-[#1F241E]/12 dark:border-[#F2EDE4]/12"
              />
              <input
                type="number"
                min={5}
                max={240}
                step={5}
                value={taskEffort}
                onChange={(e) => setTaskEffort(Number(e.target.value))}
                title="Estimated effort in minutes"
                className="md:col-span-1 px-2.5 py-2.5 text-xs font-mono rounded-xl bg-[#F5F1E9] dark:bg-[#151412] border border-[#1F241E]/12 dark:border-[#F2EDE4]/12"
              />
              <button
                type="submit"
                className="md:col-span-2 py-2.5 px-4 text-xs font-semibold rounded-xl bg-[#213026] text-[#F2EDE4] dark:bg-[#D59E5E] dark:text-[#18231C] inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Task
              </button>

              {(workspace.goals.length > 0 || workspace.projects.length > 0) && (
                <div className="md:col-span-12 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
                  {workspace.goals.length > 0 && (
                    <div className="flex items-center gap-2">
                      <span className="text-[#1F241E]/55 dark:text-[#F2EDE4]/55">Advances goal:</span>
                      <select
                        value={taskGoalId}
                        onChange={(e) => setTaskGoalId(e.target.value)}
                        className="px-2.5 py-1 rounded-lg bg-[#F5F1E9] dark:bg-[#151412] border border-[#1F241E]/12 dark:border-[#F2EDE4]/12 text-xs"
                      >
                        <option value="">Any / General Action</option>
                        {workspace.goals
                          .filter((g) => g.status !== 'Completed')
                          .map((g) => (
                            <option key={g.id} value={g.id}>
                              {g.title}
                            </option>
                          ))}
                      </select>
                    </div>
                  )}
                  {workspace.projects.length > 0 && (
                    <div className="flex items-center gap-2">
                      <span className="text-[#1F241E]/55 dark:text-[#F2EDE4]/55">Link to project:</span>
                      <select
                        value={taskProjectId}
                        onChange={(e) => setTaskProjectId(e.target.value)}
                        className="px-2.5 py-1 rounded-lg bg-[#F5F1E9] dark:bg-[#151412] border border-[#1F241E]/12 dark:border-[#F2EDE4]/12 text-xs"
                      >
                        <option value="">Standalone Action</option>
                        {workspace.projects.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.title}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
              )}
            </form>

            {priorityWarning && (
              <div className="p-3 rounded-lg bg-amber-500/12 border border-amber-500/30 text-xs text-amber-900 dark:text-amber-200">
                {priorityWarning}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#1F241E]/10 dark:border-[#F2EDE4]/10">
              <div className="flex items-center gap-2 text-xs">
                {(['open', 'all', 'done'] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setTaskFilter(f)}
                    className={`px-3 py-1.5 rounded-lg font-medium capitalize cursor-pointer ${
                      taskFilter === f
                        ? 'bg-[#213026] text-[#F2EDE4] dark:bg-[#D59E5E] dark:text-[#18231C]'
                        : 'text-[#1F241E]/65 dark:text-[#F2EDE4]/65 hover:bg-[#1F241E]/6 dark:hover:bg-[#F2EDE4]/6'
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
              <span className="font-mono text-xs text-[#1F241E]/60 dark:text-[#F2EDE4]/60 tabular-nums">
                Top Priorities selected: {topThreeTasks.length}/3
              </span>
            </div>

            {filteredTasks.length === 0 ? (
              <p className="py-8 text-center text-sm text-[#1F241E]/55 dark:text-[#F2EDE4]/55">
                No tasks in this view.
              </p>
            ) : (
              <ul className="divide-y divide-[#1F241E]/8 dark:divide-[#F2EDE4]/8">
                {filteredTasks.map((t) => {
                  const project = workspace.projects.find((p) => p.id === t.projectId);
                  const goal = workspace.goals.find(
                    (g) => g.id === t.goalId || (project?.goalId && g.id === project.goalId)
                  );
                  return (
                    <li
                      key={t.id}
                      className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <button
                          type="button"
                          onClick={() => toggleTaskDone(t.id)}
                          className="mt-0.5 text-[#B87B3E] dark:text-[#D59E5E] cursor-pointer"
                          aria-label={`Toggle ${t.title}`}
                        >
                          {t.completed ? (
                            <CheckCircle2 className="w-4 h-4 text-[#6D826E] dark:text-[#95AD95]" />
                          ) : (
                            <Circle className="w-4 h-4" />
                          )}
                        </button>
                        <div className="min-w-0">
                          <p
                            className={`text-sm font-medium ${
                              t.completed
                                ? 'line-through text-[#1F241E]/45 dark:text-[#F2EDE4]/45'
                                : ''
                            }`}
                          >
                            {t.title}
                          </p>
                          <p className="text-xs text-[#1F241E]/55 dark:text-[#F2EDE4]/55 font-mono tabular-nums mt-0.5">
                            {t.priority} · {t.effortMinutes}m
                            {t.dueDate ? ` · Due ${t.dueDate}` : ''}
                            {goal ? ` · Goal: ${goal.title}` : ''}
                            {project ? ` · ${project.title}` : ''}
                            {t.isOneStep ? ' · One Important Step' : ''}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0 pl-7 sm:pl-0">
                        <button
                          type="button"
                          onClick={() => toggleTopPriority(t.id)}
                          title="Pin as Top-3 Daily Priority"
                          className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
                            t.isTopPriority
                              ? 'border-[#D59E5E] bg-[#D59E5E]/20 text-[#B87B3E] dark:text-[#D59E5E]'
                              : 'border-transparent text-[#1F241E]/40 dark:text-[#F2EDE4]/40 hover:text-[#1F241E] dark:hover:text-[#F2EDE4]'
                          }`}
                        >
                          <Star className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setAsOneStep(t.id)}
                          title="Set as One Important Step"
                          className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
                            t.isOneStep
                              ? 'border-[#213026] bg-[#213026] text-[#E6B87A]'
                              : 'border-transparent text-[#1F241E]/40 dark:text-[#F2EDE4]/40 hover:text-[#1F241E] dark:hover:text-[#F2EDE4]'
                          }`}
                        >
                          <Target className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteTask(t.id)}
                          title="Delete task"
                          className="p-1.5 rounded-lg text-[#1F241E]/40 dark:text-[#F2EDE4]/40 hover:text-red-600 dark:hover:text-red-300 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      )}

      {tab === 'habits' && (
        <div className="space-y-8">
          {/* Add Habit Form */}
          <form
            onSubmit={handleAddHabit}
            className="rounded-2xl bg-[#FCFBF8] dark:bg-[#1F1D19] border border-[#1F241E]/10 dark:border-[#F2EDE4]/10 p-6 grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
          >
            <div className="md:col-span-4">
              <label className="block text-xs font-medium mb-1">New Habit</label>
              <input
                type="text"
                value={habitName}
                onChange={(e) => setHabitName(e.target.value)}
                placeholder="e.g., 20-minute evening walk"
                required
                className="w-full px-3.5 py-2 text-sm rounded-xl bg-[#F5F1E9] dark:bg-[#151412] border border-[#1F241E]/12 dark:border-[#F2EDE4]/12"
              />
            </div>
            <div className="md:col-span-3">
              <label className="block text-xs font-medium mb-1">Category</label>
              <select
                value={habitCategory}
                onChange={(e) => setHabitCategory(e.target.value as HabitCategory)}
                className="w-full px-3 py-2 text-xs rounded-xl bg-[#F5F1E9] dark:bg-[#151412] border border-[#1F241E]/12 dark:border-[#F2EDE4]/12"
              >
                {HABIT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-medium mb-1">Days / Week</label>
              <input
                type="number"
                min={1}
                max={7}
                value={habitTargetDays}
                onChange={(e) => setHabitTargetDays(Number(e.target.value))}
                className="w-full px-3 py-2 text-xs font-mono rounded-xl bg-[#F5F1E9] dark:bg-[#151412] border border-[#1F241E]/12 dark:border-[#F2EDE4]/12"
              />
            </div>
            <div className="md:col-span-1">
              <label className="block text-xs font-medium mb-1">Reminder</label>
              <input
                type="time"
                value={habitReminder}
                onChange={(e) => setHabitReminder(e.target.value)}
                className="w-full px-2 py-2 text-xs font-mono rounded-xl bg-[#F5F1E9] dark:bg-[#151412] border border-[#1F241E]/12 dark:border-[#F2EDE4]/12"
              />
            </div>
            <div className="md:col-span-2">
              <button
                type="submit"
                className="w-full py-2.5 text-xs font-semibold rounded-xl bg-[#213026] text-[#F2EDE4] dark:bg-[#D59E5E] dark:text-[#18231C] cursor-pointer"
              >
                Add Habit
              </button>
            </div>
          </form>

          {/* 7-Day Weekly Overview Matrix */}
          <div className="rounded-2xl bg-[#FCFBF8] dark:bg-[#1F1D19] border border-[#1F241E]/10 dark:border-[#F2EDE4]/10 p-6 overflow-x-auto">
            <div className="flex items-center justify-between pb-4 border-b border-[#1F241E]/10 dark:border-[#F2EDE4]/10 mb-4">
              <h2 className="font-sans text-xl sm:text-2xl font-bold tracking-tight">Weekly Habit Matrix</h2>
              <span className="font-mono text-xs text-[#B87B3E] dark:text-[#D59E5E] tabular-nums">
                Weekly Adherence: {calculateHabitWeeklyRate(workspace.habits, workspace.habitLogs)}%
              </span>
            </div>

            {workspace.habits.length === 0 ? (
              <p className="py-6 text-sm text-[#1F241E]/60 dark:text-[#F2EDE4]/60">
                Create your first habit above to track daily consistency and streaks.
              </p>
            ) : (
              <table className="w-full text-left border-collapse min-w-[600px]">
                <thead>
                  <tr className="text-xs text-[#1F241E]/55 dark:text-[#F2EDE4]/55">
                    <th className="py-2 font-medium">Habit</th>
                    {last7Days.map((d) => (
                      <th key={d.iso} className="py-2 text-center font-medium">
                        <div>{d.weekday}</div>
                        <div className="font-mono text-[11px] tabular-nums">{d.dayNum}</div>
                      </th>
                    ))}
                    <th className="py-2 text-right font-medium">Streak</th>
                    <th className="py-2 text-right font-medium" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1F241E]/8 dark:divide-[#F2EDE4]/8">
                  {workspace.habits.map((h) => {
                    const streak = calculateHabitStreak(h.id, workspace.habitLogs);
                    return (
                      <tr key={h.id}>
                        <td className="py-3.5 pr-4">
                          <p className="text-sm font-medium">{h.name}</p>
                          <p className="text-xs text-[#1F241E]/55 dark:text-[#F2EDE4]/55">
                            {h.category} · {h.targetDaysPerWeek}x/wk
                            {h.reminderTime ? ` · ${h.reminderTime}` : ''}
                          </p>
                        </td>
                        {last7Days.map((d) => {
                          const checked = workspace.habitLogs.some(
                            (l) => l.habitId === h.id && l.date === d.iso && l.completed
                          );
                          return (
                            <td key={d.iso} className="py-3.5 text-center">
                              <button
                                type="button"
                                onClick={() => toggleHabitDay(h.id, d.iso)}
                                className={`w-7 h-7 rounded-lg inline-flex items-center justify-center border transition-colors cursor-pointer ${
                                  checked
                                    ? 'bg-[#213026] border-[#213026] text-[#E6B87A] dark:bg-[#95AD95] dark:border-[#95AD95] dark:text-[#151412]'
                                    : 'border-[#1F241E]/18 dark:border-[#F2EDE4]/18 hover:border-[#B87B3E]'
                                }`}
                                aria-label={`${h.name} on ${d.iso}`}
                              >
                                {checked && <Check className="w-3.5 h-3.5" />}
                              </button>
                            </td>
                          );
                        })}
                        <td className="py-3.5 text-right font-mono text-xs font-medium text-[#B87B3E] dark:text-[#D59E5E] tabular-nums">
                          {streak}d
                        </td>
                        <td className="py-3.5 text-right">
                          <button
                            type="button"
                            onClick={() => deleteHabit(h.id)}
                            className="p-1.5 text-[#1F241E]/40 dark:text-[#F2EDE4]/40 hover:text-red-600 dark:hover:text-red-300 cursor-pointer"
                            aria-label={`Delete ${h.name}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>

          {/* 14-Day Completion Progress Chart */}
          <div className="rounded-2xl bg-[#FCFBF8] dark:bg-[#1F1D19] border border-[#1F241E]/10 dark:border-[#F2EDE4]/10 p-6">
            <h3 className="font-sans text-lg sm:text-xl font-bold tracking-tight mb-4">14-Day Habit Completions</h3>
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={habitChartData}>
                  <XAxis dataKey="day" tick={{fontSize: 11}} stroke="#888" />
                  <YAxis allowDecimals={false} tick={{fontSize: 11}} stroke="#888" width={26} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#213026',
                      border: '1px solid rgba(213,158,94,0.35)',
                      borderRadius: '8px',
                      color: '#F2EDE4',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="completed" fill="#C28447" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {tab === 'calendar' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Monthly Calendar Grid */}
          <div className="lg:col-span-8 rounded-2xl bg-[#FCFBF8] dark:bg-[#1F1D19] border border-[#1F241E]/10 dark:border-[#F2EDE4]/10 p-6">
            <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#1F241E]/10 dark:border-[#F2EDE4]/10">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() =>
                    setCalendarMonth(
                      new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() - 1, 1)
                    )
                  }
                  className="p-1.5 rounded-lg border border-[#1F241E]/15 dark:border-[#F2EDE4]/15 hover:bg-[#1F241E]/5 cursor-pointer"
                  aria-label="Previous month"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <h2 className="font-sans text-xl sm:text-2xl font-bold tracking-tight min-w-[160px] text-center">
                  {calendarMonth.toLocaleDateString(undefined, {month: 'long', year: 'numeric'})}
                </h2>
                <button
                  type="button"
                  onClick={() =>
                    setCalendarMonth(
                      new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 1)
                    )
                  }
                  className="p-1.5 rounded-lg border border-[#1F241E]/15 dark:border-[#F2EDE4]/15 hover:bg-[#1F241E]/5 cursor-pointer"
                  aria-label="Next month"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              <button
                type="button"
                onClick={handleDownloadICS}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-[#1F241E]/15 dark:border-[#F2EDE4]/15 hover:bg-[#1F241E]/5 dark:hover:bg-[#F2EDE4]/5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Export .ics Calendar
              </button>
            </div>

            <div className="mt-4 grid grid-cols-7 gap-1 text-center text-xs text-[#1F241E]/55 dark:text-[#F2EDE4]/55 mb-2">
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                <div key={d} className="py-1 font-medium">
                  {d}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1.5">
              {calendarDays.map((cell, idx) => {
                if (!cell.iso) {
                  return <div key={`empty-${idx}`} className="h-20 rounded-lg" />;
                }
                const ev = eventsOnDate(cell.iso);
                const isSelected = cell.iso === selectedCalDate;
                const isToday = cell.iso === todayISO;
                const count = ev.tasks.length + ev.goals.length + ev.milestones.length;
                return (
                  <button
                    key={cell.iso}
                    type="button"
                    onClick={() => setSelectedCalDate(cell.iso!)}
                    className={`h-20 p-2 rounded-xl border text-left flex flex-col justify-between transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#213026] text-[#F2EDE4] border-[#213026] dark:bg-[#D59E5E] dark:text-[#18231C] dark:border-[#D59E5E]'
                        : isToday
                        ? 'border-[#D59E5E] bg-[#D59E5E]/10'
                        : 'border-[#1F241E]/10 dark:border-[#F2EDE4]/10 hover:border-[#B87B3E]/60'
                    }`}
                  >
                    <span className="font-mono text-xs tabular-nums">{cell.dayNum}</span>
                    <div className="space-y-0.5 overflow-hidden">
                      {ev.moon && (
                        <p className="text-[10px] truncate opacity-80">{ev.moon}</p>
                      )}
                      {count > 0 && (
                        <p className="font-mono text-[10px] tabular-nums opacity-75">
                          {count} item{count > 1 ? 's' : ''}
                        </p>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selected Day Agenda */}
          <div className="lg:col-span-4 rounded-2xl bg-[#FCFBF8] dark:bg-[#1F1D19] border border-[#1F241E]/10 dark:border-[#F2EDE4]/10 p-6">
            <div className="flex items-center gap-2 pb-3 border-b border-[#1F241E]/10 dark:border-[#F2EDE4]/10">
              <CalendarIcon className="w-4 h-4 text-[#D59E5E]" />
              <h3 className="font-mono text-base font-semibold tabular-nums">
                {selectedCalDate}
              </h3>
            </div>

            {(() => {
              const ev = eventsOnDate(selectedCalDate);
              const empty =
                ev.tasks.length === 0 &&
                ev.goals.length === 0 &&
                ev.milestones.length === 0 &&
                !ev.moon;
              if (empty) {
                return (
                  <p className="mt-5 text-sm text-[#1F241E]/60 dark:text-[#F2EDE4]/60">
                    Open day — no scheduled tasks, milestones, or lunar events.
                  </p>
                );
              }
              return (
                <div className="mt-4 space-y-5 text-sm">
                  {ev.moon && (
                    <div>
                      <p className="text-xs text-[#B87B3E] dark:text-[#D59E5E] font-medium">
                        Lunar Event
                      </p>
                      <p className="mt-1 font-medium">{ev.moon}</p>
                    </div>
                  )}
                  {ev.goals.length > 0 && (
                    <div>
                      <p className="text-xs text-[#1F241E]/55 dark:text-[#F2EDE4]/55 font-medium">
                        Goal Deadlines
                      </p>
                      <ul className="mt-1.5 space-y-1.5">
                        {ev.goals.map((g) => (
                          <li key={g.id} className="font-medium">
                            {g.title} ({g.progress}%)
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {ev.milestones.length > 0 && (
                    <div>
                      <p className="text-xs text-[#1F241E]/55 dark:text-[#F2EDE4]/55 font-medium">
                        Project Milestones
                      </p>
                      <ul className="mt-1.5 space-y-1.5">
                        {ev.milestones.map((m) => (
                          <li key={m.id}>
                            {m.title} · <span className="text-xs opacity-65">{m.projectTitle}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {ev.tasks.length > 0 && (
                    <div>
                      <p className="text-xs text-[#1F241E]/55 dark:text-[#F2EDE4]/55 font-medium">
                        Scheduled Tasks
                      </p>
                      <ul className="mt-1.5 space-y-2">
                        {ev.tasks.map((t) => (
                          <li key={t.id} className="flex items-center justify-between gap-2">
                            <span className={t.completed ? 'line-through opacity-50' : ''}>
                              {t.title}
                            </span>
                            <span className="font-mono text-xs opacity-60">{t.effortMinutes}m</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
};
