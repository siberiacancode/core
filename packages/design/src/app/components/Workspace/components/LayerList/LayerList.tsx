import { Button } from '@base-ui/react/button';
import { Check, Search } from 'lucide-react';

import { EmptyState } from '@/app/components/EmptyState';
import { LayerTree } from '@/app/components/LayerTree';
import { IconButton } from '@/components/ui/icon-button';

import type { UseWorkspaceParams, WorkspaceData } from '../../hooks';

interface LayerListProps {
  closeLeft: UseWorkspaceParams['closeLeft'];
  workspace: WorkspaceData;
}
export const LayerList = ({ workspace, closeLeft }: LayerListProps) => {
  const { state, functions } = workspace;
  return (
    <>
      <section>
        <h3>Pages</h3>
        {state.pages.map((pg) => (
          <Button
            key={pg.id}
            className={`row ${(state.pending ?? state.pageId) === pg.id ? 'current' : ''}`}
            onClick={() => {
              functions.selectPage(pg.id);
              functions.pick('');
              functions.setFilter('');
              functions.setThread('');
              functions.setDraft(undefined);
              if (innerWidth <= 900) closeLeft();
            }}
          >
            {pg.id === state.pageId ? <Check /> : <span className='indent' />}
            {pg.name}
          </Button>
        ))}
      </section>
      <div className='layerhead'>
        <h3>
          Layers{' '}
          <IconButton title='Find (Ctrl F)' onClick={functions.startSearch}>
            <Search />
          </IconButton>
        </h3>
      </div>
      <div ref={state.layerList.ref} className='tree'>
        {state.scene.roots.map((n) => (
          <LayerTree
            key={state.pageId + n.id}
            flat={false}
            ids={state.ids}
            level={0}
            n={n}
            pick={functions.pick}
            selected={state.selected}
            toggleVisibility={functions.toggleVisibility}
          />
        ))}
        {!state.scene.roots.length && (
          <EmptyState hint='Add a frame to this page to get started.' title='No layers' />
        )}
      </div>
    </>
  );
};
