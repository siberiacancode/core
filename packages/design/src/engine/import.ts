import type { GetFileNodesResponse, GetFileResponse } from '@figma/rest-api-spec';

import type { FileData, Layer } from './scene.ts';

// Preserve native IDs when opening a node export instead of a whole document.
export function readDocument(data: FileData | GetFileNodesResponse | GetFileResponse): FileData;
export function readDocument(data: unknown): FileData;
export function readDocument(data: unknown): FileData {
  const input = data as {
    images?: Record<string, string>;
    name?: string;
    document?: Layer;
    styles?: FileData['styles'];
    nodes?: Record<string, { document: Layer; styles?: FileData['styles'] } | null>;
  };
  const name = input?.name ?? 'Untitled';
  const roots = input?.document
    ? [input.document]
    : Object.values(input?.nodes ?? {}).flatMap((n) => (n?.document ? [n.document] : []));
  if (!roots.length) throw new Error('Missing document or nodes');
  let document: Layer;
  if (roots.length === 1 && roots[0].type === 'DOCUMENT') document = roots[0];
  else {
    const pages = roots.filter((n) => n.type === 'CANVAS');
    const children = roots.filter((n) => n.type !== 'CANVAS');
    if (children.length)
      pages.push({ id: 'local:page', name: 'Selection', type: 'CANVAS', children });
    document = { id: 'local:document', name, type: 'DOCUMENT', children: pages };
  }
  if (!document.children?.some((p) => p.type === 'CANVAS')) throw new Error('Missing CANVAS pages');
  const ids = new Set<string>();
  function check(n: Layer) {
    if (
      typeof n.id !== 'string' ||
      !n.id ||
      typeof n.type !== 'string' ||
      typeof n.name !== 'string' ||
      ids.has(n.id)
    )
      throw new Error(`Invalid layer or duplicate id ${n.id}`);
    ids.add(n.id);
    const b = n.absoluteBoundingBox;
    if (b && (![b.x, b.y, b.width, b.height].every(Number.isFinite) || b.width < 0 || b.height < 0))
      throw new Error(`Invalid bounds ${n.id}`);
    n.children?.forEach(check);
  }
  check(document);
  const styles = { ...input.styles };
  for (const node of Object.values(input.nodes ?? {})) {
    for (const [id, style] of Object.entries(node?.styles ?? {})) styles[id] = style;
  }
  return { name, document, images: input.images, styles };
}
