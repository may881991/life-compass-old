import React, {useEffect, useState} from 'react';
import {Compass, Plus, Trash2, Upload} from 'lucide-react';
import {
  GOAL_CATEGORIES,
  type GoalCategory,
  type NavSection,
  type UserWorkspace,
} from '../types/compass';
import {uid} from '../lib/storage';

interface VisionModuleProps {
  workspace: UserWorkspace;
  onUpdateWorkspace: (updater: (prev: UserWorkspace) => UserWorkspace) => void;
  onNavigate: (section: NavSection) => void;
}

export const VisionModule: React.FC<VisionModuleProps> = ({
  workspace,
  onUpdateWorkspace,
  onNavigate,
}) => {
  const [visionDraft, setVisionDraft] = useState(workspace.vision.visionStatement);
  const [missionDraft, setMissionDraft] = useState(workspace.vision.missionStatement);
  const [newValue, setNewValue] = useState('');
  const [savedNotice, setSavedNotice] = useState(false);

  // Keep local drafts aligned when workspace hydrates or switches accounts
  useEffect(() => {
    setVisionDraft(workspace.vision.visionStatement);
  }, [workspace.userId, workspace.vision.visionStatement]);

  useEffect(() => {
    setMissionDraft(workspace.vision.missionStatement);
  }, [workspace.userId, workspace.vision.missionStatement]);

  // New Vision Board Item form
  const [showAddBoard, setShowAddBoard] = useState(false);
  const [vbTitle, setVbTitle] = useState('');
  const [vbCaption, setVbCaption] = useState('');
  const [vbCategory, setVbCategory] = useState<GoalCategory>('Personal Development');
  const [vbImageUrl, setVbImageUrl] = useState('');
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  const saveStatements = (showToast = true) => {
    const nextVision = visionDraft.trim();
    const nextMission = missionDraft.trim();
    if (
      nextVision === workspace.vision.visionStatement &&
      nextMission === workspace.vision.missionStatement
    ) {
      if (showToast) {
        setSavedNotice(true);
        setTimeout(() => setSavedNotice(false), 2500);
      }
      return;
    }
    onUpdateWorkspace((prev) => ({
      ...prev,
      vision: {
        ...prev.vision,
        visionStatement: nextVision,
        missionStatement: nextMission,
      },
    }));
    if (showToast) {
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2500);
    }
  };

  const addCoreValue = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newValue.trim();
    if (!clean || workspace.vision.coreValues.includes(clean)) return;
    onUpdateWorkspace((prev) => ({
      ...prev,
      vision: {
        ...prev.vision,
        coreValues: [...prev.vision.coreValues, clean],
      },
    }));
    setNewValue('');
  };

  const removeCoreValue = (val: string) => {
    onUpdateWorkspace((prev) => ({
      ...prev,
      vision: {
        ...prev.vision,
        coreValues: prev.vision.coreValues.filter((v) => v !== val),
      },
    }));
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || file.size > 4 * 1024 * 1024) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      const img = new Image();
      img.onload = () => {
        const maxDim = 720;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const compressed = canvas.toDataURL('image/jpeg', 0.72);
        if (compressed.length <= 135_000) {
          setVbImageUrl(compressed);
        } else {
          setVbImageUrl(canvas.toDataURL('image/jpeg', 0.5));
        }
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  };

  const handleAddBoardCard = (e: React.FormEvent) => {
    e.preventDefault();
    if (!vbTitle.trim()) return;
    onUpdateWorkspace((prev) => ({
      ...prev,
      vision: {
        ...prev.vision,
        visionBoard: [
          ...prev.vision.visionBoard,
          {
            id: uid('vb'),
            title: vbTitle.trim(),
            caption: vbCaption.trim(),
            category: vbCategory,
            imageUrl: vbImageUrl || undefined,
          },
        ],
      },
    }));
    setVbTitle('');
    setVbCaption('');
    setVbImageUrl('');
    setShowAddBoard(false);
  };

  const removeBoardCard = (id: string) => {
    onUpdateWorkspace((prev) => ({
      ...prev,
      vision: {
        ...prev.vision,
        visionBoard: prev.vision.visionBoard.filter((item) => item.id !== id),
      },
    }));
  };

  const horizons: Array<{label: string; count: number; items: string[]}> = [
    {
      label: 'Yearly Goals',
      count: workspace.goals.filter((g) => g.horizon === 'Yearly').length,
      items: workspace.goals.filter((g) => g.horizon === 'Yearly').map((g) => g.title),
    },
    {
      label: 'Quarterly Goals',
      count: workspace.goals.filter((g) => g.horizon === 'Quarterly').length,
      items: workspace.goals.filter((g) => g.horizon === 'Quarterly').map((g) => g.title),
    },
    {
      label: 'Monthly Objectives',
      count: workspace.goals.filter((g) => g.horizon === 'Monthly').length,
      items: workspace.goals.filter((g) => g.horizon === 'Monthly').map((g) => g.title),
    },
    {
      label: 'Weekly & Daily Actions',
      count: workspace.tasks.filter((t) => !t.completed).length,
      items: workspace.tasks.filter((t) => !t.completed).slice(0, 3).map((t) => t.title),
    },
  ];

  return (
    <div className="space-y-10">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#1F241E]/10 dark:border-[#F2EDE4]/10">
        <div>
          <p className="text-xs font-medium tracking-widest text-[#B87B3E] dark:text-[#D59E5E]">
            North Star Architecture
          </p>
          <h1 className="mt-1 font-sans text-3xl sm:text-4xl font-bold tracking-tight">My Vision</h1>
          <p className="mt-1.5 text-sm text-[#1F241E]/65 dark:text-[#F2EDE4]/65 max-w-2xl">
            Clarify who you are becoming, the principles guiding your choices, and how your horizons connect down to daily action.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('goals')}
          className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#213026] text-[#F2EDE4] dark:bg-[#D59E5E] dark:text-[#18231C] whitespace-nowrap shrink-0 self-start sm:self-auto cursor-pointer"
        >
          Align Goals & Projects
        </button>
      </div>

      {/* Vision & Mission Editorial Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 rounded-2xl bg-[#FCFBF8] dark:bg-[#1F1D19] border border-[#1F241E]/10 dark:border-[#F2EDE4]/10 p-6 sm:p-7 space-y-6">
          <div>
            <label className="block text-xs font-semibold tracking-wider text-[#B87B3E] dark:text-[#D59E5E] mb-2">
              Personal Vision Statement
            </label>
            <textarea
              rows={3}
              value={visionDraft}
              onChange={(e) => setVisionDraft(e.target.value)}
              onBlur={() => saveStatements(false)}
              placeholder="Paint a clear picture of the life, work, and rhythm you are designing over the next 3–5 years..."
              className="w-full px-4 py-3 font-sans text-lg sm:text-xl font-medium leading-relaxed rounded-xl bg-[#F5F1E9] dark:bg-[#151412] border border-[#1F241E]/12 dark:border-[#F2EDE4]/12 focus:outline-none focus:border-[#B87B3E]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold tracking-wider text-[#B87B3E] dark:text-[#D59E5E] mb-2">
              Personal Mission
            </label>
            <textarea
              rows={3}
              value={missionDraft}
              onChange={(e) => setMissionDraft(e.target.value)}
              onBlur={() => saveStatements(false)}
              placeholder="How will you show up every week to honor that vision?"
              className="w-full px-4 py-3 text-sm leading-relaxed rounded-xl bg-[#F5F1E9] dark:bg-[#151412] border border-[#1F241E]/12 dark:border-[#F2EDE4]/12 focus:outline-none focus:border-[#B87B3E]"
            />
          </div>

          <div className="flex items-center justify-between pt-2">
            <span className="text-xs text-[#6D826E] dark:text-[#95AD95]">
              {savedNotice ? 'Vision & mission saved.' : 'Refine anytime as your seasons evolve.'}
            </span>
            <button
              type="button"
              onClick={() => saveStatements(true)}
              className="px-5 py-2 text-xs font-semibold rounded-lg bg-[#213026] text-[#F2EDE4] dark:bg-[#D59E5E] dark:text-[#18231C] cursor-pointer"
            >
              Save Statements
            </button>
          </div>
        </div>

        {/* Core Values */}
        <div className="lg:col-span-4 rounded-2xl bg-[#213026] text-[#F2EDE4] border border-[#D59E5E]/20 p-6 flex flex-col justify-between">
          <div>
            <p className="text-xs text-[#D59E5E] font-medium">Guiding Compass</p>
            <h2 className="mt-1 font-sans text-xl sm:text-2xl font-bold tracking-tight">Core Values</h2>
            <p className="mt-1 text-xs text-[#F2EDE4]/65">
              Principles used to evaluate opportunities and protect your calendar.
            </p>

            <ul className="mt-5 divide-y divide-[#F2EDE4]/10">
              {workspace.vision.coreValues.map((val, idx) => (
                <li key={val} className="py-2.5 flex items-center justify-between text-sm">
                  <span>
                    <span className="font-mono text-xs text-[#D59E5E] mr-2.5 tabular-nums">
                      0{idx + 1}
                    </span>
                    {val}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeCoreValue(val)}
                    className="text-[#F2EDE4]/40 hover:text-red-300 transition-colors cursor-pointer"
                    aria-label={`Remove ${val}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <form onSubmit={addCoreValue} className="mt-5 pt-4 border-t border-[#F2EDE4]/10 flex gap-2">
            <input
              type="text"
              value={newValue}
              onChange={(e) => setNewValue(e.target.value)}
              placeholder="Add core value..."
              className="flex-1 px-3 py-2 text-xs rounded-lg bg-[#18231C] border border-[#F2EDE4]/15 text-[#F2EDE4] focus:outline-none focus:border-[#B87B3E]"
            />
            <button
              type="submit"
              className="px-3 py-2 text-xs font-semibold rounded-lg bg-[#D59E5E] text-[#18231C] cursor-pointer"
            >
              Add
            </button>
          </form>
        </div>
      </div>

      {/* Horizon Cascade */}
      <section>
        <h2 className="font-sans text-xl sm:text-2xl font-bold tracking-tight mb-4">Horizon Cascade</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {horizons.map((h, i) => (
            <div
              key={h.label}
              className="rounded-xl bg-[#FCFBF8] dark:bg-[#1F1D19] border border-[#1F241E]/10 dark:border-[#F2EDE4]/10 p-5"
            >
              <div className="flex items-baseline justify-between">
                <span className="text-xs font-medium text-[#1F241E]/65 dark:text-[#F2EDE4]/65">
                  0{i + 1}. {h.label}
                </span>
                <span className="font-mono text-sm font-semibold text-[#B87B3E] dark:text-[#D59E5E] tabular-nums">
                  {h.count}
                </span>
              </div>
              {h.items.length > 0 ? (
                <ul className="mt-3 space-y-1.5 text-xs text-[#1F241E]/80 dark:text-[#F2EDE4]/80">
                  {h.items.slice(0, 3).map((title, idx) => (
                    <li key={idx} className="truncate">
                      · {title}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-xs text-[#1F241E]/45 dark:text-[#F2EDE4]/45">
                  No items mapped yet
                </p>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Visual Vision Board */}
      <section>
        <div className="flex items-center justify-between gap-4 mb-5">
          <div>
            <h2 className="font-sans text-xl sm:text-2xl font-bold tracking-tight">Vision Board</h2>
            <p className="text-xs text-[#1F241E]/60 dark:text-[#F2EDE4]/60 mt-0.5">
              Visual anchors and affirmations representing the texture of your desired future.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowAddBoard((v) => !v)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg border border-[#1F241E]/20 dark:border-[#F2EDE4]/20 hover:bg-[#1F241E]/5 dark:hover:bg-[#F2EDE4]/5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Anchor
          </button>
        </div>

        {showAddBoard && (
          <form
            onSubmit={handleAddBoardCard}
            className="mb-6 rounded-2xl bg-[#FCFBF8] dark:bg-[#1F1D19] border border-[#1F241E]/12 dark:border-[#F2EDE4]/12 p-6 space-y-4"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium mb-1">Anchor Title</label>
                <input
                  type="text"
                  value={vbTitle}
                  onChange={(e) => setVbTitle(e.target.value)}
                  placeholder="e.g., Creative Sabbatical in Kyoto"
                  required
                  className="w-full px-3.5 py-2 text-sm rounded-lg bg-[#F5F1E9] dark:bg-[#151412] border border-[#1F241E]/15 dark:border-[#F2EDE4]/15"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Category</label>
                <select
                  value={vbCategory}
                  onChange={(e) => setVbCategory(e.target.value as GoalCategory)}
                  className="w-full px-3.5 py-2 text-sm rounded-lg bg-[#F5F1E9] dark:bg-[#151412] border border-[#1F241E]/15 dark:border-[#F2EDE4]/15"
                >
                  {GOAL_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Caption / Affirmation</label>
              <input
                type="text"
                value={vbCaption}
                onChange={(e) => setVbCaption(e.target.value)}
                placeholder="What feeling or milestone does this represent?"
                className="w-full px-3.5 py-2 text-sm rounded-lg bg-[#F5F1E9] dark:bg-[#151412] border border-[#1F241E]/15 dark:border-[#F2EDE4]/15"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-4">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-[#B87B3E] dark:text-[#D59E5E] cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>{vbImageUrl ? 'Image attached' : 'Optional: upload image (<1.5MB)'}</span>
                <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
              </label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddBoard(false)}
                  className="px-3 py-2 text-xs text-[#1F241E]/65 dark:text-[#F2EDE4]/65 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#213026] text-[#F2EDE4] dark:bg-[#D59E5E] dark:text-[#18231C] cursor-pointer"
                >
                  Add to Board
                </button>
              </div>
            </div>
          </form>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {workspace.vision.visionBoard.map((item) => {
            const hasValidImage = item.imageUrl && !brokenImages[item.id];
            return (
              <article
                key={item.id}
                className="rounded-2xl overflow-hidden bg-[#FCFBF8] dark:bg-[#1F1D19] border border-[#1F241E]/10 dark:border-[#F2EDE4]/10 flex flex-col"
              >
                <div className="aspect-[4/3] bg-[#1F241E] relative overflow-hidden">
                  {hasValidImage ? (
                    <img
                      src={item.imageUrl}
                      alt={item.title}
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setBrokenImages((prev) => ({...prev, [item.id]: true}))
                      }
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-[#213026] to-[#1F241E]">
                      <Compass className="w-7 h-7 text-[#D59E5E]/75 mb-2" />
                      <p className="font-sans text-lg font-bold tracking-tight text-[#F2EDE4]">{item.title}</p>
                    </div>
                  )}
                </div>
                <div className="p-5 flex-1 flex flex-col justify-between">
                  <div>
                    <p className="text-xs text-[#1F241E]/55 dark:text-[#D59E5E]">
                      {item.category}
                    </p>
                    <h3 className="mt-1 font-sans text-lg font-bold tracking-tight">{item.title}</h3>
                    {item.caption && (
                      <p className="mt-1.5 text-xs text-[#1F241E]/70 dark:text-[#F2EDE4]/70 leading-relaxed">
                        {item.caption}
                      </p>
                    )}
                  </div>
                  <div className="mt-4 pt-3 border-t border-[#1F241E]/8 dark:border-[#F2EDE4]/8 flex justify-end">
                    <button
                      type="button"
                      onClick={() => removeBoardCard(item.id)}
                      className="text-xs text-[#1F241E]/50 dark:text-[#F2EDE4]/50 hover:text-red-600 dark:hover:text-red-300 transition-colors cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
};
