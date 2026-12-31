import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {AnimatePresence, motion} from 'framer-motion';
import {
  ArrowLeft,
  Check,
  Compass,
  Minus,
  Plus,
  RotateCcw,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import {
  ATMOSPHERIC_CHOICES,
  WORLD_HEIGHT,
  WORLD_SPOTS,
  WORLD_WIDTH,
  formatRelativeMarkTime,
  getAtmosphericChoice,
  loadOwnedMarkIds,
  rememberOwnedMarkId,
  type AtmosphericChoiceId,
  type SharedWorldMark,
  type WorldSpot,
} from '../lib/sharedWorld';

interface SharedWorldModuleProps {
  defaultVisitorName?: string;
  standalone?: boolean;
  fullBleed?: boolean;
  onExitStandalone?: () => void;
  onOpenAuth?: (mode: 'signup' | 'login') => void;
}

interface CameraState {
  x: number; // translation X in viewport pixels
  y: number; // translation Y in viewport pixels
  scale: number;
}

interface BloomPulse {
  key: string;
  spotId: string;
  color: string;
}

const MIN_SCALE = 0.42;
const MAX_SCALE = 2.15;
const DRAG_THRESHOLD_PX = 10;
const TAP_MAX_MS = 450;

// Deterministic starfield concentrated in the upper strata (space fading toward Earth's bright limb)
const STARFIELD = Array.from({length: 165}, (_, idx) => {
  const seed = (idx + 1) * 9301 + 49297;
  const rx = ((seed * 233280) % 10000) / 10000;
  const ry = ((seed * 1103515245) % 10000) / 10000;
  const x = Math.round(((idx * 173 + rx * 230) % WORLD_WIDTH));
  // Bias stars toward upper 75% of sky
  const y = Math.round(Math.pow((idx * 97 + ry * 140) % 1000 / 1000, 1.32) * 1160);
  const r = idx % 11 === 0 ? 2.1 : idx % 5 === 0 ? 1.5 : 1.0;
  const delay = ((idx * 0.43) % 5.5).toFixed(2);
  const twinkle = idx % 4 === 0;
  const tint =
    idx % 9 === 0 ? '#BAE6FD' : idx % 13 === 0 ? '#FDE68A' : idx % 17 === 0 ? '#DDD6FE' : '#FFFFFF';
  return {id: idx, x, y, r, delay, twinkle, tint};
});

// Delicate constellation arcs connecting neighboring atmospheric spots
const CONSTELLATION_LINKS: Array<[string, string]> = [
  ['solstice-drift', 'zenith-lanterns'],
  ['zenith-lanterns', 'moonrise-balcony'],
  ['moonrise-balcony', 'quiet-comet'],
  ['mesosphere-echo', 'aurora-ribbon'],
  ['aurora-ribbon', 'karman-arch'],
  ['karman-arch', 'twilight-ridge'],
  ['karman-arch', 'north-star-relay'],
  ['cloud-observatory', 'cobalt-drift'],
  ['cobalt-drift', 'dawn-limb'],
  ['zenith-lanterns', 'karman-arch'],
  ['karman-arch', 'cobalt-drift'],
];

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function clampCamera(cam: CameraState, vw: number, vh: number): CameraState {
  const scale = clamp(cam.scale, MIN_SCALE, MAX_SCALE);
  const scaledW = WORLD_WIDTH * scale;
  const scaledH = WORLD_HEIGHT * scale;
  const padX = Math.max(110, vw * 0.14);
  const padY = Math.max(90, vh * 0.14);

  let x = cam.x;
  let y = cam.y;

  if (scaledW <= vw) {
    x = (vw - scaledW) / 2;
  } else {
    x = clamp(x, vw - scaledW - padX, padX);
  }

  if (scaledH <= vh) {
    y = (vh - scaledH) / 2;
  } else {
    y = clamp(y, vh - scaledH - padY, padY);
  }

  return {x, y, scale};
}

function computeInitialCamera(vw: number, vh: number): CameraState {
  // Show a rich panorama spanning from Earth's curved limb up through the Kármán Line and low orbit
  const scaleForWidth = vw / 1650;
  const scaleForHeight = vh / 1080;
  const baseScale = clamp(Math.max(scaleForWidth, scaleForHeight, 0.56), 0.52, 1.05);
  // Center horizontally at 1200 (Kármán Arch), vertically slightly below middle (~820) so Earth's blue limb glows at the bottom
  const x = vw / 2 - 1200 * baseScale;
  const y = vh / 2 - 815 * baseScale;
  return clampCamera({x, y, scale: baseScale}, vw, vh);
}

export const SharedWorldModule: React.FC<SharedWorldModuleProps> = ({
  defaultVisitorName = '',
  standalone = false,
  fullBleed = false,
  onExitStandalone,
  onOpenAuth,
}) => {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const [viewportSize, setViewportSize] = useState({width: 1200, height: 720});
  const [camera, setCamera] = useState<CameraState>({x: -360, y: -220, scale: 0.78});
  const [smoothTransition, setSmoothTransition] = useState(false);
  const [isDraggingUI, setIsDraggingUI] = useState(false);

  // Live shared marks from authoritative server
  const [marks, setMarks] = useState<SharedWorldMark[]>([]);
  const [onlineCount, setOnlineCount] = useState<number>(1);
  const [loadingMarks, setLoadingMarks] = useState(true);
  const [ownedIds, setOwnedIds] = useState<Set<string>>(() => loadOwnedMarkIds());

  // Selected spot & composer UI
  const [selectedSpotId, setSelectedSpotId] = useState<string | null>(null);
  const [composerOpen, setComposerOpen] = useState(false);
  const [visitorName, setVisitorName] = useState(defaultVisitorName);
  const [message, setMessage] = useState('');
  const [selectedChoice, setSelectedChoice] = useState<AtmosphericChoiceId>('aurora-veil');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [justMarkedSpotId, setJustMarkedSpotId] = useState<string | null>(null);

  // Soft bloom animations when any mark arrives or is placed
  const [blooms, setBlooms] = useState<BloomPulse[]>([]);

  // Gesture state stored strictly in refs for 60fps pointer handling without React re-render lag
  const cameraRef = useRef(camera);
  cameraRef.current = camera;
  const viewportSizeRef = useRef(viewportSize);
  viewportSizeRef.current = viewportSize;

  const activePointersRef = useRef<Map<number, {x: number; y: number}>>(new Map());
  const gestureRef = useRef<{
    primaryPointerId: number | null;
    startX: number;
    startY: number;
    startTime: number;
    lastX: number;
    lastY: number;
    maxDistance: number;
    hasDragged: boolean;
    wasPinching: boolean;
    targetSpotId: string | null;
    pinchStartDist: number;
    pinchStartScale: number;
    pinchWorldX: number;
    pinchWorldY: number;
  }>({
    primaryPointerId: null,
    startX: 0,
    startY: 0,
    startTime: 0,
    lastX: 0,
    lastY: 0,
    maxDistance: 0,
    hasDragged: false,
    wasPinching: false,
    targetSpotId: null,
    pinchStartDist: 0,
    pinchStartScale: 1,
    pinchWorldX: 0,
    pinchWorldY: 0,
  });

  useEffect(() => {
    if (defaultVisitorName && !visitorName) {
      setVisitorName(defaultVisitorName);
    }
  }, [defaultVisitorName, visitorName]);

  // Measure viewport & set initial centered panorama
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;

    let initialized = false;
    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      setViewportSize({width: rect.width, height: rect.height});
      if (!initialized) {
        initialized = true;
        setCamera(computeInitialCamera(rect.width, rect.height));
      } else {
        setCamera((prev) => clampCamera(prev, rect.width, rect.height));
      }
    };

    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const triggerBloom = useCallback((spotId: string, color: string) => {
    const key = `${spotId}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setBlooms((prev) => [...prev.slice(-10), {key, spotId, color}]);
    window.setTimeout(() => {
      setBlooms((prev) => prev.filter((b) => b.key !== key));
    }, 2600);
  }, []);

  // Idempotent merge helper (prevents duplicate marks across optimistic UI + SSE broadcast + reconnects)
  const upsertMark = useCallback((incoming: SharedWorldMark) => {
    setMarks((prev) => {
      const existingIdx = prev.findIndex(
        (m) =>
          m.id === incoming.id ||
          (incoming.clientMarkId && m.clientMarkId && m.clientMarkId === incoming.clientMarkId)
      );
      if (existingIdx !== -1) {
        const copy = [...prev];
        copy[existingIdx] = incoming;
        return copy;
      }
      return [incoming, ...prev];
    });
  }, []);

  // Connect to authoritative Shared World real-time SSE stream + fallback initial fetch
  useEffect(() => {
    let closed = false;
    let source: EventSource | null = null;
    let reconnectTimer: number | null = null;

    const loadInitialViaHttp = async () => {
      try {
        const res = await fetch('/api/shared-world/marks');
        if (!res.ok || closed) return;
        const data = (await res.json()) as {marks?: SharedWorldMark[]; onlineCount?: number};
        if (Array.isArray(data.marks)) {
          setMarks(data.marks);
        }
        if (typeof data.onlineCount === 'number') {
          setOnlineCount(data.onlineCount);
        }
      } catch {
        // SSE will retry automatically
      } finally {
        if (!closed) setLoadingMarks(false);
      }
    };

    void loadInitialViaHttp();

    const connectStream = () => {
      if (closed) return;
      source = new EventSource('/api/shared-world/stream');

      source.addEventListener('init', (ev) => {
        try {
          const payload = JSON.parse((ev as MessageEvent).data) as {
            marks?: SharedWorldMark[];
            onlineCount?: number;
          };
          if (Array.isArray(payload.marks)) {
            setMarks(payload.marks);
          }
          if (typeof payload.onlineCount === 'number') {
            setOnlineCount(payload.onlineCount);
          }
          setLoadingMarks(false);
        } catch {
          // ignore malformed event
        }
      });

      source.addEventListener('presence', (ev) => {
        try {
          const payload = JSON.parse((ev as MessageEvent).data) as {onlineCount?: number};
          if (typeof payload.onlineCount === 'number') {
            setOnlineCount(payload.onlineCount);
          }
        } catch {
          // ignore
        }
      });

      source.addEventListener('mark:created', (ev) => {
        try {
          const payload = JSON.parse((ev as MessageEvent).data) as {mark?: SharedWorldMark};
          if (payload.mark) {
            upsertMark(payload.mark);
            const choiceMeta = getAtmosphericChoice(payload.mark.choice);
            triggerBloom(payload.mark.spotId, choiceMeta.color);
          }
        } catch {
          // ignore
        }
      });

      source.onerror = () => {
        source?.close();
        if (!closed) {
          reconnectTimer = window.setTimeout(connectStream, 3500);
        }
      };
    };

    connectStream();

    return () => {
      closed = true;
      source?.close();
      if (reconnectTimer !== null) {
        window.clearTimeout(reconnectTimer);
      }
    };
  }, [triggerBloom, upsertMark]);

  // Group marks by spot for fast rendering
  const marksBySpot = useMemo(() => {
    const map = new Map<string, SharedWorldMark[]>();
    for (const spot of WORLD_SPOTS) {
      map.set(spot.id, []);
    }
    for (const mark of marks) {
      const list = map.get(mark.spotId);
      if (list) list.push(mark);
    }
    return map;
  }, [marks]);

  const spotById = useMemo(() => {
    const map = new Map<string, WorldSpot>();
    for (const s of WORLD_SPOTS) map.set(s.id, s);
    return map;
  }, []);

  const selectedSpot = selectedSpotId ? spotById.get(selectedSpotId) || null : null;
  const selectedSpotMarks = selectedSpot ? marksBySpot.get(selectedSpot.id) || [] : [];

  // Smoothly frame a tapped spot into comfortable view
  const focusSpot = useCallback((spot: WorldSpot) => {
    const {width: vw, height: vh} = viewportSizeRef.current;
    const isDesktop = vw >= 1024;
    const targetScale = clamp(Math.max(cameraRef.current.scale, isDesktop ? 0.96 : 0.85), MIN_SCALE, MAX_SCALE);
    // Offset slightly so the opened drawer (right on desktop, bottom on mobile) leaves the spot beautifully visible
    const desiredScreenX = isDesktop ? vw * 0.36 : vw * 0.5;
    const desiredScreenY = isDesktop ? vh * 0.48 : vh * 0.32;
    const nextCam = clampCamera(
      {
        x: desiredScreenX - spot.x * targetScale,
        y: desiredScreenY - spot.y * targetScale,
        scale: targetScale,
      },
      vw,
      vh
    );
    setSmoothTransition(true);
    setCamera(nextCam);
    window.setTimeout(() => setSmoothTransition(false), 420);
  }, []);

  const handleOpenSpot = useCallback(
    (spotId: string) => {
      const spot = spotById.get(spotId);
      if (!spot) return;
      setSelectedSpotId(spotId);
      setSubmitError(null);
      setJustMarkedSpotId(null);
      const existingMarks = marksBySpot.get(spotId) || [];
      // If untouched spot, jump right into the effortless composer; otherwise show everyone who left a mark
      setComposerOpen(existingMarks.length === 0);
      focusSpot(spot);
    },
    [focusSpot, marksBySpot, spotById]
  );

  // Zoom controls (+ / − / reset)
  const zoomAroundCenter = useCallback((factor: number) => {
    const {width: vw, height: vh} = viewportSizeRef.current;
    setSmoothTransition(true);
    setCamera((prev) => {
      const nextScale = clamp(prev.scale * factor, MIN_SCALE, MAX_SCALE);
      const cx = vw / 2;
      const cy = vh / 2;
      const worldX = (cx - prev.x) / prev.scale;
      const worldY = (cy - prev.y) / prev.scale;
      return clampCamera(
        {
          x: cx - worldX * nextScale,
          y: cy - worldY * nextScale,
          scale: nextScale,
        },
        vw,
        vh
      );
    });
    window.setTimeout(() => setSmoothTransition(false), 260);
  }, []);

  const handleResetView = useCallback(() => {
    const {width: vw, height: vh} = viewportSizeRef.current;
    setSmoothTransition(true);
    setCamera(computeInitialCamera(vw, vh));
    window.setTimeout(() => setSmoothTransition(false), 380);
  }, []);

  // Desktop mouse wheel zoom centered on cursor
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      const zoomIntensity = e.ctrlKey ? 0.008 : 0.0018;
      const factor = Math.exp(-e.deltaY * zoomIntensity);
      setSmoothTransition(false);
      setCamera((prev) => {
        const nextScale = clamp(prev.scale * factor, MIN_SCALE, MAX_SCALE);
        const worldX = (px - prev.x) / prev.scale;
        const worldY = (py - prev.y) / prev.scale;
        return clampCamera(
          {
            x: px - worldX * nextScale,
            y: py - worldY * nextScale,
            scale: nextScale,
          },
          rect.width,
          rect.height
        );
      });
    };
    el.addEventListener('wheel', onWheel, {passive: false});
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  // Bulletproof unified Pointer Event engine (mobile tap vs drag + 2-finger pinch-to-zoom)
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    // Ignore clicks on floating HUD controls or drawer
    if ((e.target as HTMLElement).closest('[data-world-hud="true"]')) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    const el = viewportRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const localX = e.clientX - rect.left;
    const localY = e.clientY - rect.top;

    try {
      el.setPointerCapture(e.pointerId);
    } catch {
      // ignore if capture unavailable
    }

    activePointersRef.current.set(e.pointerId, {x: localX, y: localY});
    setSmoothTransition(false);

    const g = gestureRef.current;

    if (activePointersRef.current.size === 1) {
      const spotEl = (e.target as HTMLElement).closest('[data-spot-id]') as HTMLElement | null;
      g.primaryPointerId = e.pointerId;
      g.startX = localX;
      g.startY = localY;
      g.lastX = localX;
      g.lastY = localY;
      g.startTime = performance.now();
      g.maxDistance = 0;
      g.hasDragged = false;
      g.wasPinching = false;
      g.targetSpotId = spotEl?.getAttribute('data-spot-id') || null;
    } else if (activePointersRef.current.size === 2) {
      // Transition cleanly into two-finger pinch zoom
      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const midX = (pts[0].x + pts[1].x) / 2;
      const midY = (pts[0].y + pts[1].y) / 2;
      const cam = cameraRef.current;

      g.wasPinching = true;
      g.hasDragged = true;
      g.targetSpotId = null;
      g.pinchStartDist = Math.max(dist, 12);
      g.pinchStartScale = cam.scale;
      g.pinchWorldX = (midX - cam.x) / cam.scale;
      g.pinchWorldY = (midY - cam.y) / cam.scale;
      setIsDraggingUI(true);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!activePointersRef.current.has(e.pointerId)) return;
    const el = viewportRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const localX = e.clientX - rect.left;
    const localY = e.clientY - rect.top;

    activePointersRef.current.set(e.pointerId, {x: localX, y: localY});
    const g = gestureRef.current;

    if (activePointersRef.current.size >= 2) {
      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const midX = (pts[0].x + pts[1].x) / 2;
      const midY = (pts[0].y + pts[1].y) / 2;

      const scaleRatio = dist / Math.max(g.pinchStartDist, 12);
      const nextScale = clamp(g.pinchStartScale * scaleRatio, MIN_SCALE, MAX_SCALE);

      setCamera(
        clampCamera(
          {
            x: midX - g.pinchWorldX * nextScale,
            y: midY - g.pinchWorldY * nextScale,
            scale: nextScale,
          },
          rect.width,
          rect.height
        )
      );
      return;
    }

    if (e.pointerId !== g.primaryPointerId) return;

    const totalDist = Math.hypot(localX - g.startX, localY - g.startY);
    if (totalDist > g.maxDistance) {
      g.maxDistance = totalDist;
    }

    if (!g.hasDragged && totalDist > DRAG_THRESHOLD_PX) {
      g.hasDragged = true;
      g.targetSpotId = null;
      setIsDraggingUI(true);
    }

    if (g.hasDragged) {
      const dx = localX - g.lastX;
      const dy = localY - g.lastY;
      setCamera((prev) =>
        clampCamera(
          {
            x: prev.x + dx,
            y: prev.y + dy,
            scale: prev.scale,
          },
          rect.width,
          rect.height
        )
      );
    }

    g.lastX = localX;
    g.lastY = localY;
  };

  const handlePointerUpOrCancel = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!activePointersRef.current.has(e.pointerId)) return;
    activePointersRef.current.delete(e.pointerId);

    const g = gestureRef.current;

    if (activePointersRef.current.size === 1) {
      // One finger remains after a pinch — re-anchor pan smoothly without triggering any tap
      const [remainingId, pos] = Array.from(activePointersRef.current.entries())[0];
      g.primaryPointerId = remainingId;
      g.lastX = pos.x;
      g.lastY = pos.y;
      g.hasDragged = true;
      g.wasPinching = true;
      g.targetSpotId = null;
      return;
    }

    // All pointers lifted
    const elapsed = performance.now() - g.startTime;
    const isCleanTap =
      e.type === 'pointerup' &&
      !g.hasDragged &&
      !g.wasPinching &&
      g.maxDistance <= DRAG_THRESHOLD_PX &&
      elapsed <= TAP_MAX_MS;

    const tappedSpotId = g.targetSpotId;

    g.primaryPointerId = null;
    g.hasDragged = false;
    g.wasPinching = false;
    g.targetSpotId = null;
    g.maxDistance = 0;
    setIsDraggingUI(false);

    if (isCleanTap) {
      if (tappedSpotId) {
        handleOpenSpot(tappedSpotId);
      } else if (selectedSpotId) {
        setSelectedSpotId(null);
        setComposerOpen(false);
      }
    }
  };

  // Leave a mark at the selected spot
  const handleLeaveMark = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSpot || submitting) return;

    const cleanName = visitorName.trim();
    const cleanMessage = message.trim();
    if (!cleanName && !cleanMessage) {
      setSubmitError('Add your name or a brief note to leave your mark.');
      return;
    }

    setSubmitting(true);
    setSubmitError(null);

    const clientMarkId = `cm_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    const optimisticMark: SharedWorldMark = {
      id: clientMarkId,
      clientMarkId,
      spotId: selectedSpot.id,
      name: cleanName || 'Traveler',
      message: cleanMessage,
      choice: selectedChoice,
      createdAt: new Date().toISOString(),
    };

    // Optimistic update + immediate soft bloom animation so the spot comes alive right away
    upsertMark(optimisticMark);
    const choiceMeta = getAtmosphericChoice(selectedChoice);
    triggerBloom(selectedSpot.id, choiceMeta.color);

    try {
      const res = await fetch('/api/shared-world/marks', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          spotId: selectedSpot.id,
          name: cleanName,
          message: cleanMessage,
          choice: selectedChoice,
          clientMarkId,
        }),
      });

      const data = (await res.json()) as {mark?: SharedWorldMark; error?: string};
      if (!res.ok || !data.mark) {
        throw new Error(data.error || 'Unable to place your mark right now.');
      }

      upsertMark(data.mark);
      rememberOwnedMarkId(data.mark.id);
      setOwnedIds(loadOwnedMarkIds());
      setMessage('');
      setComposerOpen(false);
      setJustMarkedSpotId(selectedSpot.id);
      // Fire a second delicate bloom wave on confirmation
      window.setTimeout(() => triggerBloom(selectedSpot.id, choiceMeta.color), 280);
    } catch (err) {
      // Roll back optimistic mark on server rejection
      setMarks((prev) => prev.filter((m) => m.clientMarkId !== clientMarkId));
      setSubmitError(err instanceof Error ? err.message : 'Unable to save your mark.');
    } finally {
      setSubmitting(false);
    }
  };

  const containerHeightClass =
    standalone || fullBleed
      ? 'h-[100svh] w-full rounded-none border-0'
      : 'h-[calc(100svh-8.5rem)] min-h-[560px] max-h-[820px] rounded-2xl border border-slate-200/30 dark:border-white/10 shadow-2xl';

  return (
    <div
      className={`relative overflow-hidden bg-[#030713] text-slate-100 select-none ${containerHeightClass}`}
    >
      {/* Interactive Pan & Pinch Viewport */}
      <div
        ref={viewportRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUpOrCancel}
        onPointerCancel={handlePointerUpOrCancel}
        className={`absolute inset-0 overflow-hidden touch-none ${
          isDraggingUI ? 'cursor-grabbing' : 'cursor-grab'
        }`}
        role="application"
        aria-label="The Kármán Horizon — Shared World between Earth and Space. Drag to explore, pinch to zoom, tap any glowing spot to open it."
      >
        {/* GPU-Composited World Space */}
        <div
          style={{
            width: WORLD_WIDTH,
            height: WORLD_HEIGHT,
            transform: `translate3d(${camera.x}px, ${camera.y}px, 0) scale(${camera.scale})`,
            transformOrigin: '0 0',
            transition: smoothTransition
              ? 'transform 380ms cubic-bezier(0.16, 1, 0.3, 1)'
              : 'none',
            willChange: 'transform',
          }}
          className="relative"
        >
          {/* Full Atmospheric Backdrop SVG: Earth's Horizon to Deep Orbit */}
          <svg
            width={WORLD_WIDTH}
            height={WORLD_HEIGHT}
            viewBox={`0 0 ${WORLD_WIDTH} ${WORLD_HEIGHT}`}
            className="absolute inset-0 block pointer-events-none"
            aria-hidden="true"
          >
            <defs>
              {/* Vertical Sky Gradient: Deep Space -> Exosphere -> Mesosphere -> Stratosphere -> Atmospheric Glow */}
              <linearGradient id="karmanSkyGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#02040C" />
                <stop offset="28%" stopColor="#050B1D" />
                <stop offset="56%" stopColor="#091939" />
                <stop offset="76%" stopColor="#123A72" />
                <stop offset="89%" stopColor="#2677BA" />
                <stop offset="96%" stopColor="#60B8EB" />
                <stop offset="100%" stopColor="#0E2448" />
              </linearGradient>

              {/* Warm Dawn Sunrise Glow on Eastern Horizon */}
              <radialGradient id="dawnHorizonGlow" cx="84%" cy="88%" r="42%">
                <stop offset="0%" stopColor="#F59E0B" stopOpacity="0.52" />
                <stop offset="32%" stopColor="#FB923C" stopOpacity="0.24" />
                <stop offset="68%" stopColor="#38BDF8" stopOpacity="0.08" />
                <stop offset="100%" stopColor="#000000" stopOpacity="0" />
              </radialGradient>

              {/* Earth Body Curvature Gradient */}
              <radialGradient id="earthBodyGrad" cx="50%" cy="6%" r="55%">
                <stop offset="0%" stopColor="#1D4ED8" />
                <stop offset="22%" stopColor="#102C5C" />
                <stop offset="58%" stopColor="#07132B" />
                <stop offset="100%" stopColor="#030712" />
              </radialGradient>

              {/* Atmospheric Rim Halo */}
              <radialGradient id="earthRimHalo" cx="50%" cy="50%" r="50%">
                <stop offset="84%" stopColor="#38BDF8" stopOpacity="0" />
                <stop offset="93%" stopColor="#38BDF8" stopOpacity="0.34" />
                <stop offset="96.5%" stopColor="#BAE6FD" stopOpacity="0.72" />
                <stop offset="98.5%" stopColor="#FFFFFF" stopOpacity="0.9" />
                <stop offset="100%" stopColor="#38BDF8" stopOpacity="0" />
              </radialGradient>

              {/* Aurora Ribbon Gradients */}
              <linearGradient id="auroraEmeraldGrad" x1="0" y1="0" x2="1" y2="0.2">
                <stop offset="0%" stopColor="#34D399" stopOpacity="0" />
                <stop offset="24%" stopColor="#34D399" stopOpacity="0.34" />
                <stop offset="55%" stopColor="#38BDF8" stopOpacity="0.28" />
                <stop offset="82%" stopColor="#A78BFA" stopOpacity="0.22" />
                <stop offset="100%" stopColor="#A78BFA" stopOpacity="0" />
              </linearGradient>

              <linearGradient id="auroraVioletGrad" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#A78BFA" stopOpacity="0" />
                <stop offset="35%" stopColor="#818CF8" stopOpacity="0.2" />
                <stop offset="70%" stopColor="#34D399" stopOpacity="0.24" />
                <stop offset="100%" stopColor="#38BDF8" stopOpacity="0" />
              </linearGradient>

              <filter id="auroraSoftBlur" x="-10%" y="-40%" width="120%" height="180%">
                <feGaussianBlur stdDeviation="26" />
              </filter>

              <filter id="cloudSoftBlur" x="-10%" y="-40%" width="120%" height="180%">
                <feGaussianBlur stdDeviation="14" />
              </filter>
            </defs>

            {/* Base Sky & Dawn Limb */}
            <rect width={WORLD_WIDTH} height={WORLD_HEIGHT} fill="url(#karmanSkyGrad)" />
            <rect width={WORLD_WIDTH} height={WORLD_HEIGHT} fill="url(#dawnHorizonGlow)" />

            {/* Starfield */}
            <g>
              {STARFIELD.map((s) => (
                <circle
                  key={s.id}
                  cx={s.x}
                  cy={s.y}
                  r={s.r}
                  fill={s.tint}
                  opacity={s.twinkle ? 0.75 : 0.48}
                  className={s.twinkle ? 'world-star-twinkle' : undefined}
                  style={s.twinkle ? {animationDelay: `${s.delay}s`} : undefined}
                />
              ))}
            </g>

            {/* Waxing Crescent Moon high near Moonrise Balcony */}
            <g transform="translate(1660, 250)">
              <circle cx="0" cy="0" r="64" fill="#E2E8F0" opacity="0.06" />
              <circle cx="0" cy="0" r="34" fill="#F8FAFC" opacity="0.92" />
              <circle cx="-11" cy="-5" r="31" fill="#050B1D" />
            </g>

            {/* Distant Quiet Comet streak */}
            <g opacity="0.55">
              <path
                d="M 1915 245 Q 1985 210 2120 165"
                stroke="url(#auroraVioletGrad)"
                strokeWidth="3"
                strokeLinecap="round"
                fill="none"
              />
              <circle cx="1912" cy="247" r="3" fill="#F8FAFC" />
            </g>

            {/* Flowing Mesospheric Aurora Veils */}
            <g className="world-aurora-drift" filter="url(#auroraSoftBlur)">
              <path
                d="M 180 830 Q 640 725 1060 805 T 1920 745 T 2320 820 L 2320 915 Q 1860 845 1440 885 T 580 875 L 180 920 Z"
                fill="url(#auroraEmeraldGrad)"
              />
              <path
                d="M 320 670 Q 860 580 1320 645 T 2140 590 L 2140 650 Q 1580 700 1120 685 T 320 735 Z"
                fill="url(#auroraVioletGrad)"
              />
            </g>

            {/* Curved Altitude Reference Arcs (aligned with Earth's curvature centered at x=1200, y=4280) */}
            <g fill="none" stroke="#BAE6FD" strokeOpacity="0.12" strokeWidth="1.2">
              <circle cx="1200" cy="4280" r="3195" strokeDasharray="4 10" />
              <circle cx="1200" cy="4280" r="3410" strokeDasharray="4 10" />
              <circle cx="1200" cy="4280" r="3620" stroke="#38BDF8" strokeOpacity="0.24" strokeDasharray="6 8" />
              <circle cx="1200" cy="4280" r="3845" strokeDasharray="3 12" />
            </g>

            {/* Quiet Altitude Stratum Labels */}
            <g
              fontFamily="JetBrains Mono, monospace"
              fontSize="12"
              fill="#BAE6FD"
              fillOpacity="0.42"
              letterSpacing="0.06em"
            >
              <text x="160" y="1048">40 km · Stratosphere</text>
              <text x="160" y="838">80 km · Mesosphere</text>
              <text x="160" y="635" fill="#7DD3FC" fillOpacity="0.72">
                100 km · Kármán Line (Edge of Space)
              </text>
              <text x="160" y="405">140 km · Low Orbit</text>
            </g>

            {/* Subtle Constellation Filaments Connecting Spots */}
            <g stroke="#93C5FD" strokeOpacity="0.16" strokeWidth="1.15" strokeDasharray="3 6">
              {CONSTELLATION_LINKS.map(([fromId, toId]) => {
                const a = spotById.get(fromId);
                const b = spotById.get(toId);
                if (!a || !b) return null;
                return (
                  <line
                    key={`${fromId}-${toId}`}
                    x1={a.x}
                    y1={a.y}
                    x2={b.x}
                    y2={b.y}
                  />
                );
              })}
            </g>

            {/* Earth's Atmospheric Rim Glow & Planetary Horizon Arc */}
            <circle cx="1200" cy="4280" r="3088" fill="url(#earthRimHalo)" />
            <circle cx="1200" cy="4280" r="3015" fill="url(#earthBodyGrad)" />

            {/* Crisp Thin Luminous Atmospheric Limb */}
            <circle
              cx="1200"
              cy="4280"
              r="3016"
              fill="none"
              stroke="#7DD3FC"
              strokeOpacity="0.88"
              strokeWidth="4"
            />
            <path
              d="M 1550 1284 Q 1980 1335 2340 1442"
              fill="none"
              stroke="#FDE68A"
              strokeOpacity="0.72"
              strokeWidth="5"
              strokeLinecap="round"
            />

            {/* Soft Stratospheric Cloud Wisps curving over Earth */}
            <g filter="url(#cloudSoftBlur)" opacity="0.34">
              <ellipse cx="640" cy="1335" rx="220" ry="26" fill="#E0F2FE" transform="rotate(-7 640 1335)" />
              <ellipse cx="1180" cy="1295" rx="260" ry="22" fill="#BAE6FD" />
              <ellipse cx="1760" cy="1338" rx="230" ry="26" fill="#FDE68A" transform="rotate(7 1760 1338)" />
            </g>

            {/* Warm Golden City Lights glimmering faintly on Earth's night-side curve */}
            <g fill="#FCD34D" opacity="0.45">
              <circle cx="480" cy="1410" r="2.2" />
              <circle cx="496" cy="1406" r="1.4" />
              <circle cx="512" cy="1414" r="1.6" />
              <circle cx="760" cy="1376" r="2" />
              <circle cx="774" cy="1380" r="1.3" />
              <circle cx="980" cy="1352" r="2.2" />
              <circle cx="998" cy="1356" r="1.5" />
              <circle cx="1015" cy="1350" r="1.2" />
              <circle cx="1410" cy="1358" r="1.8" />
              <circle cx="1430" cy="1364" r="1.3" />
            </g>

            {/* Expanding Bloom Ripples when a Spot Comes Alive */}
            <g>
              {blooms.map((b) => {
                const spot = spotById.get(b.spotId);
                if (!spot) return null;
                return (
                  <g key={b.key}>
                    <circle
                      cx={spot.x}
                      cy={spot.y}
                      r="34"
                      fill="none"
                      stroke={b.color}
                      strokeWidth="2.8"
                      className="world-bloom-ripple"
                    />
                    <circle
                      cx={spot.x}
                      cy={spot.y}
                      r="22"
                      fill={b.color}
                      fillOpacity="0.28"
                      className="world-bloom-ripple"
                      style={{animationDelay: '180ms'}}
                    />
                    <circle
                      cx={spot.x}
                      cy={spot.y}
                      r="38"
                      fill="none"
                      stroke="#FFFFFF"
                      strokeWidth="1.5"
                      className="world-bloom-ripple"
                      style={{animationDelay: '360ms'}}
                    />
                  </g>
                );
              })}
            </g>
          </svg>

          {/* Interactive Living Sanctuary Spots */}
          {WORLD_SPOTS.map((spot) => {
            const spotMarks = marksBySpot.get(spot.id) || [];
            const count = spotMarks.length;
            const isSelected = selectedSpotId === spot.id;
            const isBlooming = blooms.some((b) => b.spotId === spot.id);
            const dominantChoice =
              count > 0 ? getAtmosphericChoice(spotMarks[0].choice) : null;
            const haloColor = dominantChoice ? dominantChoice.color : spot.accent;
            // Up to 12 orbiting light-motes representing real visitors at this spot
            const orbitingMarks = spotMarks.slice(0, 12);

            return (
              <div
                key={spot.id}
                data-spot-id={spot.id}
                style={{
                  left: spot.x,
                  top: spot.y,
                  transform: 'translate(-50%, -50%)',
                }}
                className="absolute group"
              >
                {/* Generous touch-friendly circular hitbox (at least 88x88 logical px -> always easy to tap on mobile) */}
                <button
                  type="button"
                  data-spot-id={spot.id}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleOpenSpot(spot.id);
                    }
                  }}
                  aria-label={`${spot.name}, ${spot.altitudeKm} km, ${count} ${count === 1 ? 'mark' : 'marks'}. Tap to open.`}
                  className="relative w-[96px] h-[96px] rounded-full flex items-center justify-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-300 cursor-pointer"
                >
                  {/* Soft Atmospheric Aura */}
                  <span
                    className="absolute rounded-full pointer-events-none transition-transform duration-500"
                    style={{
                      width: isSelected || isBlooming ? 92 : count > 0 ? 74 : 56,
                      height: isSelected || isBlooming ? 92 : count > 0 ? 74 : 56,
                      background: `radial-gradient(circle, ${haloColor}${
                        isSelected || isBlooming ? '58' : count > 0 ? '3D' : '24'
                      } 0%, transparent 70%)`,
                    }}
                  />

                  {/* Orbiting Visitor Light-Motes */}
                  {orbitingMarks.length > 0 && (
                    <span
                      className="absolute inset-0 pointer-events-none world-orbit-ring"
                      style={{animationDuration: `${34 + (spot.altitudeKm % 18)}s`}}
                    >
                      {orbitingMarks.map((m, idx) => {
                        const angle = (idx / orbitingMarks.length) * Math.PI * 2;
                        const radius = 26 + (idx % 2) * 8;
                        const mx = 48 + Math.cos(angle) * radius;
                        const my = 48 + Math.sin(angle) * radius;
                        const c = getAtmosphericChoice(m.choice);
                        return (
                          <span
                            key={m.id}
                            className="absolute rounded-full"
                            style={{
                              left: mx,
                              top: my,
                              width: idx === 0 ? 6.5 : 4.8,
                              height: idx === 0 ? 6.5 : 4.8,
                              transform: 'translate(-50%, -50%)',
                              backgroundColor: c.color,
                              boxShadow: `0 0 8px ${c.glow}`,
                            }}
                          />
                        );
                      })}
                    </span>
                  )}

                  {/* Sculpted Celestial Ring */}
                  <span
                    className={`relative flex items-center justify-center rounded-full border transition-all duration-300 pointer-events-none ${
                      isSelected
                        ? 'w-11 h-11 scale-110'
                        : 'w-9 h-9 group-hover:scale-110'
                    }`}
                    style={{
                      borderColor: isSelected
                        ? '#FFFFFF'
                        : count > 0
                          ? `${haloColor}CC`
                          : 'rgba(226, 232, 240, 0.42)',
                      backgroundColor: isSelected
                        ? 'rgba(15, 23, 42, 0.82)'
                        : 'rgba(8, 15, 34, 0.62)',
                      boxShadow: isSelected
                        ? `0 0 24px ${haloColor}`
                        : count > 0
                          ? `0 0 16px ${haloColor}66`
                          : '0 0 10px rgba(56, 189, 248, 0.18)',
                    }}
                  >
                    <span
                      className="rounded-full transition-all duration-300"
                      style={{
                        width: count > 0 ? 11 : 7,
                        height: count > 0 ? 11 : 7,
                        backgroundColor: count > 0 ? haloColor : '#E2E8F0',
                        boxShadow: `0 0 12px ${haloColor}`,
                      }}
                    />
                  </span>

                  {/* Crisp Floating Spot Title below node */}
                  <span className="absolute top-[74px] left-1/2 -translate-x-1/2 whitespace-nowrap text-center pointer-events-none">
                    <span
                      className={`block text-[13px] font-semibold tracking-tight transition-colors ${
                        isSelected
                          ? 'text-white'
                          : 'text-slate-100/92 group-hover:text-white'
                      }`}
                      style={{textShadow: '0 2px 10px rgba(2, 6, 23, 0.95)'}}
                    >
                      {spot.name}
                    </span>
                    <span
                      className="block font-mono text-[10.5px] text-sky-200/75 tabular-nums mt-0.5"
                      style={{textShadow: '0 1px 8px rgba(2, 6, 23, 0.95)'}}
                    >
                      {spot.altitudeKm} km
                      {count > 0 ? ` · ${count} ${count === 1 ? 'mark' : 'marks'}` : ''}
                    </span>
                  </span>
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Top Floating Quiet Header HUD */}
      <div
        data-world-hud="true"
        className={`pointer-events-none absolute inset-x-0 z-20 p-3.5 sm:p-5 flex items-start justify-between gap-3 ${
          fullBleed ? 'top-16 sm:top-16' : 'top-0'
        }`}
      >
        <div className="pointer-events-auto flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-[#070E20]/78 backdrop-blur-md border border-white/12 shadow-lg max-w-[82vw] sm:max-w-md">
          {standalone && onExitStandalone && (
            <button
              type="button"
              onClick={onExitStandalone}
              className="min-w-[36px] min-h-[36px] -ml-1.5 rounded-xl flex items-center justify-center text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
              aria-label="Back to Life Compass"
              title="Back to Life Compass"
            >
              <ArrowLeft className="w-4.5 h-4.5" />
            </button>
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Compass className="w-4 h-4 text-sky-300 shrink-0" />
              <h1 className="font-sans text-sm sm:text-[15px] font-bold tracking-tight text-white truncate">
                The Kármán Horizon
              </h1>
            </div>
            <p className="mt-0.5 font-mono text-[11px] text-sky-200/75 tabular-nums truncate">
              {loadingMarks
                ? 'Tuning into the horizon...'
                : `${marks.length} ${marks.length === 1 ? 'mark' : 'marks'} left · ${onlineCount} ${
                    onlineCount === 1 ? 'traveler' : 'travelers'
                  } here`}
            </p>
          </div>
        </div>

        <div className="pointer-events-auto flex items-center gap-2 shrink-0">
          {standalone && onOpenAuth && (
            <button
              type="button"
              onClick={() => onOpenAuth('signup')}
              className="hidden sm:inline-flex items-center px-3.5 py-2 text-xs font-semibold rounded-xl bg-white/12 hover:bg-white/20 text-white border border-white/16 backdrop-blur-md transition-colors whitespace-nowrap cursor-pointer"
            >
              Open My Compass
            </button>
          )}
        </div>
      </div>

      {/* Subtle Exploration Hint (bottom-left, stays out of the way when drawer opens) */}
      {!selectedSpot && (
        <div
          data-world-hud="true"
          className="pointer-events-none absolute bottom-4 left-4 z-20 px-3.5 py-2 rounded-xl bg-[#070E20]/72 backdrop-blur-md border border-white/10 text-[11.5px] text-slate-200/85 max-w-[calc(100vw-8rem)]"
        >
          Drag or pinch to explore the edge of space · Tap any glowing spot to leave your mark
        </div>
      )}

      {/* Compact Floating + / − / Reset Controls (Bottom-Right, Thumb-Friendly >=44px) */}
      <div
        data-world-hud="true"
        className="absolute bottom-4 right-4 z-20 flex flex-col gap-1.5"
        role="group"
        aria-label="Map zoom controls"
      >
        <button
          type="button"
          onClick={() => zoomAroundCenter(1.25)}
          className="w-11 h-11 rounded-xl bg-[#070E20]/82 hover:bg-[#102042] active:scale-95 text-white border border-white/14 backdrop-blur-md flex items-center justify-center shadow-lg transition-all cursor-pointer"
          aria-label="Zoom in"
          title="Zoom in"
        >
          <Plus className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => zoomAroundCenter(0.8)}
          className="w-11 h-11 rounded-xl bg-[#070E20]/82 hover:bg-[#102042] active:scale-95 text-white border border-white/14 backdrop-blur-md flex items-center justify-center shadow-lg transition-all cursor-pointer"
          aria-label="Zoom out"
          title="Zoom out"
        >
          <Minus className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={handleResetView}
          className="w-11 h-11 rounded-xl bg-[#070E20]/82 hover:bg-[#102042] active:scale-95 text-sky-200 border border-white/14 backdrop-blur-md flex items-center justify-center shadow-lg transition-all cursor-pointer"
          aria-label="Reset view"
          title="Reset view"
        >
          <RotateCcw className="w-4 h-4" />
        </button>
      </div>

      {/* Responsive Spot Drawer (Mobile Bottom Sheet / Desktop Floating Right Glass Drawer) */}
      <AnimatePresence>
        {selectedSpot && (
          <motion.aside
            key={selectedSpot.id}
            data-world-hud="true"
            initial={{opacity: 0, y: 28}}
            animate={{opacity: 1, y: 0}}
            exit={{opacity: 0, y: 24}}
            transition={{duration: 0.22, ease: [0.16, 1, 0.3, 1]}}
            className="absolute inset-x-0 bottom-0 lg:inset-x-auto lg:top-4 lg:bottom-4 lg:right-4 z-30 w-full lg:w-[400px] max-h-[78%] lg:max-h-none rounded-t-3xl lg:rounded-2xl bg-[#070E20]/92 backdrop-blur-xl border-t lg:border border-white/14 shadow-2xl flex flex-col overflow-hidden"
          >
            {/* Mobile Drag Handle Indicator */}
            <div className="lg:hidden flex justify-center pt-2.5 pb-1 shrink-0">
              <span className="w-10 h-1 rounded-full bg-white/25" />
            </div>

            {/* Spot Header */}
            <div className="px-5 pt-3.5 lg:pt-5 pb-4 border-b border-white/10 shrink-0">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-mono text-[11px] text-sky-300/90 tabular-nums">
                    {selectedSpot.altitudeKm} km · {selectedSpot.layer}
                  </p>
                  <h2 className="mt-1 font-sans text-xl font-bold tracking-tight text-white">
                    {selectedSpot.name}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedSpotId(null);
                    setComposerOpen(false);
                  }}
                  className="min-w-[40px] min-h-[40px] -mr-1.5 -mt-1 rounded-xl flex items-center justify-center text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
                  aria-label="Close spot details"
                >
                  <X className="w-4.5 h-4.5" />
                </button>
              </div>
              <p className="mt-1.5 text-xs text-slate-300/85 leading-relaxed">
                {selectedSpot.description}
              </p>

              {/* Quick action bar when composer is collapsed */}
              {!composerOpen && (
                <div className="mt-4 flex items-center justify-between gap-3">
                  <span className="font-mono text-xs text-slate-300/80 tabular-nums">
                    {selectedSpotMarks.length}{' '}
                    {selectedSpotMarks.length === 1 ? 'mark' : 'marks'} left here
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setComposerOpen(true);
                      setJustMarkedSpotId(null);
                      setSubmitError(null);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] rounded-xl bg-gradient-to-r from-[#2563EB] to-[#0284C7] hover:brightness-110 active:scale-[0.98] text-white text-xs font-semibold shadow-md transition-all cursor-pointer whitespace-nowrap"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-amber-200" />
                    Leave My Mark
                  </button>
                </div>
              )}

              {justMarkedSpotId === selectedSpot.id && !composerOpen && (
                <div className="mt-3 px-3.5 py-2.5 rounded-xl bg-emerald-500/15 border border-emerald-400/35 text-xs text-emerald-200 flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-300 shrink-0" />
                  <span>Your light is now glowing at {selectedSpot.name}.</span>
                </div>
              )}
            </div>

            {/* Scrollable Body: Composer OR Visitor Stream */}
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
              {composerOpen && (
                <form
                  onSubmit={handleLeaveMark}
                  className="p-4 rounded-2xl bg-white/[0.05] border border-white/12 space-y-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-white">Leave your mark here</p>
                    {selectedSpotMarks.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setComposerOpen(false)}
                        className="text-xs text-slate-400 hover:text-white cursor-pointer"
                      >
                        Cancel
                      </button>
                    )}
                  </div>

                  {/* Step 1: One small choice from the world itself */}
                  <div>
                    <p className="text-[11px] font-medium text-sky-200/80 mb-2">
                      Choose your atmospheric light
                    </p>
                    <div className="grid grid-cols-1 gap-1.5">
                      {ATMOSPHERIC_CHOICES.map((choice) => {
                        const active = selectedChoice === choice.id;
                        return (
                          <button
                            key={choice.id}
                            type="button"
                            onClick={() => setSelectedChoice(choice.id)}
                            className={`w-full min-h-[44px] px-3 py-2 rounded-xl border text-left flex items-center justify-between gap-3 transition-all cursor-pointer ${
                              active
                                ? 'bg-white/12 border-white/35 text-white'
                                : 'bg-white/[0.03] border-white/8 text-slate-300 hover:bg-white/[0.07]'
                            }`}
                          >
                            <span className="flex items-center gap-2.5 min-w-0">
                              <span
                                className="w-3.5 h-3.5 rounded-full shrink-0"
                                style={{
                                  backgroundColor: choice.color,
                                  boxShadow: `0 0 10px ${choice.glow}`,
                                }}
                              />
                              <span className="min-w-0">
                                <span className="block text-xs font-semibold leading-tight">
                                  {choice.label}
                                </span>
                                <span className="block text-[10.5px] text-slate-400 truncate mt-0.5">
                                  {choice.poeticHint}
                                </span>
                              </span>
                            </span>
                            {active && <Check className="w-4 h-4 text-sky-300 shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Step 2: Name + Short Message */}
                  <div className="space-y-2.5">
                    <div>
                      <label className="block text-[11px] font-medium text-slate-300 mb-1">
                        Your name
                      </label>
                      <input
                        type="text"
                        maxLength={48}
                        value={visitorName}
                        onChange={(e) => setVisitorName(e.target.value)}
                        placeholder="Your name or initials (optional)"
                        className="w-full min-h-[42px] px-3 py-2 text-sm rounded-xl bg-[#040917]/90 border border-white/14 text-white placeholder:text-slate-400/70 focus:outline-none focus:border-sky-400"
                      />
                    </div>
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-[11px] font-medium text-slate-300">
                          Short message
                        </label>
                        <span className="font-mono text-[10px] text-slate-400 tabular-nums">
                          {message.length}/180
                        </span>
                      </div>
                      <textarea
                        rows={2}
                        maxLength={180}
                        value={message}
                        onChange={(e) => setMessage(e.target.value)}
                        placeholder={selectedSpot.prompt}
                        className="w-full px-3 py-2 text-sm rounded-xl bg-[#040917]/90 border border-white/14 text-white placeholder:text-slate-400/70 focus:outline-none focus:border-sky-400 resize-none"
                      />
                    </div>
                  </div>

                  {submitError && (
                    <p className="text-xs text-rose-300 leading-snug">{submitError}</p>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#2563EB] via-[#0284C7] to-[#0EA5E9] hover:brightness-110 active:scale-[0.98] disabled:opacity-55 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-lg transition-all cursor-pointer"
                  >
                    <Send className="w-4 h-4" />
                    {submitting ? 'Lighting your spot...' : 'Place My Mark'}
                  </button>
                </form>
              )}

              {/* Everyone Who Left a Mark at This Spot */}
              <div className="space-y-3">
                <p className="text-xs font-semibold text-slate-300">
                  {selectedSpotMarks.length > 0
                    ? 'Everyone who left a mark here'
                    : 'Waiting for its first light'}
                </p>

                {selectedSpotMarks.length === 0 ? (
                  <p className="text-xs text-slate-400 leading-relaxed">
                    No one has left a mark at {selectedSpot.name} yet. Choose a light above to wake
                    this spot up for everyone who visits next.
                  </p>
                ) : (
                  <ul className="divide-y divide-white/8">
                    {selectedSpotMarks.map((mark) => {
                      const choice = getAtmosphericChoice(mark.choice);
                      const isMine = ownedIds.has(mark.id);
                      return (
                        <li key={mark.id} className="py-3 first:pt-1">
                          <div className="flex items-start gap-3">
                            <span
                              className="mt-1 w-3 h-3 rounded-full shrink-0"
                              style={{
                                backgroundColor: choice.color,
                                boxShadow: `0 0 10px ${choice.glow}`,
                              }}
                              aria-hidden="true"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-baseline justify-between gap-2">
                                <p className="text-sm font-semibold text-white truncate">
                                  {mark.name}
                                  {isMine && (
                                    <span className="ml-2 font-mono text-[10px] font-normal text-sky-300">
                                      · You
                                    </span>
                                  )}
                                </p>
                                <span className="font-mono text-[10.5px] text-slate-400 tabular-nums shrink-0">
                                  {formatRelativeMarkTime(mark.createdAt)}
                                </span>
                              </div>
                              {mark.message && (
                                <p className="mt-1 text-[13px] text-slate-200/90 leading-relaxed break-words">
                                  {mark.message}
                                </p>
                              )}
                              <p className="mt-1 font-mono text-[10.5px] text-slate-400">
                                {choice.label}
                              </p>
                            </div>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>
    </div>
  );
};
