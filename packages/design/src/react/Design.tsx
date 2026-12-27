'use client';

import { useState } from 'react';
import { createPortal } from 'react-dom';

import { App } from '@/app/App';
import { ViewerRootContext } from '@/app/root';

import type { DesignProps } from './index';

import styles from '@/app/styles/globals.css?inline';
import mono from '@fontsource-variable/geist-mono/index.css?inline';
import fallback from '@fontsource-variable/geist/index.css?inline';

export const Design = ({ className, src, ...props }: DesignProps) => {
  const [root, setRoot] = useState<ShadowRoot | null>(null);
  return (
    <div
      ref={(host) => {
        if (host) setRoot(host.shadowRoot ?? host.attachShadow({ mode: 'open' }));
      }}
      className={className}
    >
      {root && <style>{fallback + mono}</style>}
      {root &&
        createPortal(
          // eslint-disable-next-line react/no-context-provider -- React 18 needs the explicit provider.
          <ViewerRootContext.Provider value={root}>
            <style>{styles}</style>
            <App key={src} src={src} {...props} />
          </ViewerRootContext.Provider>,
          root
        )}
    </div>
  );
};
