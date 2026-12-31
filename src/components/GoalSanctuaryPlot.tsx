import React, {useMemo, useState} from 'react';
import {AnimatePresence, motion} from 'framer-motion';
import {
  ArrowLeft,
  Check,
  Droplets,
  Flame,
  Footprints,
  Link2,
  Plus,
  Sparkles,
  Sprout,
  Target,
  X,
} from 'lucide-react';
import type {Goal, HabitCategory, Project, UserWorkspace} from '../types/compass';
import {HABIT_CATEGORIES} from '../types/compass';
import {
  FLOWER_PERSONALITIES,
  GARDEN_STYLE_OPTIONS,
  getFlowerPersonality,
  getGardenGrowthStage,
  getHabitsForGoalPlot,
  getSeedBloomStage,
  inferFlowerPersonality,
  type FlowerPersonalityId,
  type GardenLandmarkStyle,
} from '../lib/gardenWorld';
import {calculateHabitStreak, uid} from '../lib/storage';
import {formatISODate} from '../lib/astrology';
import {GoalLandmarkSVG, HabitPlantSVG} from './GardenArt';

interface GoalSanctuaryPlotProps {
  goal: Goal;
  workspace: UserWorkspace;
  landmarkStyle: GardenLandmarkStyle;
  habitGoalLinks: Record<string, string>;
  flowerPersonalities: Record<string, FlowerPersonalityId>;
  onChangeLandmarkStyle: (style: GardenLandmarkStyle) => void;
  onChangeFlowerPersonality: (habitId: string, personality: FlowerPersonalityId) => void;
  onLinkHabitToGoal: (habitId: string, goalId: string) => void;
  onUnlinkHabit: (habitId: string) => void;
  onUpdateWorkspace: (updater: (prev: UserWorkspace) => UserWorkspace) => void;
  onBackToEstate: () => void;
  onOpenGoalsDrawer: () => void;
}

export const GoalSanctuaryPlot: React.FC<GoalSanctuaryPlotProps> = ({
  goal,
  workspace,
  landmarkStyle,
  habitGoalLinks,
  flowerPersonalities,
  onChangeLandmarkStyle,
  onChangeFlowerPersonality,
  onLinkHabitToGoal,
  onUnlinkHabit,
  onUpdateWorkspace,
  onBackToEstate,
  onOpenGoalsDrawer,
}) => {
  const todayISO = formatISODate(new Date());

  const [justWateredId, setJustWateredId] = useState<string | null>(null);
  const [whisperMap, setWhisperMap] = useState<Record<string, string>>({});
  const [showPlantForm, setShowPlantForm] = useState(false);
  const [newHabitName, setNewHabitName] = useState('');
  const [newHabitCategory, setNewHabitCategory] = useState<HabitCategory>('Movement');
  const [newHabitPersonality, setNewHabitPersonality] =
    useState<FlowerPersonalityId>('sunflower');
  const [newHabitDays, setNewHabitDays] = useState(6);

  const [showStopForm, setShowStopForm] = useState(false);
  const [newStopTitle, setNewStopTitle] = useState('');
  const [showStylePicker, setShowStylePicker] = useState(false);

  const linkedProjects = useMemo(
    () => workspace.projects.filter((p) => p.goalId === goal.id),
    [workspace.projects, goal.id]
  );

  const {linked: linkedHabits, suggested: suggestedHabits} = useMemo(
    () => getHabitsForGoalPlot(goal, workspace.habits, habitGoalLinks),
    [goal, workspace.habits, habitGoalLinks]
  );

  const completedTodaySet = useMemo(() => {
    const s = new Set<string>();
    for (const log of workspace.habitLogs) {
      if (log.date === todayISO && log.completed) s.add(log.habitId);
    }
    return s;
  }, [workspace.habitLogs, todayISO]);

  const growth = getGardenGrowthStage(goal.progress, landmarkStyle);
  const wateredCount = linkedHabits.filter((h) => completedTodaySet.has(h.id)).length;

  const handleToggleWaterHabit = (habitId: string, personality: FlowerPersonalityId) => {
    const wasCompleted = completedTodaySet.has(habitId);
    if (!wasCompleted) {
      setJustWateredId(habitId);
      const meta = getFlowerPersonality(personality);
      const msg =
        meta.waterWhispers[Math.floor(Math.random() * meta.waterWhispers.length)];
      setWhisperMap((prev) => ({...prev, [habitId]: msg}));
      window.setTimeout(() => {
        setJustWateredId((curr) => (curr === habitId ? null : curr));
      }, 1150);
      window.setTimeout(() => {
        setWhisperMap((prev) => {
          const next = {...prev};
          delete next[habitId];
          return next;
        });
      }, 2600);
    }
    onUpdateWorkspace((prev) => {
      const idx = prev.habitLogs.findIndex(
        (l) => l.habitId === habitId && l.date === todayISO
      );
      const nextLogs = [...prev.habitLogs];
      if (idx >= 0) {
        nextLogs[idx] = {...nextLogs[idx], completed: !nextLogs[idx].completed};
      } else {
        nextLogs.push({habitId, date: todayISO, completed: true});
      }
      return {...prev, habitLogs: nextLogs};
    });
  };

  const handlePlantNewHabit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newHabitName.trim();
    if (!trimmed) return;
    const newId = uid('hab');
    onUpdateWorkspace((prev) => ({
      ...prev,
      habits: [
        ...prev.habits,
        {
          id: newId,
          name: trimmed,
          category: newHabitCategory,
          targetDaysPerWeek: newHabitDays,
          createdAt: new Date().toISOString(),
        },
      ],
    }));
    onLinkHabitToGoal(newId, goal.id);
    onChangeFlowerPersonality(newId, newHabitPersonality);
    setNewHabitName('');
    setShowPlantForm(false);
  };

  const handleToggleCriterion = (criterionId: string) => {
    onUpdateWorkspace((prev) => ({
      ...prev,
      goals: prev.goals.map((g) => {
        if (g.id !== goal.id) return g;
        const nextCriteria = g.successCriteria.map((c) =>
          c.id === criterionId ? {...c, done: !c.done} : c
        );
        const doneCount = nextCriteria.filter((c) => c.done).length;
        const computedProgress =
          nextCriteria.length > 0
            ? Math.round((doneCount / nextCriteria.length) * 100)
            : g.progress;
        return {
          ...g,
          successCriteria: nextCriteria,
          progress: computedProgress,
          status:
            computedProgress === 100
              ? 'Completed'
              : computedProgress > 0
                ? 'In Progress'
                : g.status,
        };
      }),
    }));
  };

  const handleToggleProjectMilestone = (projectId: string, milestoneId: string) => {
    onUpdateWorkspace((prev) => {
      const nextProjects: Project[] = prev.projects.map((p) => {
        if (p.id !== projectId) return p;
        const nextMilestones = p.milestones.map((m) =>
          m.id === milestoneId ? {...m, completed: !m.completed} : m
        );
        const allDone =
          nextMilestones.length > 0 && nextMilestones.every((m) => m.completed);
        return {
          ...p,
          milestones: nextMilestones,
          status: allDone ? 'Completed' : p.status === 'Completed' ? 'Active' : p.status,
        };
      });

      const goalProjects = nextProjects.filter((p) => p.goalId === goal.id);
      const totalM = goalProjects.reduce((sum, p) => sum + p.milestones.length, 0);
      const doneM = goalProjects.reduce(
        (sum, p) => sum + p.milestones.filter((m) => m.completed).length,
        0
      );

      const nextGoals =
        totalM > 0
          ? prev.goals.map((g) =>
              g.id === goal.id
                ? {
                    ...g,
                    progress: Math.round((doneM / totalM) * 100),
                    status: doneM === totalM ? ('Completed' as const) : ('In Progress' as const),
                  }
                : g
            )
          : prev.goals;

      return {...prev, projects: nextProjects, goals: nextGoals};
    });
  };

  const handleAddMilestoneStop = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newStopTitle.trim();
    if (!trimmed) return;

    if (linkedProjects.length > 0) {
      const targetProjectId = linkedProjects[0].id;
      onUpdateWorkspace((prev) => ({
        ...prev,
        projects: prev.projects.map((p) =>
          p.id === targetProjectId
            ? {
                ...p,
                milestones: [
                  ...p.milestones,
                  {id: uid('ms'), title: trimmed, completed: false},
                ],
              }
            : p
        ),
      }));
    } else {
      onUpdateWorkspace((prev) => ({
        ...prev,
        goals: prev.goals.map((g) =>
          g.id === goal.id
            ? {
                ...g,
                successCriteria: [
                  ...g.successCriteria,
                  {id: uid('crit'), text: trimmed, done: false},
                ],
              }
            : g
        ),
      }));
    }

    setNewStopTitle('');
    setShowStopForm(false);
  };

  const handleQuickProgressChange = (nextPct: number) => {
    onUpdateWorkspace((prev) => ({
      ...prev,
      goals: prev.goals.map((g) =>
        g.id === goal.id
          ? {
              ...g,
              progress: nextPct,
              status: nextPct === 100 ? 'Completed' : nextPct > 0 ? 'In Progress' : 'Not Started',
            }
          : g
      ),
    }));
  };

  const allStops: Array<{
    id: string;
    title: string;
    done: boolean;
    subtitle: string;
    onToggle: () => void;
  }> = [
    ...linkedProjects.flatMap((proj) =>
      proj.milestones.map((ms) => ({
        id: `${proj.id}_${ms.id}`,
        title: ms.title,
        done: ms.completed,
        subtitle: proj.title,
        onToggle: () => handleToggleProjectMilestone(proj.id, ms.id),
      }))
    ),
    ...goal.successCriteria.map((c) => ({
      id: `crit_${c.id}`,
      title: c.text,
      done: c.done,
      subtitle: 'Goal Stepping Stone',
      onToggle: () => handleToggleCriterion(c.id),
    })),
  ];

  return (
    <motion.div
      initial={{opacity: 0, scale: 0.985}}
      animate={{opacity: 1, scale: 1}}
      exit={{opacity: 0, scale: 1.015}}
      transition={{duration: 0.28, ease: [0.16, 1, 0.3, 1]}}
      className="relative w-full h-full overflow-y-auto overflow-x-hidden bg-gradient-to-b from-[#F5E7D7] via-[#EFEAE0] to-[#DCE8DB] text-[#1D2B22]"
    >
      {/* Warm floral sunlit atmospheric wash */}
      <div
        className="pointer-events-none fixed inset-0 opacity-85"
        style={{
          backgroundImage:
            'radial-gradient(ellipse 68% 42% at 50% 6%, rgba(250, 212, 145, 0.45), transparent 65%), radial-gradient(ellipse 55% 45% at 12% 85%, rgba(242, 159, 181, 0.2), transparent 60%), radial-gradient(ellipse 55% 45% at 88% 85%, rgba(112, 174, 125, 0.22), transparent 60%)',
        }}
      />

      <div className="relative z-10 max-w-5xl mx-auto px-4 sm:px-6 pt-20 pb-28 space-y-6">
        {/* Top Sanctuary Breadcrumb & Style Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBackToEstate}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-2xl bg-[#FFFDF8]/92 hover:bg-white border border-[#24382A]/12 text-sm font-semibold text-[#1E2E24] shadow-xs transition-all cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4 text-[#4B7756]" />
            <span>Back to Home Garden</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowStylePicker((v) => !v)}
              className="inline-flex items-center gap-2 min-h-[44px] px-3.5 py-2 rounded-2xl bg-[#FFFDF8]/92 hover:bg-white border border-[#24382A]/12 text-xs font-semibold text-[#2B4031] shadow-xs transition-all cursor-pointer"
            >
              <Sprout className="w-3.5 h-3.5 text-[#D9748E]" />
              <span>Change Flowering Tree</span>
            </button>
            <button
              type="button"
              onClick={onOpenGoalsDrawer}
              className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-2xl bg-[#213629] hover:bg-[#2C4736] text-xs font-semibold text-[#F7F2E8] shadow-xs transition-all cursor-pointer"
            >
              <Target className="w-3.5 h-3.5 text-[#F0C173]" />
              <span>Goal Details</span>
            </button>
          </div>
        </div>

        {/* Flowering Tree Style Picker */}
        {showStylePicker && (
          <motion.div
            initial={{opacity: 0, y: -6}}
            animate={{opacity: 1, y: 0}}
            className="p-3.5 rounded-2xl bg-[#FFFDF8]/96 border border-[#24382A]/12 shadow-md"
          >
            <div className="flex items-center justify-between mb-2.5">
              <p className="text-xs font-semibold text-[#314839]">
                Choose how this goal blooms in your garden
              </p>
              <button
                type="button"
                onClick={() => setShowStylePicker(false)}
                className="p-1 rounded-lg hover:bg-black/5 cursor-pointer"
                aria-label="Close style picker"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {GARDEN_STYLE_OPTIONS.map((opt) => {
                const active = landmarkStyle === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      onChangeLandmarkStyle(opt.id);
                      setShowStylePicker(false);
                    }}
                    className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                      active
                        ? 'bg-[#213629] text-[#FBF7EE] border-[#213629]'
                        : 'bg-white/80 hover:bg-white text-[#1E2E24] border-[#24382A]/12'
                    }`}
                  >
                    <p className="text-xs font-bold">{opt.label}</p>
                    <p
                      className={`text-[10.5px] mt-0.5 leading-snug ${
                        active ? 'text-[#DCE7DD]/80' : 'text-[#526758]'
                      }`}
                    >
                      {opt.tagline}
                    </p>
                  </button>
                );
              })}
            </div>
          </motion.div>
        )}

        {/* Hero Flowering Tree Sanctuary Card */}
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#FFFDF8]/96 via-[#FBF2E8]/94 to-[#EAF3E8]/94 border border-[#24382A]/12 shadow-lg p-5 sm:p-7">
          <svg
            viewBox="0 0 900 180"
            preserveAspectRatio="none"
            className="pointer-events-none absolute bottom-0 inset-x-0 w-full h-24 opacity-45"
            aria-hidden="true"
          >
            <path d="M0 110 Q240 45, 480 98 T900 85 L900 180 L0 180 Z" fill="#AED0AD" />
            <path d="M0 140 Q320 88, 620 132 T900 112 L900 180 L0 180 Z" fill="#6F9F77" />
          </svg>

          <div className="relative z-10 grid grid-cols-1 md:grid-cols-[210px_1fr] gap-6 items-center">
            <div className="flex flex-col items-center justify-center py-2">
              <GoalLandmarkSVG
                style={landmarkStyle}
                stage={growth.stage}
                selected
                className="w-44 h-44 sm:w-48 sm:h-48 drop-shadow-md"
              />
              <span className="mt-1 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#B65E76]">
                {growth.label}
              </span>
            </div>

            <div className="space-y-4">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#4C6453] font-medium">
                  <span>{goal.category}</span>
                  <span aria-hidden="true">·</span>
                  <span>{goal.horizon} Goal</span>
                  {goal.targetDate && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">Target {goal.targetDate}</span>
                    </>
                  )}
                </div>
                <h1 className="mt-1.5 font-serif text-2xl sm:text-3xl font-semibold tracking-tight text-[#1A2920]">
                  {goal.title}
                </h1>
                {goal.description && (
                  <p className="mt-1.5 text-sm text-[#43584A] leading-relaxed max-w-2xl">
                    {goal.description}
                  </p>
                )}
              </div>

              <div className="p-3.5 rounded-2xl bg-white/80 border border-[#24382A]/10 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#283E30]">Blossom Growth Progress</span>
                  <span className="font-mono font-bold tabular-nums text-[#3C6E47]">
                    {goal.progress}%
                  </span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-[#E3EBE0] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#539360] via-[#F29CB3] to-[#E9B562] transition-all duration-300"
                    style={{width: `${Math.max(goal.progress, 4)}%`}}
                  />
                </div>
                <div className="flex items-center justify-between gap-3 pt-1">
                  <span className="text-[11px] text-[#556B5B]">
                    {wateredCount} of {linkedHabits.length} flower companions watered today
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={goal.progress}
                    onChange={(e) => handleQuickProgressChange(Number(e.target.value))}
                    aria-label="Adjust goal growth progress"
                    className="w-28 sm:w-36 accent-[#D9748E] cursor-pointer"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Section 1: Animated Flower Companion Beds */}
        <section className="rounded-3xl bg-[#FFFDF8]/94 border border-[#24382A]/12 shadow-md p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <Droplets className="w-4 h-4 text-[#4B8A99]" />
                <h2 className="text-base sm:text-lg font-bold text-[#1C2C22]">
                  Lively Flower Companions
                </h2>
              </div>
              <p className="text-xs text-[#516658] mt-0.5">
                Tap any flower to water today&apos;s habit—each flower has its own cheerful personality.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowPlantForm((v) => !v)}
              className="inline-flex items-center gap-1.5 min-h-[42px] px-3.5 py-2 rounded-xl bg-[#3D724B] hover:bg-[#315D3D] text-xs font-semibold text-white shadow-xs transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Plant a Flower</span>
            </button>
          </div>

          {showPlantForm && (
            <form
              onSubmit={handlePlantNewHabit}
              className="p-4 rounded-2xl bg-[#F2F6EE] border border-[#3D724B]/20 space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-[1fr_140px_110px] gap-2.5 items-end">
                <div>
                  <label className="block text-[11px] font-semibold text-[#314839] mb-1">
                    Daily Habit / Discipline
                  </label>
                  <input
                    type="text"
                    value={newHabitName}
                    onChange={(e) => setNewHabitName(e.target.value)}
                    placeholder="e.g., Do workout every day (30m)"
                    className="w-full h-10 px-3 rounded-xl bg-white border border-[#24382A]/15 text-sm text-[#1C2C22] focus:outline-none focus:ring-2 focus:ring-[#4E895A]/40"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#314839] mb-1">
                    Category
                  </label>
                  <select
                    value={newHabitCategory}
                    onChange={(e) => setNewHabitCategory(e.target.value as HabitCategory)}
                    className="w-full h-10 px-2.5 rounded-xl bg-white border border-[#24382A]/15 text-xs font-medium text-[#1C2C22]"
                  >
                    {HABIT_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#314839] mb-1">
                    Days / week
                  </label>
                  <select
                    value={newHabitDays}
                    onChange={(e) => setNewHabitDays(Number(e.target.value))}
                    className="w-full h-10 px-2.5 rounded-xl bg-white border border-[#24382A]/15 text-xs font-medium text-[#1C2C22]"
                  >
                    {[3, 4, 5, 6, 7].map((d) => (
                      <option key={d} value={d}>
                        {d} days/wk
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-semibold text-[#3D5746] mr-1">
                    Flower Personality:
                  </span>
                  {FLOWER_PERSONALITIES.map((fp) => (
                    <button
                      key={fp.id}
                      type="button"
                      onClick={() => setNewHabitPersonality(fp.id)}
                      className={`px-2.5 py-1 rounded-xl text-[11px] font-semibold transition-colors cursor-pointer ${
                        newHabitPersonality === fp.id
                          ? 'bg-[#213629] text-white'
                          : 'bg-white text-[#32493A] border border-[#24382A]/12 hover:bg-[#EAF2E6]'
                      }`}
                    >
                      {fp.name}
                    </button>
                  ))}
                </div>
                <button
                  type="submit"
                  className="h-10 px-4 rounded-xl bg-[#213629] hover:bg-[#2C4736] text-xs font-semibold text-white cursor-pointer"
                >
                  Plant in Bed
                </button>
              </div>
            </form>
          )}

          {linkedHabits.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {linkedHabits.map((habit, idx) => {
                const wateredToday = completedTodaySet.has(habit.id);
                const streak = calculateHabitStreak(habit.id, workspace.habitLogs);
                const bloom = getSeedBloomStage(streak, wateredToday);
                const personality =
                  flowerPersonalities[habit.id] || inferFlowerPersonality(habit, idx);
                const meta = getFlowerPersonality(personality);
                const whisper = whisperMap[habit.id];

                return (
                  <div
                    key={habit.id}
                    className={`group relative rounded-2xl border p-4 transition-all ${
                      wateredToday
                        ? 'bg-gradient-to-br from-[#F0F8ED] via-[#FFF9EE] to-[#FDF0F3] border-[#4E895A]/35 shadow-sm'
                        : 'bg-white/88 hover:bg-white border-[#24382A]/12'
                    }`}
                  >
                    <AnimatePresence>
                      {whisper && (
                        <motion.div
                          initial={{opacity: 0, y: 6, scale: 0.92}}
                          animate={{opacity: 1, y: 0, scale: 1}}
                          exit={{opacity: 0, y: -4}}
                          className="absolute -top-3 left-4 z-10 px-3 py-1 rounded-full bg-[#213629] text-[#FCE5B2] text-[11px] font-semibold shadow-md"
                        >
                          {whisper}
                        </motion.div>
                      )}
                    </AnimatePresence>

                    <button
                      type="button"
                      onClick={() => onUnlinkHabit(habit.id)}
                      title="Move back to main courtyard"
                      className="absolute top-2.5 right-2.5 p-1 rounded-lg text-[#7A8C7F] hover:text-[#1F2E24] hover:bg-black/5 opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                      aria-label={`Unlink ${habit.name} from this plot`}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => handleToggleWaterHabit(habit.id, personality)}
                      className="w-full text-left flex items-center gap-3 cursor-pointer"
                    >
                      <HabitPlantSVG
                        stage={bloom.stage}
                        wateredToday={wateredToday}
                        justWatered={justWateredId === habit.id}
                        personality={personality}
                        className="w-20 h-20 shrink-0"
                      />
                      <div className="min-w-0 flex-1 pr-2">
                        <p className="text-[10.5px] font-semibold text-[#B4647B]">
                          {meta.name} · {meta.trait}
                        </p>
                        <p className="text-sm font-bold text-[#1C2C22] leading-snug line-clamp-2 mt-0.5">
                          {habit.name}
                        </p>
                        <div className="mt-1.5 flex items-center gap-2 text-[11px] font-mono tabular-nums text-[#4E6555]">
                          <span>{bloom.label}</span>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-0.5 text-[#B46E2E] font-semibold">
                            <Flame className="w-3 h-3" />
                            {streak}d
                          </span>
                        </div>
                        <div className="mt-1.5">
                          <span
                            className={`inline-flex items-center gap-1.5 text-[11px] font-semibold ${
                              wateredToday ? 'text-[#366E45]' : 'text-[#4B7785]'
                            }`}
                          >
                            {wateredToday ? (
                              <>
                                <Check className="w-3.5 h-3.5" />
                                Happy &amp; watered
                              </>
                            ) : (
                              <>
                                <Droplets className="w-3.5 h-3.5" />
                                Tap to water today
                              </>
                            )}
                          </span>
                        </div>
                      </div>
                    </button>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-[#D98BA0]/45 bg-[#FDF6F8]/75 p-6 text-center">
              <Sprout className="w-6 h-6 text-[#D67892] mx-auto mb-2" />
              <p className="text-sm font-semibold text-[#233629]">
                Your flowerbed is ready for lively companions
              </p>
              <p className="text-xs text-[#546B5B] mt-1 max-w-md mx-auto">
                Plant a Sunflower, Blush Tulip, or Bouncy Daisy for your daily habit to help &ldquo;{goal.title}&rdquo; blossom.
              </p>
            </div>
          )}

          {suggestedHabits.length > 0 && (
            <div className="pt-2 border-t border-[#24382A]/10">
              <p className="text-[11px] font-semibold text-[#556B5B] mb-2 flex items-center gap-1.5">
                <Link2 className="w-3.5 h-3.5 text-[#4E895A]" />
                Invite an existing flower into this plot:
              </p>
              <div className="flex flex-wrap gap-2">
                {suggestedHabits.map((h) => (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => onLinkHabitToGoal(h.id, goal.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/85 hover:bg-[#EAF3E7] border border-[#24382A]/12 text-xs font-medium text-[#24382A] transition-colors cursor-pointer"
                  >
                    <Plus className="w-3 h-3 text-[#4E895A]" />
                    <span>{h.name}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Section 2: Project Milestones & Stepping Stones Path */}
        <section className="rounded-3xl bg-[#FFFDF8]/94 border border-[#24382A]/12 shadow-md p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <Footprints className="w-4 h-4 text-[#B57B45]" />
                <h2 className="text-base sm:text-lg font-bold text-[#1C2C22]">
                  Stepping Stones &amp; Project Stops
                </h2>
              </div>
              <p className="text-xs text-[#516658] mt-0.5">
                Each milestone stone brings your flowering tree closer to full wonderland bloom.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowStopForm((v) => !v)}
              className="inline-flex items-center gap-1.5 min-h-[42px] px-3.5 py-2 rounded-xl bg-[#F3E9D9] hover:bg-[#E9DAC2] border border-[#B57B45]/25 text-xs font-semibold text-[#5C3F21] transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Stepping Stone</span>
            </button>
          </div>

          {showStopForm && (
            <form onSubmit={handleAddMilestoneStop} className="flex gap-2">
              <input
                type="text"
                value={newStopTitle}
                onChange={(e) => setNewStopTitle(e.target.value)}
                placeholder="e.g., Complete first 30 consecutive workout days"
                className="flex-1 h-10 px-3.5 rounded-xl bg-white border border-[#24382A]/15 text-sm text-[#1C2C22] focus:outline-none focus:ring-2 focus:ring-[#B57B45]/40"
                required
              />
              <button
                type="submit"
                className="h-10 px-4 rounded-xl bg-[#213629] text-xs font-semibold text-white cursor-pointer"
              >
                Place Stone
              </button>
            </form>
          )}

          {allStops.length > 0 ? (
            <div className="space-y-2.5">
              {allStops.map((stop, idx) => (
                <button
                  key={stop.id}
                  type="button"
                  onClick={stop.onToggle}
                  className={`w-full flex items-center gap-3.5 p-3.5 rounded-2xl border text-left transition-all cursor-pointer ${
                    stop.done
                      ? 'bg-[#EEF6EC] border-[#4E895A]/30'
                      : 'bg-white/88 hover:bg-white border-[#24382A]/10'
                  }`}
                >
                  <span
                    className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 font-mono text-xs font-bold transition-colors ${
                      stop.done
                        ? 'bg-[#4E895A] text-white'
                        : 'bg-[#F0E9DA] text-[#6B5439] border border-[#B57B45]/30'
                    }`}
                  >
                    {stop.done ? <Check className="w-4 h-4" /> : idx + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p
                      className={`text-sm font-semibold ${
                        stop.done ? 'line-through text-[#5B7261]' : 'text-[#1C2C22]'
                      }`}
                    >
                      {stop.title}
                    </p>
                    <p className="text-[11px] text-[#617667] mt-0.5">{stop.subtitle}</p>
                  </div>
                  <Sparkles
                    className={`w-4 h-4 shrink-0 ${
                      stop.done ? 'text-[#E393A7]' : 'text-[#C2B7A3]'
                    }`}
                  />
                </button>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[#5A6E5F] py-3">
              No milestone stops yet. Add your first stepping stone above to chart your path toward 2027.
            </p>
          )}
        </section>
      </div>
    </motion.div>
  );
};
