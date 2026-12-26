import { Button } from '@base-ui/react/button';
import { Tooltip } from '@base-ui/react/tooltip';

interface IconButtonProps {
  active?: boolean;
  children: React.ReactNode;
  title: string;
  onClick: () => void;
}
export const IconButton = ({ title, children, active, onClick }: IconButtonProps) => (
  <Tooltip.Root>
    <Tooltip.Trigger
      render={
        <Button aria-label={title} className={`icon ${active ? 'active' : ''}`} onClick={onClick} />
      }
    >
      {children}
    </Tooltip.Trigger>
    <Tooltip.Portal>
      <Tooltip.Positioner sideOffset={7}>
        <Tooltip.Popup className='tip'>{title}</Tooltip.Popup>
      </Tooltip.Positioner>
    </Tooltip.Portal>
  </Tooltip.Root>
);
