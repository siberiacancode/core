import type { ReactElement, ReactNode } from 'react';

export interface DesignProps {
  className?: string;
  loading?: ReactNode;
  src: string;
  onError?: (error: Error) => void;
  onReady?: () => void;
}

export declare function Design(props: DesignProps): ReactElement;
