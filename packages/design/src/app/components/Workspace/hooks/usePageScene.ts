import { useEffect, useLayoutEffect, useMemo, useReducer, useState } from 'react';

import type { createDesignProject, Scene } from '@/index';

interface UsePageSceneParams {
  initialPage?: string;
  project: ReturnType<typeof createDesignProject>;
}

const measuredFonts = (scene: Scene) => {
  const measured = new Set<string>();
  for (const node of scene.byId.values()) {
    const layer = node.source;
    if (layer.type !== 'TEXT' || layer.absoluteBoundingBox) continue;
    if (
      layer.layoutSizingHorizontal === 'HUG' ||
      layer.style?.textAutoResize === 'WIDTH_AND_HEIGHT'
    ) {
      measured.add((layer.style?.fontFamily || 'Geist').toLowerCase());
      measured.add('geist variable');
    }
  }

  return measured;
};

export const usePageScene = ({ project, initialPage }: UsePageSceneParams) => {
  const { pages } = project;
  const [page, setPage] = useState(initialPage ?? pages[0].id);
  const [target, setTarget] = useState<string>();
  const pending = pages.find((item) => item.id === target)?.id;
  const [, refresh] = useReducer((revision: number) => revision + 1, 0);
  const functions = useMemo(() => {
    const toggledVisibility = new Set<string>();
    const cache = new Map<string, { scene: Scene; fonts: Set<string> }>();
    return {
      resetVisibility: (pageId: string) => {
        if (!toggledVisibility.size) return;
        toggledVisibility.clear();
        cache.delete(pageId);
      },
      toggleVisibility: (pageId: string, id: string) => {
        if (!toggledVisibility.delete(id)) toggledVisibility.add(id);
        cache.delete(pageId);
        refresh();
      },
      selectPage: (id: string) => {
        if (cache.has(id)) {
          setTarget(undefined);
          setPage(id);
        } else setTarget(id);
      },
      getScene: (id: string) => {
        const cached = cache.get(id);
        if (cached) return cached.scene;
        const scene = project.pageScene(id, {}, toggledVisibility);
        cache.set(id, { scene, fonts: measuredFonts(scene) });
        return scene;
      },
      updateFonts: (event: FontFaceSetLoadEvent) => {
        const loaded = event.fontfaces.map((face) =>
          face.family.replace(/['"]/g, '').toLowerCase()
        );
        let changed = false;
        for (const [id, { fonts }] of cache) {
          if (!loaded.some((name) => fonts.has(name))) continue;
          cache.delete(id);
          changed = true;
        }
        if (changed) refresh();
      }
    };
  }, [project]);

  const pageId = pages.find((item) => item.id === page)?.id ?? pages[0].id;
  useLayoutEffect(() => () => functions.resetVisibility(pageId), [functions, pageId]);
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
  useEffect(() => {
    document.fonts.addEventListener('loadingdone', functions.updateFonts);
    return () => document.fonts.removeEventListener('loadingdone', functions.updateFonts);
  }, [functions]);
  return {
    state: { pageId, pending, result },
    functions
  };
};
