import { Tooltip as TooltipPrimitive } from '@base-ui/react/tooltip';

import { useViewerRoot } from '@/app/root';

export const Tooltip = TooltipPrimitive.Root;
export const TooltipTrigger = TooltipPrimitive.Trigger;
export const TooltipProvider = TooltipPrimitive.Provider;

// Keep the shadcn tooltip inside the viewer, including when mounted in a shadow root.
export const TooltipContent = ({ children, ...props }: TooltipPrimitive.Popup.Props) => (
  <TooltipPrimitive.Portal
    container={useViewerRoot().querySelector<HTMLElement>('.app') ?? undefined}
  >
    <TooltipPrimitive.Positioner className='isolate z-50' side='top' sideOffset={8}>
      <TooltipPrimitive.Popup
        className='tip inline-flex items-center gap-3'
        data-slot='tooltip-content'
        {...props}
      >
        {children}
        <TooltipPrimitive.Arrow className='size-2 rotate-45 bg-inherit data-[side=bottom]:-top-1 data-[side=top]:-bottom-1' />
      </TooltipPrimitive.Popup>
    </TooltipPrimitive.Positioner>
  </TooltipPrimitive.Portal>
);
