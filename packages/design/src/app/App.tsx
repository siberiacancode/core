import { ChevronDown, PanelLeft } from 'lucide-react';

import type { DesignProps } from '@/react';

import { EmptyState } from '@/app/components/EmptyState';
import { Loader } from '@/app/components/Loader/Loader';
import { Logo } from '@/app/components/Loader/Logo';
import { ValidationReport } from '@/app/components/ValidationReport';
import { Workspace } from '@/app/components/Workspace';
import { IconButton } from '@/components/ui/icon-button';
import { TooltipProvider } from '@/components/ui/tooltip';

import { useApp } from './hooks';

export const App = (props: Partial<DesignProps>) => {
  const { state, functions } = useApp(props);
  const header = (
    <header className='float'>
      <Logo />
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
    <TooltipProvider delay={300}>
      <div className={`app ${state.dark ? 'dark' : ''}`}>
        {state.loading && <Loader phase={state.phase}>{props.loading}</Loader>}
        {state.error || state.current?.error || !state.current ? (
          !state.loading && (
            <>
              {header}
              {state.current?.error && state.current.issues?.length ? (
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
                    state.error || state.current?.error
                      ? 'Could not open project'
                      : 'No projects yet'
                  }
                />
              )}
            </>
          )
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
            failed={functions.setError}
            header={header}
            left={state.left}
            p={state.current}
            rendered={functions.rendered}
            right={state.right}
            save={functions.save}
            switchTheme={() => functions.setDark(!state.dark)}
          />
        )}
      </div>
    </TooltipProvider>
  );
};
