import type { Project } from '../../comments';
import type { Phase, Source } from './load';

import { loadProjects } from './load';
import ProjectWorker from './worker?worker&inline';

interface Callbacks {
  failed: (error: string) => void;
  loaded: (projects: Project[]) => void;
  progress: (phase: Phase) => void;
}

export function startLoading(source: Source, { progress, loaded, failed }: Callbacks) {
  const controller = new AbortController();
  const { signal } = controller;
  let worker: Worker | undefined;
  function fallback() {
    worker?.terminate();
    loadProjects(source, signal, progress)
      .then((projects) => {
        if (!signal.aborted) loaded(projects);
      })
      .catch((error) => {
        if (!signal.aborted) failed(String(error));
      });
  }
  try {
    worker = new ProjectWorker();
    worker.onerror = (event) => {
      event.preventDefault();
      fallback();
    };
    worker.onmessage = ({ data }) => {
      if (data.phase) return progress(data.phase);
      worker?.terminate();
      if (data.error) failed(data.error);
      else loaded(data.projects);
    };
    worker.postMessage(source);
  } catch {
    fallback();
  }
  return () => {
    controller.abort();
    worker?.terminate();
  };
}
