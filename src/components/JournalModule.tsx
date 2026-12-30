import React, {useMemo, useState} from 'react';
import {Lock, Plus, RefreshCw, Search, Sparkles, Trash2} from 'lucide-react';
import type {
  JournalEntry,
  JournalEntryType,
  MoodType,
  UserWorkspace,
} from '../types/compass';
import {formatISODate} from '../lib/astrology';
import {uid} from '../lib/storage';

interface JournalModuleProps {
  workspace: UserWorkspace;
  onUpdateWorkspace: (updater: (prev: UserWorkspace) => UserWorkspace) => void;
}

const ENTRY_TYPES: JournalEntryType[] = [
  'Daily',
  'Gratitude',
  'Weekly Review',
  'Monthly Reflection',
];
const MOODS: MoodType[] = ['Grounded', 'Inspired', 'Calm', 'Stretched', 'Reflective'];

export const JournalModule: React.FC<JournalModuleProps> = ({
  workspace,
  onUpdateWorkspace,
}) => {
  const [selectedId, setSelectedId] = useState<string | 'new'>(
    workspace.journalEntries[0]?.id || 'new'
  );
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'All' | JournalEntryType>('All');

  // Composer state
  const activeEntry =
    selectedId !== 'new'
      ? workspace.journalEntries.find((e) => e.id === selectedId) || null
      : null;

  const [date, setDate] = useState(activeEntry?.date || formatISODate(new Date()));
  const [entryType, setEntryType] = useState<JournalEntryType>(activeEntry?.type || 'Daily');
  const [title, setTitle] = useState(activeEntry?.title || '');
  const [content, setContent] = useState(activeEntry?.content || '');
  const [gratitude1, setGratitude1] = useState(activeEntry?.gratitude[0] || '');
  const [gratitude2, setGratitude2] = useState(activeEntry?.gratitude[1] || '');
  const [gratitude3, setGratitude3] = useState(activeEntry?.gratitude[2] || '');
  const [mood, setMood] = useState<MoodType>(activeEntry?.mood || 'Grounded');
  const [energy, setEnergy] = useState<1 | 2 | 3 | 4 | 5>(activeEntry?.energy || 4);
  const [savedNotice, setSavedNotice] = useState('');
  const [reviewLoading, setReviewLoading] = useState(false);
  const [reviewError, setReviewError] = useState('');

  const loadEntryIntoEditor = (entry: JournalEntry) => {
    setSelectedId(entry.id);
    setDate(entry.date);
    setEntryType(entry.type);
    setTitle(entry.title);
    setContent(entry.content);
    setGratitude1(entry.gratitude[0] || '');
    setGratitude2(entry.gratitude[1] || '');
    setGratitude3(entry.gratitude[2] || '');
    setMood(entry.mood);
    setEnergy(entry.energy);
    setSavedNotice('');
  };

  const startNewEntry = (defaultType: JournalEntryType = 'Daily') => {
    setSelectedId('new');
    setDate(formatISODate(new Date()));
    setEntryType(defaultType);
    setTitle('');
    setContent('');
    setGratitude1('');
    setGratitude2('');
    setGratitude3('');
    setMood('Grounded');
    setEnergy(4);
    setSavedNotice('');
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() && !content.trim()) return;
    const gratitude = [gratitude1, gratitude2, gratitude3].map((g) => g.trim()).filter(Boolean);
    const nowIso = new Date().toISOString();

    if (selectedId === 'new') {
      const id = uid('jrn');
      const created: JournalEntry = {
        id,
        date,
        type: entryType,
        title: title.trim() || `${entryType} — ${date}`,
        content: content.trim(),
        gratitude,
        mood,
        energy,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      onUpdateWorkspace((prev) => ({
        ...prev,
        journalEntries: [created, ...prev.journalEntries],
      }));
      setSelectedId(id);
    } else {
      onUpdateWorkspace((prev) => ({
        ...prev,
        journalEntries: prev.journalEntries.map((item) =>
          item.id === selectedId
            ? {
                ...item,
                date,
                type: entryType,
                title: title.trim() || `${entryType} — ${date}`,
                content: content.trim(),
                gratitude,
                mood,
                energy,
                updatedAt: nowIso,
              }
            : item
        ),
      }));
    }
    setSavedNotice('Entry saved privately.');
    setTimeout(() => setSavedNotice(''), 2500);
  };

  const handleDelete = (id: string) => {
    onUpdateWorkspace((prev) => ({
      ...prev,
      journalEntries: prev.journalEntries.filter((e) => e.id !== id),
    }));
    startNewEntry();
  };

  const handleGenerateWeeklyReview = async () => {
    setReviewLoading(true);
    setReviewError('');
    try {
      const res = await fetch('/api/coach/weekly-review', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          authorizedContext: {
            userName: workspace.profile.displayName,
            goals: workspace.profile.privacy.aiAccessGoals ? workspace.goals : undefined,
            tasks: workspace.profile.privacy.aiAccessTasks ? workspace.tasks : undefined,
            habits: workspace.profile.privacy.aiAccessHabits
              ? workspace.habits.map((h) => ({
                  name: h.name,
                  category: h.category,
                  streak: 0,
                  completedToday: false,
                }))
              : undefined,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not draft weekly review.');
      startNewEntry('Weekly Review');
      setTitle(data.headline || `Weekly Review — ${formatISODate(new Date())}`);
      const drafted = [
        'WINS & PROGRESS:',
        ...(data.wins || []).map((w: string) => `- ${w}`),
        '',
        'GENTLE ADJUSTMENTS:',
        ...(data.adjustments || []).map((a: string) => `- ${a}`),
        '',
        `HABIT IDEA: ${data.habitSuggestion || ''}`,
        '',
        'REFLECTION PROMPTS:',
        ...(data.reflectionPrompts || []).map((q: string) => `- ${q}`),
      ].join('\n');
      setContent(drafted);
    } catch (err) {
      setReviewError(err instanceof Error ? err.message : 'Unable to reach AI Coach.');
    } finally {
      setReviewLoading(false);
    }
  };

  const filteredEntries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return workspace.journalEntries.filter((e) => {
      if (typeFilter !== 'All' && e.type !== typeFilter) return false;
      if (!q) return true;
      return (
        e.title.toLowerCase().includes(q) ||
        e.content.toLowerCase().includes(q) ||
        e.mood.toLowerCase().includes(q)
      );
    });
  }, [workspace.journalEntries, search, typeFilter]);

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#1F241E]/10 dark:border-[#F2EDE4]/10">
        <div>
          <p className="text-xs font-medium tracking-widest text-[#B87B3E] dark:text-[#D59E5E] inline-flex items-center gap-1.5">
            <Lock className="w-3 h-3" />
            Private to Your Account
          </p>
          <h1 className="mt-1 font-sans text-3xl sm:text-4xl font-bold tracking-tight">Personal Journal</h1>
          <p className="mt-1.5 text-sm text-[#1F241E]/65 dark:text-[#F2EDE4]/65">
            Capture daily reflections, gratitude, mood & energy check-ins, and weekly reviews.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleGenerateWeeklyReview}
            disabled={reviewLoading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-[#1F241E]/20 dark:border-[#D59E5E]/40 hover:bg-[#1F241E]/5 dark:hover:bg-[#D59E5E]/10 cursor-pointer"
          >
            {reviewLoading ? (
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Sparkles className="w-3.5 h-3.5 text-[#D59E5E]" />
            )}
            Draft Weekly Review
          </button>
          <button
            type="button"
            onClick={() => startNewEntry('Daily')}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#213026] text-[#F2EDE4] dark:bg-[#D59E5E] dark:text-[#18231C] cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            New Entry
          </button>
        </div>
      </div>

      {reviewError && (
        <div className="p-3 rounded-xl bg-red-900/10 border border-red-900/20 text-xs text-red-900 dark:text-red-200">
          {reviewError}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Search & Archive List */}
        <aside className="lg:col-span-4 rounded-2xl bg-[#FCFBF8] dark:bg-[#1F1D19] border border-[#1F241E]/10 dark:border-[#F2EDE4]/10 p-5 space-y-4">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#1F241E]/40 dark:text-[#F2EDE4]/40" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search private entries..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl bg-[#F5F1E9] dark:bg-[#151412] border border-[#1F241E]/12 dark:border-[#F2EDE4]/12 focus:outline-none focus:border-[#B87B3E]"
            />
          </div>

          <div className="flex flex-wrap gap-1">
            {(['All', ...ENTRY_TYPES] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTypeFilter(t)}
                className={`px-2.5 py-1 text-[11px] font-medium rounded-md cursor-pointer ${
                  typeFilter === t
                    ? 'bg-[#213026] text-[#F2EDE4] dark:bg-[#D59E5E] dark:text-[#18231C]'
                    : 'text-[#1F241E]/65 dark:text-[#F2EDE4]/65 hover:bg-[#1F241E]/6'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          {filteredEntries.length === 0 ? (
            <p className="py-8 text-center text-xs text-[#1F241E]/55 dark:text-[#F2EDE4]/55">
              No journal entries match your filter.
            </p>
          ) : (
            <ul className="divide-y divide-[#1F241E]/8 dark:divide-[#F2EDE4]/8 max-h-[540px] overflow-y-auto">
              {filteredEntries.map((entry) => {
                const active = selectedId === entry.id;
                return (
                  <li key={entry.id}>
                    <button
                      type="button"
                      onClick={() => loadEntryIntoEditor(entry)}
                      className={`w-full text-left py-3.5 px-2.5 rounded-lg transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#1F241E]/6 dark:bg-[#1F241E]/80'
                          : 'hover:bg-[#1F241E]/[0.03] dark:hover:bg-[#F2EDE4]/[0.03]'
                      }`}
                    >
                      <p className="font-mono text-[11px] text-[#1F241E]/55 dark:text-[#D59E5E] tabular-nums">
                        {entry.date} · {entry.type} · {entry.mood}
                      </p>
                      <p className="mt-0.5 text-sm font-medium truncate">{entry.title}</p>
                      <p className="mt-1 text-xs text-[#1F241E]/65 dark:text-[#F2EDE4]/65 line-clamp-2">
                        {entry.content}
                      </p>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </aside>

        {/* Right: Editorial Composer */}
        <form
          onSubmit={handleSave}
          className="lg:col-span-8 rounded-2xl bg-[#FCFBF8] dark:bg-[#1F1D19] border border-[#1F241E]/10 dark:border-[#F2EDE4]/10 p-6 sm:p-8 space-y-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#1F241E]/10 dark:border-[#F2EDE4]/10">
            <div className="flex flex-wrap items-center gap-3">
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="px-3 py-1.5 text-xs font-mono rounded-lg bg-[#F5F1E9] dark:bg-[#151412] border border-[#1F241E]/12 dark:border-[#F2EDE4]/12"
              />
              <select
                value={entryType}
                onChange={(e) => setEntryType(e.target.value as JournalEntryType)}
                className="px-3 py-1.5 text-xs rounded-lg bg-[#F5F1E9] dark:bg-[#151412] border border-[#1F241E]/12 dark:border-[#F2EDE4]/12"
              >
                {ENTRY_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            {selectedId !== 'new' && (
              <button
                type="button"
                onClick={() => handleDelete(selectedId)}
                className="inline-flex items-center gap-1 text-xs text-red-700 dark:text-red-300 hover:underline cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete
              </button>
            )}
          </div>

          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Title this reflection..."
            className="w-full font-sans text-2xl sm:text-3xl font-bold tracking-tight bg-transparent focus:outline-none placeholder:text-xl sm:placeholder:text-2xl placeholder:font-semibold placeholder:text-[#1F241E]/30 dark:placeholder:text-[#F2EDE4]/30"
          />

          {/* Mood & Energy Check-in */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
            <div>
              <p className="text-xs font-medium text-[#1F241E]/65 dark:text-[#F2EDE4]/65 mb-2">
                Mood Check-In
              </p>
              <div className="flex flex-wrap gap-1.5">
                {MOODS.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMood(m)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                      mood === m
                        ? 'bg-[#213026] text-[#F2EDE4] border-[#213026] dark:bg-[#D59E5E] dark:text-[#18231C] dark:border-[#D59E5E]'
                        : 'border-[#1F241E]/15 dark:border-[#F2EDE4]/15'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <p className="text-xs font-medium text-[#1F241E]/65 dark:text-[#F2EDE4]/65 mb-2">
                Energy Level ({energy}/5)
              </p>
              <div className="flex gap-1.5">
                {([1, 2, 3, 4, 5] as const).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setEnergy(lvl)}
                    className={`flex-1 py-1.5 text-xs font-mono rounded-lg border cursor-pointer ${
                      energy === lvl
                        ? 'bg-[#213026] text-[#E6B87A] border-[#213026] dark:bg-[#95AD95] dark:text-[#1F241E]'
                        : 'border-[#1F241E]/15 dark:border-[#F2EDE4]/15'
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Reflection Prose */}
          <div>
            <label className="block text-xs font-medium text-[#1F241E]/65 dark:text-[#F2EDE4]/65 mb-2">
              Reflection
            </label>
            <textarea
              rows={8}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Write freely. What went well, what felt heavy, and what deserves your attention next?"
              className="w-full px-4 py-3 text-sm leading-relaxed rounded-xl bg-[#F5F1E9] dark:bg-[#151412] border border-[#1F241E]/12 dark:border-[#F2EDE4]/12 focus:outline-none focus:border-[#B87B3E]"
            />
          </div>

          {/* Gratitude Lines */}
          <div className="space-y-2.5">
            <p className="text-xs font-medium text-[#1F241E]/65 dark:text-[#F2EDE4]/65">
              Three Quiet Gratitudes (Optional)
            </p>
            {[
              [gratitude1, setGratitude1, '1. Something steady or restorative today...'],
              [gratitude2, setGratitude2, '2. Someone or a moment you appreciated...'],
              [gratitude3, setGratitude3, '3. One small win worth noticing...'],
            ].map(([val, setter, placeholder], idx) => (
              <input
                key={idx}
                type="text"
                value={val as string}
                onChange={(e) => (setter as React.Dispatch<React.SetStateAction<string>>)(e.target.value)}
                placeholder={placeholder as string}
                className="w-full px-3.5 py-2 text-xs rounded-lg bg-[#F5F1E9] dark:bg-[#151412] border border-[#1F241E]/10 dark:border-[#F2EDE4]/10 focus:outline-none focus:border-[#B87B3E]"
              />
            ))}
          </div>

          <div className="flex items-center justify-between pt-4 border-t border-[#1F241E]/10 dark:border-[#F2EDE4]/10">
            <span className="text-xs text-[#6D826E] dark:text-[#95AD95]">
              {savedNotice || 'Stored strictly in your private account workspace.'}
            </span>
            <button
              type="submit"
              className="px-6 py-2.5 text-xs font-semibold rounded-lg bg-[#213026] text-[#F2EDE4] dark:bg-[#D59E5E] dark:text-[#18231C] cursor-pointer"
            >
              {selectedId === 'new' ? 'Save Entry' : 'Update Entry'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
