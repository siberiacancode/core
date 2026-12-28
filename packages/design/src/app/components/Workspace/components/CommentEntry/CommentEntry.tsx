import { Button } from '@base-ui/react/button';
import { ArrowUp } from 'lucide-react';
import { useState } from 'react';

interface CommentEntryProps {
  busy: boolean;
  initialText: string;
  isDraft: boolean;
  onChange: (text: string) => void;
  onDismiss: () => void;
  onSubmit: () => void;
}

export const CommentEntry = ({
  busy,
  isDraft,
  initialText,
  onChange,
  onDismiss,
  onSubmit
}: CommentEntryProps) => {
  const [text, setText] = useState(initialText);
  return (
    <div className='entry'>
      <textarea
        autoFocus
        disabled={busy}
        maxLength={5000}
        placeholder={isDraft ? 'Write a comment…' : 'Reply…'}
        rows={2}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          onChange(e.target.value);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.preventDefault();
            onDismiss();
          }
          if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            onSubmit();
          }
        }}
      />
      <Button
        aria-label={isDraft ? 'Post comment' : 'Reply'}
        className='icon active'
        disabled={busy || !text.trim()}
        onClick={onSubmit}
      >
        <ArrowUp />
      </Button>
    </div>
  );
};
