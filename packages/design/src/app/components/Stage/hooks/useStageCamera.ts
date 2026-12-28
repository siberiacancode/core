import { useResizeObserver } from '@siberiacancode/reactuse';
import { useMemo, useRef, useState } from 'react';

import type { Camera, Point } from '@/index';

import { anchor, screen, zoomAt } from '@/index';

import type { UseStageParams } from './useStage';

export interface StageViewport {
  cam: Camera;
  h: number;
  mid: Point;
  w: number;
}

type CameraParams = Pick<UseStageParams, 'focus' | 'pageId' | 'scene' | 'threads'>;

export const useStageCamera = ({ focus, pageId, scene, threads }: CameraParams) => {
  const surfaceRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 1, h: 1 });
  const [manualCamera, setManualCamera] = useState<Camera>();
  const fit = () => setManualCamera(undefined);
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
  useResizeObserver(surfaceRef, ([entry]) =>
    setSize({ w: entry.contentRect.width, h: entry.contentRect.height })
  );
  const focusSelection = () => {
    if (!focus.id || w === 1) return;
    const bounds = scene.byId.get(focus.id)?.box;
    const thread = threads.find((item) => `@${item.id}` === focus.id);
    const target = bounds
      ? { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 }
      : thread && anchor(thread.target, scene);
    if (!target) return;
    if (focus.zoom && bounds) {
      const zoom = Math.max(
        0.02,
        Math.min(
          (w - 100) / Math.max(1, bounds.width),
          (h - 150) / Math.max(1, bounds.height),
          Math.max(cam.zoom, 1.5)
        )
      );

      setManualCamera({ zoom, x: mid.x - target.x * zoom, y: mid.y - target.y * zoom });
      return;
    }
    const pos = screen(target, cam);
    if (pos.x < 30 || pos.y < 25 || pos.x > w - 30 || pos.y > h - 75) {
      setManualCamera({ ...cam, x: mid.x - target.x * cam.zoom, y: mid.y - target.y * cam.zoom });
    }
  };
  const [previousPage, setPreviousPage] = useState(pageId);
  const [previousView, setPreviousView] = useState<{
    focus: UseStageParams['focus'];
    size: typeof size;
  }>();
  if (previousPage !== pageId) {
    setPreviousPage(pageId);
    setPreviousView(undefined);
    setManualCamera(undefined);
  } else if (previousView?.focus !== focus || previousView.size !== size) {
    setPreviousView({ focus, size });
    focusSelection();
  }
  const point = (e: { clientX: number; clientY: number }) => {
    const r = surfaceRef.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const zoom = (factor: number, p = mid) => {
    setManualCamera((c) => zoomAt(c ?? cam, p, factor));
  };

  const wheel = (e: WheelEvent) => {
    const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? h : 1;
    const dx = e.deltaX * unit;
    const dy = e.deltaY * unit;

    if (e.ctrlKey || e.metaKey) zoom(Math.exp(-dy * 0.003), point(e));
    else
      setManualCamera((c) => ({
        ...(c ?? cam),
        x: (c ?? cam).x - (e.shiftKey && !dx ? dy : dx),
        y: (c ?? cam).y - (e.shiftKey ? 0 : dy)
      }));
  };

  return {
    refs: { surfaceRef },
    state: { cam, mid, w, h },
    functions: { fit, zoom, point, wheel, setManualCamera }
  };
};
