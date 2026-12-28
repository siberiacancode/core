import { useEffect, useLayoutEffect, useMemo, useState } from 'react';

import type { createDesignProject, Scene } from '@/index';

interface UsePageSceneParams {
  initialPage?: string;
  project: ReturnType<typeof createDesignProject>;
}

export const usePageScene = ({ project, initialPage }: UsePageSceneParams) => {
  const { pages } = project;
  const [page, setPage] = useState(initialPage ?? pages[0].id);
  const [target, setTarget] = useState<string>();
  const pending = pages.find((item) => item.id === target)?.id;
  const [fontRevision, setFontRevision] = useState(0);
  useEffect(() => {
    const update = () => setFontRevision((v) => v + 1);
    document.fonts.addEventListener('loadingdone', update);
    return () => document.fonts.removeEventListener('loadingdone', update);
  }, []);

  const functions = useMemo(() => {
    const cache = new Map<string, Scene>();
    return {
      selectPage: (id: string) => {
        if (cache.has(id)) {
          setTarget(undefined);
          setPage(id);
        } else setTarget(id);
      },
      getScene: (id: string) => {
        const cached = cache.get(id);
        if (cached) return cached;
        const scene = project.pageScene(id);
        cache.set(id, scene);
        return scene;
      }
    };
    // eslint-disable-next-line react/exhaustive-deps -- Font metrics affect HUG layout.
  }, [project, fontRevision]);

  const pageId = pages.find((item) => item.id === page)?.id ?? pages[0].id;
  useLayoutEffect(() => {
    if (!pending || pending === pageId) return;
    // Paint the previous canvas and progress bar before synchronous layout.
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        setPage(pending);
        setTarget(undefined);
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [pending, pageId]);

  let result: string | Scene;
  try {
    result = functions.getScene(pageId);
  } catch (error) {
    result = String(error);
  }
  return {
    state: { pageId, pending, result },
    functions
  };
};
