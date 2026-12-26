import { Hand, MessageSquare, MousePointer2, Ruler, ScanSearch } from 'lucide-react';

export const tools = [
  ['v', 'Select', MousePointer2],
  ['h', 'Hand', Hand],
  ['m', 'Measure', Ruler],
  ['c', 'Comment', MessageSquare],
  ['i', 'Inspect', ScanSearch]
] as const;
