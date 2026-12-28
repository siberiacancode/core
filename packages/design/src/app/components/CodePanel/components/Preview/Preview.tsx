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
  const {
    refs: { ref },
    state: { actual, previewContainer, width, height, scale },
    functions: { setActual }
  } = usePreview(node, close);
  return createPortal(
    <div className='code-preview'>
      <div className='preview-head'>
        <strong>Preview</strong>
        <span>
          {width} × {height}
        </span>
        <Button onClick={() => setActual(!actual)}>{actual ? 'Fit' : '100%'}</Button>
        <IconButton title='Close preview' onClick={close}>
          <X />
        </IconButton>
      </div>
      <div ref={ref} className='preview-scroll'>
        <div
          style={{
            width: width * scale,
            height: height * scale,
            overflow: 'hidden',
            margin: 'auto',
            flexShrink: 0
          }}
        >
          <iframe
            style={{
              width,
              height,
              transform: `scale(${scale})`,
              transformOrigin: 'top left'
            }}
            sandbox=''
            srcDoc={html}
            title='Design preview'
          />
        </div>
      </div>
    </div>,
    previewContainer
  );
};
