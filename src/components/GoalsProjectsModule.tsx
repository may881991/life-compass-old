import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {
  Background,
  Controls,
  MarkerType,
  MiniMap,
  ReactFlow,
  addEdge,
  useEdgesState,
  useNodesState,
  type Connection,
  type Edge,
  type Node,
} from '@xyflow/react';
import {
  ArrowRight,
  CheckCircle2,
  Circle,
  GitBranch,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  GOAL_CATEGORIES,
  type Goal,
  type GoalCategory,
  type GoalHorizon,
  type GoalStatus,
  type MindMapNodeRecord,
  type PriorityLevel,
  type UserWorkspace,
} from '../types/compass';
import {formatISODate} from '../lib/astrology';
import {uid} from '../lib/storage';

interface GoalsProjectsModuleProps {
  workspace: UserWorkspace;
  onUpdateWorkspace: (updater: (prev: UserWorkspace) => UserWorkspace) => void;
}

type ModuleTab = 'goals' | 'projects' | 'mindmap';
type MindMapSurface = 'white' | 'paper' | 'slate';

const MIND_MAP_SURFACES: Record<
  MindMapSurface,
  {label: string; bg: string; dotColor: string; edgeColor: string; maskColor: string}
> = {
  white: {
    label: 'White',
    bg: '#FFFFFF',
    dotColor: '#CBD5E1',
    edgeColor: '#1D4D35',
    maskColor: 'rgba(15, 23, 42, 0.08)',
  },
  paper: {
    label: 'Paper',
    bg: '#F4EFE6',
    dotColor: '#C7BDA9',
    edgeColor: '#1D4D35',
    maskColor: 'rgba(31, 36, 30, 0.1)',
  },
  slate: {
    label: 'Dark',
    bg: '#18201C',
    dotColor: 'rgba(242, 237, 228, 0.22)',
    edgeColor: '#F0B96B',
    maskColor: 'rgba(242, 237, 228, 0.12)',
  },
};

function mapRecordToFlowNode(rec: MindMapNodeRecord): Node {
  const palette: Record<MindMapNodeRecord['type'], {bg: string; border: string; color: string}> = {
    vision: {bg: '#213026', border: '#D59E5E', color: '#F2EDE4'},
    goal: {bg: '#2B3E31', border: '#D59E5E', color: '#F2EDE4'},
    project: {bg: '#F5F1E9', border: '#213026', color: '#1F241E'},
    idea: {bg: '#FCFBF8', border: '#6D826E', color: '#1F241E'},
    task: {bg: '#95AD95', border: '#213026', color: '#18231C'},
  };
  const style = palette[rec.type];
  return {
    id: rec.id,
    position: {x: rec.x, y: rec.y},
    data: {
      label: (
        <div className="text-left px-1 py-0.5">
          <div className="text-[10px] opacity-70 uppercase tracking-wider font-mono">
            {rec.type}
          </div>
          <div className="text-xs font-semibold leading-snug mt-0.5">{rec.label}</div>
          {rec.subtitle && <div className="text-[10px] opacity-70 mt-0.5">{rec.subtitle}</div>}
        </div>
      ),
      record: rec,
    },
    style: {
      background: style.bg,
      color: style.color,
      border: `1.5px solid ${style.border}`,
      borderRadius: '12px',
      padding: '8px 12px',
      minWidth: '170px',
      maxWidth: '230px',
      boxShadow: 'none',
    },
  };
}

export const GoalsProjectsModule: React.FC<GoalsProjectsModuleProps> = ({
  workspace,
  onUpdateWorkspace,
}) => {
  const [tab, setTab] = useState<ModuleTab>('goals');
  const [catFilter, setCatFilter] = useState<'All' | GoalCategory>('All');

  // Goal creation form
  const [showGoalForm, setShowGoalForm] = useState(false);
  const [gTitle, setGTitle] = useState('');
  const [gDesc, setGDesc] = useState('');
  const [gCategory, setGCategory] = useState<GoalCategory>('Personal Development');
  const [gHorizon, setGHorizon] = useState<GoalHorizon>('Quarterly');
  const [gPriority, setGPriority] = useState<PriorityLevel>('High');
  const [gTargetDate, setGTargetDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 60);
    return formatISODate(d);
  });
  const [gCriteriaInput, setGCriteriaInput] = useState('');
  const [breakingGoalId, setBreakingGoalId] = useState<string | null>(null);
  const [aiError, setAiError] = useState('');
  const [aiNotice, setAiNotice] = useState('');

  // Project creation form
  const [showProjectForm, setShowProjectForm] = useState(false);
  const [pTitle, setPTitle] = useState('');
  const [pDesc, setPDesc] = useState('');
  const [pGoalId, setPGoalId] = useState('');
  const [pTargetDate, setPTargetDate] = useState('');
  const [milestoneInputs, setMilestoneInputs] = useState<Record<string, string>>({});

  // Mind Map state
  const [mapSurface, setMapSurface] = useState<MindMapSurface>('white');
  const activeSurface = MIND_MAP_SURFACES[mapSurface];
  const [nodes, setNodes, onNodesChange] = useNodesState<Node>(
    workspace.mindMap.nodes.map(mapRecordToFlowNode)
  );
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>(
    workspace.mindMap.edges.map((e) => ({
      id: e.id,
      source: e.source,
      target: e.target,
      style: {stroke: activeSurface.edgeColor, strokeWidth: 2.5},
      markerEnd: {
        type: MarkerType.ArrowClosed,
        width: 14,
        height: 14,
        color: activeSurface.edgeColor,
      },
    }))
  );
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [newNodeLabel, setNewNodeLabel] = useState('');
  const [newNodeType, setNewNodeType] = useState<MindMapNodeRecord['type']>('idea');
  const [convertedBanner, setConvertedBanner] = useState('');

  // Sync external workspace mindmap node changes & canvas edge contrast
  useEffect(() => {
    setNodes(workspace.mindMap.nodes.map(mapRecordToFlowNode));
    setEdges(
      workspace.mindMap.edges.map((e) => ({
        id: e.id,
        source: e.source,
        target: e.target,
        style: {stroke: activeSurface.edgeColor, strokeWidth: 2.5},
        markerEnd: {
          type: MarkerType.ArrowClosed,
          width: 14,
          height: 14,
          color: activeSurface.edgeColor,
        },
      }))
    );
  }, [workspace.mindMap.nodes.length, workspace.mindMap.edges.length, activeSurface.edgeColor]);

  const selectedRecord = useMemo(
    () => workspace.mindMap.nodes.find((n) => n.id === selectedNodeId) || null,
    [workspace.mindMap.nodes, selectedNodeId]
  );

  // Goal Handlers
  const handleCreateGoal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!gTitle.trim()) return;
    const goalId = uid('goal');
    const criteria = gCriteriaInput
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean)
      .map((text) => ({id: uid('sc'), text, done: false}));

    const newGoal: Goal = {
      id: goalId,
      title: gTitle.trim(),
      description: gDesc.trim(),
      category: gCategory,
      horizon: gHorizon,
      targetDate: gTargetDate,
      priority: gPriority,
      status: 'In Progress',
      progress: 0,
      successCriteria: criteria,
      createdAt: new Date().toISOString(),
    };

    onUpdateWorkspace((prev) => {
      const visionNode = prev.mindMap.nodes.find((n) => n.type === 'vision');
      const nodeId = `mm_${goalId}`;
      return {
        ...prev,
        goals: [newGoal, ...prev.goals],
        mindMap: {
          nodes: [
            ...prev.mindMap.nodes,
            {
              id: nodeId,
              type: 'goal',
              label: newGoal.title,
              subtitle: `${newGoal.category} · ${newGoal.horizon}`,
              linkedId: goalId,
              x: 120 + (prev.goals.length % 3) * 240,
              y: 190,
            },
          ],
          edges: visionNode
            ? [...prev.mindMap.edges, {id: uid('edge'), source: visionNode.id, target: nodeId}]
            : prev.mindMap.edges,
        },
      };
    });

    setGTitle('');
    setGDesc('');
    setGCriteriaInput('');
    setShowGoalForm(false);
  };

  const updateGoalProgress = (goalId: string, progress: number) => {
    onUpdateWorkspace((prev) => ({
      ...prev,
      goals: prev.goals.map((g) =>
        g.id === goalId
          ? {
              ...g,
              progress,
              status: progress >= 100 ? 'Completed' : g.status === 'Completed' ? 'In Progress' : g.status,
            }
          : g
      ),
    }));
  };

  const updateGoalStatus = (goalId: string, status: GoalStatus) => {
    onUpdateWorkspace((prev) => ({
      ...prev,
      goals: prev.goals.map((g) =>
        g.id === goalId
          ? {...g, status, progress: status === 'Completed' ? 100 : g.progress}
          : g
      ),
    }));
  };

  const toggleCriterion = (goalId: string, criterionId: string) => {
    onUpdateWorkspace((prev) => ({
      ...prev,
      goals: prev.goals.map((g) => {
        if (g.id !== goalId) return g;
        const nextCriteria = g.successCriteria.map((c) =>
          c.id === criterionId ? {...c, done: !c.done} : c
        );
        const autoProgress =
          nextCriteria.length > 0
            ? Math.round((nextCriteria.filter((c) => c.done).length / nextCriteria.length) * 100)
            : g.progress;
        return {...g, successCriteria: nextCriteria, progress: autoProgress};
      }),
    }));
  };

  const deleteGoal = (goalId: string) => {
    onUpdateWorkspace((prev) => ({
      ...prev,
      goals: prev.goals.filter((g) => g.id !== goalId),
    }));
  };

  const handleAIBreakdown = async (goal: Goal) => {
    setBreakingGoalId(goal.id);
    setAiError('');
    setAiNotice('');
    try {
      const res = await fetch('/api/coach/breakdown', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          goalTitle: goal.title,
          goalDescription: goal.description,
          category: goal.category,
          targetDate: goal.targetDate,
          horizon: goal.horizon,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not break down goal.');

      const projectId = uid('proj');
      const milestones = (data.milestones || []).map((m: string) => ({
        id: uid('ms'),
        title: m,
        completed: false,
      }));
      const newTasks = (data.tasks || []).map(
        (t: {title: string; priority: PriorityLevel; effortMinutes: number}) => ({
          id: uid('task'),
          title: t.title,
          goalId: goal.id,
          projectId,
          dueDate: formatISODate(new Date()),
          priority: t.priority || 'Medium',
          effortMinutes: t.effortMinutes || 30,
          completed: false,
          isTopPriority: false,
          isOneStep: false,
          createdAt: new Date().toISOString(),
        })
      );

      onUpdateWorkspace((prev) => {
        const goalNode = prev.mindMap.nodes.find((n) => n.linkedId === goal.id);
        const projNodeId = `mm_${projectId}`;
        return {
          ...prev,
          projects: [
            {
              id: projectId,
              goalId: goal.id,
              title: data.projectTitle || `${goal.title} Plan`,
              description: data.projectSummary || '',
              status: 'Active',
              targetDate: goal.targetDate,
              milestones,
              notes: data.reflectionPrompt ? `Coach Reflection: ${data.reflectionPrompt}` : '',
              createdAt: new Date().toISOString(),
            },
            ...prev.projects,
          ],
          tasks: [...newTasks, ...prev.tasks],
          mindMap: {
            nodes: [
              ...prev.mindMap.nodes,
              {
                id: projNodeId,
                type: 'project',
                label: data.projectTitle || `${goal.title} Plan`,
                subtitle: `${newTasks.length} tasks · ${milestones.length} milestones`,
                linkedId: projectId,
                x: goalNode ? goalNode.x : 260,
                y: goalNode ? goalNode.y + 150 : 340,
              },
            ],
            edges: goalNode
              ? [...prev.mindMap.edges, {id: uid('edge'), source: goalNode.id, target: projNodeId}]
              : prev.mindMap.edges,
          },
        };
      });

      setAiNotice(
        `Created project "${data.projectTitle}" with ${milestones.length} milestones and ${newTasks.length} tasks.`
      );
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Unable to break down goal.');
    } finally {
      setBreakingGoalId(null);
    }
  };

  // Project Handlers
  const handleCreateProject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pTitle.trim()) return;
    const projectId = uid('proj');
    onUpdateWorkspace((prev) => ({
      ...prev,
      projects: [
        {
          id: projectId,
          goalId: pGoalId || undefined,
          title: pTitle.trim(),
          description: pDesc.trim(),
          status: 'Active',
          targetDate: pTargetDate || undefined,
          milestones: [],
          notes: '',
          createdAt: new Date().toISOString(),
        },
        ...prev.projects,
      ],
    }));
    setPTitle('');
    setPDesc('');
    setPGoalId('');
    setPTargetDate('');
    setShowProjectForm(false);
  };

  const addMilestone = (projectId: string) => {
    const text = (milestoneInputs[projectId] || '').trim();
    if (!text) return;
    onUpdateWorkspace((prev) => ({
      ...prev,
      projects: prev.projects.map((p) =>
        p.id === projectId
          ? {...p, milestones: [...p.milestones, {id: uid('ms'), title: text, completed: false}]}
          : p
      ),
    }));
    setMilestoneInputs((prev) => ({...prev, [projectId]: ''}));
  };

  const toggleMilestone = (projectId: string, milestoneId: string) => {
    onUpdateWorkspace((prev) => ({
      ...prev,
      projects: prev.projects.map((p) =>
        p.id === projectId
          ? {
              ...p,
              milestones: p.milestones.map((m) =>
                m.id === milestoneId ? {...m, completed: !m.completed} : m
              ),
            }
          : p
      ),
    }));
  };

  const updateProjectNotes = (projectId: string, notes: string) => {
    onUpdateWorkspace((prev) => ({
      ...prev,
      projects: prev.projects.map((p) => (p.id === projectId ? {...p, notes} : p)),
    }));
  };

  const deleteProject = (projectId: string) => {
    onUpdateWorkspace((prev) => ({
      ...prev,
      projects: prev.projects.filter((p) => p.id !== projectId),
    }));
  };

  // Mind Map Handlers
  const onConnect = useCallback(
    (connection: Connection) => {
      if (!connection.source || !connection.target) return;
      const newEdgeId = uid('edge');
      setEdges((eds) =>
        addEdge(
          {
            ...connection,
            id: newEdgeId,
            style: {stroke: activeSurface.edgeColor, strokeWidth: 2.5},
            markerEnd: {
              type: MarkerType.ArrowClosed,
              width: 14,
              height: 14,
              color: activeSurface.edgeColor,
            },
          },
          eds
        )
      );
      onUpdateWorkspace((prev) => ({
        ...prev,
        mindMap: {
          ...prev.mindMap,
          edges: [
            ...prev.mindMap.edges,
            {id: newEdgeId, source: connection.source!, target: connection.target!},
          ],
        },
      }));
    },
    [activeSurface.edgeColor, onUpdateWorkspace, setEdges]
  );

  const handleNodeDragStop = useCallback(
    (_event: MouseEvent | TouchEvent | React.MouseEvent, draggedNode: Node) => {
      onUpdateWorkspace((prev) => ({
        ...prev,
        mindMap: {
          ...prev.mindMap,
          nodes: prev.mindMap.nodes.map((n) =>
            n.id === draggedNode.id
              ? {...n, x: Math.round(draggedNode.position.x), y: Math.round(draggedNode.position.y)}
              : n
          ),
        },
      }));
    },
    [onUpdateWorkspace]
  );

  const handleAddMindMapNode = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNodeLabel.trim()) return;
    const id = uid('mm');
    const parentId = selectedNodeId || workspace.mindMap.nodes[0]?.id;
    const parent = workspace.mindMap.nodes.find((n) => n.id === parentId);
    const nextRec: MindMapNodeRecord = {
      id,
      type: newNodeType,
      label: newNodeLabel.trim(),
      subtitle: newNodeType === 'idea' ? 'Click to convert into a task' : undefined,
      x: parent ? parent.x + (Math.random() * 140 - 70) : 260,
      y: parent ? parent.y + 135 : 220,
    };

    onUpdateWorkspace((prev) => ({
      ...prev,
      mindMap: {
        nodes: [...prev.mindMap.nodes, nextRec],
        edges: parent
          ? [...prev.mindMap.edges, {id: uid('edge'), source: parent.id, target: id}]
          : prev.mindMap.edges,
      },
    }));
    setNewNodeLabel('');
    setSelectedNodeId(id);
  };

  const handleConvertNodeToTask = (rec: MindMapNodeRecord) => {
    const taskId = uid('task');
    onUpdateWorkspace((prev) => ({
      ...prev,
      tasks: [
        {
          id: taskId,
          title: rec.label,
          dueDate: formatISODate(new Date()),
          priority: 'Medium',
          effortMinutes: 30,
          completed: false,
          isTopPriority: false,
          isOneStep: false,
          sourceNodeId: rec.id,
          createdAt: new Date().toISOString(),
        },
        ...prev.tasks,
      ],
      mindMap: {
        ...prev.mindMap,
        nodes: prev.mindMap.nodes.map((n) =>
          n.id === rec.id
            ? {...n, type: 'task', subtitle: 'Added to Daily Planner', linkedId: taskId}
            : n
        ),
      },
    }));
    setConvertedBanner(`Converted "${rec.label}" into an actionable task in your Daily Planner.`);
    setTimeout(() => setConvertedBanner(''), 3500);
  };

  const handleDeleteNode = (nodeId: string) => {
    onUpdateWorkspace((prev) => ({
      ...prev,
      mindMap: {
        nodes: prev.mindMap.nodes.filter((n) => n.id !== nodeId),
        edges: prev.mindMap.edges.filter((e) => e.source !== nodeId && e.target !== nodeId),
      },
    }));
    setSelectedNodeId(null);
  };

  const filteredGoals =
    catFilter === 'All'
      ? workspace.goals
      : workspace.goals.filter((g) => g.category === catFilter);

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#1F241E]/10 dark:border-[#F2EDE4]/10">
        <div>
          <p className="text-xs font-medium tracking-widest text-[#B87B3E] dark:text-[#D59E5E]">
            Strategy · Hierarchy · Visual Canvas
          </p>
          <h1 className="mt-1 font-sans text-3xl sm:text-4xl font-bold tracking-tight">
            Goals & Projects
          </h1>
          <p className="mt-1.5 text-sm text-[#1F241E]/65 dark:text-[#F2EDE4]/65">
            Translate long-term goals into structured projects, milestones, and interactive mind map paths.
          </p>
        </div>

        <div className="inline-flex items-center p-1 rounded-xl bg-[#1F241E]/6 dark:bg-[#1F1D19] self-start md:self-auto">
          {(
            [
              ['goals', `Goals (${workspace.goals.length})`],
              ['projects', `Projects (${workspace.projects.length})`],
              ['mindmap', 'Mind Map'],
            ] as Array<[ModuleTab, string]>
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

      {aiNotice && (
        <div className="p-3.5 rounded-xl bg-[#95AD95]/20 border border-[#95AD95]/45 text-xs text-[#1F241E] dark:text-[#F2EDE4]">
          {aiNotice}
        </div>
      )}
      {aiError && (
        <div className="p-3.5 rounded-xl bg-red-900/12 border border-red-900/25 text-xs text-red-900 dark:text-red-200">
          {aiError}
        </div>
      )}

      {/* GOALS TAB */}
      {tab === 'goals' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-1.5">
              {(['All', ...GOAL_CATEGORIES] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCatFilter(cat)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                    catFilter === cat
                      ? 'bg-[#213026] text-[#F2EDE4] dark:bg-[#D59E5E] dark:text-[#18231C]'
                      : 'text-[#1F241E]/65 dark:text-[#F2EDE4]/65 hover:bg-[#1F241E]/6 dark:hover:bg-[#F2EDE4]/6'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setShowGoalForm((v) => !v)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#213026] text-[#F2EDE4] dark:bg-[#D59E5E] dark:text-[#18231C] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              New Goal
            </button>
          </div>

          {showGoalForm && (
            <form
              onSubmit={handleCreateGoal}
              className="rounded-2xl bg-[#FCFBF8] dark:bg-[#1F1D19] border border-[#1F241E]/12 dark:border-[#F2EDE4]/12 p-6 space-y-4"
            >
              <h3 className="font-sans text-xl font-bold tracking-tight">Define a New Goal</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium mb-1">Goal Title</label>
                  <input
                    type="text"
                    value={gTitle}
                    onChange={(e) => setGTitle(e.target.value)}
                    placeholder="e.g., Publish my first book draft"
                    required
                    className="w-full px-3.5 py-2 text-sm rounded-lg bg-[#F5F1E9] dark:bg-[#151412] border border-[#1F241E]/15 dark:border-[#F2EDE4]/15"
                  />
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-xs font-medium mb-1">Category</label>
                    <select
                      value={gCategory}
                      onChange={(e) => setGCategory(e.target.value as GoalCategory)}
                      className="w-full px-2 py-2 text-xs rounded-lg bg-[#F5F1E9] dark:bg-[#151412] border border-[#1F241E]/15 dark:border-[#F2EDE4]/15"
                    >
                      {GOAL_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Horizon</label>
                    <select
                      value={gHorizon}
                      onChange={(e) => setGHorizon(e.target.value as GoalHorizon)}
                      className="w-full px-2 py-2 text-xs rounded-lg bg-[#F5F1E9] dark:bg-[#151412] border border-[#1F241E]/15 dark:border-[#F2EDE4]/15"
                    >
                      <option value="Yearly">Yearly</option>
                      <option value="Quarterly">Quarterly</option>
                      <option value="Monthly">Monthly</option>
                      <option value="Weekly">Weekly</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Priority</label>
                    <select
                      value={gPriority}
                      onChange={(e) => setGPriority(e.target.value as PriorityLevel)}
                      className="w-full px-2 py-2 text-xs rounded-lg bg-[#F5F1E9] dark:bg-[#151412] border border-[#1F241E]/15 dark:border-[#F2EDE4]/15"
                    >
                      <option value="High">High</option>
                      <option value="Medium">Medium</option>
                      <option value="Low">Low</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="md:col-span-2">
                  <label className="block text-xs font-medium mb-1">Description</label>
                  <input
                    type="text"
                    value={gDesc}
                    onChange={(e) => setGDesc(e.target.value)}
                    placeholder="Why does this goal matter and what does completion look like?"
                    className="w-full px-3.5 py-2 text-sm rounded-lg bg-[#F5F1E9] dark:bg-[#151412] border border-[#1F241E]/15 dark:border-[#F2EDE4]/15"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Target Date</label>
                  <input
                    type="date"
                    value={gTargetDate}
                    onChange={(e) => setGTargetDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg bg-[#F5F1E9] dark:bg-[#151412] border border-[#1F241E]/15 dark:border-[#F2EDE4]/15"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium mb-1">
                  Success Criteria (one per line, optional)
                </label>
                <textarea
                  rows={2}
                  value={gCriteriaInput}
                  onChange={(e) => setGCriteriaInput(e.target.value)}
                  placeholder={'Complete chapter outline\nWrite 500 words 4 days per week'}
                  className="w-full px-3.5 py-2 text-sm rounded-lg bg-[#F5F1E9] dark:bg-[#151412] border border-[#1F241E]/15 dark:border-[#F2EDE4]/15"
                />
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowGoalForm(false)}
                  className="px-3.5 py-2 text-xs text-[#1F241E]/65 dark:text-[#F2EDE4]/65 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-semibold rounded-lg bg-[#213026] text-[#F2EDE4] dark:bg-[#D59E5E] dark:text-[#18231C] cursor-pointer"
                >
                  Save Goal
                </button>
              </div>
            </form>
          )}

          {filteredGoals.length === 0 ? (
            <div className="rounded-2xl bg-[#FCFBF8] dark:bg-[#1F1D19] border border-[#1F241E]/10 dark:border-[#F2EDE4]/10 p-10 text-center">
              <p className="font-sans text-xl sm:text-2xl font-bold tracking-tight">No goals in this view yet.</p>
              <p className="mt-1.5 text-sm text-[#1F241E]/65 dark:text-[#F2EDE4]/65">
                Define a clear yearly, quarterly, or monthly goal and break it down with one click.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {filteredGoals.map((g) => {
                const linkedProjects = workspace.projects.filter((p) => p.goalId === g.id);
                return (
                  <article
                    key={g.id}
                    className="rounded-2xl bg-[#FCFBF8] dark:bg-[#1F1D19] border border-[#1F241E]/10 dark:border-[#F2EDE4]/10 p-6 flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <p className="text-xs text-[#1F241E]/60 dark:text-[#D59E5E]">
                            {g.category} · {g.horizon} · {g.priority} Priority
                          </p>
                          <h3 className="mt-1 font-sans text-xl sm:text-2xl font-bold tracking-tight leading-snug">
                            {g.title}
                          </h3>
                        </div>
                        <button
                          type="button"
                          onClick={() => deleteGoal(g.id)}
                          className="p-1.5 text-[#1F241E]/40 dark:text-[#F2EDE4]/40 hover:text-red-600 dark:hover:text-red-300 cursor-pointer"
                          aria-label={`Delete ${g.title}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      {g.description && (
                        <p className="mt-2 text-sm text-[#1F241E]/75 dark:text-[#F2EDE4]/75 leading-relaxed">
                          {g.description}
                        </p>
                      )}

                      {/* Progress + Status */}
                      <div className="mt-5 pt-4 border-t border-[#1F241E]/10 dark:border-[#F2EDE4]/10">
                        <div className="flex items-center justify-between text-xs mb-2">
                          <select
                            value={g.status}
                            onChange={(e) => updateGoalStatus(g.id, e.target.value as GoalStatus)}
                            className="bg-transparent font-medium focus:outline-none cursor-pointer"
                          >
                            <option value="Not Started">Not Started</option>
                            <option value="In Progress">In Progress</option>
                            <option value="On Track">On Track</option>
                            <option value="At Risk">At Risk</option>
                            <option value="Completed">Completed</option>
                          </select>
                          <span className="font-mono tabular-nums font-semibold text-[#B87B3E] dark:text-[#D59E5E]">
                            {g.progress}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          step={2}
                          value={g.progress}
                          onChange={(e) => updateGoalProgress(g.id, Number(e.target.value))}
                          className="w-full accent-[#213026] dark:accent-[#D59E5E] cursor-pointer"
                          aria-label={`Progress for ${g.title}`}
                        />
                      </div>

                      {/* Success Criteria */}
                      {g.successCriteria.length > 0 && (
                        <ul className="mt-4 space-y-2">
                          {g.successCriteria.map((c) => (
                            <li key={c.id}>
                              <button
                                type="button"
                                onClick={() => toggleCriterion(g.id, c.id)}
                                className="flex items-start gap-2.5 text-left text-xs cursor-pointer"
                              >
                                {c.done ? (
                                  <CheckCircle2 className="w-4 h-4 text-[#6D826E] dark:text-[#95AD95] shrink-0 mt-0.5" />
                                ) : (
                                  <Circle className="w-4 h-4 text-[#1F241E]/35 dark:text-[#F2EDE4]/35 shrink-0 mt-0.5" />
                                )}
                                <span className={c.done ? 'line-through opacity-55' : ''}>
                                  {c.text}
                                </span>
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    <div className="mt-5 pt-4 border-t border-[#1F241E]/10 dark:border-[#F2EDE4]/10 flex flex-wrap items-center justify-between gap-3">
                      <span className="font-mono text-xs text-[#1F241E]/60 dark:text-[#F2EDE4]/60 tabular-nums">
                        Target {g.targetDate || 'Flexible'} · {linkedProjects.length} project
                        {linkedProjects.length === 1 ? '' : 's'}
                      </span>

                      <button
                        type="button"
                        onClick={() => handleAIBreakdown(g)}
                        disabled={breakingGoalId === g.id}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg border border-[#1F241E]/20 dark:border-[#D59E5E]/40 text-[#1F241E] dark:text-[#D59E5E] hover:bg-[#1F241E]/5 dark:hover:bg-[#D59E5E]/10 disabled:opacity-50 cursor-pointer"
                      >
                        {breakingGoalId === g.id ? (
                          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Sparkles className="w-3.5 h-3.5" />
                        )}
                        {breakingGoalId === g.id ? 'Planning...' : 'AI Breakdown'}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* PROJECTS TAB */}
      {tab === 'projects' && (
        <div className="space-y-6">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setShowProjectForm((v) => !v)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#213026] text-[#F2EDE4] dark:bg-[#D59E5E] dark:text-[#18231C] cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              New Project
            </button>
          </div>

          {showProjectForm && (
            <form
              onSubmit={handleCreateProject}
              className="rounded-2xl bg-[#FCFBF8] dark:bg-[#1F1D19] border border-[#1F241E]/12 dark:border-[#F2EDE4]/12 p-6 space-y-4"
            >
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium mb-1">Project Title</label>
                  <input
                    type="text"
                    value={pTitle}
                    onChange={(e) => setPTitle(e.target.value)}
                    placeholder="e.g., Q1 Portfolio Refresh"
                    required
                    className="w-full px-3.5 py-2 text-sm rounded-lg bg-[#F5F1E9] dark:bg-[#151412] border border-[#1F241E]/15 dark:border-[#F2EDE4]/15"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Linked Goal (Optional)</label>
                  <select
                    value={pGoalId}
                    onChange={(e) => setPGoalId(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg bg-[#F5F1E9] dark:bg-[#151412] border border-[#1F241E]/15 dark:border-[#F2EDE4]/15"
                  >
                    <option value="">Independent Project</option>
                    {workspace.goals.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.title}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Target Date</label>
                  <input
                    type="date"
                    value={pTargetDate}
                    onChange={(e) => setPTargetDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg bg-[#F5F1E9] dark:bg-[#151412] border border-[#1F241E]/15 dark:border-[#F2EDE4]/15"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Summary</label>
                <input
                  type="text"
                  value={pDesc}
                  onChange={(e) => setPDesc(e.target.value)}
                  placeholder="Scope and deliverables..."
                  className="w-full px-3.5 py-2 text-sm rounded-lg bg-[#F5F1E9] dark:bg-[#151412] border border-[#1F241E]/15 dark:border-[#F2EDE4]/15"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowProjectForm(false)}
                  className="px-3.5 py-2 text-xs text-[#1F241E]/65 dark:text-[#F2EDE4]/65 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-semibold rounded-lg bg-[#213026] text-[#F2EDE4] dark:bg-[#D59E5E] dark:text-[#18231C] cursor-pointer"
                >
                  Create Project
                </button>
              </div>
            </form>
          )}

          {workspace.projects.length === 0 ? (
            <div className="rounded-2xl bg-[#FCFBF8] dark:bg-[#1F1D19] border border-[#1F241E]/10 dark:border-[#F2EDE4]/10 p-10 text-center">
              <p className="font-sans text-xl sm:text-2xl font-bold tracking-tight">No projects created yet.</p>
              <p className="mt-1.5 text-sm text-[#1F241E]/65 dark:text-[#F2EDE4]/65">
                Create a project directly or click AI Breakdown on any goal to generate a structured milestone plan.
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              {workspace.projects.map((p) => {
                const parentGoal = workspace.goals.find((g) => g.id === p.goalId);
                const doneMs = p.milestones.filter((m) => m.completed).length;
                const progress =
                  p.milestones.length > 0 ? Math.round((doneMs / p.milestones.length) * 100) : 0;
                const projectTasks = workspace.tasks.filter((t) => t.projectId === p.id);

                return (
                  <div
                    key={p.id}
                    className="rounded-2xl bg-[#FCFBF8] dark:bg-[#1F1D19] border border-[#1F241E]/10 dark:border-[#F2EDE4]/10 p-6 space-y-5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <p className="text-xs text-[#1F241E]/60 dark:text-[#D59E5E]">
                          {p.status}
                          {parentGoal ? ` · Goal: ${parentGoal.title}` : ''}
                          {p.targetDate ? ` · Target ${p.targetDate}` : ''}
                        </p>
                        <h3 className="mt-1 font-sans text-xl sm:text-2xl font-bold tracking-tight">{p.title}</h3>
                        {p.description && (
                          <p className="mt-1 text-sm text-[#1F241E]/70 dark:text-[#F2EDE4]/70">
                            {p.description}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-mono text-xs tabular-nums text-[#B87B3E] dark:text-[#D59E5E]">
                          {progress}% milestones
                        </span>
                        <button
                          type="button"
                          onClick={() => deleteProject(p.id)}
                          className="p-1.5 text-[#1F241E]/40 dark:text-[#F2EDE4]/40 hover:text-red-600 dark:hover:text-red-300 cursor-pointer"
                          aria-label={`Delete ${p.title}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <div className="h-1.5 w-full rounded-full bg-[#1F241E]/10 dark:bg-[#F2EDE4]/10 overflow-hidden">
                      <div
                        className="h-full bg-[#213026] dark:bg-[#D59E5E] transition-all"
                        style={{width: `${progress}%`}}
                      />
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-2">
                      {/* Milestones */}
                      <div>
                        <p className="text-xs font-semibold text-[#1F241E]/70 dark:text-[#F2EDE4]/70 mb-2.5">
                          Milestones ({doneMs}/{p.milestones.length})
                        </p>
                        <ul className="space-y-2 mb-3">
                          {p.milestones.map((m) => (
                            <li key={m.id}>
                              <button
                                type="button"
                                onClick={() => toggleMilestone(p.id, m.id)}
                                className="flex items-start gap-2.5 text-left text-sm cursor-pointer"
                              >
                                {m.completed ? (
                                  <CheckCircle2 className="w-4 h-4 text-[#6D826E] dark:text-[#95AD95] shrink-0 mt-0.5" />
                                ) : (
                                  <Circle className="w-4 h-4 text-[#1F241E]/35 dark:text-[#F2EDE4]/35 shrink-0 mt-0.5" />
                                )}
                                <span className={m.completed ? 'line-through opacity-55' : ''}>
                                  {m.title}
                                </span>
                              </button>
                            </li>
                          ))}
                        </ul>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={milestoneInputs[p.id] || ''}
                            onChange={(e) =>
                              setMilestoneInputs((prev) => ({...prev, [p.id]: e.target.value}))
                            }
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                addMilestone(p.id);
                              }
                            }}
                            placeholder="Add milestone..."
                            className="flex-1 px-3 py-1.5 text-xs rounded-lg bg-[#F5F1E9] dark:bg-[#151412] border border-[#1F241E]/12 dark:border-[#F2EDE4]/12"
                          />
                          <button
                            type="button"
                            onClick={() => addMilestone(p.id)}
                            className="px-3 py-1.5 text-xs font-medium rounded-lg border border-[#1F241E]/20 dark:border-[#F2EDE4]/20 cursor-pointer"
                          >
                            Add
                          </button>
                        </div>
                      </div>

                      {/* Notes & Task count */}
                      <div>
                        <p className="text-xs font-semibold text-[#1F241E]/70 dark:text-[#F2EDE4]/70 mb-2">
                          Project Notes · {projectTasks.length} linked task
                          {projectTasks.length === 1 ? '' : 's'}
                        </p>
                        <textarea
                          rows={3}
                          value={p.notes}
                          onChange={(e) => updateProjectNotes(p.id, e.target.value)}
                          placeholder="Capture key decisions, links, or next considerations..."
                          className="w-full px-3.5 py-2 text-xs leading-relaxed rounded-xl bg-[#F5F1E9] dark:bg-[#151412] border border-[#1F241E]/12 dark:border-[#F2EDE4]/12"
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* INTERACTIVE MIND MAP TAB */}
      {tab === 'mindmap' && (
        <div className="space-y-4">
          {/* Toolbar */}
          <div className="rounded-2xl bg-[#FCFBF8] dark:bg-[#1F1D19] border border-[#1F241E]/10 dark:border-[#F2EDE4]/10 p-4 flex flex-wrap items-center justify-between gap-4">
            <form onSubmit={handleAddMindMapNode} className="flex flex-wrap items-center gap-2 flex-1">
              <GitBranch className="w-4 h-4 text-[#D59E5E] shrink-0" />
              <select
                value={newNodeType}
                onChange={(e) => setNewNodeType(e.target.value as MindMapNodeRecord['type'])}
                className="px-2.5 py-2 text-xs rounded-lg bg-[#F5F1E9] dark:bg-[#151412] border border-[#1F241E]/15 dark:border-[#F2EDE4]/15"
              >
                <option value="idea">Idea / Action Node</option>
                <option value="goal">Goal Node</option>
                <option value="project">Project Node</option>
              </select>
              <input
                type="text"
                value={newNodeLabel}
                onChange={(e) => setNewNodeLabel(e.target.value)}
                placeholder="Add node connected to selected branch..."
                className="flex-1 min-w-[200px] px-3 py-2 text-xs rounded-lg bg-[#F5F1E9] dark:bg-[#151412] border border-[#1F241E]/15 dark:border-[#F2EDE4]/15"
              />
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#213026] text-[#F2EDE4] dark:bg-[#D59E5E] dark:text-[#18231C] cursor-pointer"
              >
                Add Node
              </button>
            </form>
            <span className="text-xs text-[#1F241E]/60 dark:text-[#F2EDE4]/60">
              Drag nodes to arrange · Drag handles to connect
            </span>
          </div>

          {convertedBanner && (
            <div className="p-3 rounded-xl bg-[#95AD95]/25 border border-[#95AD95]/50 text-xs text-[#1F241E] dark:text-[#F2EDE4]">
              {convertedBanner}
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div
              className="lg:col-span-9 h-[520px] rounded-2xl overflow-hidden border border-[#1F241E]/18 dark:border-[#F2EDE4]/18 relative transition-colors duration-200"
              style={{backgroundColor: activeSurface.bg}}
            >
              <ReactFlow
                className={mapSurface === 'slate' ? 'dark' : 'light'}
                nodes={nodes}
                edges={edges}
                onNodesChange={onNodesChange}
                onEdgesChange={onEdgesChange}
                onConnect={onConnect}
                onNodeDragStop={handleNodeDragStop}
                onNodeClick={(_e, node) => setSelectedNodeId(node.id)}
                fitView
                proOptions={{hideAttribution: true}}
                style={{
                  backgroundColor: activeSurface.bg,
                  colorScheme: mapSurface === 'slate' ? 'dark' : 'light',
                }}
              >
                <Background gap={22} size={1.45} bgColor={activeSurface.bg} color={activeSurface.dotColor} />
                <Controls />
                <MiniMap
                  nodeColor="#2563EB"
                  maskColor={activeSurface.maskColor}
                  style={{borderRadius: 8}}
                />
              </ReactFlow>

              {/* Canvas background color switcher */}
              <div
                className="absolute top-3 right-3 z-10 flex items-center gap-1 px-2 py-1 rounded-lg bg-[#FFFFFF]/95 dark:bg-[#1C1A17]/95 border border-[#1F241E]/14 dark:border-[#F2EDE4]/16 shadow-xs"
                role="group"
                aria-label="Mind map canvas color"
              >
                <span className="text-[10px] font-mono text-[#1F241E]/60 dark:text-[#F2EDE4]/65 px-1">
                  Canvas
                </span>
                {(['white', 'paper', 'slate'] as const).map((surface) => {
                  const cfg = MIND_MAP_SURFACES[surface];
                  return (
                    <button
                      key={surface}
                      type="button"
                      onClick={() => setMapSurface(surface)}
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
                        mapSurface === surface
                          ? 'bg-[#213026] text-[#F2EDE4] dark:bg-[#D59E5E] dark:text-[#18231C]'
                          : 'text-[#1F241E]/75 dark:text-[#F2EDE4]/75 hover:bg-[#1F241E]/8 dark:hover:bg-[#F2EDE4]/10'
                      }`}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full border border-[#1F241E]/25 shrink-0"
                        style={{backgroundColor: cfg.bg}}
                      />
                      <span>{cfg.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Selected Node Inspector */}
            <div className="lg:col-span-3 rounded-2xl bg-[#FCFBF8] dark:bg-[#1F1D19] border border-[#1F241E]/10 dark:border-[#F2EDE4]/10 p-5 flex flex-col justify-between">
              {selectedRecord ? (
                <div className="space-y-4">
                  <div>
                    <p className="text-xs font-mono uppercase tracking-wider text-[#B87B3E] dark:text-[#D59E5E]">
                      Selected {selectedRecord.type}
                    </p>
                    <h3 className="mt-1 font-sans text-xl sm:text-2xl font-bold tracking-tight">
                      {selectedRecord.label}
                    </h3>
                    {selectedRecord.subtitle && (
                      <p className="mt-1 text-xs text-[#1F241E]/65 dark:text-[#F2EDE4]/65">
                        {selectedRecord.subtitle}
                      </p>
                    )}
                  </div>

                  <div className="space-y-2.5 pt-4 border-t border-[#1F241E]/10 dark:border-[#F2EDE4]/10">
                    {selectedRecord.type !== 'vision' && (
                      <button
                        type="button"
                        onClick={() => handleConvertNodeToTask(selectedRecord)}
                        className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-3 text-xs font-semibold rounded-lg bg-[#213026] text-[#F2EDE4] dark:bg-[#D59E5E] dark:text-[#18231C] cursor-pointer"
                      >
                        Convert to Actionable Task
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {selectedRecord.type !== 'vision' && (
                      <button
                        type="button"
                        onClick={() => handleDeleteNode(selectedRecord.id)}
                        className="w-full py-2 text-xs text-red-700 dark:text-red-300 border border-red-700/20 dark:border-red-300/20 rounded-lg hover:bg-red-700/5 cursor-pointer"
                      >
                        Remove Node
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <div>
                  <h3 className="font-sans text-xl font-bold tracking-tight">Node Inspector</h3>
                  <p className="mt-2 text-xs text-[#1F241E]/65 dark:text-[#F2EDE4]/65 leading-relaxed">
                    Click any node on the Mind Map canvas to inspect its details, attach child branches, or convert an idea straight into a scheduled task.
                  </p>
                </div>
              )}

              <div className="pt-4 border-t border-[#1F241E]/10 dark:border-[#F2EDE4]/10 text-[11px] text-[#1F241E]/55 dark:text-[#F2EDE4]/55 space-y-1">
                <p>Navy: Vision · Indigo: Goal</p>
                <p>Ivory: Project · White: Idea · Sage: Task</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
