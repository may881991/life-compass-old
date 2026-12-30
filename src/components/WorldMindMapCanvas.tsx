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
type CanvasSurface = 'white' | 'paper' | 'slate';
type SelectedTarget =
  | {kind: 'center'}
  | {kind: 'goal'; id: string}
  | {kind: 'project'; id: string}
  | {kind: 'task'; id: string}
  | null;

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
  paper: {
    label: 'Paper',
    bg: '#F4EFE6',
    swatch: '#F4EFE6',
    dotColor: '#C7BDA9',
    isDarkCanvas: false,
  },
  slate: {
    label: 'Dark',
    bg: '#18201C',
    swatch: '#18201C',
    dotColor: 'rgba(242, 237, 228, 0.22)',
    isDarkCanvas: true,
  },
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
}

interface ProjectNodeData extends Record<string, unknown> {
  project: Project;
  indexLabel: string;
  parentGoalTitle?: string;
  nextTask?: Task;
  openTasksCount: number;
  selected: boolean;
  onToggleTask: (taskId: string) => void;
}

interface ActionNodeData extends Record<string, unknown> {
  task: Task;
  selected: boolean;
  onToggleTask: (taskId: string) => void;
}

const connectorHandleStyle: React.CSSProperties = {
  width: 8,
  height: 8,
  borderRadius: '9999px',
  border: '1.5px solid #FFFFFF',
  background: '#B4691E',
};

const projectHandleStyle: React.CSSProperties = {
  width: 8,
  height: 8,
  borderRadius: '9999px',
  border: '1.5px solid #FFFFFF',
  background: '#1D4D35',
};

const actionHandleStyle: React.CSSProperties = {
  width: 7,
  height: 7,
  borderRadius: '9999px',
  border: '1.5px solid #FFFFFF',
  background: '#475569',
};

const CenterWorldNode: React.FC<NodeProps> = ({data}) => {
  const d = data as CenterNodeData;
  return (
    <div
      className={`w-[252px] rounded-2xl bg-[#213026] text-[#F2EDE4] p-5 border transition-shadow ${
        d.selected
          ? 'border-[#D59E5E] ring-2 ring-[#D59E5E]/50 shadow-lg'
          : 'border-[#D59E5E]/45 shadow-md hover:border-[#D59E5E]/80'
      }`}
    >
      <Handle type="source" position={Position.Top} id="top" style={connectorHandleStyle} />
      <Handle type="source" position={Position.Right} id="right" style={connectorHandleStyle} />
      <Handle type="source" position={Position.Bottom} id="bottom" style={connectorHandleStyle} />
      <Handle type="source" position={Position.Left} id="left" style={connectorHandleStyle} />

      <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-[#E6B87A] tabular-nums">
        <span>2027 World Hub</span>
        <span>{d.avgProgress}% avg</span>
      </div>
      <h3 className="mt-1.5 font-sans text-base font-bold tracking-tight text-[#F2EDE4] leading-snug">
        {d.displayName}’s Life Map
      </h3>
      <p className="mt-1.5 text-[11px] text-[#F2EDE4]/72 line-clamp-2 leading-relaxed">
        {d.intention || 'Set your daily intention to anchor your 2027 direction.'}
      </p>

      <div className="mt-3.5 h-1.5 w-full rounded-full bg-[#F2EDE4]/12 overflow-hidden">
        <div
          className="h-full rounded-full bg-[#D59E5E] transition-all duration-300"
          style={{width: `${d.avgProgress}%`}}
        />
      </div>

      <div className="mt-2.5 flex items-center justify-between text-[11px] font-mono text-[#F2EDE4]/70 tabular-nums">
        <span>{d.activeProjectCount} running projects</span>
        <span>{d.goal2027Count} goals</span>
      </div>
    </div>
  );
};

const GoalWorldNode: React.FC<NodeProps> = ({data}) => {
  const d = data as GoalNodeData;
  const {goal} = d;
  const targetYear = goal.targetDate ? goal.targetDate.slice(0, 4) : '2027';
  return (
    <div
      className={`w-[244px] rounded-2xl bg-[#FFFDF9] dark:bg-[#1F1D19] text-[#1F241E] dark:text-[#F2EDE4] p-4 border transition-all ${
        d.selected
          ? 'border-[#B4691E] dark:border-[#E6B87A] ring-2 ring-[#D59E5E]/45 shadow-md'
          : 'border-[#B4691E]/38 dark:border-[#E6B87A]/35 hover:border-[#B4691E] shadow-sm'
      }`}
    >
      <Handle type="target" position={Position.Top} id="t-top" style={connectorHandleStyle} />
      <Handle type="target" position={Position.Right} id="t-right" style={connectorHandleStyle} />
      <Handle type="target" position={Position.Bottom} id="t-bottom" style={connectorHandleStyle} />
      <Handle type="target" position={Position.Left} id="t-left" style={connectorHandleStyle} />
      <Handle type="source" position={Position.Top} id="s-top" style={projectHandleStyle} />
      <Handle type="source" position={Position.Right} id="s-right" style={projectHandleStyle} />
      <Handle type="source" position={Position.Bottom} id="s-bottom" style={projectHandleStyle} />
      <Handle type="source" position={Position.Left} id="s-left" style={projectHandleStyle} />

      <div className="flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums">
        <span className="text-[#B87B3E] dark:text-[#D59E5E] truncate">
          {goal.category} · {targetYear}
        </span>
        <span className="font-semibold text-[#1F241E] dark:text-[#F2EDE4] shrink-0">
          {goal.progress}%
        </span>
      </div>

      <p className="mt-1.5 font-sans text-sm font-bold tracking-tight leading-snug line-clamp-2">
        {goal.title}
      </p>

      <div className="mt-3 h-1.5 w-full rounded-full bg-[#1F241E]/10 dark:bg-[#F2EDE4]/12 overflow-hidden">
        <div
          className="h-full rounded-full bg-[#213026] dark:bg-[#D59E5E] transition-all duration-300"
          style={{width: `${goal.progress}%`}}
        />
      </div>

      <div className="mt-2 flex items-center justify-between text-[11px] text-[#1F241E]/58 dark:text-[#F2EDE4]/58 font-mono tabular-nums">
        <span>
          {d.linkedProjectsCount} {d.linkedProjectsCount === 1 ? 'project' : 'projects'}
        </span>
        <span>{d.openTasksCount} open actions</span>
      </div>
    </div>
  );
};

const ProjectWorldNode: React.FC<NodeProps> = ({data}) => {
  const d = data as ProjectNodeData;
  const {project} = d;
  const totalMs = project.milestones.length;
  const doneMs = project.milestones.filter((m) => m.completed).length;
  const msPct = totalMs > 0 ? Math.round((doneMs / totalMs) * 100) : project.status === 'Completed' ? 100 : 0;

  return (
    <div
      className={`w-[254px] rounded-2xl p-4 border transition-all ${
        project.status === 'Paused'
          ? 'bg-[#EFE9DD]/85 dark:bg-[#1A1815] opacity-80'
          : project.status === 'Completed'
            ? 'bg-[#EDF2EC] dark:bg-[#1B241E]'
            : 'bg-[#F5F1E9] dark:bg-[#24211C]'
      } text-[#1F241E] dark:text-[#F2EDE4] ${
        d.selected
          ? 'border-[#1D4D35] dark:border-[#7AD39B] ring-2 ring-[#1D4D35]/25 dark:ring-[#7AD39B]/40 shadow-md'
          : 'border-[#1F241E]/24 dark:border-[#F2EDE4]/24 hover:border-[#1D4D35] dark:hover:border-[#7AD39B] shadow-sm'
      }`}
    >
      <Handle type="target" position={Position.Top} id="t-top" style={projectHandleStyle} />
      <Handle type="target" position={Position.Right} id="t-right" style={projectHandleStyle} />
      <Handle type="target" position={Position.Bottom} id="t-bottom" style={projectHandleStyle} />
      <Handle type="target" position={Position.Left} id="t-left" style={projectHandleStyle} />
      <Handle type="source" position={Position.Top} id="s-top" style={actionHandleStyle} />
      <Handle type="source" position={Position.Right} id="s-right" style={actionHandleStyle} />
      <Handle type="source" position={Position.Bottom} id="s-bottom" style={actionHandleStyle} />
      <Handle type="source" position={Position.Left} id="s-left" style={actionHandleStyle} />

      <div className="flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums text-[#1F241E]/60 dark:text-[#F2EDE4]/60">
        <span>
          {d.indexLabel} · {project.status}
        </span>
        <span>{project.targetDate ? project.targetDate.slice(0, 7) : 'Ongoing'}</span>
      </div>

      <p className="mt-1.5 font-sans text-sm font-bold tracking-tight leading-snug line-clamp-2">
        {project.title}
      </p>

      {d.parentGoalTitle && (
        <p className="mt-1 text-[11px] text-[#6D826E] dark:text-[#95AD95] truncate">
          Goal: {d.parentGoalTitle}
        </p>
      )}

      <div className="mt-2.5 flex items-center gap-2">
        <div className="h-1 flex-1 rounded-full bg-[#1F241E]/10 dark:bg-[#F2EDE4]/12 overflow-hidden">
          <div
            className="h-full rounded-full bg-[#6D826E] dark:bg-[#95AD95] transition-all duration-300"
            style={{width: `${msPct}%`}}
          />
        </div>
        <span className="font-mono text-[10px] text-[#1F241E]/60 dark:text-[#F2EDE4]/60 tabular-nums shrink-0">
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
          className="nodrag mt-2.5 pt-2.5 border-t border-[#1F241E]/10 dark:border-[#F2EDE4]/10 w-full flex items-start gap-2 text-left text-[11px] text-[#1F241E]/80 dark:text-[#F2EDE4]/82 hover:text-[#213026] dark:hover:text-[#E6B87A] transition-colors cursor-pointer"
          title="Click to complete next action"
        >
          <Circle className="w-3.5 h-3.5 text-[#B87B3E] dark:text-[#D59E5E] shrink-0 mt-0.5" />
          <span className="line-clamp-1">{d.nextTask.title}</span>
        </button>
      ) : (
        <p className="mt-2.5 pt-2 border-t border-[#1F241E]/8 dark:border-[#F2EDE4]/8 text-[11px] text-[#1F241E]/48 dark:text-[#F2EDE4]/48">
          Click to add next action
        </p>
      )}
    </div>
  );
};

const ActionWorldNode: React.FC<NodeProps> = ({data}) => {
  const d = data as ActionNodeData;
  const {task} = d;
  return (
    <div
      className={`w-[216px] rounded-xl bg-[#F8FAFC] dark:bg-[#191714] text-[#1F241E] dark:text-[#F2EDE4] px-3.5 py-2.5 border shadow-xs transition-all ${
        d.selected
          ? 'border-[#B4691E] dark:border-[#E6B87A] ring-2 ring-[#D59E5E]/35'
          : 'border-[#475569]/30 dark:border-[#F2EDE4]/20'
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
          className="nodrag mt-0.5 text-[#213026] dark:text-[#D59E5E] shrink-0 cursor-pointer"
          aria-label={`Toggle ${task.title}`}
        >
          {task.completed ? (
            <CheckCircle2 className="w-3.5 h-3.5 text-[#6D826E] dark:text-[#95AD95]" />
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
          <p className="mt-0.5 font-mono text-[10px] text-[#1F241E]/55 dark:text-[#F2EDE4]/55 tabular-nums">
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

    // 1. Place 2027 Goals on inner elliptical orbit
    const goalRx = goalCount <= 3 ? 350 : 395;
    const goalRy = goalCount <= 3 ? 225 : 255;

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
        (t) => !t.completed && (t.goalId === goal.id || (t.projectId && linkedProjIds.has(t.projectId)))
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
        } satisfies GoalNodeData,
      });

      const handles = chooseRadialHandles(centerPos, pos, true);
      const isGoalFocused =
        selected?.kind === 'center' || (selected?.kind === 'goal' && selected.id === goal.id);
      const goalEdgeColor = isDarkCanvas ? '#F0B96B' : '#B4691E';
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

    // 2. Place Running Projects on outer elliptical orbit, grouped cleanly by parent goal angle
    const projectOrder = [...visibleProjects].sort((a, b) => {
      const angA = a.goalId && goalAngles.has(a.goalId) ? goalAngles.get(a.goalId)! : 99;
      const angB = b.goalId && goalAngles.has(b.goalId) ? goalAngles.get(b.goalId)! : 99;
      return angA - angB;
    });

    const projCount = projectOrder.length;
    const projRx = filterMode === 'projects' ? 430 : 755;
    const projRy = filterMode === 'projects' ? 275 : 445;

    // Group sibling projects per goal so they fan evenly around their goal's angle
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
      // Distribute linked projects cleanly around their parent goal's sector
      const sectorSpan = Math.min(0.68, (Math.PI * 1.7) / Math.max(projCount, 1));
      groupedByParent.forEach((siblings, parentKey) => {
        if (parentKey === '__standalone__') return;
        const baseAngle = goalAngles.get(parentKey) ?? 0;
        siblings.forEach((proj, sIdx) => {
          const offset = (sIdx - (siblings.length - 1) / 2) * sectorSpan;
          projAngles.set(proj.id, baseAngle + offset);
        });
      });

      // Place standalone projects in remaining open angles
      standaloneProjects.forEach((proj, idx) => {
        const angle = Math.PI * 0.15 + (idx / Math.max(standaloneProjects.length, 1)) * Math.PI * 1.6;
        projAngles.set(proj.id, angle);
      });
    }

    visibleProjects.forEach((project, rawIdx) => {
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
          parentGoalTitle: parentGoal?.title,
          nextTask: projectOpenTasks[0],
          openTasksCount: projectOpenTasks.length,
          selected: selected?.kind === 'project' && selected.id === project.id,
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
        project.status === 'Active'
          ? isDarkCanvas
            ? '#7AD39B'
            : '#1D4D35'
          : project.status === 'Completed'
            ? isDarkCanvas
              ? '#93C5FD'
              : '#2563EB'
            : isDarkCanvas
              ? '#94A3B8'
              : '#64748B';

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
          strokeWidth: isProjectFocused ? 3.25 : project.status === 'Active' ? 2.5 : 2,
          strokeDasharray: project.status === 'Paused' ? '6 4' : undefined,
        },
        markerEnd: {
          type: MarkerType.ArrowClosed,
          width: 13,
          height: 13,
          color: projectEdgeColor,
        },
      });

      // 3. Optional Action Nodes attached to each running project
      if (showActions && projectOpenTasks.length > 0) {
        const tasksToShow = projectOpenTasks.slice(0, 2);
        tasksToShow.forEach((task, tIdx) => {
          const taskAngle = angle + (tIdx - (tasksToShow.length - 1) / 2) * 0.22;
          const tDefaultPos = {
            x: Math.round(Math.cos(taskAngle) * (projRx + 285)),
            y: Math.round(Math.sin(taskAngle) * (projRy + 165)),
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
              onToggleTask: toggleTask,
            } satisfies ActionNodeData,
          });

          const tHandles = chooseRadialHandles(pos, tPos, false);
          const actionEdgeColor = isDarkCanvas ? '#CBD5E1' : '#475569';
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
      void fitView({padding: 0.16, duration: 320});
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
      void fitView({padding: 0.16, duration: 360});
    }, 50);
  };

  // Seed remaining slots up to 6 active running projects + starter 2027 goals if none exist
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

  return (
    <section className="rounded-2xl bg-[#FCFBF8] dark:bg-[#1A1815] border border-[#1F241E]/12 dark:border-[#F2EDE4]/12 overflow-hidden">
      {/* Unified Mind Map Command Bar */}
      <div className="px-5 py-3.5 border-b border-[#1F241E]/10 dark:border-[#F2EDE4]/10 flex flex-wrap items-center justify-between gap-3 bg-[#F5F1E9]/65 dark:bg-[#1F1D19]">
        <div className="flex flex-wrap items-center gap-2">
          <div
            className="inline-flex items-center p-0.5 rounded-lg bg-[#1F241E]/[0.06] dark:bg-[#F2EDE4]/[0.07]"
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
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  filterMode === tab.id
                    ? 'bg-[#213026] text-[#F2EDE4] dark:bg-[#D59E5E] dark:text-[#18231C]'
                    : 'text-[#1F241E]/70 dark:text-[#F2EDE4]/70 hover:text-[#1F241E] dark:hover:text-[#F2EDE4]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setShowActions((v) => !v)}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
              showActions
                ? 'bg-[#213026]/10 border-[#213026]/35 text-[#213026] dark:bg-[#D59E5E]/15 dark:border-[#D59E5E]/45 dark:text-[#E6B87A]'
                : 'border-[#1F241E]/14 dark:border-[#F2EDE4]/14 text-[#1F241E]/70 dark:text-[#F2EDE4]/70 hover:border-[#B87B3E]'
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
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-[#B87B3E]/45 bg-[#D59E5E]/15 text-[#1F241E] dark:text-[#E6B87A] hover:bg-[#D59E5E]/25 transition-colors cursor-pointer whitespace-nowrap"
            >
              <LayoutGrid className="w-3.5 h-3.5 text-[#B87B3E] dark:text-[#D59E5E]" />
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
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-[#1F241E]/16 dark:border-[#F2EDE4]/16 bg-[#FCFBF8] dark:bg-[#151412] hover:border-[#B87B3E] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5 text-[#B87B3E] dark:text-[#D59E5E]" />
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
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#213026] text-[#F2EDE4] dark:bg-[#D59E5E] dark:text-[#18231C] hover:opacity-92 transition-opacity cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Running Project
          </button>
          <button
            type="button"
            onClick={handleResetAutoLayout}
            title="Reset radial auto-layout"
            className="p-1.5 rounded-lg border border-[#1F241E]/14 dark:border-[#F2EDE4]/14 text-[#1F241E]/65 dark:text-[#F2EDE4]/65 hover:text-[#1F241E] dark:hover:text-[#F2EDE4] hover:border-[#B87B3E] transition-colors cursor-pointer"
            aria-label="Reset radial auto-layout"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Inline Quick-Create Drawer (for adding a 2027 Goal or Running Project directly onto the map) */}
      {createKind && (
        <form
          onSubmit={handleQuickCreate}
          className="px-5 py-3.5 border-b border-[#1F241E]/10 dark:border-[#F2EDE4]/10 bg-[#EFE9DD]/65 dark:bg-[#23201B] flex flex-wrap items-end gap-3"
        >
          <div className="flex-1 min-w-[200px]">
            <label className="block text-xs font-medium mb-1">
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
              className="w-full px-3 py-1.5 text-sm rounded-lg bg-[#FCFBF8] dark:bg-[#151412] border border-[#1F241E]/15 dark:border-[#F2EDE4]/15 focus:outline-none focus:border-[#B87B3E]"
            />
          </div>

          {createKind === 'goal' ? (
            <div>
              <label className="block text-xs font-medium mb-1">Category</label>
              <select
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value as GoalCategory)}
                className="px-3 py-1.5 text-xs rounded-lg bg-[#FCFBF8] dark:bg-[#151412] border border-[#1F241E]/15 dark:border-[#F2EDE4]/15"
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
              <label className="block text-xs font-medium mb-1">Connected 2027 Goal</label>
              <select
                value={newLinkedGoalId}
                onChange={(e) => setNewLinkedGoalId(e.target.value)}
                className="w-full px-3 py-1.5 text-xs rounded-lg bg-[#FCFBF8] dark:bg-[#151412] border border-[#1F241E]/15 dark:border-[#F2EDE4]/15"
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
            <label className="block text-xs font-medium mb-1">Target Date</label>
            <input
              type="date"
              value={newTargetDate}
              onChange={(e) => setNewTargetDate(e.target.value)}
              className="px-3 py-1.5 text-xs rounded-lg bg-[#FCFBF8] dark:bg-[#151412] border border-[#1F241E]/15 dark:border-[#F2EDE4]/15 font-mono"
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="submit"
              className="px-4 py-1.5 text-xs font-semibold rounded-lg bg-[#213026] text-[#F2EDE4] dark:bg-[#D59E5E] dark:text-[#18231C] cursor-pointer"
            >
              Add to Map
            </button>
            <button
              type="button"
              onClick={() => setCreateKind(null)}
              className="p-1.5 rounded-lg text-[#1F241E]/60 dark:text-[#F2EDE4]/60 hover:bg-current/10 cursor-pointer"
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
          className="xl:col-span-8 h-[540px] sm:h-[600px] relative transition-colors duration-200"
          style={{backgroundColor: activeCanvas.bg}}
        >
          <ReactFlow
            nodes={rfNodes}
            edges={computedEdges}
            onNodesChange={onNodesChange}
            onNodeDragStop={handleNodeDragStop}
            onNodeClick={handleNodeClick}
            onPaneClick={() => setSelected(null)}
            nodeTypes={NODE_TYPES}
            fitView
            fitViewOptions={{padding: 0.16}}
            minZoom={0.35}
            maxZoom={1.55}
            proOptions={{hideAttribution: true}}
          >
            <Background
              variant={BackgroundVariant.Dots}
              gap={22}
              size={1.4}
              color={activeCanvas.dotColor}
            />
            <Controls showInteractive={false} />
          </ReactFlow>

          {/* Top-right Canvas Background Switcher */}
          <div
            className="absolute top-3 right-3 z-10 flex items-center gap-1 px-2 py-1 rounded-lg bg-[#FFFFFF]/95 dark:bg-[#1C1A17]/95 border border-[#1F241E]/14 dark:border-[#F2EDE4]/16 shadow-xs backdrop-blur-xs"
            role="group"
            aria-label="Mind map canvas color"
          >
            <span className="text-[10px] font-mono text-[#1F241E]/60 dark:text-[#F2EDE4]/65 px-1">
              Canvas
            </span>
            {(['white', 'paper', 'slate'] as const).map((surface) => {
              const item = CANVAS_THEMES[surface];
              const active = canvasSurface === surface;
              return (
                <button
                  key={surface}
                  type="button"
                  onClick={() => setCanvasSurface(surface)}
                  title={`${item.label} canvas`}
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#213026] text-[#F2EDE4] dark:bg-[#D59E5E] dark:text-[#18231C]'
                      : 'text-[#1F241E]/75 dark:text-[#F2EDE4]/75 hover:bg-[#1F241E]/8 dark:hover:bg-[#F2EDE4]/10'
                  }`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full border border-[#1F241E]/25 shrink-0"
                    style={{backgroundColor: item.swatch}}
                  />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          {/* Subtle spatial legend in bottom-right corner */}
          <div className="pointer-events-none absolute bottom-3 right-3 px-3 py-1.5 rounded-lg bg-[#FFFFFF]/95 dark:bg-[#1C1A17]/92 border border-[#1F241E]/12 dark:border-[#F2EDE4]/12 text-[11px] text-[#1F241E]/70 dark:text-[#F2EDE4]/70 font-mono hidden sm:flex items-center gap-3 shadow-xs backdrop-blur-xs">
            <span>Drag nodes to arrange</span>
            <span aria-hidden="true">·</span>
            <span>Click any node to edit</span>
          </div>
        </div>

        {/* Right-Hand Curatorial Node Inspector / Live 6-Project Portfolio Index */}
        <aside className="xl:col-span-4 border-t xl:border-t-0 xl:border-l border-[#1F241E]/10 dark:border-[#F2EDE4]/10 bg-[#FCFBF8] dark:bg-[#1D1B17] p-5 flex flex-col justify-between max-h-[600px] overflow-y-auto">
          {selected?.kind === 'project' && selectedProject ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#1F241E]/10 dark:border-[#F2EDE4]/10">
                <div className="flex items-center gap-2 text-xs font-mono text-[#B87B3E] dark:text-[#D59E5E]">
                  <FolderKanban className="w-3.5 h-3.5" />
                  <span>Running Project</span>
                </div>
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="text-xs text-[#1F241E]/55 dark:text-[#F2EDE4]/55 hover:underline cursor-pointer"
                >
                  All 6 Overview
                </button>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-medium mb-1">Project Name</label>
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
                    className="w-full px-3 py-1.5 text-sm font-semibold rounded-lg bg-[#F5F1E9] dark:bg-[#151412] border border-[#1F241E]/14 dark:border-[#F2EDE4]/14 focus:outline-none focus:border-[#B87B3E]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-medium mb-1">Status</label>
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
                      className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-[#F5F1E9] dark:bg-[#151412] border border-[#1F241E]/14 dark:border-[#F2EDE4]/14"
                    >
                      <option value="Active">Active</option>
                      <option value="Paused">Paused</option>
                      <option value="Completed">Completed</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Target Date</label>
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
                      className="w-full px-2.5 py-1.5 text-xs font-mono rounded-lg bg-[#F5F1E9] dark:bg-[#151412] border border-[#1F241E]/14 dark:border-[#F2EDE4]/14"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium mb-1">Connected 2027 Goal</label>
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
                    className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-[#F5F1E9] dark:bg-[#151412] border border-[#1F241E]/14 dark:border-[#F2EDE4]/14"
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
              <div className="pt-3 border-t border-[#1F241E]/10 dark:border-[#F2EDE4]/10 space-y-2">
                <p className="text-xs font-semibold">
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
                      className="w-full flex items-start gap-2 text-left text-xs py-1 hover:text-[#B87B3E] dark:hover:text-[#D59E5E] cursor-pointer"
                    >
                      {ms.completed ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#6D826E] dark:text-[#95AD95] shrink-0 mt-0.5" />
                      ) : (
                        <Circle className="w-3.5 h-3.5 opacity-55 shrink-0 mt-0.5" />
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
                    className="flex-1 px-2.5 py-1.5 text-xs rounded-lg bg-[#F5F1E9] dark:bg-[#151412] border border-[#1F241E]/14 dark:border-[#F2EDE4]/14"
                  />
                  <button
                    type="submit"
                    className="px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-[#213026] text-[#F2EDE4] dark:bg-[#D59E5E] dark:text-[#18231C] cursor-pointer"
                  >
                    Add
                  </button>
                </form>
              </div>

              {/* Project Actions */}
              <div className="pt-3 border-t border-[#1F241E]/10 dark:border-[#F2EDE4]/10 space-y-2">
                <p className="text-xs font-semibold">Next Actions</p>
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
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#6D826E] dark:text-[#95AD95] shrink-0 mt-0.5" />
                      ) : (
                        <Circle className="w-3.5 h-3.5 text-[#B87B3E] dark:text-[#D59E5E] shrink-0 mt-0.5" />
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
                    className="flex-1 px-2.5 py-1.5 text-xs rounded-lg bg-[#F5F1E9] dark:bg-[#151412] border border-[#1F241E]/14 dark:border-[#F2EDE4]/14"
                  />
                  <button
                    type="submit"
                    className="px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-[#213026] text-[#F2EDE4] dark:bg-[#D59E5E] dark:text-[#18231C] cursor-pointer"
                  >
                    Add
                  </button>
                </form>
              </div>

              <div className="pt-3 border-t border-[#1F241E]/10 dark:border-[#F2EDE4]/10 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => onNavigate('goals')}
                  className="text-xs font-medium text-[#B87B3E] dark:text-[#D59E5E] hover:underline cursor-pointer"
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
                  className="inline-flex items-center gap-1 text-xs text-red-700 dark:text-red-300 hover:underline cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Remove
                </button>
              </div>
            </div>
          ) : selected?.kind === 'goal' && selectedGoal ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#1F241E]/10 dark:border-[#F2EDE4]/10">
                <div className="flex items-center gap-2 text-xs font-mono text-[#B87B3E] dark:text-[#D59E5E]">
                  <Target className="w-3.5 h-3.5" />
                  <span>2027 Goal</span>
                </div>
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="text-xs text-[#1F241E]/55 dark:text-[#F2EDE4]/55 hover:underline cursor-pointer"
                >
                  All Overview
                </button>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-medium mb-1">Goal Title</label>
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
                    className="w-full px-3 py-1.5 text-sm font-semibold rounded-lg bg-[#F5F1E9] dark:bg-[#151412] border border-[#1F241E]/14 dark:border-[#F2EDE4]/14 focus:outline-none focus:border-[#B87B3E]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-medium mb-1">Status</label>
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
                      className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-[#F5F1E9] dark:bg-[#151412] border border-[#1F241E]/14 dark:border-[#F2EDE4]/14"
                    >
                      <option value="Not Started">Not Started</option>
                      <option value="In Progress">In Progress</option>
                      <option value="On Track">On Track</option>
                      <option value="At Risk">At Risk</option>
                      <option value="Completed">Completed</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Target Date</label>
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
                      className="w-full px-2.5 py-1.5 text-xs font-mono rounded-lg bg-[#F5F1E9] dark:bg-[#151412] border border-[#1F241E]/14 dark:border-[#F2EDE4]/14"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-medium">Progress</span>
                    <span className="font-mono text-[#B87B3E] dark:text-[#D59E5E] tabular-nums">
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
                          g.id === selectedGoal.id
                            ? {...g, progress: Number(e.target.value)}
                            : g
                        ),
                      }))
                    }
                    className="w-full accent-[#213026] dark:accent-[#D59E5E] cursor-pointer"
                  />
                </div>
              </div>

              {/* Linked Running Projects */}
              <div className="pt-3 border-t border-[#1F241E]/10 dark:border-[#F2EDE4]/10 space-y-2">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold">Connected Running Projects</p>
                  <button
                    type="button"
                    onClick={() => {
                      setCreateKind('project');
                      setNewLinkedGoalId(selectedGoal.id);
                      setNewTitle('');
                      setNewTargetDate(selectedGoal.targetDate || '2027-06-30');
                    }}
                    className="text-xs font-medium text-[#B87B3E] dark:text-[#D59E5E] hover:underline cursor-pointer"
                  >
                    + Add Project
                  </button>
                </div>
                {workspace.projects.filter((p) => p.goalId === selectedGoal.id).length === 0 ? (
                  <p className="text-xs text-[#1F241E]/55 dark:text-[#F2EDE4]/55">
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
                            className="w-full px-3 py-2 rounded-lg bg-[#F5F1E9] dark:bg-[#151412] border border-[#1F241E]/10 dark:border-[#F2EDE4]/10 text-left hover:border-[#B87B3E] transition-colors cursor-pointer"
                          >
                            <p className="text-xs font-semibold truncate">{proj.title}</p>
                            <p className="text-[11px] font-mono text-[#1F241E]/55 dark:text-[#F2EDE4]/55 mt-0.5">
                              {proj.status} · {proj.milestones.filter((m) => m.completed).length}/
                              {proj.milestones.length} milestones
                            </p>
                          </button>
                        </li>
                      ))}
                  </ul>
                )}
              </div>

              {/* Add direct action for goal */}
              <div className="pt-3 border-t border-[#1F241E]/10 dark:border-[#F2EDE4]/10 space-y-2">
                <p className="text-xs font-semibold">Quick Action Step</p>
                <form onSubmit={handleAddActionForSelected} className="flex gap-1.5">
                  <input
                    type="text"
                    value={newActionTitle}
                    onChange={(e) => setNewActionTitle(e.target.value)}
                    placeholder="Add action for this 2027 goal..."
                    className="flex-1 px-2.5 py-1.5 text-xs rounded-lg bg-[#F5F1E9] dark:bg-[#151412] border border-[#1F241E]/14 dark:border-[#F2EDE4]/14"
                  />
                  <button
                    type="submit"
                    className="px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-[#213026] text-[#F2EDE4] dark:bg-[#D59E5E] dark:text-[#18231C] cursor-pointer"
                  >
                    Add
                  </button>
                </form>
              </div>
            </div>
          ) : selected?.kind === 'center' ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#1F241E]/10 dark:border-[#F2EDE4]/10">
                <div className="flex items-center gap-2 text-xs font-mono text-[#B87B3E] dark:text-[#D59E5E]">
                  <Compass className="w-3.5 h-3.5" />
                  <span>2027 North Star Hub</span>
                </div>
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="text-xs text-[#1F241E]/55 dark:text-[#F2EDE4]/55 hover:underline cursor-pointer"
                >
                  Overview
                </button>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-medium mb-1">2027 Vision Statement</label>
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
                    className="w-full px-3 py-2 text-sm rounded-lg bg-[#F5F1E9] dark:bg-[#151412] border border-[#1F241E]/14 dark:border-[#F2EDE4]/14"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Today’s Guiding Intention</label>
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
                    className="w-full px-3 py-1.5 text-sm rounded-lg bg-[#F5F1E9] dark:bg-[#151412] border border-[#1F241E]/14 dark:border-[#F2EDE4]/14"
                  />
                </div>
              </div>
            </div>
          ) : selected?.kind === 'task' && selectedTask ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#1F241E]/10 dark:border-[#F2EDE4]/10">
                <span className="text-xs font-mono text-[#B87B3E] dark:text-[#D59E5E]">
                  Action Node
                </span>
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="text-xs text-[#1F241E]/55 dark:text-[#F2EDE4]/55 hover:underline cursor-pointer"
                >
                  Overview
                </button>
              </div>
              <p className="font-sans text-base font-bold leading-snug">{selectedTask.title}</p>
              <p className="text-xs font-mono text-[#1F241E]/60 dark:text-[#F2EDE4]/60 tabular-nums">
                Priority: {selectedTask.priority} · Est. {selectedTask.effortMinutes}m
                {selectedTask.dueDate ? ` · Due ${selectedTask.dueDate}` : ''}
              </p>
              <button
                type="button"
                onClick={() => toggleTask(selectedTask.id)}
                className="w-full py-2 text-xs font-semibold rounded-lg bg-[#213026] text-[#F2EDE4] dark:bg-[#D59E5E] dark:text-[#18231C] cursor-pointer"
              >
                {selectedTask.completed ? 'Mark Incomplete' : 'Mark Action Complete'}
              </button>
            </div>
          ) : (
            /* Default Inspector View: Live Portfolio Index of Running Projects & 2027 Goals */
            <div className="space-y-5">
              <div className="pb-3 border-b border-[#1F241E]/10 dark:border-[#F2EDE4]/10">
                <h2 className="font-sans text-base font-bold tracking-tight">
                  Your Real-World Portfolio
                </h2>
                <p className="text-xs text-[#1F241E]/60 dark:text-[#F2EDE4]/60 mt-0.5">
                  Click any running project or 2027 goal below—or directly on the map—to edit inline.
                </p>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <p className="text-xs font-semibold text-[#1F241E]/75 dark:text-[#F2EDE4]/75">
                    Running Projects ({activeProjects.length})
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setCreateKind('project');
                      setNewTitle('');
                      setNewTargetDate('2027-06-30');
                    }}
                    className="text-xs text-[#B87B3E] dark:text-[#D59E5E] hover:underline cursor-pointer"
                  >
                    + Add
                  </button>
                </div>

                {workspace.projects.length === 0 ? (
                  <div className="p-3.5 rounded-xl bg-[#F5F1E9] dark:bg-[#151412] border border-[#1F241E]/10 dark:border-[#F2EDE4]/10 space-y-2.5">
                    <p className="text-xs text-[#1F241E]/68 dark:text-[#F2EDE4]/68 leading-relaxed">
                      Map out your 6 active projects right away and connect each one to a 2027 goal.
                    </p>
                    <button
                      type="button"
                      onClick={handleScaffoldSixProjects}
                      className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#213026] text-[#F2EDE4] dark:bg-[#D59E5E] dark:text-[#18231C] cursor-pointer"
                    >
                      Create 6 Project Slots
                    </button>
                  </div>
                ) : (
                  <ul className="space-y-1.5">
                    {workspace.projects.map((p, idx) => {
                      const openCount = workspace.tasks.filter(
                        (t) => !t.completed && t.projectId === p.id
                      ).length;
                      return (
                        <li key={p.id}>
                          <button
                            type="button"
                            onClick={() => setSelected({kind: 'project', id: p.id})}
                            className="w-full px-3 py-2 rounded-xl bg-[#F5F1E9]/85 dark:bg-[#151412] border border-[#1F241E]/10 dark:border-[#F2EDE4]/10 hover:border-[#B87B3E] text-left transition-colors cursor-pointer"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-semibold truncate">{p.title}</span>
                              <span className="font-mono text-[10px] text-[#B87B3E] dark:text-[#D59E5E] tabular-nums shrink-0">
                                P{String(idx + 1).padStart(2, '0')}
                              </span>
                            </div>
                            <p className="text-[11px] font-mono text-[#1F241E]/55 dark:text-[#F2EDE4]/55 mt-0.5 tabular-nums">
                              {p.status} · {p.milestones.filter((m) => m.completed).length}/
                              {p.milestones.length} ms · {openCount} open
                            </p>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>

              <div className="pt-3 border-t border-[#1F241E]/10 dark:border-[#F2EDE4]/10">
                <div className="flex items-center justify-between mb-2">
                  <p className="text-xs font-semibold text-[#1F241E]/75 dark:text-[#F2EDE4]/75">
                    2027 Goals ({activeGoals.length})
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setCreateKind('goal');
                      setNewTitle('');
                      setNewTargetDate('2027-12-31');
                    }}
                    className="text-xs text-[#B87B3E] dark:text-[#D59E5E] hover:underline cursor-pointer"
                  >
                    + Add
                  </button>
                </div>

                {activeGoals.length === 0 ? (
                  <p className="text-xs text-[#1F241E]/55 dark:text-[#F2EDE4]/55">
                    Add your first 2027 goal to anchor your projects around a clear horizon.
                  </p>
                ) : (
                  <ul className="space-y-1.5">
                    {activeGoals.map((g) => (
                      <li key={g.id}>
                        <button
                          type="button"
                          onClick={() => setSelected({kind: 'goal', id: g.id})}
                          className="w-full px-3 py-2 rounded-xl bg-[#F5F1E9]/55 dark:bg-[#151412]/70 border border-[#1F241E]/10 dark:border-[#F2EDE4]/10 hover:border-[#B87B3E] text-left transition-colors cursor-pointer"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold truncate">{g.title}</span>
                            <span className="font-mono text-[11px] text-[#B87B3E] dark:text-[#D59E5E] tabular-nums shrink-0">
                              {g.progress}%
                            </span>
                          </div>
                          <p className="text-[11px] text-[#1F241E]/55 dark:text-[#F2EDE4]/55 mt-0.5">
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
