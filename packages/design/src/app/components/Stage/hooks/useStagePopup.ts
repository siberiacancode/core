import { useResizeObserver } from '@siberiacancode/reactuse';
import { useLayoutEffect, useRef, useState } from 'react';

import { anchor, screen } from '@/index';

import type { UseStageParams } from './useStage';
import type { StageViewport } from './useStageCamera';

type PopupParams = Pick<UseStageParams, 'editor' | 'popupTarget' | 'scene'>;

export const useStagePopup = (
  { editor, popupTarget, scene }: PopupParams,
  { cam, mid, w, h }: StageViewport
) => {
  const popupRef = useRef<HTMLDivElement>(null);
  const [popupSize, setPopupSize] = useState({ w: 280, h: 130 });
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

  return { refs: { popupRef }, state: { rawPoint, location, popupStyle } };
};
