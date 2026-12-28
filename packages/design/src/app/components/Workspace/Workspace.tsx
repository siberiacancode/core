import { Button } from '@base-ui/react/button';
import { createPortal } from 'react-dom';

import { EmptyState } from '@/app/components/EmptyState';
import { LayerMenu } from '@/app/components/LayerMenu';
import { Stage } from '@/app/components/Stage';
import { features } from '@/app/features';

import type { UseWorkspaceParams } from './hooks';

import {
  CommentEditor,
  LayerList,
  LayerSearch,
  PageProgress,
  WorkspaceInspector
} from './components';
import { useWorkspace } from './hooks';

export const Workspace = (props: UseWorkspaceParams) => {
  const { header, showRight, p, left, right, closeLeft, dark, switchTheme, switchInspector } =
    props;
  const workspace = useWorkspace(props);
  if (typeof workspace === 'string')
    return (
      <>
        {header}
        <EmptyState hint={workspace} title='Unable to display page' />
      </>
    );
  const { state, functions } = workspace;
  const { active, removed, selected } = state;
  return (
    <div className='workspace'>
      {p.fontCss && createPortal(<style data-design-fonts=''>{p.fontCss}</style>, document.head)}
      {state.menu && selected && (
        <LayerMenu
          nodes={
            state.selection.length === 1
              ? state.selection
              : [...state.scene.byId.values()].filter((n) => state.ids.includes(n.id))
          }
          viewCode={() => {
            functions.setTab('Code');
            showRight();
          }}
          close={() => functions.setMenu(undefined)}
          comment={() => functions.comment(state.nodeTarget)}
          copy={functions.copy}
          copyLink={functions.copyLink}
          goToComponent={functions.goToComponent}
          notify={functions.setMessage}
          parent={(id) => functions.pick(id, true)}
          position={state.menu}
          zoom={() => functions.setFocus({ id: selected.id, zoom: true })}
        />
      )}
      {!left && header}
      {left && (
        <aside className='left'>
          {header}
          {state.finding ? (
            <LayerSearch workspace={workspace} />
          ) : (
            <LayerList closeLeft={closeLeft} workspace={workspace} />
          )}
        </aside>
      )}
      <PageProgress pending={state.pending} />
      <Stage
        key={state.pageId}
        loading={!!state.pending}
        {...{
          rendered: functions.onRendered,
          scene: state.scene,
          openMenu: functions.openMenu,
          selection: state.selection,
          selected,
          selectArea: (values: string[]) => {
            functions.setIds(values);
            functions.setTab((t) => (t === 'Code' ? t : 'Design'));
            functions.setFilter('');
          },
          popupTarget: state.draft ?? active?.target,
          dismiss: functions.dismiss,
          pick: functions.pick,
          focus: state.focus,
          comment: functions.comment,
          open: functions.open,
          pageId: state.pageId,
          mark: features.comments && state.mark,
          dark,
          switchTheme,
          controls: state.controls
        }}
        editor={
          features.comments && (state.draft || active) ? (
            <CommentEditor p={p} workspace={workspace} />
          ) : null
        }
        active={state.thread}
        threads={p.threads}
      />
      <WorkspaceInspector
        p={p}
        right={right}
        switchInspector={switchInspector}
        workspace={workspace}
      />
      {removed && (
        <div className='notice'>
          Comment removed{' '}
          <Button
            disabled={state.busy}
            onClick={() => {
              if (!p.threads.some((t) => t.id === removed.id))
                functions.persist([...p.threads, removed], removed.id);
              else functions.setRemoved(undefined);
            }}
          >
            Undo
          </Button>
        </div>
      )}
      {state.message && <div className='notice'>{state.message}</div>}
    </div>
  );
};
