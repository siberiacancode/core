import { Button } from '@base-ui/react/button';
import { Download, Minus, Plus } from 'lucide-react';

import { IconButton } from '@/components/ui/icon-button';

import type { UseExportPanelParams } from './hooks';

import { useExportPanel } from './hooks';

export const ExportPanel = (props: UseExportPanelParams) => {
  const { state, functions } = useExportPanel(props);
  return (
    <section className='export'>
      <h3>
        Export
        <IconButton
          title={state.enabled ? 'Remove export' : 'Add export'}
          onClick={() => functions.setEnabled(!state.enabled)}
        >
          {state.enabled ? <Minus /> : <Plus />}
        </IconButton>
      </h3>
      {state.enabled && (
        <>
          <div className='formats'>
            <select
              aria-label='Export scale'
              value={state.scale}
              onChange={(e) => functions.setScale(Number(e.target.value))}
            >
              {[0.5, 1, 1.5, 2, 3, 4].map((v) => (
                <option key={v} value={v}>
                  {v}×
                </option>
              ))}
            </select>
            <select
              aria-label='Export format'
              value={state.format}
              onChange={(e) => functions.setFormat(e.target.value === 'png' ? 'png' : 'jpeg')}
            >
              <option value='png'>PNG</option>
              <option value='jpeg'>JPEG</option>
            </select>
            <small>
              {Math.ceil(state.box.width * state.scale)} ×{' '}
              {Math.ceil(state.box.height * state.scale)}
            </small>
          </div>
          <Button className='outline' disabled={state.busy} onClick={functions.download}>
            <Download />
            <span>{state.busy ? 'Exporting…' : `Export ${state.name}`}</span>
          </Button>
          <details onToggle={(e) => functions.setPreview(e.currentTarget.open)}>
            <summary>Preview</summary>
            {state.src && <img alt='Export preview' src={state.src} />}
          </details>
          {state.error && <p role='alert'>{state.error}</p>}
        </>
      )}
    </section>
  );
};
