import { Button } from '@base-ui/react/button';
import { Tabs } from '@base-ui/react/tabs';
import { MessageSquare } from 'lucide-react';

import { ExportPanel } from '@/app/components/ExportPanel';
import { Inspector } from '@/app/components/Inspector';
import { LayerIcon } from '@/app/components/LayerIcon';
import { features } from '@/app/features';

import type { UseWorkspaceParams, WorkspaceData } from '../../hooks';

interface DesignPanelProps {
  p: UseWorkspaceParams['p'];
  workspace: WorkspaceData;
}
export const DesignPanel = ({ workspace, p }: DesignPanelProps) => {
  const { state, functions } = workspace;
  const { selected } = state;
  return (
    <Tabs.Panel value='Design'>
      {state.selection.length > 1 ? (
        <section>
          <h3>{state.selection.length} layers selected</h3>
          {state.selection.map((n) => (
            <Button key={n.id} className='row name' onClick={() => functions.pick(n.id, true)}>
              <LayerIcon node={n} />
              <span>{n.source.name}</span>
            </Button>
          ))}
        </section>
      ) : selected ? (
        <Inspector
          comment={() => functions.comment(state.nodeTarget)}
          copy={functions.copy}
          n={selected}
          p={p}
        />
      ) : (
        <section>
          <h3>Canvas</h3>
          <p>{state.pages.find((pg) => pg.id === state.pageId)?.name}</p>
          <p>{state.scene.roots.length} top-level layers</p>
          {features.comments && (
            <Button className='outline' onClick={() => functions.comment(state.nodeTarget)}>
              <MessageSquare />
              Comment on page
            </Button>
          )}
        </section>
      )}
      {!!state.selection.length && (
        <ExportPanel
          nodes={
            state.selection.length === 1
              ? state.selection
              : [...state.scene.byId.values()].filter((n) => state.ids.includes(n.id))
          }
        />
      )}
    </Tabs.Panel>
  );
};
