import { Tooltip } from '@base-ui/react/tooltip';
import { ChevronDown, PanelLeft } from 'lucide-react';

import { EmptyState } from '@/app/components/EmptyState';
import { ValidationReport } from '@/app/components/ValidationReport';
import { Workspace } from '@/app/components/Workspace';
import { IconButton } from '@/components/ui/icon-button';

import { useApp } from './hooks';

export const App = () => {
  const { state, functions } = useApp();
  const header = (
    <header className='float'>
      <svg
        aria-label='Core Design'
        className='mark'
        fill='currentColor'
        role='img'
        viewBox='0 0 24 24'
      >
        <path d='M1 12C1 5 5 1 12 1C12 8 8 12 1 12ZM12 23C12 16 16 12 23 12C23 19 19 23 12 23ZM1 13C8 13 11 16 11 23C4.5 23 1 19.5 1 13ZM13 1C19.5 1 23 4.5 23 11C16 11 13 8 13 1Z' />
      </svg>
      <label className='project'>
        <select
          aria-label='Project'
          value={state.selectedKey ?? ''}
          onChange={(e) => functions.setKey(e.target.value)}
        >
          {state.options.map((p) => (
            <option key={p.key} value={p.key}>
              {p.name}
            </option>
          ))}
        </select>
        <ChevronDown />
      </label>
      <IconButton
        title='Layers'
        onClick={() => {
          if (innerWidth <= 900) functions.setRight(false);
          functions.setLeft(!state.left);
        }}
      >
        <PanelLeft />
      </IconButton>
    </header>
  );
  return (
    <Tooltip.Provider delay={300}>
      <div className={`app ${state.dark ? 'dark' : ''}`}>
        {state.error || state.current?.error || !state.current ? (
          <>
            {header}
            {state.loading ? (
              <div role='status'>Loading design…</div>
            ) : state.current?.error && state.current.issues?.length ? (
              <div className='invalid-report'>
                <h3>Invalid Figma JSON</h3>
                <ValidationReport issues={state.current.issues} />
              </div>
            ) : (
              <EmptyState
                hint={
                  state.error ||
                  state.current?.error ||
                  'Add a document.json file inside a project folder in designs.'
                }
                title={
                  state.error || state.current?.error ? 'Could not open project' : 'No projects yet'
                }
              />
            )}
          </>
        ) : (
          <Workspace
            key={state.current.key}
            showLeft={() => {
              if (innerWidth <= 900) functions.setRight(false);
              functions.setLeft(true);
            }}
            showRight={() => {
              if (innerWidth <= 900) functions.setLeft(false);
              functions.setRight(true);
            }}
            switchInspector={() => {
              if (innerWidth <= 900) functions.setLeft(false);
              functions.setRight(!state.right);
            }}
            closeLeft={() => functions.setLeft(false)}
            dark={state.dark}
            header={header}
            left={state.left}
            p={state.current}
            right={state.right}
            save={functions.save}
            switchTheme={() => functions.setDark(!state.dark)}
          />
        )}
      </div>
    </Tooltip.Provider>
  );
};
