import { Button } from '@base-ui/react/button';
import { Tabs } from '@base-ui/react/tabs';
import { CircleCheck, Download, MessageSquare, Plus } from 'lucide-react';

import { CommentByline } from '@/app/components/CommentByline';
import { EmptyState } from '@/app/components/EmptyState';
import { IconButton } from '@/components/ui/icon-button';

import type { WorkspaceData } from '../../hooks';

import { last } from '../../helpers';

interface CommentsPanelProps {
  workspace: WorkspaceData;
}
export const CommentsPanel = ({ workspace }: CommentsPanelProps) => {
  const { state, functions } = workspace;
  const { selected } = state;
  return (
    <Tabs.Panel value='Comments'>
      <section>
        <h3>
          Comments{' '}
          <IconButton title='Export comments.json' onClick={functions.download}>
            <Download />
          </IconButton>
        </h3>
        <div className='choices'>
          {(['DOCUMENT', 'PAGE', 'NODE'] as const).map((type) => (
            <Button
              key={type}
              disabled={type === 'NODE' && !selected}
              onClick={() =>
                functions.comment(
                  type === 'DOCUMENT'
                    ? { type }
                    : type === 'PAGE'
                      ? { type, pageId: state.pageId }
                      : state.nodeTarget
                )
              }
            >
              <Plus />
              {type === 'DOCUMENT' ? 'File' : type === 'PAGE' ? 'Page' : 'Layer'}
            </Button>
          ))}
        </div>
        <Button className='pin-toggle' onClick={() => functions.setMark(!state.mark)}>
          {state.mark ? 'Hide pins' : 'Show pins'}
        </Button>
      </section>
      {!state.threads.length && (
        <EmptyState
          hint='Press C and click anywhere on the canvas to start a thread.'
          icon={<MessageSquare />}
          title='No comments yet'
        />
      )}
      {state.threads.map((t) => {
        const a = t.target;
        const pg = a.type === 'DOCUMENT' ? undefined : state.pages.find((pg) => pg.id === a.pageId);
        return (
          <section key={t.id} className={`thread ${state.thread === t.id ? 'chosen' : ''}`}>
            <Button className='threadBody' onClick={() => functions.open(t)}>
              <CommentByline item={t} />
              <p>{t.message}</p>
              <small>
                {a.type === 'DOCUMENT' ? 'File' : (pg?.name ?? 'Missing page')}
                {a.type === 'NODE' && pg?.id === state.pageId
                  ? ` / ${state.scene.byId.get(a.nodeId)?.source.name ?? 'Missing layer'}`
                  : ''}
              </small>
              {!!t.replies.length && (
                <div className='last'>
                  <CommentByline item={last(t)} />
                  <p>{last(t).message}</p>
                  <small>
                    {t.replies.length === 1 ? '1 reply' : `${t.replies.length} replies`}
                  </small>
                </div>
              )}
              {t.status !== 'open' && <small> · {t.status}</small>}
            </Button>
            <IconButton title='Approve and remove' onClick={() => functions.approve(t)}>
              <CircleCheck />
            </IconButton>
          </section>
        );
      })}
    </Tabs.Panel>
  );
};
