import { Layers } from 'lucide-react';

interface EmptyStateProps {
  hint: string;
  icon?: React.ReactNode;
  title: string;
}
export const EmptyState = ({ icon, title, hint }: EmptyStateProps) => (
  <div className='empty'>
    {icon ?? <Layers />}
    <b>{title}</b>
    <p>{hint}</p>
  </div>
);
