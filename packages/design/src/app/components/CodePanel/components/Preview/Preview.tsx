import { Button } from '@base-ui/react/button';
import { X } from 'lucide-react';
import { createPortal } from 'react-dom';

import type { SceneNode } from '@/engine/scene';

import { IconButton } from '@/components/ui/icon-button';

import { usePreview } from './hooks';

interface PreviewProps {
  html: string;
  node: SceneNode;
  close: () => void;
}
export const Preview = ({ node, html, close }: PreviewProps) => {
  const { refs, state, functions } = usePreview(node, close);
  return createPortal(
    <div className='code-preview'>
      <div className='preview-head'>
        <strong>Preview</strong>
        <span>
          {state.width} × {state.height}
        </span>
        <Button onClick={() => functions.setActual(!state.actual)}>
          {state.actual ? 'Fit' : '100%'}
        </Button>
        <IconButton title='Close preview' onClick={close}>
          <X />
        </IconButton>
      </div>
      <div ref={refs.ref} className='preview-scroll'>
        <div
          style={{
            width: state.width * state.scale,
            height: state.height * state.scale,
            overflow: 'hidden',
            margin: 'auto',
            flexShrink: 0
          }}
        >
          <iframe
            style={{
              width: state.width,
              height: state.height,
              transform: `scale(${state.scale})`,
              transformOrigin: 'top left'
            }}
            sandbox='allow-same-origin'
            srcDoc={html}
            title='Design preview'
          />
        </div>
      </div>
    </div>,
    state.previewContainer
  );
};
