import { useEvent } from '@siberiacancode/reactuse';
import { useEffect, useMemo, useState } from 'react';

import type { createDesignProject, Scene } from '@/index';

interface UsePageSceneParams {
  initialPage?: string;
  project: ReturnType<typeof createDesignProject>;
  rendered: () => void;
}

export function usePageScene({ project, initialPage, rendered }: UsePageSceneParams) {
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

  const scenes = useMemo(() => {
    const cache = new Map<string, Scene>();
    return {
      has: (id: string) => cache.has(id),
      get(id: string) {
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
  useEffect(() => {
    if (!pending || pending === pageId) return;
    // Paint the previous canvas and progress bar before synchronous layout.
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => setPage(pending));
    });
    return () => cancelAnimationFrame(frame);
  }, [pending, pageId]);

  const onRendered = useEvent(() => {
    if (pending === pageId) setTarget(undefined);
    rendered();
  });

  function selectPage(id: string) {
    if (scenes.has(id)) {
      setTarget(undefined);
      setPage(id);
    } else setTarget(id);
  }

  let result: string | Scene;
  try {
    result = scenes.get(pageId);
  } catch (error) {
    result = String(error);
  }
  return {
    state: { pageId, pending, result },
    functions: { getScene: scenes.get, selectPage, onRendered }
  };
}
