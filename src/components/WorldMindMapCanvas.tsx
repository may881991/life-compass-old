import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {
  Background,
  BackgroundVariant,
  Controls,
  Handle,
  MarkerType,
  Position,
  ReactFlow,
  ReactFlowProvider,
  useNodesState,
  useReactFlow,
  type Edge,
  type Node,
  type NodeProps,
  type OnNodeDrag,
} from '@xyflow/react';
import {
  CheckCircle2,
  Circle,
  Compass,
  FolderKanban,
  LayoutGrid,
  Plus,
  RotateCcw,
  Target,
  Trash2,
  X,
} from 'lucide-react';
import {
  GOAL_CATEGORIES,
  type Goal,
  type GoalCategory,
  type GoalStatus,
  type NavSection,
  type Project,
  type Task,
  type UserWorkspace,
} from '../types/compass';
import {formatISODate} from '../lib/astrology';
import {uid} from '../lib/storage';

interface WorldMindMapCanvasProps {
  workspace: UserWorkspace;
  onUpdateWorkspace: (updater: (prev: UserWorkspace) => UserWorkspace) => void;
  onNavigate: (section: NavSection) => void;
}

type MapFilterMode = 'all' | 'projects' | 'goals';
type CanvasSurface = 'white' | 'blueprint' | 'midnight';
type SelectedTarget =
  | {kind: 'center'}
  | {kind: 'goal'; id: string}
  | {kind: 'project'; id: string}
  | {kind: 'task'; id: string}
  | null;

interface ProjectAccent {
  strokeLight: string;
  strokeDark: string;
  softBg: string;
  barGradient: string;
}

const PROJECT_PALETTE: ProjectAccent[] = [
  {
    strokeLight: '#2563EB',
    strokeDark: '#60A5FA',
    softBg: '#EFF6FF',
    barGradient: 'linear-gradient(90deg, #2563EB, #38BDF8)',
  },
  {
    strokeLight: '#059669',
    strokeDark: '#34D399',
    softBg: '#ECFDF5',
    barGradient: 'linear-gradient(90deg, #059669, #34D399)',
  },
  {
    strokeLight: '#D97706',
    strokeDark: '#FBBF24',
    softBg: '#FFFBEB',
    barGradient: 'linear-gradient(90deg, #D97706, #FBBF24)',
  },
  {
    strokeLight: '#E11D48',
    strokeDark: '#FB7185',
    softBg: '#FFF1F2',
    barGradient: 'linear-gradient(90deg, #E11D48, #FB7185)',
  },
  {
    strokeLight: '#7C3AED',
    strokeDark: '#A78BFA',
    softBg: '#F5F3FF',
    barGradient: 'linear-gradient(90deg, #7C3AED, #A78BFA)',
  },
  {
    strokeLight: '#0891B2',
    strokeDark: '#22D3EE',
    softBg: '#ECFEFF',
    barGradient: 'linear-gradient(90deg, #0891B2, #22D3EE)',
  },
];

const CANVAS_THEMES: Record<
  CanvasSurface,
  {
    label: string;
    bg: string;
    swatch: string;
    dotColor: string;
    isDarkCanvas: boolean;
  }
> = {
  white: {
    label: 'White',
    bg: '#FFFFFF',
    swatch: '#FFFFFF',
    dotColor: '#CBD5E1',
    isDarkCanvas: false,
  },
  blueprint: {
    label: 'Sky',
    bg: '#F2F6FC',
    swatch: '#E2ECF9',
    dotColor: '#B8C9E2',
    isDarkCanvas: false,
  },
  midnight: {
    label: 'Midnight',
    bg: '#0F172A',
    swatch: '#0F172A',
    dotColor: 'rgba(148, 163, 184, 0.25)',
    isDarkCanvas: true,
  },
};

const MiniRing: React.FC<{
  value: number;
  color: string;
  trackColor?: string;
  size?: number;
}> = ({value, color, trackColor = 'rgba(148,163,184,0.22)', size = 34}) => {
  const strokeWidth = 3.2;
  const r = (size - strokeWidth) / 2;
  const c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(100, value));
  const offset = c - (pct / 100) * c;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="shrink-0 -rotate-90">
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={trackColor} strokeWidth={strokeWidth} />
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

interface CenterNodeData extends Record<string, unknown> {
  displayName: string;
  intention: string;
  activeProjectCount: number;
  goal2027Count: number;
  avgProgress: number;
  selected: boolean;
}

interface GoalNodeData extends Record<string, unknown> {
  goal: Goal;
  linkedProjectsCount: number;
  openTasksCount: number;
  selected: boolean;
  isDarkCanvas: boolean;
}

interface ProjectNodeData extends Record<string, unknown> {
  project: Project;
  indexLabel: string;
  accent: ProjectAccent;
  parentGoalTitle?: string;
  nextTask?: Task;
  openTasksCount: number;
  selected: boolean;
  isDarkCanvas: boolean;
  onToggleTask: (taskId: string) => void;
}

interface ActionNodeData extends Record<string, unknown> {
  task: Task;
  selected: boolean;
  isDarkCanvas: boolean;
  onToggleTask: (taskId: string) => void;
}

const makeHandleStyle = (color: string, size = 8): React.CSSProperties => ({
  width: size,
  height: size,
  borderRadius: '9999px',
  border: '2px solid #FFFFFF',
  background: color,
});

const goalHandleStyle = makeHandleStyle('#D97706', 9);
const actionHandleStyle = makeHandleStyle('#64748B', 7);

const CenterWorldNode: React.FC<NodeProps> = ({data}) => {
  const d = data as CenterNodeData;
  return (
    <div
      className={`w-[272px] rounded-2xl bg-[#0F172A] text-white p-5 border transition-all ${
        d.selected
          ? 'border-[#FBBF24] ring-4 ring-[#F59E0B]/25 shadow-xl'
          : 'border-[#3B82F6]/45 shadow-lg hover:border-[#60A5FA]'
      }`}
      style={{
        backgroundImage:
          'radial-gradient(ellipse 90% 80% at 100% 0%, rgba(245, 158, 11, 0.24), transparent 62%), radial-gradient(ellipse 80% 70% at 0% 100%, rgba(37, 99, 235, 0.3), transparent 65%)',
      }}
    >
      <Handle type="source" position={Position.Top} id="top" style={goalHandleStyle} />
      <Handle type="source" position={Position.Right} id="right" style={goalHandleStyle} />
      <Handle type="source" position={Position.Bottom} id="bottom" style={goalHandleStyle} />
      <Handle type="source" position={Position.Left} id="left" style={goalHandleStyle} />

      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-mono text-[#FBBF24] font-medium">2027 World Hub</p>
          <h3 className="mt-1 font-sans text-[17px] font-bold tracking-tight text-white leading-snug">
            {d.displayName}’s Life Map
          </h3>
        </div>
        <div className="relative flex items-center justify-center shrink-0">
          <MiniRing value={d.avgProgress} color="#FBBF24" trackColor="rgba(255,255,255,0.16)" size={42} />
          <span className="absolute font-mono text-[10px] font-bold text-white tabular-nums">
            {d.avgProgress}%
          </span>
        </div>
      </div>

      <p className="mt-2 text-xs text-slate-300/90 line-clamp-2 leading-relaxed">
        {d.intention || 'Set your daily intention to anchor your 2027 direction.'}
      </p>

      <div className="mt-3.5 pt-3 border-t border-white/12 flex items-center justify-between text-[11px] font-mono text-slate-300 tabular-nums">
        <span>{d.activeProjectCount} running projects</span>
        <span>{d.goal2027Count} goals</span>
      </div>
    </div>
  );
};

const GoalWorldNode: React.FC<NodeProps> = ({data}) => {
  const d = data as GoalNodeData;
  const {goal, isDarkCanvas} = d;
  const targetYear = goal.targetDate ? goal.targetDate.slice(0, 4) : '2027';
  const accentColor = isDarkCanvas ? '#FBBF24' : '#D97706';

  return (
    <div
      className={`w-[258px] rounded-2xl overflow-hidden border transition-all ${
        isDarkCanvas
          ? 'bg-[#172033] text-slate-100'
          : 'bg-white text-slate-900'
      } ${
        d.selected
          ? 'border-[#D97706] ring-4 ring-[#F59E0B]/20 shadow-lg'
          : isDarkCanvas
            ? 'border-amber-400/40 hover:border-amber-400 shadow-md'
            : 'border-amber-500/35 hover:border-amber-500 shadow-md shadow-slate-900/5'
      }`}
    >
      <div className="h-1 w-full bg-gradient-to-r from-[#D97706] via-[#F59E0B] to-[#FBBF24]" />
      <div className="p-4">
        <Handle type="target" position={Position.Top} id="t-top" style={goalHandleStyle} />
        <Handle type="target" position={Position.Right} id="t-right" style={goalHandleStyle} />
        <Handle type="target" position={Position.Bottom} id="t-bottom" style={goalHandleStyle} />
        <Handle type="target" position={Position.Left} id="t-left" style={goalHandleStyle} />
        <Handle type="source" position={Position.Top} id="s-top" style={makeHandleStyle('#2563EB')} />
        <Handle type="source" position={Position.Right} id="s-right" style={makeHandleStyle('#2563EB')} />
        <Handle type="source" position={Position.Bottom} id="s-bottom" style={makeHandleStyle('#2563EB')} />
        <Handle type="source" position={Position.Left} id="s-left" style={makeHandleStyle('#2563EB')} />

        <div className="flex items-start justify-between gap-2.5">
          <div className="min-w-0 flex-1">
            <p
              className={`text-[11px] font-mono tabular-nums truncate font-medium ${
                isDarkCanvas ? 'text-amber-300' : 'text-amber-700'
              }`}
            >
              {goal.category} · {targetYear}
            </p>
            <p className="mt-1 font-sans text-[14.5px] font-bold tracking-tight leading-snug line-clamp-2">
              {goal.title}
            </p>
          </div>
          <div className="relative flex items-center justify-center shrink-0">
            <MiniRing
              value={goal.progress}
              color={accentColor}
              trackColor={isDarkCanvas ? 'rgba(255,255,255,0.12)' : 'rgba(217,119,6,0.14)'}
              size={36}
            />
            <span className="absolute font-mono text-[9.5px] font-bold tabular-nums">
              {goal.progress}%
            </span>
          </div>
        </div>

        <div
          className={`mt-3 pt-2.5 border-t flex items-center justify-between text-[11px] font-mono tabular-nums ${
            isDarkCanvas
              ? 'border-white/10 text-slate-400'
              : 'border-slate-100 text-slate-500'
          }`}
        >
          <span>
            {d.linkedProjectsCount} {d.linkedProjectsCount === 1 ? 'project' : 'projects'}
          </span>
          <span>{d.openTasksCount} open actions</span>
        </div>
      </div>
    </div>
  );
};

const ProjectWorldNode: React.FC<NodeProps> = ({data}) => {
  const d = data as ProjectNodeData;
  const {project, accent, isDarkCanvas} = d;
  const totalMs = project.milestones.length;
  const doneMs = project.milestones.filter((m) => m.completed).length;
  const msPct =
    totalMs > 0 ? Math.round((doneMs / totalMs) * 100) : project.status === 'Completed' ? 100 : 0;
  const strokeColor = isDarkCanvas ? accent.strokeDark : accent.strokeLight;
  const projHandle = makeHandleStyle(strokeColor, 8);

  return (
    <div
      className={`w-[266px] rounded-2xl overflow-hidden border transition-all ${
        project.status === 'Paused' ? 'opacity-80' : ''
      } ${
        isDarkCanvas
          ? 'bg-[#172033] text-slate-100'
          : 'bg-white text-slate-900'
      } ${
        d.selected
          ? 'shadow-xl ring-4'
          : isDarkCanvas
            ? 'shadow-md'
            : 'shadow-md shadow-slate-900/5'
      }`}
      style={{
        borderColor: d.selected
          ? strokeColor
          : isDarkCanvas
            ? `${strokeColor}66`
            : `${strokeColor}44`,
        boxShadow: d.selected ? `0 0 0 4px ${strokeColor}26` : undefined,
      }}
    >
      <div className="h-1.5 w-full" style={{background: accent.barGradient}} />

      <div className="p-4">
        <Handle type="target" position={Position.Top} id="t-top" style={projHandle} />
        <Handle type="target" position={Position.Right} id="t-right" style={projHandle} />
        <Handle type="target" position={Position.Bottom} id="t-bottom" style={projHandle} />
        <Handle type="target" position={Position.Left} id="t-left" style={projHandle} />
        <Handle type="source" position={Position.Top} id="s-top" style={actionHandleStyle} />
        <Handle type="source" position={Position.Right} id="s-right" style={actionHandleStyle} />
        <Handle type="source" position={Position.Bottom} id="s-bottom" style={actionHandleStyle} />
        <Handle type="source" position={Position.Left} id="s-left" style={actionHandleStyle} />

        <div className="flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums">
          <span className="font-semibold" style={{color: strokeColor}}>
            {d.indexLabel} · {project.status}
          </span>
          <span className={isDarkCanvas ? 'text-slate-400' : 'text-slate-500'}>
            {project.targetDate ? project.targetDate.slice(0, 7) : 'Ongoing'}
          </span>
        </div>

        <p className="mt-1.5 font-sans text-[14.5px] font-bold tracking-tight leading-snug line-clamp-2">
          {project.title}
        </p>

        {d.parentGoalTitle && (
          <p
            className={`mt-1 text-[11px] truncate ${
              isDarkCanvas ? 'text-slate-400' : 'text-slate-500'
            }`}
          >
            Goal: {d.parentGoalTitle}
          </p>
        )}

        <div className="mt-3 flex items-center gap-2.5">
          <div
            className={`h-1.5 flex-1 rounded-full overflow-hidden ${
              isDarkCanvas ? 'bg-white/10' : 'bg-slate-100'
            }`}
          >
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{width: `${Math.max(msPct, 4)}%`, background: accent.barGradient}}
            />
          </div>
          <span
            className={`font-mono text-[10.5px] font-medium tabular-nums shrink-0 ${
              isDarkCanvas ? 'text-slate-300' : 'text-slate-600'
            }`}
          >
            {doneMs}/{totalMs} ms
          </span>
        </div>

        {d.nextTask ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              d.onToggleTask(d.nextTask!.id);
            }}
            className={`nodrag mt-3 pt-2.5 border-t w-full flex items-start gap-2 text-left text-[11.5px] transition-colors cursor-pointer ${
              isDarkCanvas
                ? 'border-white/10 text-slate-200 hover:text-white'
                : 'border-slate-100 text-slate-700 hover:text-slate-950'
            }`}
            title="Click to complete next action"
          >
            <Circle className="w-3.5 h-3.5 shrink-0 mt-0.5" style={{color: strokeColor}} />
            <span className="line-clamp-1">{d.nextTask.title}</span>
          </button>
        ) : (
          <p
            className={`mt-3 pt-2.5 border-t text-[11px] ${
              isDarkCanvas
                ? 'border-white/10 text-slate-400'
                : 'border-slate-100 text-slate-400'
            }`}
          >
            Click to add next action
          </p>
        )}
      </div>
    </div>
  );
};

const ActionWorldNode: React.FC<NodeProps> = ({data}) => {
  const d = data as ActionNodeData;
  const {task, isDarkCanvas} = d;
  return (
    <div
      className={`w-[224px] rounded-xl px-3.5 py-2.5 border transition-all ${
        isDarkCanvas
          ? 'bg-[#1E293B] text-slate-100'
          : 'bg-slate-50 text-slate-900'
      } ${
        d.selected
          ? 'border-[#2563EB] ring-2 ring-[#2563EB]/25 shadow-md'
          : isDarkCanvas
            ? 'border-slate-600/60 shadow-sm'
            : 'border-slate-300/80 shadow-xs'
      }`}
    >
      <Handle type="target" position={Position.Top} id="t-top" style={actionHandleStyle} />
      <Handle type="target" position={Position.Right} id="t-right" style={actionHandleStyle} />
      <Handle type="target" position={Position.Bottom} id="t-bottom" style={actionHandleStyle} />
      <Handle type="target" position={Position.Left} id="t-left" style={actionHandleStyle} />

      <div className="flex items-start gap-2">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            d.onToggleTask(task.id);
          }}
          className="nodrag mt-0.5 text-[#2563EB] dark:text-[#60A5FA] shrink-0 cursor-pointer"
          aria-label={`Toggle ${task.title}`}
        >
          {task.completed ? (
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
          ) : (
            <Circle className="w-3.5 h-3.5" />
          )}
        </button>
        <div className="min-w-0 flex-1">
          <p
            className={`text-xs font-medium leading-snug line-clamp-2 ${
              task.completed ? 'line-through opacity-50' : ''
            }`}
          >
            {task.title}
          </p>
          <p
            className={`mt-0.5 font-mono text-[10px] tabular-nums ${
              isDarkCanvas ? 'text-slate-400' : 'text-slate-500'
            }`}
          >
            {task.priority} · {task.effortMinutes}m
          </p>
        </div>
      </div>
    </div>
  );
};

const NODE_TYPES = {
  centerNode: CenterWorldNode,
  goalNode: GoalWorldNode,
  projectNode: ProjectWorldNode,
  actionNode: ActionWorldNode,
};

function chooseRadialHandles(
  from: {x: number; y: number},
  to: {x: number; y: number},
  isSourceCenter: boolean
): {sourceHandle: string; targetHandle: string} {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const prefix = isSourceCenter ? '' : 's-';
  if (Math.abs(dx) >= Math.abs(dy)) {
    return dx >= 0
      ? {sourceHandle: `${prefix}right`, targetHandle: 't-left'}
      : {sourceHandle: `${prefix}left`, targetHandle: 't-right'};
  }
  return dy >= 0
    ? {sourceHandle: `${prefix}bottom`, targetHandle: 't-top'}
    : {sourceHandle: `${prefix}top`, targetHandle: 't-bottom'};
}

const WorldMindMapInner: React.FC<WorldMindMapCanvasProps> = ({
  workspace,
  onUpdateWorkspace,
  onNavigate,
}) => {
  const {fitView} = useReactFlow();
  const [filterMode, setFilterMode] = useState<MapFilterMode>('all');
  const [canvasSurface, setCanvasSurface] = useState<CanvasSurface>('white');
  const [showActions, setShowActions] = useState(false);
  const [selected, setSelected] = useState<SelectedTarget>(null);
  const [createKind, setCreateKind] = useState<'goal' | 'project' | null>(null);

  // Quick-add form states
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState<GoalCategory>('Business');
  const [newTargetDate, setNewTargetDate] = useState('2027-09-30');
  const [newLinkedGoalId, setNewLinkedGoalId] = useState('');

  // Inspector inline states
  const [newMilestoneTitle, setNewMilestoneTitle] = useState('');
  const [newActionTitle, setNewActionTitle] = useState('');

  const todayISO = formatISODate(new Date());
  const activeCanvas = CANVAS_THEMES[canvasSurface];
  const isDarkCanvas = activeCanvas.isDarkCanvas;

  const toggleTask = useCallback(
    (taskId: string) => {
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
    },
    [onUpdateWorkspace]
  );

  // Compute deterministic radial positions & React Flow graph
  const {computedNodes, computedEdges} = useMemo(() => {
    const savedPos = workspace.worldMapPositions || {};
    const goals = workspace.goals.filter((g) => g.status !== 'Completed');
    const allProjects = workspace.projects;
    const activeProjects = allProjects.filter((p) => p.status === 'Active');
    const visibleGoals = filterMode === 'projects' ? [] : goals;
    const visibleProjects =
      filterMode === 'goals'
        ? []
        : filterMode === 'projects'
          ? activeProjects.length > 0
            ? activeProjects
            : allProjects
          : allProjects;

    const avgProgress =
      goals.length > 0
        ? Math.round(goals.reduce((sum, g) => sum + g.progress, 0) / goals.length)
        : 0;

    const centerPos = savedPos['center_world'] || {x: 0, y: 0};
    const positions = new Map<string, {x: number; y: number}>();
    positions.set('center_world', centerPos);

    const nodes: Node[] = [
      {
        id: 'center_world',
        type: 'centerNode',
        position: centerPos,
        data: {
          displayName: workspace.profile.displayName,
          intention: workspace.vision.dailyIntention,
          activeProjectCount: activeProjects.length,
          goal2027Count: goals.length,
          avgProgress,
          selected: selected?.kind === 'center',
        } satisfies CenterNodeData,
      },
    ];

    const edges: Edge[] = [];
    const goalAngles = new Map<string, number>();
    const goalCount = visibleGoals.length;

    // 1. Place 2027 Goals on tighter, sharper inner orbit
    const goalRx = goalCount <= 3 ? 320 : 360;
    const goalRy = goalCount <= 3 ? 195 : 225;

    visibleGoals.forEach((goal, idx) => {
      const angle =
        goalCount === 1
          ? -Math.PI / 2
          : -Math.PI * 0.78 + (idx / goalCount) * Math.PI * 2;
      goalAngles.set(goal.id, angle);

      const defaultPos = {
        x: Math.round(Math.cos(angle) * goalRx),
        y: Math.round(Math.sin(angle) * goalRy),
      };
      const nodeId = `goal_${goal.id}`;
      const pos = savedPos[nodeId] || defaultPos;
      positions.set(nodeId, pos);

      const linkedProjects = allProjects.filter((p) => p.goalId === goal.id);
      const linkedProjIds = new Set(linkedProjects.map((p) => p.id));
      const openTasksCount = workspace.tasks.filter(
        (t) =>
          !t.completed && (t.goalId === goal.id || (t.projectId && linkedProjIds.has(t.projectId)))
      ).length;

      nodes.push({
        id: nodeId,
        type: 'goalNode',
        position: pos,
        data: {
          goal,
          linkedProjectsCount: linkedProjects.length,
          openTasksCount,
          selected: selected?.kind === 'goal' && selected.id === goal.id,
          isDarkCanvas,
        } satisfies GoalNodeData,
      });

      const handles = chooseRadialHandles(centerPos, pos, true);
      const isGoalFocused =
        selected?.kind === 'center' || (selected?.kind === 'goal' && selected.id === goal.id);
      const goalEdgeColor = isDarkCanvas ? '#FBBF24' : '#D97706';
      edges.push({
        id: `edge_center_${goal.id}`,
        source: 'center_world',
        target: nodeId,
        sourceHandle: handles.sourceHandle,
        targetHandle: handles.targetHandle,
        type: 'default',
        zIndex: isGoalFocused ? 10 : 1,
        style: {
          stroke: goalEdgeColor,
          strokeWidth: isGoalFocused ? 3.5 : 2.75,
        },
        markerEnd: {
          type: MarkerType.ArrowClosed,
          width: 15,
          height: 15,
          color: goalEdgeColor,
        },
      });
    });

    // 2. Place Running Projects on outer orbit, color-coded per slot
    const projectOrder = [...visibleProjects].sort((a, b) => {
      const angA = a.goalId && goalAngles.has(a.goalId) ? goalAngles.get(a.goalId)! : 99;
      const angB = b.goalId && goalAngles.has(b.goalId) ? goalAngles.get(b.goalId)! : 99;
      return angA - angB;
    });

    const projCount = projectOrder.length;
    const projRx = filterMode === 'projects' ? 390 : 620;
    const projRy = filterMode === 'projects' ? 245 : 355;

    const groupedByParent = new Map<string, Project[]>();
    projectOrder.forEach((p) => {
      const parentKey =
        filterMode !== 'projects' && p.goalId && goalAngles.has(p.goalId)
          ? p.goalId
          : '__standalone__';
      const arr = groupedByParent.get(parentKey) || [];
      arr.push(p);
      groupedByParent.set(parentKey, arr);
    });

    const standaloneProjects = groupedByParent.get('__standalone__') || [];
    const projAngles = new Map<string, number>();

    if (filterMode === 'projects' || visibleGoals.length === 0) {
      projectOrder.forEach((proj, idx) => {
        const angle = -Math.PI * 0.75 + (idx / Math.max(projCount, 1)) * Math.PI * 2;
        projAngles.set(proj.id, angle);
      });
    } else {
      const sectorSpan = Math.min(0.68, (Math.PI * 1.7) / Math.max(projCount, 1));
      groupedByParent.forEach((siblings, parentKey) => {
        if (parentKey === '__standalone__') return;
        const baseAngle = goalAngles.get(parentKey) ?? 0;
        siblings.forEach((proj, sIdx) => {
          const offset = (sIdx - (siblings.length - 1) / 2) * sectorSpan;
          projAngles.set(proj.id, baseAngle + offset);
        });
      });

      standaloneProjects.forEach((proj, idx) => {
        const angle =
          Math.PI * 0.12 + (idx / Math.max(standaloneProjects.length, 1)) * Math.PI * 0.76;
        projAngles.set(proj.id, angle);
      });
    }

    visibleProjects.forEach((project, rawIdx) => {
      const accent = PROJECT_PALETTE[rawIdx % PROJECT_PALETTE.length];
      const angle = projAngles.get(project.id) ?? (rawIdx / Math.max(projCount, 1)) * Math.PI * 2;
      const defaultPos = {
        x: Math.round(Math.cos(angle) * projRx),
        y: Math.round(Math.sin(angle) * projRy),
      };
      const nodeId = `project_${project.id}`;
      const pos = savedPos[nodeId] || defaultPos;
      positions.set(nodeId, pos);

      const parentGoal = project.goalId
        ? workspace.goals.find((g) => g.id === project.goalId)
        : undefined;
      const projectOpenTasks = workspace.tasks.filter(
        (t) => !t.completed && t.projectId === project.id
      );

      nodes.push({
        id: nodeId,
        type: 'projectNode',
        position: pos,
        data: {
          project,
          indexLabel: `P${String(rawIdx + 1).padStart(2, '0')}`,
          accent,
          parentGoalTitle: parentGoal?.title,
          nextTask: projectOpenTasks[0],
          openTasksCount: projectOpenTasks.length,
          selected: selected?.kind === 'project' && selected.id === project.id,
          isDarkCanvas,
          onToggleTask: toggleTask,
        } satisfies ProjectNodeData,
      });

      const parentNodeId =
        filterMode !== 'projects' && project.goalId && positions.has(`goal_${project.goalId}`)
          ? `goal_${project.goalId}`
          : 'center_world';
      const parentPos = positions.get(parentNodeId) || centerPos;
      const handles = chooseRadialHandles(parentPos, pos, parentNodeId === 'center_world');

      const isProjectFocused =
        (selected?.kind === 'project' && selected.id === project.id) ||
        (selected?.kind === 'goal' && project.goalId === selected.id);

      const projectEdgeColor =
        project.status === 'Paused'
          ? isDarkCanvas
            ? '#94A3B8'
            : '#64748B'
          : isDarkCanvas
            ? accent.strokeDark
            : accent.strokeLight;

      edges.push({
        id: `edge_${parentNodeId}_${project.id}`,
        source: parentNodeId,
        target: nodeId,
        sourceHandle: handles.sourceHandle,
        targetHandle: handles.targetHandle,
        type: 'default',
        animated: project.status === 'Active',
        zIndex: isProjectFocused ? 10 : 1,
        style: {
          stroke: projectEdgeColor,
          strokeWidth: isProjectFocused ? 3.5 : project.status === 'Active' ? 2.75 : 2,
          strokeDasharray: project.status === 'Paused' ? '6 4' : undefined,
        },
        markerEnd: {
          type: MarkerType.ArrowClosed,
          width: 14,
          height: 14,
          color: projectEdgeColor,
        },
      });

      // 3. Optional Action Nodes attached to each running project
      if (showActions && projectOpenTasks.length > 0) {
        const tasksToShow = projectOpenTasks.slice(0, 2);
        tasksToShow.forEach((task, tIdx) => {
          const taskAngle = angle + (tIdx - (tasksToShow.length - 1) / 2) * 0.24;
          const tDefaultPos = {
            x: Math.round(Math.cos(taskAngle) * (projRx + 265)),
            y: Math.round(Math.sin(taskAngle) * (projRy + 150)),
          };
          const taskNodeId = `task_${task.id}`;
          const tPos = savedPos[taskNodeId] || tDefaultPos;
          positions.set(taskNodeId, tPos);

          nodes.push({
            id: taskNodeId,
            type: 'actionNode',
            position: tPos,
            data: {
              task,
              selected: selected?.kind === 'task' && selected.id === task.id,
              isDarkCanvas,
              onToggleTask: toggleTask,
            } satisfies ActionNodeData,
          });

          const tHandles = chooseRadialHandles(pos, tPos, false);
          const actionEdgeColor = isDarkCanvas ? '#CBD5E1' : '#64748B';
          edges.push({
            id: `edge_${nodeId}_${task.id}`,
            source: nodeId,
            target: taskNodeId,
            sourceHandle: tHandles.sourceHandle,
            targetHandle: tHandles.targetHandle,
            type: 'default',
            style: {
              stroke: actionEdgeColor,
              strokeWidth: 2,
              strokeDasharray: '6 4',
            },
            markerEnd: {
              type: MarkerType.ArrowClosed,
              width: 12,
              height: 12,
              color: actionEdgeColor,
            },
          });
        });
      }
    });

    return {computedNodes: nodes, computedEdges: edges};
  }, [
    filterMode,
    isDarkCanvas,
    selected,
    showActions,
    toggleTask,
    workspace.goals,
    workspace.profile.displayName,
    workspace.projects,
    workspace.tasks,
    workspace.vision.dailyIntention,
    workspace.worldMapPositions,
  ]);

  const [rfNodes, setRfNodes, onNodesChange] = useNodesState(computedNodes);

  useEffect(() => {
    setRfNodes(computedNodes);
  }, [computedNodes, setRfNodes]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fitView({padding: 0.12, duration: 320});
    }, 60);
    return () => window.clearTimeout(timer);
  }, [filterMode, showActions, workspace.goals.length, workspace.projects.length, fitView]);

  const handleNodeDragStop: OnNodeDrag = useCallback(
    (_event, node) => {
      onUpdateWorkspace((prev) => ({
        ...prev,
        worldMapPositions: {
          ...(prev.worldMapPositions || {}),
          [node.id]: {x: Math.round(node.position.x), y: Math.round(node.position.y)},
        },
      }));
    },
    [onUpdateWorkspace]
  );

  const handleNodeClick = useCallback((_event: React.MouseEvent, node: Node) => {
    if (node.id === 'center_world') {
      setSelected({kind: 'center'});
    } else if (node.id.startsWith('goal_')) {
      setSelected({kind: 'goal', id: node.id.replace('goal_', '')});
    } else if (node.id.startsWith('project_')) {
      setSelected({kind: 'project', id: node.id.replace('project_', '')});
    } else if (node.id.startsWith('task_')) {
      setSelected({kind: 'task', id: node.id.replace('task_', '')});
    }
  }, []);

  const handleResetAutoLayout = () => {
    onUpdateWorkspace((prev) => ({
      ...prev,
      worldMapPositions: {},
    }));
    window.setTimeout(() => {
      void fitView({padding: 0.12, duration: 360});
    }, 50);
  };

  const handleScaffoldSixProjects = () => {
    onUpdateWorkspace((prev) => {
      const nextGoals = [...prev.goals];
      if (nextGoals.filter((g) => g.status !== 'Completed').length === 0) {
        nextGoals.push(
          {
            id: uid('goal'),
            title: '2027 Flagship Business & Delivery Goal',
            description: 'Deliver high-impact work across core client and product projects in 2027.',
            category: 'Business',
            horizon: 'Yearly',
            targetDate: '2027-09-30',
            priority: 'High',
            status: 'In Progress',
            progress: 20,
            successCriteria: [],
            createdAt: new Date().toISOString(),
          },
          {
            id: uid('goal'),
            title: '2027 Personal Growth & Financial Freedom',
            description: 'Build lasting systems, healthy routines, and strong financial runway through 2027.',
            category: 'Finance',
            horizon: 'Yearly',
            targetDate: '2027-12-31',
            priority: 'High',
            status: 'In Progress',
            progress: 15,
            successCriteria: [],
            createdAt: new Date().toISOString(),
          }
        );
      }

      const activeGoalsList = nextGoals.filter((g) => g.status !== 'Completed');
      const nextProjects = [...prev.projects];
      const existingActiveCount = nextProjects.filter((p) => p.status === 'Active').length;
      const needed = Math.max(0, 6 - existingActiveCount);

      for (let i = 0; i < needed; i++) {
        const slotNumber = existingActiveCount + i + 1;
        const assignedGoal = activeGoalsList[i % activeGoalsList.length];
        nextProjects.push({
          id: uid('proj'),
          goalId: assignedGoal?.id,
          title: `Running Project 0${slotNumber}`,
          description: 'Click this node on the map to rename and add milestones.',
          status: 'Active',
          targetDate: `2027-0${Math.min(9, slotNumber + 2)}-30`,
          milestones: [
            {id: uid('ms'), title: 'Define scope & next milestone', completed: false},
          ],
          notes: '',
          createdAt: new Date().toISOString(),
        });
      }

      return {
        ...prev,
        goals: nextGoals,
        projects: nextProjects,
        worldMapPositions: {},
      };
    });
  };

  const handleQuickCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newTitle.trim();
    if (!clean || !createKind) return;

    if (createKind === 'goal') {
      const id = uid('goal');
      const goal: Goal = {
        id,
        title: clean,
        description: '',
        category: newCategory,
        horizon: 'Yearly',
        targetDate: newTargetDate || '2027-12-31',
        priority: 'High',
        status: 'In Progress',
        progress: 10,
        successCriteria: [],
        createdAt: new Date().toISOString(),
      };
      onUpdateWorkspace((prev) => ({
        ...prev,
        goals: [goal, ...prev.goals],
      }));
      setSelected({kind: 'goal', id});
    } else {
      const id = uid('proj');
      const project: Project = {
        id,
        goalId: newLinkedGoalId || undefined,
        title: clean,
        description: '',
        status: 'Active',
        targetDate: newTargetDate || '2027-06-30',
        milestones: [],
        notes: '',
        createdAt: new Date().toISOString(),
      };
      onUpdateWorkspace((prev) => ({
        ...prev,
        projects: [...prev.projects, project],
      }));
      setSelected({kind: 'project', id});
    }

    setNewTitle('');
    setCreateKind(null);
  };

  const activeProjects = workspace.projects.filter((p) => p.status === 'Active');
  const activeGoals = workspace.goals.filter((g) => g.status !== 'Completed');

  const selectedGoal =
    selected?.kind === 'goal' ? workspace.goals.find((g) => g.id === selected.id) || null : null;
  const selectedProject =
    selected?.kind === 'project'
      ? workspace.projects.find((p) => p.id === selected.id) || null
      : null;
  const selectedTask =
    selected?.kind === 'task' ? workspace.tasks.find((t) => t.id === selected.id) || null : null;

  const handleAddMilestoneToSelectedProject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProject || !newMilestoneTitle.trim()) return;
    const msTitle = newMilestoneTitle.trim();
    onUpdateWorkspace((prev) => ({
      ...prev,
      projects: prev.projects.map((p) =>
        p.id === selectedProject.id
          ? {
              ...p,
              milestones: [
                ...p.milestones,
                {id: uid('ms'), title: msTitle, completed: false, dueDate: selectedProject.targetDate},
              ],
            }
          : p
      ),
    }));
    setNewMilestoneTitle('');
  };

  const handleAddActionForSelected = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newActionTitle.trim()) return;
    const title = newActionTitle.trim();
    const projectId = selectedProject?.id;
    const goalId = selectedGoal?.id || selectedProject?.goalId;

    onUpdateWorkspace((prev) => ({
      ...prev,
      tasks: [
        {
          id: uid('task'),
          title,
          goalId,
          projectId,
          dueDate: todayISO,
          priority: 'High',
          effortMinutes: 30,
          completed: false,
          isTopPriority: prev.tasks.filter((t) => t.isTopPriority && !t.completed).length < 3,
          isOneStep: !prev.tasks.some((t) => t.isOneStep && !t.completed),
          createdAt: new Date().toISOString(),
        },
        ...prev.tasks,
      ],
    }));
    setNewActionTitle('');
  };

  const inputClass =
    'w-full px-3 py-1.5 text-sm rounded-lg bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-white/12 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#2563EB]';
  const compactInputClass =
    'w-full px-2.5 py-1.5 text-xs rounded-lg bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-white/12 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#2563EB]';

  return (
    <section className="rounded-2xl bg-white dark:bg-[#121826] border border-slate-200/90 dark:border-white/10 overflow-hidden compass-card">
      {/* Unified Mind Map Command Bar */}
      <div className="px-5 py-3.5 border-b border-slate-200/80 dark:border-white/10 flex flex-wrap items-center justify-between gap-3 bg-slate-50/80 dark:bg-[#0F1523]">
        <div className="flex flex-wrap items-center gap-2">
          <div
            className="inline-flex items-center p-1 rounded-xl bg-slate-200/70 dark:bg-white/[0.06]"
            role="tablist"
            aria-label="Mind map view filter"
          >
            {(
              [
                {id: 'all', label: 'Full World Map'},
                {id: 'projects', label: `Running Projects (${activeProjects.length})`},
                {id: 'goals', label: `2027 Goals (${activeGoals.length})`},
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={filterMode === tab.id}
                onClick={() => setFilterMode(tab.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer whitespace-nowrap ${
                  filterMode === tab.id
                    ? 'bg-[#0F172A] text-white dark:bg-[#2563EB] dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setShowActions((v) => !v)}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
              showActions
                ? 'bg-blue-50 border-blue-300 text-blue-700 dark:bg-blue-500/15 dark:border-blue-400/40 dark:text-blue-300'
                : 'bg-white dark:bg-white/[0.04] border-slate-200 dark:border-white/12 text-slate-600 dark:text-slate-300 hover:border-blue-400'
            }`}
          >
            {showActions ? 'Hide Action Branches' : 'Show Action Branches'}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {activeProjects.length < 6 && (
            <button
              type="button"
              onClick={handleScaffoldSixProjects}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-amber-400/60 bg-amber-50 text-amber-900 dark:bg-amber-500/15 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-500/25 transition-colors cursor-pointer whitespace-nowrap"
            >
              <LayoutGrid className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
              Setup 6 Project Slots
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setCreateKind('goal');
              setNewTitle('');
              setNewTargetDate('2027-12-31');
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-white/14 bg-white dark:bg-white/[0.04] text-slate-800 dark:text-slate-100 hover:border-amber-500 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
            2027 Goal
          </button>
          <button
            type="button"
            onClick={() => {
              setCreateKind('project');
              setNewTitle('');
              setNewTargetDate('2027-06-30');
              setNewLinkedGoalId(activeGoals[0]?.id || '');
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-[#2563EB] text-white hover:bg-[#1D4ED8] transition-colors cursor-pointer whitespace-nowrap shadow-xs"
          >
            <Plus className="w-3.5 h-3.5" />
            Running Project
          </button>
          <button
            type="button"
            onClick={handleResetAutoLayout}
            title="Reset radial auto-layout"
            className="p-1.5 rounded-lg border border-slate-200 dark:border-white/14 bg-white dark:bg-white/[0.04] text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white hover:border-blue-400 transition-colors cursor-pointer"
            aria-label="Reset radial auto-layout"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Inline Quick-Create Drawer */}
      {createKind && (
        <form
          onSubmit={handleQuickCreate}
          className="px-5 py-3.5 border-b border-slate-200/80 dark:border-white/10 bg-blue-50/50 dark:bg-blue-950/20 flex flex-wrap items-end gap-3"
        >
          <div className="flex-1 min-w-[200px]">
            <label className="block text-xs font-semibold mb-1 text-slate-700 dark:text-slate-200">
              {createKind === 'goal' ? 'New 2027 Goal' : 'New Running Project'}
            </label>
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder={
                createKind === 'goal'
                  ? 'e.g., Launch North Star flagship platform in 2027'
                  : 'e.g., Project 01 — Mobile App v1 Release'
              }
              required
              autoFocus
              className="w-full px-3 py-1.5 text-sm rounded-lg bg-white dark:bg-[#0B0F17] border border-slate-200 dark:border-white/14 focus:outline-none focus:border-[#2563EB]"
            />
          </div>

          {createKind === 'goal' ? (
            <div>
              <label className="block text-xs font-semibold mb-1 text-slate-700 dark:text-slate-200">
                Category
              </label>
              <select
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value as GoalCategory)}
                className="px-3 py-1.5 text-xs rounded-lg bg-white dark:bg-[#0B0F17] border border-slate-200 dark:border-white/14"
              >
                {GOAL_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div className="min-w-[180px]">
              <label className="block text-xs font-semibold mb-1 text-slate-700 dark:text-slate-200">
                Connected 2027 Goal
              </label>
              <select
                value={newLinkedGoalId}
                onChange={(e) => setNewLinkedGoalId(e.target.value)}
                className="w-full px-3 py-1.5 text-xs rounded-lg bg-white dark:bg-[#0B0F17] border border-slate-200 dark:border-white/14"
              >
                <option value="">Direct to 2027 Hub</option>
                {activeGoals.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.title}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold mb-1 text-slate-700 dark:text-slate-200">
              Target Date
            </label>
            <input
              type="date"
              value={newTargetDate}
              onChange={(e) => setNewTargetDate(e.target.value)}
              className="px-3 py-1.5 text-xs rounded-lg bg-white dark:bg-[#0B0F17] border border-slate-200 dark:border-white/14 font-mono"
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="submit"
              className="px-4 py-1.5 text-xs font-semibold rounded-lg bg-[#2563EB] text-white hover:bg-[#1D4ED8] cursor-pointer"
            >
              Add to Map
            </button>
            <button
              type="button"
              onClick={() => setCreateKind(null)}
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200/70 dark:hover:bg-white/10 cursor-pointer"
              aria-label="Cancel"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </form>
      )}

      {/* Split Spatial Canvas + Live Node Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-12">
        {/* Interactive Spatial Mind Map Canvas */}
        <div
          className="xl:col-span-8 h-[560px] sm:h-[620px] relative transition-colors duration-200"
          style={{backgroundColor: activeCanvas.bg}}
        >
          <ReactFlow
            className={isDarkCanvas ? 'dark' : 'light'}
            nodes={rfNodes}
            edges={computedEdges}
            onNodesChange={onNodesChange}
            onNodeDragStop={handleNodeDragStop}
            onNodeClick={handleNodeClick}
            onPaneClick={() => setSelected(null)}
            nodeTypes={NODE_TYPES}
            fitView
            fitViewOptions={{padding: 0.12}}
            minZoom={0.35}
            maxZoom={1.6}
            proOptions={{hideAttribution: true}}
            style={{
              backgroundColor: activeCanvas.bg,
              colorScheme: isDarkCanvas ? 'dark' : 'light',
            }}
          >
            <Background
              variant={BackgroundVariant.Dots}
              gap={22}
              size={1.45}
              bgColor={activeCanvas.bg}
              color={activeCanvas.dotColor}
            />
            <Controls showInteractive={false} />
          </ReactFlow>

          {/* Top-right Canvas Surface Switcher */}
          <div
            className="absolute top-3.5 right-3.5 z-10 flex items-center gap-1 px-2 py-1 rounded-xl bg-white/95 dark:bg-[#0F172A]/95 border border-slate-200/90 dark:border-white/14 shadow-sm backdrop-blur-xs"
            role="group"
            aria-label="Mind map canvas color"
          >
            <span className="text-[10.5px] font-mono text-slate-500 dark:text-slate-400 px-1.5">
              Canvas
            </span>
            {(['white', 'blueprint', 'midnight'] as const).map((surface) => {
              const item = CANVAS_THEMES[surface];
              const active = canvasSurface === surface;
              return (
                <button
                  key={surface}
                  type="button"
                  onClick={() => setCanvasSurface(surface)}
                  title={`${item.label} canvas`}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#0F172A] text-white dark:bg-[#2563EB] dark:text-white'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10'
                  }`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full border border-slate-400/50 shrink-0"
                    style={{backgroundColor: item.swatch}}
                  />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          {/* Subtle spatial hint */}
          <div className="pointer-events-none absolute bottom-3.5 right-3.5 px-3 py-1.5 rounded-xl bg-white/92 dark:bg-[#0F172A]/90 border border-slate-200/80 dark:border-white/12 text-[11px] text-slate-600 dark:text-slate-300 font-mono hidden sm:flex items-center gap-2.5 shadow-xs backdrop-blur-xs">
            <span>Drag nodes to arrange</span>
            <span aria-hidden="true">·</span>
            <span>Click any node to edit</span>
          </div>
        </div>

        {/* Right-Hand Portfolio & Inline Node Inspector */}
        <aside className="xl:col-span-4 border-t xl:border-t-0 xl:border-l border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#121826] p-5 flex flex-col justify-between max-h-[620px] overflow-y-auto">
          {selected?.kind === 'project' && selectedProject ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200/80 dark:border-white/10">
                <div className="flex items-center gap-2 text-xs font-mono font-semibold text-[#2563EB] dark:text-[#60A5FA]">
                  <FolderKanban className="w-3.5 h-3.5" />
                  <span>Running Project</span>
                </div>
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="text-xs font-medium text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                >
                  All 6 Overview
                </button>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Project Name
                  </label>
                  <input
                    type="text"
                    value={selectedProject.title}
                    onChange={(e) =>
                      onUpdateWorkspace((prev) => ({
                        ...prev,
                        projects: prev.projects.map((p) =>
                          p.id === selectedProject.id ? {...p, title: e.target.value} : p
                        ),
                      }))
                    }
                    className={`${inputClass} font-semibold`}
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Status
                    </label>
                    <select
                      value={selectedProject.status}
                      onChange={(e) =>
                        onUpdateWorkspace((prev) => ({
                          ...prev,
                          projects: prev.projects.map((p) =>
                            p.id === selectedProject.id
                              ? {...p, status: e.target.value as Project['status']}
                              : p
                          ),
                        }))
                      }
                      className={compactInputClass}
                    >
                      <option value="Active">Active</option>
                      <option value="Paused">Paused</option>
                      <option value="Completed">Completed</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Target Date
                    </label>
                    <input
                      type="date"
                      value={selectedProject.targetDate || ''}
                      onChange={(e) =>
                        onUpdateWorkspace((prev) => ({
                          ...prev,
                          projects: prev.projects.map((p) =>
                            p.id === selectedProject.id ? {...p, targetDate: e.target.value} : p
                          ),
                        }))
                      }
                      className={`${compactInputClass} font-mono`}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Connected 2027 Goal
                  </label>
                  <select
                    value={selectedProject.goalId || ''}
                    onChange={(e) =>
                      onUpdateWorkspace((prev) => ({
                        ...prev,
                        projects: prev.projects.map((p) =>
                          p.id === selectedProject.id
                            ? {...p, goalId: e.target.value || undefined}
                            : p
                        ),
                      }))
                    }
                    className={compactInputClass}
                  >
                    <option value="">Connected directly to 2027 Hub</option>
                    {workspace.goals.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.title}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Milestones */}
              <div className="pt-3 border-t border-slate-200/80 dark:border-white/10 space-y-2">
                <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
                  Milestones ({selectedProject.milestones.filter((m) => m.completed).length}/
                  {selectedProject.milestones.length})
                </p>
                <div className="space-y-1.5">
                  {selectedProject.milestones.map((ms) => (
                    <button
                      key={ms.id}
                      type="button"
                      onClick={() =>
                        onUpdateWorkspace((prev) => ({
                          ...prev,
                          projects: prev.projects.map((p) =>
                            p.id === selectedProject.id
                              ? {
                                  ...p,
                                  milestones: p.milestones.map((m) =>
                                    m.id === ms.id ? {...m, completed: !m.completed} : m
                                  ),
                                }
                              : p
                          ),
                        }))
                      }
                      className="w-full flex items-start gap-2 text-left text-xs py-1 hover:text-[#2563EB] dark:hover:text-[#60A5FA] cursor-pointer"
                    >
                      {ms.completed ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                      ) : (
                        <Circle className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                      )}
                      <span className={ms.completed ? 'line-through opacity-55' : ''}>{ms.title}</span>
                    </button>
                  ))}
                </div>
                <form onSubmit={handleAddMilestoneToSelectedProject} className="flex gap-1.5 pt-1">
                  <input
                    type="text"
                    value={newMilestoneTitle}
                    onChange={(e) => setNewMilestoneTitle(e.target.value)}
                    placeholder="Add milestone..."
                    className={compactInputClass}
                  />
                  <button
                    type="submit"
                    className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#0F172A] text-white dark:bg-[#2563EB] cursor-pointer shrink-0"
                  >
                    Add
                  </button>
                </form>
              </div>

              {/* Project Actions */}
              <div className="pt-3 border-t border-slate-200/80 dark:border-white/10 space-y-2">
                <p className="text-xs font-bold text-slate-800 dark:text-slate-100">Next Actions</p>
                {workspace.tasks
                  .filter((t) => t.projectId === selectedProject.id)
                  .slice(0, 5)
                  .map((task) => (
                    <button
                      key={task.id}
                      type="button"
                      onClick={() => toggleTask(task.id)}
                      className="w-full flex items-start gap-2 text-left text-xs py-1 cursor-pointer"
                    >
                      {task.completed ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                      ) : (
                        <Circle className="w-3.5 h-3.5 text-[#2563EB] dark:text-[#60A5FA] shrink-0 mt-0.5" />
                      )}
                      <span className={task.completed ? 'line-through opacity-50' : ''}>
                        {task.title}
                      </span>
                    </button>
                  ))}
                <form onSubmit={handleAddActionForSelected} className="flex gap-1.5 pt-1">
                  <input
                    type="text"
                    value={newActionTitle}
                    onChange={(e) => setNewActionTitle(e.target.value)}
                    placeholder="Add action step for this project..."
                    className={compactInputClass}
                  />
                  <button
                    type="submit"
                    className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#0F172A] text-white dark:bg-[#2563EB] cursor-pointer shrink-0"
                  >
                    Add
                  </button>
                </form>
              </div>

              <div className="pt-3 border-t border-slate-200/80 dark:border-white/10 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => onNavigate('goals')}
                  className="text-xs font-semibold text-[#2563EB] dark:text-[#60A5FA] hover:underline cursor-pointer"
                >
                  Full Project Details
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onUpdateWorkspace((prev) => ({
                      ...prev,
                      projects: prev.projects.filter((p) => p.id !== selectedProject.id),
                    }));
                    setSelected(null);
                  }}
                  className="inline-flex items-center gap-1 text-xs text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Remove
                </button>
              </div>
            </div>
          ) : selected?.kind === 'goal' && selectedGoal ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200/80 dark:border-white/10">
                <div className="flex items-center gap-2 text-xs font-mono font-semibold text-amber-600 dark:text-amber-400">
                  <Target className="w-3.5 h-3.5" />
                  <span>2027 Goal</span>
                </div>
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="text-xs font-medium text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                >
                  All Overview
                </button>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Goal Title
                  </label>
                  <input
                    type="text"
                    value={selectedGoal.title}
                    onChange={(e) =>
                      onUpdateWorkspace((prev) => ({
                        ...prev,
                        goals: prev.goals.map((g) =>
                          g.id === selectedGoal.id ? {...g, title: e.target.value} : g
                        ),
                      }))
                    }
                    className={`${inputClass} font-semibold`}
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Status
                    </label>
                    <select
                      value={selectedGoal.status}
                      onChange={(e) =>
                        onUpdateWorkspace((prev) => ({
                          ...prev,
                          goals: prev.goals.map((g) =>
                            g.id === selectedGoal.id
                              ? {...g, status: e.target.value as GoalStatus}
                              : g
                          ),
                        }))
                      }
                      className={compactInputClass}
                    >
                      <option value="Not Started">Not Started</option>
                      <option value="In Progress">In Progress</option>
                      <option value="On Track">On Track</option>
                      <option value="At Risk">At Risk</option>
                      <option value="Completed">Completed</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Target Date
                    </label>
                    <input
                      type="date"
                      value={selectedGoal.targetDate}
                      onChange={(e) =>
                        onUpdateWorkspace((prev) => ({
                          ...prev,
                          goals: prev.goals.map((g) =>
                            g.id === selectedGoal.id ? {...g, targetDate: e.target.value} : g
                          ),
                        }))
                      }
                      className={`${compactInputClass} font-mono`}
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-semibold text-slate-700 dark:text-slate-200">Progress</span>
                    <span className="font-mono font-bold text-amber-600 dark:text-amber-400 tabular-nums">
                      {selectedGoal.progress}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={selectedGoal.progress}
                    onChange={(e) =>
                      onUpdateWorkspace((prev) => ({
                        ...prev,
                        goals: prev.goals.map((g) =>
                          g.id === selectedGoal.id ? {...g, progress: Number(e.target.value)} : g
                        ),
                      }))
                    }
                    className="w-full accent-amber-500 cursor-pointer"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200/80 dark:border-white/10 space-y-2">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
                    Connected Running Projects
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setCreateKind('project');
                      setNewLinkedGoalId(selectedGoal.id);
                      setNewTitle('');
                      setNewTargetDate(selectedGoal.targetDate || '2027-06-30');
                    }}
                    className="text-xs font-semibold text-[#2563EB] dark:text-[#60A5FA] hover:underline cursor-pointer"
                  >
                    + Add Project
                  </button>
                </div>
                {workspace.projects.filter((p) => p.goalId === selectedGoal.id).length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    No projects linked yet. Attach a running project to advance this 2027 goal.
                  </p>
                ) : (
                  <ul className="space-y-1.5">
                    {workspace.projects
                      .filter((p) => p.goalId === selectedGoal.id)
                      .map((proj) => (
                        <li key={proj.id}>
                          <button
                            type="button"
                            onClick={() => setSelected({kind: 'project', id: proj.id})}
                            className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/10 text-left hover:border-[#2563EB] transition-colors cursor-pointer"
                          >
                            <p className="text-xs font-semibold truncate">{proj.title}</p>
                            <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 mt-0.5">
                              {proj.status} · {proj.milestones.filter((m) => m.completed).length}/
                              {proj.milestones.length} milestones
                            </p>
                          </button>
                        </li>
                      ))}
                  </ul>
                )}
              </div>

              <div className="pt-3 border-t border-slate-200/80 dark:border-white/10 space-y-2">
                <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
                  Quick Action Step
                </p>
                <form onSubmit={handleAddActionForSelected} className="flex gap-1.5">
                  <input
                    type="text"
                    value={newActionTitle}
                    onChange={(e) => setNewActionTitle(e.target.value)}
                    placeholder="Add action for this 2027 goal..."
                    className={compactInputClass}
                  />
                  <button
                    type="submit"
                    className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#0F172A] text-white dark:bg-[#2563EB] cursor-pointer shrink-0"
                  >
                    Add
                  </button>
                </form>
              </div>
            </div>
          ) : selected?.kind === 'center' ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200/80 dark:border-white/10">
                <div className="flex items-center gap-2 text-xs font-mono font-semibold text-[#2563EB] dark:text-[#60A5FA]">
                  <Compass className="w-3.5 h-3.5" />
                  <span>2027 North Star Hub</span>
                </div>
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="text-xs font-medium text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                >
                  Overview
                </button>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    2027 Vision Statement
                  </label>
                  <textarea
                    rows={3}
                    value={workspace.vision.visionStatement}
                    onChange={(e) =>
                      onUpdateWorkspace((prev) => ({
                        ...prev,
                        vision: {...prev.vision, visionStatement: e.target.value},
                      }))
                    }
                    placeholder="What does achieving your 2027 goals look like?"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Today’s Guiding Intention
                  </label>
                  <input
                    type="text"
                    value={workspace.vision.dailyIntention}
                    onChange={(e) =>
                      onUpdateWorkspace((prev) => ({
                        ...prev,
                        vision: {...prev.vision, dailyIntention: e.target.value},
                      }))
                    }
                    placeholder="One sentence to anchor your day..."
                    className={inputClass}
                  />
                </div>
              </div>
            </div>
          ) : selected?.kind === 'task' && selectedTask ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200/80 dark:border-white/10">
                <span className="text-xs font-mono font-semibold text-[#2563EB] dark:text-[#60A5FA]">
                  Action Node
                </span>
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="text-xs font-medium text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                >
                  Overview
                </button>
              </div>
              <p className="font-sans text-base font-bold leading-snug">{selectedTask.title}</p>
              <p className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                Priority: {selectedTask.priority} · Est. {selectedTask.effortMinutes}m
                {selectedTask.dueDate ? ` · Due ${selectedTask.dueDate}` : ''}
              </p>
              <button
                type="button"
                onClick={() => toggleTask(selectedTask.id)}
                className="w-full py-2 text-xs font-semibold rounded-lg bg-[#2563EB] text-white hover:bg-[#1D4ED8] cursor-pointer"
              >
                {selectedTask.completed ? 'Mark Incomplete' : 'Mark Action Complete'}
              </button>
            </div>
          ) : (
            /* Default Inspector View: Color-Keyed Real-World Portfolio */
            <div className="space-y-5">
              <div className="pb-3 border-b border-slate-200/80 dark:border-white/10">
                <h2 className="font-sans text-base font-bold tracking-tight text-slate-900 dark:text-white">
                  Your Real-World Portfolio
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                  Each color matches a branch on your 2027 map. Click any item to edit inline.
                </p>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2.5">
                  <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
                    Running Projects ({activeProjects.length})
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setCreateKind('project');
                      setNewTitle('');
                      setNewTargetDate('2027-06-30');
                    }}
                    className="text-xs font-semibold text-[#2563EB] dark:text-[#60A5FA] hover:underline cursor-pointer"
                  >
                    + Add
                  </button>
                </div>

                {workspace.projects.length === 0 ? (
                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/10 space-y-2.5">
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      Map out your 6 active projects right away and connect each one to a 2027 goal.
                    </p>
                    <button
                      type="button"
                      onClick={handleScaffoldSixProjects}
                      className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-[#2563EB] text-white hover:bg-[#1D4ED8] cursor-pointer"
                    >
                      Create 6 Project Slots
                    </button>
                  </div>
                ) : (
                  <ul className="space-y-2">
                    {workspace.projects.map((p, idx) => {
                      const accent = PROJECT_PALETTE[idx % PROJECT_PALETTE.length];
                      const doneMs = p.milestones.filter((m) => m.completed).length;
                      const totalMs = p.milestones.length;
                      const pct =
                        totalMs > 0
                          ? Math.round((doneMs / totalMs) * 100)
                          : p.status === 'Completed'
                            ? 100
                            : 0;
                      const openCount = workspace.tasks.filter(
                        (t) => !t.completed && t.projectId === p.id
                      ).length;
                      return (
                        <li key={p.id}>
                          <button
                            type="button"
                            onClick={() => setSelected({kind: 'project', id: p.id})}
                            className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50/85 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/10 hover:border-slate-300 dark:hover:border-white/25 hover:bg-white dark:hover:bg-white/[0.07] text-left transition-all cursor-pointer group"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[13px] font-semibold text-slate-900 dark:text-slate-100 truncate">
                                {p.title}
                              </span>
                              <span
                                className="font-mono text-[10.5px] font-bold tabular-nums shrink-0"
                                style={{color: accent.strokeLight}}
                              >
                                P{String(idx + 1).padStart(2, '0')}
                              </span>
                            </div>
                            <div className="mt-2 h-1 w-full rounded-full bg-slate-200/80 dark:bg-white/10 overflow-hidden">
                              <div
                                className="h-full rounded-full transition-all duration-300"
                                style={{width: `${Math.max(pct, 6)}%`, background: accent.barGradient}}
                              />
                            </div>
                            <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 mt-1.5 tabular-nums">
                              {p.status} · {doneMs}/{totalMs} ms · {openCount} open
                            </p>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>

              <div className="pt-4 border-t border-slate-200/80 dark:border-white/10">
                <div className="flex items-center justify-between mb-2.5">
                  <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
                    2027 Goals ({activeGoals.length})
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setCreateKind('goal');
                      setNewTitle('');
                      setNewTargetDate('2027-12-31');
                    }}
                    className="text-xs font-semibold text-amber-600 dark:text-amber-400 hover:underline cursor-pointer"
                  >
                    + Add
                  </button>
                </div>

                {activeGoals.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Add your first 2027 goal to anchor your projects around a clear horizon.
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {activeGoals.map((g) => (
                      <li key={g.id}>
                        <button
                          type="button"
                          onClick={() => setSelected({kind: 'goal', id: g.id})}
                          className="w-full px-3.5 py-2.5 rounded-xl bg-amber-50/45 dark:bg-amber-500/[0.06] border border-amber-500/20 hover:border-amber-500/50 text-left transition-all cursor-pointer"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[13px] font-semibold text-slate-900 dark:text-slate-100 truncate">
                              {g.title}
                            </span>
                            <span className="font-mono text-[11px] font-bold text-amber-700 dark:text-amber-400 tabular-nums shrink-0">
                              {g.progress}%
                            </span>
                          </div>
                          <div className="mt-2 h-1 w-full rounded-full bg-amber-200/55 dark:bg-white/10 overflow-hidden">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-[#D97706] to-[#FBBF24]"
                              style={{width: `${Math.max(g.progress, 4)}%`}}
                            />
                          </div>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5">
                            {g.category} · Target {g.targetDate || '2027'}
                          </p>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}
        </aside>
      </div>
    </section>
  );
};

export const WorldMindMapCanvas: React.FC<WorldMindMapCanvasProps> = (props) => (
  <ReactFlowProvider>
    <WorldMindMapInner {...props} />
  </ReactFlowProvider>
);
