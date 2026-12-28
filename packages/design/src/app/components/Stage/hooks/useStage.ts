import {
  useContextMenu,
  useEventListener,
  useResizeObserver,
  useWindowEvent
} from '@siberiacancode/reactuse';
import { useLayoutEffect, useMemo, useRef, useState } from 'react';

import type { Box, Camera, Point, Scene, SceneNode, Target, Thread } from '@/index';

import {
  createClickSequence,
  inRect,
  selectionRect,
  targetAt
} from '@/app/components/Stage/selection';
import { toolShortcut } from '@/app/components/Stage/shortcuts';
import { tools } from '@/app/components/Stage/tools';
import { useViewerRoot } from '@/app/root';
import { anchor, mountScene, prepareFonts, screen, world, zoomAt } from '@/index';

export interface UseStageParams {
  active: string;
  controls: HTMLDivElement | null;
  dark: boolean;
  editor: React.ReactNode;
  focus: { id: string; zoom?: boolean };
  mark: boolean;
  pageId: string;
  popupTarget?: Target;
  scene: Scene;
  selected?: SceneNode;
  selection: SceneNode[];
  threads: Thread[];
  comment: (a: Target) => void;
  dismiss: () => void;
  open: (t: Thread) => void;
  openMenu: (pos: Point, id: string) => void;
  pick: (id: string, pan?: boolean, add?: boolean) => void;
  rendered: () => void;
  selectArea: (ids: string[]) => void;
  switchTheme: () => void;
}

export const useStage = ({
  scene,
  rendered,
  openMenu,
  selected,
  pick,
  selection,
  selectArea,
  editor,
  popupTarget,
  dismiss,
  focus,
  comment,
  pageId,
  threads
}: UseStageParams) => {
  const root = useViewerRoot();
  const [fontWarning, setFontWarning] = useState<{
    scene: Scene;
    report: Awaited<ReturnType<typeof prepareFonts>>;
  } | null>(null);
  const warning = fontWarning?.scene === scene ? fontWarning.report : null;
  const [clicks] = useState(createClickSequence);
  const stageRef = useRef<HTMLElement>(null);
  const surfaceRef = useRef<HTMLDivElement>(null);
  const rendererRef = useRef<ReturnType<typeof mountScene> | null>(null);
  const dragRef = useRef<{ start: Point; cam: Camera } | null>(null);
  const [size, setSize] = useState({ w: 1, h: 1 });
  const [manualCamera, setManualCamera] = useState<Camera>();
  const fit = () => setManualCamera(undefined);
  const [hover, setHover] = useState('');
  const [tool, setTool] = useState('v');
  const [space, setSpace] = useState(false);
  const [frame, setFrame] = useState<Document>();
  const { w, h } = size;
  const mid = { x: w / 2, y: h / 2 - 18 };
  const box = scene.box;
  const fitZoom = Math.max(0.02, Math.min(1.4, (w - 88) / box.width, (h - 180) / box.height));
  const cam = useMemo(
    () =>
      manualCamera ?? {
        zoom: fitZoom,
        x: w / 2 - (box.x + box.width / 2) * fitZoom,
        y: h / 2 - 8 - (box.y + box.height / 2) * fitZoom
      },
    [manualCamera, fitZoom, w, h, box]
  );
  const under = scene.byId.get(hover);
  const [area, setArea] = useState<Box>();
  const startRef = useRef<{ at: Point; hit?: SceneNode; add: boolean; deep: boolean } | null>(null);
  const popupRef = useRef<HTMLDivElement>(null);
  const [popupSize, setPopupSize] = useState({ w: 280, h: 130 });
  useResizeObserver(surfaceRef, ([entry]) =>
    setSize({ w: entry.contentRect.width, h: entry.contentRect.height })
  );
  useResizeObserver(popupRef, {
    enabled: !!editor,
    onChange: ([entry]) => setPopupSize({ w: entry.contentRect.width, h: entry.contentRect.height })
  });
  useLayoutEffect(() => {
    if (!popupTarget) return;
    const focus = () => popupRef.current?.querySelector('textarea')?.focus({ preventScroll: true });
    focus();
    const frame = requestAnimationFrame(focus);
    return () => cancelAnimationFrame(frame);
  }, [popupTarget]);
  const [pressed, setPressed] = useState<SceneNode>();
  const preview = area
    ? [
        ...new Set([
          ...(startRef.current?.add ? selection : []),
          ...inRect(scene.roots, area).map((id) => scene.byId.get(id)!)
        ])
      ]
    : pressed
      ? [pressed]
      : selection;
  const rawPoint = popupTarget && anchor(popupTarget, scene);
  const location = rawPoint ? screen(rawPoint, cam) : mid;
  const popupStyle = {
    left: Math.max(
      8,
      Math.min(
        w - popupSize.w - 8,
        location.x + 18 + popupSize.w > w ? location.x - popupSize.w - 18 : location.x + 18
      )
    ),
    top: Math.max(8, Math.min(h - popupSize.h - 12, location.y - 24))
  };
  useLayoutEffect(() => {
    let live = true;

    prepareFonts(scene.roots).then((report) => {
      if (live) {
        setFontWarning(report.missing.length ? { scene, report } : null);
      }
    });
    return () => {
      live = false;
    };
  }, [scene]);
  function focusSelection() {
    if (!focus.id || w === 1) return;
    const b = scene.byId.get(focus.id)?.box;
    const t = threads.find((t) => `@${t.id}` === focus.id);
    const p = b ? { x: b.x + b.width / 2, y: b.y + b.height / 2 } : t && anchor(t.target, scene);
    if (!p) return;
    if (focus.zoom && b) {
      const zoom = Math.max(
        0.02,
        Math.min(
          (w - 100) / Math.max(1, b.width),
          (h - 150) / Math.max(1, b.height),
          Math.max(cam.zoom, 1.5)
        )
      );

      setManualCamera({ zoom, x: mid.x - p.x * zoom, y: mid.y - p.y * zoom });
      return;
    }
    const pos = screen(p, cam);
    if (pos.x < 30 || pos.y < 25 || pos.x > w - 30 || pos.y > h - 75) {
      setManualCamera({ ...cam, x: mid.x - p.x * cam.zoom, y: mid.y - p.y * cam.zoom });
    }
  }
  const [previousView, setPreviousView] = useState<{
    focus: UseStageParams['focus'];
    size: typeof size;
  }>();
  if (previousView?.focus !== focus || previousView.size !== size) {
    setPreviousView({ focus, size });
    focusSelection();
  }
  useLayoutEffect(() => {
    if (!frame) return;
    const mounted = mountScene(frame, scene);
    rendererRef.current = mounted;
    return () => {
      mounted.dispose();
      rendererRef.current = null;
    };
  }, [scene, frame]);
  useLayoutEffect(() => {
    rendererRef.current?.update(cam, w, h);
  }, [cam, scene, frame, w, h]);
  useLayoutEffect(() => {
    if (!frame || w <= 1 || h <= 1) return;
    let cancelled = false;
    let id = requestAnimationFrame(() => {
      id = requestAnimationFrame(() => {
        if (!cancelled) rendered();
      });
    });
    return () => {
      cancelled = true;
      cancelAnimationFrame(id);
    };
  }, [scene, frame, w, h, rendered]);
  function point(e: { clientX: number; clientY: number }) {
    const r = surfaceRef.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }
  useContextMenu(surfaceRef, (pos, e) => {
    const hit = rendererRef.current?.hit(point({ clientX: pos.x, clientY: pos.y }));
    if (!hit) return;
    let existing: SceneNode | undefined = hit;
    while (existing && !selection.includes(existing)) existing = existing.parent;
    const node =
      'ctrlKey' in e && (e.ctrlKey || e.metaKey) ? hit : (existing ?? targetAt(hit, selected));
    if (node) {
      startRef.current = null;
      setPressed(undefined);
      setArea(undefined);
      setHover('');
      openMenu(pos, node.id);
    }
  });
  function change(t: string) {
    clicks.reset();
    setTool(t);
    setHover('');
  }
  function zoom(factor: number, p = mid) {
    setManualCamera((c) => zoomAt(c ?? cam, p, factor));
  }
  useEventListener(
    stageRef,
    'wheel',
    (e) => {
      if ((e.target as Element).closest('.comment-popup,.code-preview')) return;
      e.preventDefault();
      clicks.reset();
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? h : 1;
      const dx = e.deltaX * unit;
      const dy = e.deltaY * unit;

      setHover('');
      if (e.ctrlKey || e.metaKey) zoom(Math.exp(-dy * 0.003), point(e));
      else
        setManualCamera((c) => ({
          ...(c ?? cam),
          x: (c ?? cam).x - (e.shiftKey && !dx ? dy : dx),
          y: (c ?? cam).y - (e.shiftKey ? 0 : dy)
        }));
    },
    { passive: false }
  );
  function key(e: KeyboardEvent) {
    if (root !== document && e.target !== document.body && !e.composedPath().includes(root)) return;
    if (e.defaultPrevented || root.querySelector('.layer-menu, .code-preview')) return;
    if (
      (e.composedPath()[0] as HTMLElement)?.closest('input,textarea,select') ||
      e.metaKey ||
      e.ctrlKey
    )
      return;
    if (e.code === 'Space') {
      e.preventDefault();
      setSpace(true);
    }
    if (e.key === 'Escape') {
      if (tool !== 'v') {
        change('v');
        return;
      }
      if (editor) {
        dismiss();
        return;
      }
      setPressed(undefined);
      startRef.current = null;
      setArea(undefined);
      change('v');
      pick(selection.length === 1 ? (selected?.parent?.id ?? '') : '');
    }
    if (e.key === 'Enter' && selected && !(e.composedPath()[0] as Element).closest('button')) {
      const next = e.shiftKey
        ? selected.parent
        : selected.children.find((n) => n.source.visible !== false);
      if (next) pick(next.id);
    }
    if (e.key === '0') fit();
    const shortcut = toolShortcut(e);
    if (shortcut && tools.some(([k]) => k === shortcut)) change(shortcut);
  }
  function up(e: KeyboardEvent) {
    if (e.code === 'Space') setSpace(false);
  }
  function reset() {
    clicks.reset();
    setSpace(false);
    dragRef.current = null;
  }
  useWindowEvent('keydown', key);
  useWindowEvent('keyup', up);
  useWindowEvent('blur', () => {
    reset();
    setPressed(undefined);
    startRef.current = null;
    setArea(undefined);
  });
  function down(e: React.PointerEvent) {
    if (root.activeElement instanceof HTMLElement) root.activeElement.blur();
    const at = point(e);
    const p = world(at, cam);
    const n = rendererRef.current?.hit(at, e.button === 0 && tool === 'v' ? 'active' : undefined);
    if (e.button === 2) {
      clicks.reset();
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    if (space || tool === 'h' || e.button === 1) {
      clicks.reset();
      dragRef.current = { start: at, cam };

      setHover('');
      return;
    }
    if (editor && tool === 'c') {
      popupRef.current?.querySelector('textarea')?.focus();
      return;
    }
    if (tool === 'c') {
      e.preventDefault();
      comment(
        n
          ? {
              type: 'NODE',
              pageId,
              nodeId: n.id,
              position: {
                x: (p.x - n.box.x) / (n.box.width || 1),
                y: (p.y - n.box.y) / (n.box.height || 1)
              }
            }
          : { type: 'POINT', pageId, position: p }
      );
      change('v');
      return;
    }
    if (!e.shiftKey) setPressed(e.ctrlKey || e.metaKey || tool === 'i' ? n : targetAt(n, selected));
    startRef.current = {
      at: p,
      hit: n,
      add: e.shiftKey,
      deep: e.ctrlKey || e.metaKey || tool === 'i'
    };
  }
  function finish(e: React.PointerEvent) {
    rendererRef.current?.clear('active');
    const gesture = startRef.current;
    setPressed(undefined);
    startRef.current = null;
    if (!gesture) return;
    const end = world(point(e), cam);
    if (area) {
      clicks.reset();
      const ids = inRect(scene.roots, selectionRect(gesture.at, end));
      selectArea(gesture.add ? [...new Set([...selection.map((n) => n.id), ...ids])] : ids);
      setArea(undefined);
      return;
    }
    if (gesture.deep || gesture.add) clicks.reset();
    const hit = gesture.deep
      ? gesture.hit
      : gesture.add
        ? targetAt(gesture.hit, selected)
        : clicks.next(gesture.hit, selected, point(e), e.timeStamp);
    if (hit || !gesture.add) pick(hit?.id ?? '', false, gesture.add);
    setHover('');
  }
  function move(e: React.PointerEvent) {
    const at = point(e);
    const d = dragRef.current;
    if (d) {
      setManualCamera({ ...d.cam, x: d.cam.x + at.x - d.start.x, y: d.cam.y + at.y - d.start.y });
      return;
    }
    const p = world(at, cam);
    if (startRef.current) {
      const from = startRef.current.at;
      if (Math.hypot(from.x - p.x, from.y - p.y) * cam.zoom > 4) {
        setArea(selectionRect(from, p));
        setHover('');
      }
    } else {
      const hit = rendererRef.current?.hit(at, 'hover');
      const target = e.ctrlKey || e.metaKey || tool === 'i' ? hit : targetAt(hit, selected);
      setHover(target?.id ?? '');
    }
  }

  return {
    refs: { stageRef, surfaceRef, rendererRef, dragRef, startRef, popupRef },
    state: {
      warning,
      clicks,

      cam,

      tool,
      space,

      under,
      area,
      preview,
      rawPoint,
      location,
      popupStyle
    },
    functions: {
      setFontWarning,
      fit,
      setHover,
      setFrame,
      setArea,
      setPressed,
      change,
      zoom,

      down,
      finish,
      move
    }
  };
};
