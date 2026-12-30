import React, {useEffect, useMemo, useRef, useState} from 'react';
import {AlertCircle, Plus, Send, ShieldCheck, Trash2} from 'lucide-react';
import type {
  AIConversation,
  CoachMessage,
  PrivacySettings,
  UserWorkspace,
} from '../types/compass';
import {computeCurrentSky, computeNatalChart, formatISODate} from '../lib/astrology';
import {calculateHabitStreak, uid} from '../lib/storage';

interface AICoachModuleProps {
  workspace: UserWorkspace;
  onUpdateWorkspace: (updater: (prev: UserWorkspace) => UserWorkspace) => void;
}

const COACHING_PROMPTS = [
  {
    label: 'Clarify my main goal',
    prompt:
      'Help me clarify my highest-priority active goal and identify the single clearest milestone for the next two weeks.',
  },
  {
    label: 'Plan today’s Top 3',
    prompt:
      'Based on my authorized goals and open tasks, recommend a calm Top 3 for today and one 30-minute One Important Step.',
  },
  {
    label: 'Weekly progress review',
    prompt:
      'Guide me through a brief weekly review of my progress, habit momentum, and one gentle adjustment for next week.',
  },
  {
    label: 'Improve habit consistency',
    prompt:
      'Look at my current habits and suggest practical friction-reducing tweaks so they feel sustainable on busy days.',
  },
  {
    label: 'Evening reflection prompt',
    prompt:
      'Offer three thoughtful, grounded reflection questions for tonight’s journal based on what I am currently working toward.',
  },
];

const PERMISSION_ITEMS: Array<{key: keyof Omit<PrivacySettings, 'showAstrologyOnDashboard'>; label: string}> = [
  {key: 'aiAccessVision', label: 'Vision & Values'},
  {key: 'aiAccessGoals', label: 'Goals'},
  {key: 'aiAccessTasks', label: 'Tasks'},
  {key: 'aiAccessHabits', label: 'Habits'},
  {key: 'aiAccessJournal', label: 'Journal Moods'},
  {key: 'aiAccessAstrology', label: 'Astrology Themes'},
];

export const AICoachModule: React.FC<AICoachModuleProps> = ({
  workspace,
  onUpdateWorkspace,
}) => {
  const [activeConvId, setActiveConvId] = useState<string>(
    workspace.aiConversations[0]?.id || ''
  );
  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [streamingText, setStreamingText] = useState('');
  const [error, setError] = useState('');
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const activeConversation = useMemo(
    () => workspace.aiConversations.find((c) => c.id === activeConvId) || null,
    [workspace.aiConversations, activeConvId]
  );

  useEffect(() => {
    bottomRef.current?.scrollIntoView({behavior: 'smooth'});
  }, [activeConversation?.messages.length, streamingText]);

  const togglePermission = (key: keyof Omit<PrivacySettings, 'showAstrologyOnDashboard'>) => {
    onUpdateWorkspace((prev) => ({
      ...prev,
      profile: {
        ...prev.profile,
        privacy: {
          ...prev.profile.privacy,
          [key]: !prev.profile.privacy[key],
        },
      },
    }));
  };

  const buildAuthorizedContext = () => {
    const p = workspace.profile.privacy;
    const todayISO = formatISODate(new Date());
    const sky = p.aiAccessAstrology ? computeCurrentSky(new Date()) : null;
    const natal =
      p.aiAccessAstrology && workspace.birthProfile.enabled
        ? computeNatalChart(workspace.birthProfile)
        : null;

    return {
      userName: workspace.profile.displayName,
      vision: p.aiAccessVision
        ? {
            statement: workspace.vision.visionStatement,
            mission: workspace.vision.missionStatement,
            coreValues: workspace.vision.coreValues,
          }
        : undefined,
      goals: p.aiAccessGoals
        ? workspace.goals.map((g) => ({
            title: g.title,
            category: g.category,
            horizon: g.horizon,
            progress: g.progress,
            targetDate: g.targetDate,
            priority: g.priority,
          }))
        : undefined,
      tasks: p.aiAccessTasks
        ? workspace.tasks.map((t) => ({
            title: t.title,
            completed: t.completed,
            priority: t.priority,
            isTopPriority: t.isTopPriority,
            dueDate: t.dueDate,
          }))
        : undefined,
      habits: p.aiAccessHabits
        ? workspace.habits.map((h) => ({
            name: h.name,
            category: h.category,
            streak: calculateHabitStreak(h.id, workspace.habitLogs),
            completedToday: workspace.habitLogs.some(
              (l) => l.habitId === h.id && l.date === todayISO && l.completed
            ),
          }))
        : undefined,
      journalSummary: p.aiAccessJournal
        ? workspace.journalEntries.slice(0, 4).map((j) => ({
            date: j.date,
            type: j.type,
            mood: j.mood,
            energy: j.energy,
            excerpt: j.title,
          }))
        : undefined,
      astrology:
        p.aiAccessAstrology && sky
          ? {
              sunSign: natal?.sun.sign.name || sky.sunSign.name,
              moonSign: natal?.moon.sign.name || sky.moonSign.name,
              risingSign: natal?.ascendant?.sign.name,
              currentMoonPhase: `${sky.moonPhaseName} (${sky.moonIllumination}%)`,
              activeRetrogrades: sky.activeRetrogrades.map((r) => r.body),
            }
          : undefined,
    };
  };

  const startNewThread = () => {
    setActiveConvId('');
    setError('');
    setStreamingText('');
  };

  const deleteThread = (id: string) => {
    onUpdateWorkspace((prev) => ({
      ...prev,
      aiConversations: prev.aiConversations.filter((c) => c.id !== id),
    }));
    if (activeConvId === id) setActiveConvId('');
  };

  const sendMessage = async (textOverride?: string) => {
    const text = (textOverride ?? input).trim();
    if (!text || streaming) return;
    setError('');
    setInput('');

    const userMsg: CoachMessage = {
      id: uid('msg'),
      role: 'user',
      content: text,
      timestamp: new Date().toISOString(),
    };

    let convId = activeConvId;
    let priorMessages: CoachMessage[] = [];

    if (!convId || !activeConversation) {
      convId = uid('conv');
      const newConv: AIConversation = {
        id: convId,
        title: text.slice(0, 42) + (text.length > 42 ? '…' : ''),
        updatedAt: new Date().toISOString(),
        messages: [userMsg],
      };
      onUpdateWorkspace((prev) => ({
        ...prev,
        aiConversations: [newConv, ...prev.aiConversations],
      }));
      setActiveConvId(convId);
      priorMessages = [userMsg];
    } else {
      priorMessages = [...activeConversation.messages, userMsg];
      onUpdateWorkspace((prev) => ({
        ...prev,
        aiConversations: prev.aiConversations.map((c) =>
          c.id === convId
            ? {...c, updatedAt: new Date().toISOString(), messages: priorMessages}
            : c
        ),
      }));
    }

    setStreaming(true);
    setStreamingText('');

    try {
      const res = await fetch('/api/coach/chat', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          messages: priorMessages.map((m) => ({role: m.role, content: m.content})),
          authorizedContext: buildAuthorizedContext(),
        }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || `Request failed (${res.status})`);
      }

      const reader = res.body?.getReader();
      if (!reader) throw new Error('Streaming response unavailable.');

      const decoder = new TextDecoder();
      let buffer = '';
      let assembled = '';

      while (true) {
        const {value, done} = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, {stream: true});
        const parts = buffer.split('\n\n');
        buffer = parts.pop() || '';
        for (const chunk of parts) {
          const line = chunk.trim();
          if (!line.startsWith('data:')) continue;
          const payload = JSON.parse(line.replace(/^data:\s*/, ''));
          if (payload.error) throw new Error(payload.error);
          if (payload.text) {
            assembled += payload.text;
            setStreamingText(assembled);
          }
        }
      }

      const assistantMsg: CoachMessage = {
        id: uid('msg'),
        role: 'assistant',
        content: assembled.trim() || 'I am here whenever you would like to continue.',
        timestamp: new Date().toISOString(),
      };

      onUpdateWorkspace((prev) => ({
        ...prev,
        aiConversations: prev.aiConversations.map((c) =>
          c.id === convId
            ? {
                ...c,
                updatedAt: new Date().toISOString(),
                messages: [...c.messages, assistantMsg],
              }
            : c
        ),
      }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach AI Life Coach.');
    } finally {
      setStreaming(false);
      setStreamingText('');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#1F241E]/10 dark:border-[#F2EDE4]/10">
        <div>
          <p className="text-xs font-medium tracking-widest text-[#B87B3E] dark:text-[#D59E5E]">
            Reflective Guidance · Strict Data Authorization
          </p>
          <h1 className="mt-1 font-sans text-3xl sm:text-4xl font-bold tracking-tight">AI Life Coach</h1>
          <p className="mt-1.5 text-sm text-[#1F241E]/65 dark:text-[#F2EDE4]/65 max-w-2xl">
            Clarify goals, plan realistic next steps, and run weekly reviews using only the modules you authorize below.
          </p>
        </div>

        <button
          type="button"
          onClick={startNewThread}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#213026] text-[#F2EDE4] dark:bg-[#D59E5E] dark:text-[#18231C] whitespace-nowrap shrink-0 self-start md:self-auto cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          New Session
        </button>
      </div>

      {/* Explicit Data Authorization Controls */}
      <div className="rounded-xl bg-[#FCFBF8] dark:bg-[#1F1D19] border border-[#1F241E]/10 dark:border-[#F2EDE4]/10 p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2 text-xs font-medium">
          <ShieldCheck className="w-4 h-4 text-[#6D826E] dark:text-[#95AD95] shrink-0" />
          <span>Authorized Context:</span>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-xs">
          {PERMISSION_ITEMS.map((item) => (
            <label
              key={item.key}
              className="inline-flex items-center gap-1.5 cursor-pointer select-none"
            >
              <input
                type="checkbox"
                checked={workspace.profile.privacy[item.key]}
                onChange={() => togglePermission(item.key)}
              />
              <span className="text-[#1F241E]/80 dark:text-[#F2EDE4]/80">{item.label}</span>
            </label>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Session History */}
        <aside className="lg:col-span-3 rounded-2xl bg-[#FCFBF8] dark:bg-[#1F1D19] border border-[#1F241E]/10 dark:border-[#F2EDE4]/10 p-4 space-y-3">
          <p className="text-xs font-semibold text-[#1F241E]/60 dark:text-[#F2EDE4]/60 px-1">
            Coaching Sessions
          </p>
          {workspace.aiConversations.length === 0 ? (
            <p className="text-xs text-[#1F241E]/50 dark:text-[#F2EDE4]/50 px-1 py-4">
              Your coaching conversations will appear here.
            </p>
          ) : (
            <ul className="space-y-1 max-h-[460px] overflow-y-auto">
              {workspace.aiConversations.map((conv) => (
                <li
                  key={conv.id}
                  className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-xs transition-colors ${
                    conv.id === activeConvId
                      ? 'bg-[#213026] text-[#F2EDE4] dark:bg-[#213026]'
                      : 'hover:bg-[#1F241E]/6 dark:hover:bg-[#F2EDE4]/6'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setActiveConvId(conv.id)}
                    className="flex-1 text-left truncate cursor-pointer"
                  >
                    {conv.title}
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteThread(conv.id)}
                    className="opacity-50 hover:opacity-100 hover:text-red-400 cursor-pointer"
                    aria-label={`Delete ${conv.title}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </aside>

        {/* Main Chat Surface */}
        <div className="lg:col-span-9 rounded-2xl bg-[#FCFBF8] dark:bg-[#1F1D19] border border-[#1F241E]/10 dark:border-[#F2EDE4]/10 flex flex-col h-[580px]">
          <div className="flex-1 overflow-y-auto p-6 space-y-5">
            {(!activeConversation || activeConversation.messages.length === 0) && !streaming ? (
              <div className="h-full flex flex-col justify-center max-w-xl mx-auto text-center">
                <h2 className="font-sans text-2xl sm:text-3xl font-bold tracking-tight">
                  How can we bring clarity to your week?
                </h2>
                <p className="mt-2 text-xs text-[#1F241E]/65 dark:text-[#F2EDE4]/65 leading-relaxed">
                  Your coach offers realistic next steps and reflection questions—never deterministic predictions or decisions on your behalf.
                </p>
                <div className="mt-6 flex flex-wrap justify-center gap-2">
                  {COACHING_PROMPTS.map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => sendMessage(item.prompt)}
                      className="px-3.5 py-2 text-xs font-medium rounded-lg border border-[#1F241E]/15 dark:border-[#F2EDE4]/15 hover:border-[#B87B3E] hover:bg-[#1F241E]/[0.03] dark:hover:bg-[#F2EDE4]/[0.04] transition-colors cursor-pointer"
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <>
                {activeConversation?.messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[82%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                        msg.role === 'user'
                          ? 'bg-[#213026] text-[#F2EDE4] dark:bg-[#D59E5E] dark:text-[#18231C]'
                          : 'bg-[#F5F1E9] dark:bg-[#151412] text-[#1F241E] dark:text-[#F2EDE4] border border-[#1F241E]/10 dark:border-[#F2EDE4]/10'
                      }`}
                    >
                      {msg.content}
                    </div>
                  </div>
                ))}
                {streaming && (
                  <div className="flex justify-start">
                    <div className="max-w-[82%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap bg-[#F5F1E9] dark:bg-[#151412] border border-[#D59E5E]/30">
                      {streamingText || 'Thinking through your authorized context...'}
                    </div>
                  </div>
                )}
                <div ref={bottomRef} />
              </>
            )}
          </div>

          {error && (
            <div className="mx-6 mb-3 p-3 rounded-lg bg-red-900/12 border border-red-900/25 text-xs text-red-900 dark:text-red-200 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
            className="p-4 border-t border-[#1F241E]/10 dark:border-[#F2EDE4]/10 flex gap-2.5"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask for goal breakdown, daily priority clarity, or a weekly reflection..."
              disabled={streaming}
              className="flex-1 px-4 py-2.5 text-sm rounded-xl bg-[#F5F1E9] dark:bg-[#151412] border border-[#1F241E]/12 dark:border-[#F2EDE4]/12 focus:outline-none focus:border-[#B87B3E]"
            />
            <button
              type="submit"
              disabled={streaming || !input.trim()}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-semibold rounded-xl bg-[#213026] text-[#F2EDE4] dark:bg-[#D59E5E] dark:text-[#18231C] disabled:opacity-50 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              Send
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
