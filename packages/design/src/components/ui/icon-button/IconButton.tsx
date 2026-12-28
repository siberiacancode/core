import { Button } from '@base-ui/react/button';

import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';

interface IconButtonProps {
  active?: boolean;
  children: React.ReactNode;
  shortcut?: string;
  title: string;
  onClick: () => void;
}
export const IconButton = ({ title, children, active, shortcut, onClick }: IconButtonProps) => (
  <Tooltip>
    <TooltipTrigger
      render={
        <Button
          aria-keyshortcuts={shortcut}
          aria-label={shortcut ? `${title} (${shortcut})` : title}
          className={`icon ${active ? 'active' : ''}`}
          onClick={onClick}
        />
      }
    >
      {children}
    </TooltipTrigger>
    <TooltipContent>
      {title}
      {shortcut && (
        <kbd className='font-sans text-white/70' data-slot='kbd'>
          {shortcut}
        </kbd>
      )}
    </TooltipContent>
  </Tooltip>
);
