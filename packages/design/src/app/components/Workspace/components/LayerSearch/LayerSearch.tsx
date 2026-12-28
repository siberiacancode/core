import { Button } from '@base-ui/react/button';
import { ChevronDown, ChevronUp, Search, X } from 'lucide-react';

import { EmptyState } from '@/app/components/EmptyState';
import { LayerIcon } from '@/app/components/LayerIcon';
import { IconButton } from '@/components/ui/icon-button';

import type { WorkspaceData } from '../../hooks';

interface LayerSearchProps {
  workspace: WorkspaceData;
}
export const LayerSearch = ({ workspace }: LayerSearchProps) => {
  const { refs, state, functions } = workspace;
  return (
    <div className='find'>
      <div className='find-input'>
        <Search />
        <input
          ref={refs.inputRef}
          aria-label='Search layers'
          placeholder='Find layers or text'
          value={state.filter}
          onChange={(e) => functions.setFilter(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              functions.setFinding(false);
              functions.setFilter('');
            }
            if (e.key === 'Enter') {
              e.preventDefault();
              functions.jump(
                state.cursor < 0 ? (e.shiftKey ? -1 : 0) : state.cursor + (e.shiftKey ? -1 : 1)
              );
            }
          }}
        />
        <IconButton
          title='Close search'
          onClick={() => {
            functions.setFinding(false);
            functions.setFilter('');
          }}
        >
          <X />
        </IconButton>
      </div>
      <div className='find-options'>
        <b>{state.matches.length} results</b>
        <select
          aria-label='Search scope'
          value={state.everywhere ? 'all' : 'page'}
          onChange={(e) => functions.setEverywhere(e.target.value === 'all')}
        >
          <option value='page'>This page</option>
          <option value='all'>All pages</option>
        </select>
        <IconButton
          title='Previous result'
          onClick={() => functions.jump(state.cursor < 0 ? -1 : state.cursor - 1)}
        >
          <ChevronUp />
        </IconButton>
        <IconButton title='Next result' onClick={() => functions.jump(state.cursor + 1)}>
          <ChevronDown />
        </IconButton>
      </div>
      <div className='tree'>
        {state.matches.map(({ n, pg }, i) => (
          <Button
            key={n.id}
            className={`match ${state.cursor === i ? 'chosen' : ''}`}
            onClick={() => functions.jump(i)}
          >
            <LayerIcon node={n} />
            <span>
              {n.source.name}
              <small>
                {pg.name}
                {n.parent ? ` / ${n.parent.source.name}` : ''}
              </small>
            </span>
          </Button>
        ))}
        {!state.matches.length && (
          <EmptyState
            hint={
              state.filter
                ? 'Try a different name or switch to all pages.'
                : 'Search layer names and text. Enter jumps to a match.'
            }
            icon={<Search />}
            title={state.filter ? 'No results' : 'Find on canvas'}
          />
        )}
      </div>
    </div>
  );
};
