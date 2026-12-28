import type { ReactNode } from 'react';

import type { Phase } from '@/app/loader/load';

import { Logo } from '@/app/components/Logo';

const MESSAGES = {
  opening: 'Opening your designs…',
  loading: 'Loading designs…',
  preparing: 'Getting things ready…',
  drawing: 'Bringing it all together…'
};

export const Loader = ({ phase, children }: { phase: Phase; children?: ReactNode }) => (
  <div aria-live='polite' className='design-loader' data-phase={phase} role='status'>
    {children ?? (
      <>
        <Logo />
        <div aria-hidden='true' className='loading-track'>
          <span />
        </div>
        <span>{MESSAGES[phase]}</span>
      </>
    )}
  </div>
);
