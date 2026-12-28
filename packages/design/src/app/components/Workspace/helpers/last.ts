import type { Thread } from '@/index';

export function last(t: Thread) {
  return t.replies.at(-1) ?? t;
}
