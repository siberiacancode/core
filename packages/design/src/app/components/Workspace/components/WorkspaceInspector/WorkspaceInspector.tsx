import { Tabs } from '@base-ui/react/tabs';
import { PanelRight } from 'lucide-react';

import { CodePanel } from '@/app/components/CodePanel';
import { features } from '@/app/features';
import { IconButton } from '@/components/ui/icon-button';

import type { UseWorkspaceParams, WorkspaceData } from '../../hooks';

import { CommentsPanel } from '../CommentsPanel';
import { DesignPanel } from '../DesignPanel';
import { VariablesPanel } from '../VariablesPanel';

interface WorkspaceInspectorProps {
  p: UseWorkspaceParams['p'];
  right: UseWorkspaceParams['right'];
  switchInspector: UseWorkspaceParams['switchInspector'];
  workspace: WorkspaceData;
}
export const WorkspaceInspector = ({
  workspace,
  p,
  right,
  switchInspector
}: WorkspaceInspectorProps) => {
  const { state, functions } = workspace;
  return (
    <aside className={right ? 'right' : 'right compact'}>
      <div className='inspector-head'>
        <div ref={functions.setControls} className='controls' />
        <IconButton title='Inspector' onClick={switchInspector}>
          <PanelRight />
        </IconButton>
      </div>
      {right && (
        <div className='inspector-body'>
          <Tabs.Root
            className='inspector-tabs'
            value={state.tab}
            onValueChange={(v) => functions.setTab(String(v))}
          >
            <Tabs.List className='tabs'>
              {['Design', 'Variables', 'Comments', 'Code']
                .filter((label) => features.comments || label !== 'Comments')
                .map((label) => (
                  <Tabs.Tab key={label} value={label}>
                    {label}
                    {label === 'Comments' && p.threads.some((t) => t.status !== 'resolved') && (
                      <sup />
                    )}
                  </Tabs.Tab>
                ))}
            </Tabs.List>
            <Tabs.Panel value='Code'>
              {state.tab === 'Code' && (
                <CodePanel
                  copy={functions.copy}
                  fontCss={p.fontCss}
                  node={state.selection.length === 1 ? state.selected : undefined}
                  path={p.documentPath ?? `designs/${p.key}/document.json`}
                />
              )}
            </Tabs.Panel>
            <DesignPanel p={p} workspace={workspace} />
            <VariablesPanel copy={functions.copy} meta={p.meta} />
            {features.comments && <CommentsPanel workspace={workspace} />}
          </Tabs.Root>
        </div>
      )}
    </aside>
  );
};
