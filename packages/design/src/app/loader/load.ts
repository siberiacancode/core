import type { Project } from '../../comments.ts';

import { localImage } from '../../engine/images.ts';
import { mapFontFaces } from '../../engine/resources.ts';
import { validateDesign } from '../../engine/validate.ts';

export interface ProjectEntry {
  fonts?: string;
  images?: string;
  key: string;
  name: string;
  path: string;
}

export type Source =
  | { kind: 'build'; url: string; entry: ProjectEntry }
  | { kind: 'document'; url: string }
  | { kind: 'local'; url: string };

export type Phase = 'drawing' | 'loading' | 'opening' | 'preparing';

async function read(url: string, signal: AbortSignal, optional = false) {
  const response = await fetch(url, { signal });
  if (
    optional &&
    (response.status === 404 ||
      (response.ok && response.headers.get('content-type')?.includes('text/html')))
  )
    return;
  if (!response.ok) throw new Error(`Could not load ${url} (${response.status})`);
  try {
    return await response.json();
  } catch {
    throw new Error(`Invalid JSON in ${url}`);
  }
}

export async function readManifest(url: string, signal: AbortSignal): Promise<ProjectEntry[]> {
  const list = await read(url, signal);
  if (
    !Array.isArray(list) ||
    !list.length ||
    list.some((item) => typeof item?.path !== 'string' || typeof item.key !== 'string')
  )
    throw new Error('Invalid or empty project list');
  return list;
}

export async function loadProjects(
  source: Source,
  signal: AbortSignal,
  progress: (phase: Phase) => void
): Promise<Project[]> {
  const { url } = source;
  const relative = (path: string) => new URL(path, url).href;
  const resource = (path: string) => {
    if (!/^(?:\.\/)?(?:[\w-]+\/)*[\w.-]+\.(?:png|jpe?g|woff2?|ttf|otf)$/i.test(path))
      throw new Error(`Invalid asset path ${path}`);
    return relative(path).replaceAll('(', '%28').replaceAll(')', '%29').replaceAll("'", '%27');
  };
  const resolveImages = (images: Record<string, string>) =>
    Object.fromEntries(
      Object.entries(images)
        .filter(([, path]) => localImage.test(path))
        .map(([ref, path]) => [ref, resource(path)])
    );
  progress('loading');
  if (source.kind === 'local') return read(url, signal);
  if (source.kind === 'build') {
    const { path, images, fonts, key } = source.entry;
    const [project, fills, fontCss] = await Promise.all([
      read(relative(path), signal),
      images && read(relative(images), signal),
      fonts && read(relative(fonts), signal)
    ]);
    if (!project?.file?.document || project.key !== key) throw new Error('Invalid project data');
    if (fills) project.file.images = resolveImages(fills);
    if (fontCss) project.fontCss = mapFontFaces(fontCss, resource);
    return [project];
  }
  const [document, variables, images, fonts] = await Promise.all([
    read(url, signal),
    read(relative('variables.json'), signal, true),
    read(relative('images.json'), signal, true),
    fetch(relative('fonts.css'), { signal }).then((response) => {
      if (response.status === 404 || response.headers.get('content-type')?.includes('text/html'))
        return '';
      if (!response.ok) throw new Error('Could not load fonts.css');
      return response.text();
    })
  ]);
  progress('preparing');
  const result = validateDesign(document, variables, images, { validateScenes: false });
  if (!result.valid)
    throw new Error(
      result.issues
        .filter((issue) => issue.severity === 'error')
        .map((issue) => `${issue.path}: ${issue.message}`)
        .join('\n')
    );
  if (result.file.images) result.file.images = resolveImages(result.file.images);
  return [
    {
      fontCss: fonts ? mapFontFaces(fonts, resource) : undefined,
      key: '.',
      file: result.file,
      meta: result.meta,
      issues: result.issues,
      threads: [],
      revision: '',
      documentPath: new URL(url).pathname
    }
  ];
}
