import { CircleCheck, X } from 'lucide-react';

import { CommentByline } from '@/app/components/CommentByline';
import { IconButton } from '@/components/ui/icon-button';

import type { UseWorkspaceParams, WorkspaceData } from '../../hooks';

import { CommentEntry } from '../CommentEntry';

interface CommentEditorProps {
  p: UseWorkspaceParams['p'];
  workspace: WorkspaceData;
}
export const CommentEditor = ({ workspace, p }: CommentEditorProps) => {
  const { state, functions } = workspace;
  return (
    <section aria-label='Comment' className='compose' role='dialog'>
      <h3>
        <span>{state.draft ? 'New comment' : 'Comment'}</span>
        {state.active && (
          <IconButton
            title='Approve and remove'
            onClick={() => state.active && functions.approve(state.active)}
          >
            <CircleCheck />
          </IconButton>
        )}
        <IconButton title='Close comment' onClick={functions.dismiss}>
          <X />
        </IconButton>
      </h3>
      {state.active && (
        <div className='conversation'>
          {[state.active, ...state.active.replies].map((r) => (
            <div key={r.createdAt + r.author}>
              <CommentByline item={r} />
              <p>{r.message}</p>
            </div>
          ))}
        </div>
      )}
      <CommentEntry
        key={JSON.stringify([p.key, state.pageId, state.active?.id])}
        busy={state.busy}
        initialText={state.initialText}
        isDraft={!!state.draft}
        onChange={functions.updateText}
        onDismiss={functions.dismiss}
        onSubmit={functions.submit}
      />
    </section>
  );
};
