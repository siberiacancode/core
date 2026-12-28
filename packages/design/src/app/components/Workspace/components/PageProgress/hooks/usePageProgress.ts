import { useEvent, useProgress } from '@siberiacancode/reactuse';
import { useEffect } from 'react';

export const usePageProgress = (pending?: string) => {
  const progress = useProgress();
  const update = useEvent(() => {
    if (pending) progress.start(0.15);
    else if (progress.active) progress.done();
  });
  useEffect(update, [pending, update]);

  return { state: { visible: !!pending || progress.active, value: progress.value } };
};
