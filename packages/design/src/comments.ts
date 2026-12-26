import { z } from 'zod';

import type { FileData, Scene, Variables } from './engine/scene.ts';

const point = z.object({ x: z.number(), y: z.number() });
const id = z.string().min(1);
const target = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('DOCUMENT') }),
  z.strictObject({ type: z.literal('PAGE'), pageId: id }),
  z.strictObject({ type: z.literal('POINT'), pageId: id, position: point }),
  z.strictObject({ type: z.literal('NODE'), pageId: id, nodeId: id, position: point })
]);
const message = z.strictObject({
  author: id,
  message: z.string().trim().min(1).max(5000),
  createdAt: id
});
export const commentsSchema = z.strictObject({
  version: z.literal(1),
  comments: z.array(
    message.extend({
      id,
      target,
      status: z.enum(['open', 'in_progress', 'review', 'resolved']),
      replies: z.array(message)
    })
  )
});
export type Thread = z.infer<typeof commentsSchema>['comments'][number];
export type Target = Thread['target'];
export interface Project {
  documentPath?: string;
  error?: string;
  file: FileData;
  fontCss?: string;
  issues?: import('./engine/validate.ts').Issue[];
  key: string;
  meta: Variables;
  revision: string;
  threads: Thread[];
}
export function anchor(t: Target, scene: Scene) {
  if (t.type === 'POINT') return t.position;
  if (t.type !== 'NODE') return;
  const b = scene.byId.get(t.nodeId)?.box;
  if (b) return { x: b.x + b.width * t.position.x, y: b.y + b.height * t.position.y };
}
