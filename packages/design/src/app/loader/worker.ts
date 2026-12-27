import type { Source } from './load.ts';

import { loadProjects } from './load.ts';

globalThis.onmessage = async ({ data }: MessageEvent<Source>) => {
  try {
    const projects = await loadProjects(data, new AbortController().signal, (phase) =>
      globalThis.postMessage({ phase })
    );
    globalThis.postMessage({ projects });
  } catch (error) {
    globalThis.postMessage({ error: String(error) });
  }
};
