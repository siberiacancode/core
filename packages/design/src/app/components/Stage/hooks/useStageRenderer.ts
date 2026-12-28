import { useLayoutEffect, useRef, useState } from 'react';

import type { Scene } from '@/index';

import { mountScene, prepareFonts } from '@/index';

import type { StageViewport } from './useStageCamera';

interface FontWarning {
  report: Awaited<ReturnType<typeof prepareFonts>>;
  scene: Scene;
}

export const useStageRenderer = (
  scene: Scene,
  { cam, w, h }: StageViewport,
  rendered: () => void
) => {
  const rendererRef = useRef<ReturnType<typeof mountScene> | null>(null);
  const [frame, setFrame] = useState<Document>();
  const [fontWarning, setFontWarning] = useState<FontWarning>();
  const warning = fontWarning?.scene === scene ? fontWarning.report : undefined;

  useLayoutEffect(() => {
    let live = true;

    prepareFonts(scene.roots).then((report) => {
      if (live) setFontWarning(report.missing.length ? { scene, report } : undefined);
    });
    return () => {
      live = false;
    };
  }, [scene]);

  // Reuse the iframe and replace its contents before the next paint.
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

  return {
    refs: { rendererRef },
    state: { warning },
    functions: { setFrame, dismissWarning: () => setFontWarning(undefined) }
  };
};
