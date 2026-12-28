import { useContextMenu, useEventListener, useWindowEvent } from '@siberiacancode/reactuse';
import { useLayoutEffect, useRef, useState } from 'react';

import type { Box, Camera, Point, Scene, SceneNode, Target, Thread } from '@/index';

import { isEditing } from '@/app/isEditing';
import { useViewerRoot } from '@/app/root';
import { world } from '@/index';

import { tools } from '../constants';
import { createClickSequence, inRect, selectionRect, targetAt, toolShortcut } from '../helpers';
import { useStageCamera } from './useStageCamera';
import { useStagePopup } from './useStagePopup';
import { useStageRenderer } from './useStageRenderer';

export interface UseStageParams {
  active: string;
  controls: HTMLDivElement | null;
  dark: boolean;
  editor: React.ReactNode;
  focus: { id: string; zoom?: boolean };
  loading: boolean;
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

export const useStage = (params: UseStageParams) => {
  const root = useViewerRoot();
  const camera = useStageCamera(params);
  const renderer = useStageRenderer(params.scene, camera.state, params.rendered);
  const popup = useStagePopup(params, camera.state);

  const [clicks] = useState(createClickSequence);
  const stageRef = useRef<HTMLElement>(null);
  const dragRef = useRef<{ start: Point; cam: Camera } | null>(null);
  const [hover, setHover] = useState('');
  const [tool, setTool] = useState('v');
  const [space, setSpace] = useState(false);
  const under = params.scene.byId.get(hover);
  const [area, setArea] = useState<Box>();
  const startRef = useRef<{ at: Point; hit?: SceneNode; add: boolean; deep: boolean } | null>(null);
  const [pressed, setPressed] = useState<SceneNode>();
  const preview = area
    ? [
        ...new Set([
          ...(startRef.current?.add ? params.selection : []),
          ...inRect(params.scene.roots, area).map((id) => params.scene.byId.get(id)!)
        ])
      ]
    : pressed
      ? [pressed]
      : params.selection;
  const [previousPage, setPreviousPage] = useState(params.pageId);
  if (previousPage !== params.pageId) {
    setPreviousPage(params.pageId);
    setTool('v');
    setHover('');
    setPressed(undefined);
    setArea(undefined);
    setSpace(false);
  }
  useLayoutEffect(() => {
    clicks.reset();
    dragRef.current = null;
    startRef.current = null;
  }, [params.pageId, clicks]);
  useContextMenu(camera.refs.surfaceRef, (pos, e) => {
    const hit = renderer.refs.rendererRef.current?.hit(
      camera.functions.point({ clientX: pos.x, clientY: pos.y })
    );
    if (!hit) return;
    let existing: SceneNode | undefined = hit;
    while (existing && !params.selection.includes(existing)) existing = existing.parent;
    const node =
      'ctrlKey' in e && (e.ctrlKey || e.metaKey)
        ? hit
        : (existing ?? targetAt(hit, params.selected));
    if (node) {
      startRef.current = null;
      setPressed(undefined);
      setArea(undefined);
      setHover('');
      params.openMenu(pos, node.id);
    }
  });
  const change = (t: string) => {
    clicks.reset();
    setTool(t);
    setHover('');
  };
  useEventListener(
    stageRef,
    'wheel',
    (e) => {
      if ((e.target as Element).closest('.comment-popup,.code-preview')) return;
      e.preventDefault();
      clicks.reset();
      setHover('');
      camera.functions.wheel(e);
    },
    { passive: false }
  );
  const key = (e: KeyboardEvent) => {
    if (root !== document && e.target !== document.body && !e.composedPath().includes(root)) return;
    if (e.defaultPrevented || root.querySelector('.layer-menu, .code-preview')) return;
    const target = e.composedPath()[0];
    if (e.metaKey || e.ctrlKey || isEditing(target)) return;
    if (e.code === 'Space') {
      e.preventDefault();
      setSpace(true);
    }
    if (e.key === 'Escape') {
      if (tool !== 'v') {
        change('v');
        return;
      }
      if (params.editor) {
        params.dismiss();
        return;
      }
      setPressed(undefined);
      startRef.current = null;
      setArea(undefined);
      change('v');
      params.pick(params.selection.length === 1 ? (params.selected?.parent?.id ?? '') : '');
    }
    if (
      e.key === 'Enter' &&
      params.selected &&
      !(target instanceof Element && target.closest('button'))
    ) {
      const next = e.shiftKey
        ? params.selected.parent
        : params.selected.children.find((n) => n.source.visible !== false);
      if (next) params.pick(next.id);
    }
    if (e.key === '0') camera.functions.fit();
    const shortcut = toolShortcut(e, tools);
    if (shortcut) change(shortcut);
  };
  const up = (e: KeyboardEvent) => {
    if (e.code === 'Space') setSpace(false);
  };
  const cancel = () => {
    renderer.refs.rendererRef.current?.clear('active');
    setPressed(undefined);
    startRef.current = null;
    setArea(undefined);
    clicks.reset();
    setSpace(false);
    dragRef.current = null;
  };
  useWindowEvent('keydown', key);
  useWindowEvent('keyup', up);
  useWindowEvent('blur', cancel);
  const down = (e: React.PointerEvent) => {
    if (root.activeElement instanceof HTMLElement) root.activeElement.blur();
    const at = camera.functions.point(e);
    const p = world(at, camera.state.cam);
    const n = renderer.refs.rendererRef.current?.hit(
      at,
      e.button === 0 && tool === 'v' ? 'active' : undefined
    );
    if (e.button === 2) {
      clicks.reset();
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    if (space || tool === 'h' || e.button === 1) {
      clicks.reset();
      dragRef.current = { start: at, cam: camera.state.cam };

      setHover('');
      return;
    }
    if (params.editor && tool === 'c') {
      popup.refs.popupRef.current?.querySelector('textarea')?.focus();
      return;
    }
    if (tool === 'c') {
      e.preventDefault();
      params.comment(
        n
          ? {
              type: 'NODE',
              pageId: params.pageId,
              nodeId: n.id,
              position: {
                x: (p.x - n.box.x) / (n.box.width || 1),
                y: (p.y - n.box.y) / (n.box.height || 1)
              }
            }
          : { type: 'POINT', pageId: params.pageId, position: p }
      );
      change('v');
      return;
    }
    if (!e.shiftKey)
      setPressed(e.ctrlKey || e.metaKey || tool === 'i' ? n : targetAt(n, params.selected));
    startRef.current = {
      at: p,
      hit: n,
      add: e.shiftKey,
      deep: e.ctrlKey || e.metaKey || tool === 'i'
    };
  };
  const finish = (e: React.PointerEvent) => {
    renderer.refs.rendererRef.current?.clear('active');
    const gesture = startRef.current;
    setPressed(undefined);
    startRef.current = null;
    if (!gesture) return;
    const end = world(camera.functions.point(e), camera.state.cam);
    if (area) {
      clicks.reset();
      const ids = inRect(params.scene.roots, selectionRect(gesture.at, end));
      params.selectArea(
        gesture.add ? [...new Set([...params.selection.map((n) => n.id), ...ids])] : ids
      );
      setArea(undefined);
      return;
    }
    if (gesture.deep || gesture.add) clicks.reset();
    const hit = gesture.deep
      ? gesture.hit
      : gesture.add
        ? targetAt(gesture.hit, params.selected)
        : clicks.next(gesture.hit, params.selected, camera.functions.point(e), e.timeStamp);
    if (hit || !gesture.add) params.pick(hit?.id ?? '', false, gesture.add);
    setHover('');
  };
  const move = (e: React.PointerEvent) => {
    const at = camera.functions.point(e);
    const d = dragRef.current;
    if (d) {
      camera.functions.setManualCamera({
        ...d.cam,
        x: d.cam.x + at.x - d.start.x,
        y: d.cam.y + at.y - d.start.y
      });
      return;
    }
    const p = world(at, camera.state.cam);
    if (startRef.current) {
      const from = startRef.current.at;
      if (Math.hypot(from.x - p.x, from.y - p.y) * camera.state.cam.zoom > 4) {
        setArea(selectionRect(from, p));
        setHover('');
      }
    } else {
      const hit = renderer.refs.rendererRef.current?.hit(at, 'hover');
      const target = e.ctrlKey || e.metaKey || tool === 'i' ? hit : targetAt(hit, params.selected);
      setHover(target?.id ?? '');
    }
  };

  return {
    refs: { stageRef, ...camera.refs, ...popup.refs },
    state: {
      ...renderer.state,
      ...popup.state,
      cam: camera.state.cam,
      tool,
      space,
      under,
      area,
      preview
    },
    functions: {
      ...renderer.functions,
      fit: camera.functions.fit,
      zoom: camera.functions.zoom,
      change,
      down,
      finish,
      move,
      cancel,
      release: () => {
        dragRef.current = null;
      },
      leave: () => {
        setHover('');
        renderer.refs.rendererRef.current?.clear('hover');
      }
    }
  };
};
