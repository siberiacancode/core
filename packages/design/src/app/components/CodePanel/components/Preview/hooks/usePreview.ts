import { useResizeObserver, useWindowEvent } from '@siberiacancode/reactuse';
import { useRef, useState } from 'react';

import type { SceneNode } from '@/engine/scene';

import { useViewerRoot } from '@/app/root';

export const usePreview = (node: SceneNode, close: () => void) => {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const previewContainer = useViewerRoot().querySelector('main')!;
  const [actual, setActual] = useState(false);
  useResizeObserver(ref, ([entry]) => setSize(entry.contentRect));
  useWindowEvent('keydown', (e) => {
    if (e.key === 'Escape') close();
  });
  const width = Math.max(1, Math.ceil(node.box.width));
  const height = Math.max(1, Math.ceil(node.box.height));
  const scale = actual
    ? 1
    : Math.max(0, Math.min(1, (size.width - 36) / width, (size.height - 36) / height));
  return {
    refs: { ref },
    state: { actual, previewContainer, width, height, scale },
    functions: { setActual }
  };
};
