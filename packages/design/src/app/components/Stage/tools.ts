import { Hand, MessageSquare, MousePointer2, ScanSearch } from 'lucide-react';

export const tools = [
  ['v', 'Select', MousePointer2],
  ['h', 'Hand', Hand],
  ['c', 'Comment', MessageSquare],
  ['i', 'Inspect', ScanSearch]
] as const;
