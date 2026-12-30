import React, {useState} from 'react';
import {ArrowLeft, ArrowRight, Check} from 'lucide-react';
import {
  GOAL_CATEGORIES,
  type GoalCategory,
  type GoalHorizon,
  type UserWorkspace,
} from '../types/compass';
import {
  INTERNATIONAL_CITIES,
  MYANMAR_CITIES,
  WORLD_CITIES,
  formatISODate,
  formatUtcOffset,
} from '../lib/astrology';
import {uid} from '../lib/storage';

interface OnboardingWizardProps {
  workspace: UserWorkspace;
  onComplete: (updated: UserWorkspace) => void;
}

const VALUE_OPTIONS = [
  'Clarity',
  'Consistency',
  'Wellbeing',
  'Autonomy',
  'Craftsmanship',
  'Kindness',
  'Curiosity',
  'Presence',
  'Courage',
  'Integrity',
];

export const OnboardingWizard: React.FC<OnboardingWizardProps> = ({workspace, onComplete}) => {
  const [step, setStep] = useState(1);
  const [interests, setInterests] = useState<GoalCategory[]>(
    workspace.profile.interests.length > 0
      ? workspace.profile.interests
      : ['Career', 'Health & Wellbeing', 'Personal Development']
  );
  const [visionStatement, setVisionStatement] = useState(
    workspace.vision.visionStatement ||
      'Build a calm, purposeful life where meaningful work, vitality, and daily presence support one another.'
  );
  const [coreValues, setCoreValues] = useState<string[]>(workspace.vision.coreValues);

  // First Goal
  const [goalTitle, setGoalTitle] = useState('');
  const [goalCategory, setGoalCategory] = useState<GoalCategory>('Personal Development');
  const [goalHorizon, setGoalHorizon] = useState<GoalHorizon>('Quarterly');
  const [goalTargetDate, setGoalTargetDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 90);
    return formatISODate(d);
  });

  // Optional Birth Profile
  const [includeAstrology, setIncludeAstrology] = useState(true);
  const [birthDate, setBirthDate] = useState(workspace.birthProfile.birthDate || '1991-08-08');
  const [birthTime, setBirthTime] = useState(workspace.birthProfile.birthTime || '09:30');
  const [birthTimeUnknown, setBirthTimeUnknown] = useState(false);
  const [selectedCityName, setSelectedCityName] = useState(workspace.birthProfile.city || 'Yangon');

  const toggleInterest = (cat: GoalCategory) => {
    setInterests((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
    );
  };

  const toggleValue = (val: string) => {
    setCoreValues((prev) =>
      prev.includes(val) ? prev.filter((v) => v !== val) : prev.length < 5 ? [...prev, val] : prev
    );
  };

  const finishOnboarding = (skipBirth: boolean) => {
    const cityObj = WORLD_CITIES.find((c) => c.city === selectedCityName) || WORLD_CITIES[0];
    const firstGoalId = uid('goal');
    const firstTaskId = uid('task');

    const newGoals = goalTitle.trim()
      ? [
          ...workspace.goals,
          {
            id: firstGoalId,
            title: goalTitle.trim(),
            description: 'Initial anchor goal created during onboarding.',
            category: goalCategory,
            horizon: goalHorizon,
            targetDate: goalTargetDate,
            priority: 'High' as const,
            status: 'In Progress' as const,
            progress: 10,
            successCriteria: [
              {id: uid('sc'), text: 'Define the first three concrete milestones', done: false},
            ],
            createdAt: new Date().toISOString(),
          },
        ]
      : workspace.goals;

    const newTasks = goalTitle.trim()
      ? [
          ...workspace.tasks,
          {
            id: firstTaskId,
            title: `Outline the first 20-minute step for "${goalTitle.trim()}"`,
            goalId: firstGoalId,
            dueDate: formatISODate(new Date()),
            priority: 'High' as const,
            effortMinutes: 20,
            completed: false,
            isTopPriority: true,
            isOneStep: true,
            createdAt: new Date().toISOString(),
          },
        ]
      : workspace.tasks;

    const mindMapNodes = [
      {
        id: 'node_vision',
        type: 'vision' as const,
        label: 'My Life Vision',
        subtitle: coreValues.slice(0, 3).join(' · ') || 'North Star',
        x: 320,
        y: 30,
      },
      ...(goalTitle.trim()
        ? [
            {
              id: 'node_goal_1',
              type: 'goal' as const,
              label: goalTitle.trim(),
              subtitle: `${goalCategory} · ${goalHorizon}`,
              linkedId: firstGoalId,
              x: 320,
              y: 190,
            },
          ]
        : []),
    ];
    const mindMapEdges = goalTitle.trim()
      ? [{id: 'edge_v_g1', source: 'node_vision', target: 'node_goal_1'}]
      : [];

    const useAstro = !skipBirth && includeAstrology && Boolean(birthDate);

    const updated: UserWorkspace = {
      ...workspace,
      profile: {
        ...workspace.profile,
        interests,
        onboardingCompleted: true,
        privacy: {
          ...workspace.profile.privacy,
          showAstrologyOnDashboard: useAstro,
        },
      },
      birthProfile: useAstro
        ? {
            enabled: true,
            birthDate,
            birthTime,
            birthTimeUnknown,
            city: cityObj.city,
            country: cityObj.country,
            latitude: cityObj.latitude,
            longitude: cityObj.longitude,
            utcOffsetHours: cityObj.utcOffsetHours,
          }
        : {...workspace.birthProfile, enabled: false},
      vision: {
        ...workspace.vision,
        visionStatement: visionStatement.trim(),
        coreValues,
      },
      goals: newGoals,
      tasks: newTasks,
      mindMap: {
        nodes: mindMapNodes,
        edges: mindMapEdges,
      },
    };

    onComplete(updated);
  };

  return (
    <div className="min-h-screen bg-[#213026] text-[#F2EDE4] way-surface-glow flex flex-col justify-center px-6 py-12">
      <div className="max-w-2xl w-full mx-auto">
        <div className="flex items-center justify-between mb-8">
          <div>
            <span className="font-sans text-lg font-bold tracking-tight text-[#F2EDE4]">
              Life Compass
            </span>
            <p className="text-[11px] text-[#F2EDE4]/60 mt-0.5">
              Powered by North Star IT Solution
            </p>
          </div>
          <span className="font-mono text-xs text-[#E6B87A] tabular-nums">
            Step {step} of 4
          </span>
        </div>

        <div className="h-1 w-full bg-[#F2EDE4]/10 rounded-full overflow-hidden mb-10">
          <div
            className="h-full bg-[#D59E5E] transition-all duration-300"
            style={{width: `${(step / 4) * 100}%`}}
          />
        </div>

        <div className="rounded-2xl bg-[#F5F1E9] text-[#1F241E] p-7 sm:p-10">
          {step === 1 && (
            <div>
              <p className="text-xs font-semibold tracking-widest text-[#B87B3E]">
                01. Focus Areas
              </p>
              <h1 className="mt-2 font-sans text-3xl sm:text-4xl font-bold tracking-tight">
                Welcome, {workspace.profile.displayName}. What matters most this season?
              </h1>
              <p className="mt-2 text-sm text-[#1F241E]/70">
                Choose the areas of life you want to organize and nurture first.
              </p>

              <div className="mt-6 grid grid-cols-2 gap-3">
                {GOAL_CATEGORIES.map((cat) => {
                  const selected = interests.includes(cat);
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => toggleInterest(cat)}
                      className={`px-4 py-3 text-left text-sm font-medium rounded-xl border transition-colors flex items-center justify-between cursor-pointer ${
                        selected
                          ? 'bg-[#213026] text-[#F2EDE4] border-[#213026]'
                          : 'bg-white text-[#1F241E] border-[#1F241E]/15 hover:border-[#1F241E]/40'
                      }`}
                    >
                      <span>{cat}</span>
                      {selected && <Check className="w-4 h-4 text-[#D59E5E] shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {step === 2 && (
            <div>
              <p className="text-xs font-semibold tracking-widest text-[#B87B3E]">
                02. Vision & Values
              </p>
              <h1 className="mt-2 font-sans text-3xl sm:text-4xl font-bold tracking-tight">
                Anchor your north star.
              </h1>
              <p className="mt-2 text-sm text-[#1F241E]/70">
                A concise vision statement keeps your daily decisions aligned when weeks get busy.
              </p>

              <div className="mt-6 space-y-5">
                <div>
                  <label className="block text-xs font-medium text-[#1F241E]/80 mb-1.5">
                    Personal Vision Statement
                  </label>
                  <textarea
                    rows={3}
                    value={visionStatement}
                    onChange={(e) => setVisionStatement(e.target.value)}
                    placeholder="Describe the life and rhythm you are intentionally designing..."
                    className="w-full px-4 py-3 text-sm rounded-xl bg-white border border-[#1F241E]/15 focus:outline-none focus:border-[#213026] leading-relaxed"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="text-xs font-medium text-[#1F241E]/80">
                      Core Values (Select up to 5)
                    </label>
                    <span className="font-mono text-xs text-[#1F241E]/55 tabular-nums">
                      {coreValues.length}/5
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {VALUE_OPTIONS.map((val) => {
                      const active = coreValues.includes(val);
                      return (
                        <button
                          key={val}
                          type="button"
                          onClick={() => toggleValue(val)}
                          className={`px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#213026] text-[#F2EDE4] border-[#213026]'
                              : 'bg-white text-[#1F241E]/80 border-[#1F241E]/15 hover:border-[#1F241E]/40'
                          }`}
                        >
                          {val}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}

          {step === 3 && (
            <div>
              <p className="text-xs font-semibold tracking-widest text-[#B87B3E]">
                03. First Meaningful Goal
              </p>
              <h1 className="mt-2 font-sans text-3xl sm:text-4xl font-bold tracking-tight">
                Set one clear destination.
              </h1>
              <p className="mt-2 text-sm text-[#1F241E]/70">
                We will create your first Daily One Step automatically so you can begin with momentum.
              </p>

              <div className="mt-6 space-y-4">
                <div>
                  <label className="block text-xs font-medium text-[#1F241E]/80 mb-1.5">
                    Goal Title
                  </label>
                  <input
                    type="text"
                    value={goalTitle}
                    onChange={(e) => setGoalTitle(e.target.value)}
                    placeholder="e.g., Launch my independent consulting practice"
                    className="w-full px-4 py-2.5 text-sm rounded-xl bg-white border border-[#1F241E]/15 focus:outline-none focus:border-[#213026]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[#1F241E]/80 mb-1.5">
                      Category
                    </label>
                    <select
                      value={goalCategory}
                      onChange={(e) => setGoalCategory(e.target.value as GoalCategory)}
                      className="w-full px-3 py-2.5 text-sm rounded-xl bg-white border border-[#1F241E]/15 focus:outline-none focus:border-[#213026]"
                    >
                      {GOAL_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#1F241E]/80 mb-1.5">
                      Time Horizon
                    </label>
                    <select
                      value={goalHorizon}
                      onChange={(e) => setGoalHorizon(e.target.value as GoalHorizon)}
                      className="w-full px-3 py-2.5 text-sm rounded-xl bg-white border border-[#1F241E]/15 focus:outline-none focus:border-[#213026]"
                    >
                      <option value="Yearly">Yearly</option>
                      <option value="Quarterly">Quarterly</option>
                      <option value="Monthly">Monthly</option>
                      <option value="Weekly">Weekly</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#1F241E]/80 mb-1.5">
                      Target Date
                    </label>
                    <input
                      type="date"
                      value={goalTargetDate}
                      onChange={(e) => setGoalTargetDate(e.target.value)}
                      className="w-full px-3 py-2.5 text-sm rounded-xl bg-white border border-[#1F241E]/15 focus:outline-none focus:border-[#213026]"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {step === 4 && (
            <div>
              <p className="text-xs font-semibold tracking-widest text-[#B87B3E]">
                04. Optional Personal Astrology
              </p>
              <h1 className="mt-2 font-sans text-3xl sm:text-4xl font-bold tracking-tight">
                Add birth details for reflective insights?
              </h1>
              <p className="mt-2 text-sm text-[#1F241E]/70 leading-relaxed">
                Completely optional. If enabled, LIFE COMPASS computes your Western natal chart and moon calendar strictly as contemplative reflection—never scientific prediction.
              </p>

              <div className="mt-5 flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setIncludeAstrology(true)}
                  className={`flex-1 py-2.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                    includeAstrology
                      ? 'bg-[#213026] text-[#F2EDE4] border-[#213026]'
                      : 'bg-white text-[#1F241E] border-[#1F241E]/15'
                  }`}
                >
                  Enable Personal Astrology
                </button>
                <button
                  type="button"
                  onClick={() => setIncludeAstrology(false)}
                  className={`flex-1 py-2.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                    !includeAstrology
                      ? 'bg-[#213026] text-[#F2EDE4] border-[#213026]'
                      : 'bg-white text-[#1F241E] border-[#1F241E]/15'
                  }`}
                >
                  Skip for Now
                </button>
              </div>

              {includeAstrology && (
                <div className="mt-5 space-y-4 pt-5 border-t border-[#1F241E]/12">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-[#1F241E]/80 mb-1.5">
                        Birth Date
                      </label>
                      <input
                        type="date"
                        value={birthDate}
                        onChange={(e) => setBirthDate(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-white border border-[#1F241E]/15"
                      />
                    </div>
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="text-xs font-medium text-[#1F241E]/80">Birth Time</label>
                        <label className="inline-flex items-center gap-1.5 text-xs text-[#1F241E]/65 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={birthTimeUnknown}
                            onChange={(e) => setBirthTimeUnknown(e.target.checked)}
                          />
                          Unknown
                        </label>
                      </div>
                      <input
                        type="time"
                        value={birthTime}
                        disabled={birthTimeUnknown}
                        onChange={(e) => setBirthTime(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-white border border-[#1F241E]/15 disabled:opacity-45"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#1F241E]/80 mb-1.5">
                      Birth City (for Rising Sign & Local Sidereal Time)
                    </label>
                    <select
                      value={selectedCityName}
                      onChange={(e) => setSelectedCityName(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-white border border-[#1F241E]/15"
                    >
                      <optgroup label="Myanmar (MMT · UTC+6:30)">
                        {MYANMAR_CITIES.map((c) => (
                          <option key={`${c.city}-${c.country}`} value={c.city}>
                            {c.city}, {c.country} ({formatUtcOffset(c.utcOffsetHours)})
                          </option>
                        ))}
                      </optgroup>
                      <optgroup label="International Cities">
                        {INTERNATIONAL_CITIES.map((c) => (
                          <option key={`${c.city}-${c.country}`} value={c.city}>
                            {c.city}, {c.country} ({formatUtcOffset(c.utcOffsetHours)})
                          </option>
                        ))}
                      </optgroup>
                    </select>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Footer controls */}
          <div className="mt-8 pt-6 border-t border-[#1F241E]/12 flex items-center justify-between gap-4">
            {step > 1 ? (
              <button
                type="button"
                onClick={() => setStep((s) => s - 1)}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-[#1F241E]/75 hover:text-[#1F241E] cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back
              </button>
            ) : (
              <button
                type="button"
                onClick={() => finishOnboarding(true)}
                className="text-xs text-[#1F241E]/60 hover:text-[#1F241E] cursor-pointer"
              >
                Skip setup
              </button>
            )}

            {step < 4 ? (
              <button
                type="button"
                onClick={() => setStep((s) => s + 1)}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold rounded-lg bg-[#213026] text-[#F2EDE4] hover:bg-[#2B3E31] transition-colors cursor-pointer"
              >
                Continue
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => finishOnboarding(!includeAstrology)}
                className="inline-flex items-center gap-2 px-6 py-2.5 text-xs font-semibold rounded-lg bg-[#213026] text-[#F2EDE4] hover:bg-[#2B3E31] transition-colors cursor-pointer"
              >
                Enter My Workspace
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
