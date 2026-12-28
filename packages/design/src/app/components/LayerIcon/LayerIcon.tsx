import { Box, Circle, Diamond, Frame, PenTool, Square, Type } from 'lucide-react';

import type { SceneNode } from '@/index';

export const LayerIcon = ({ node: n }: { node: SceneNode }) => {
  const I =
    (
      {
        FRAME: Frame,
        TEXT: Type,
        RECTANGLE: Square,
        INSTANCE: Diamond,
        COMPONENT: Diamond,
        ELLIPSE: Circle,
        VECTOR: PenTool
      } as Record<string, typeof Frame>
    )[n.source.type] ?? Box;
  return <I className={['COMPONENT', 'INSTANCE'].includes(n.source.type) ? 'purple' : ''} />;
};
