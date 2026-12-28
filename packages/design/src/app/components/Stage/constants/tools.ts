import { Hand, MessageSquare, MousePointer2, ScanSearch } from 'lucide-react';

import { features } from '@/app/features';

const allTools = [
  ['v', 'Select', MousePointer2],
  ['h', 'Hand', Hand],
  ['c', 'Comment', MessageSquare],
  ['i', 'Inspect', ScanSearch]
] as const;

export const tools = allTools.filter(([key]) => features.comments || key !== 'c');
