import { usePageProgress } from './hooks';

export const PageProgress = ({ pending }: { pending?: string }) => {
  const { state } = usePageProgress(pending);
  if (!state.visible) return null;
  return (
    <div
      aria-label='Loading page'
      className='pointer-events-none absolute inset-x-0 top-0 z-50 h-0.5 origin-left bg-(--blue) transition-transform duration-200 motion-reduce:transition-none'
      role='progressbar'
      style={{ transform: `scaleX(${state.value})` }}
    />
  );
};
