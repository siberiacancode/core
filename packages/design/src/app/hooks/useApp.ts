import { useLocalStorage } from '@siberiacancode/reactuse';
import { useEffect, useState } from 'react';
import snapshot from 'virtual:designs';

import type { Project, Thread } from '@/index';

import { features, localServer } from '@/app/features';

interface ProjectEntry {
  key: string;
  name: string;
  path: string;
}

const readJson = async <T>(path: string, signal: AbortSignal): Promise<T> => {
  const response = await fetch(path, { signal });
  if (!response.ok) throw new Error(`Could not load ${path} (${response.status})`);
  return response.json();
};

export const useApp = () => {
  const [projects, setProjects] = useState<Project[]>(snapshot);
  const [manifest, setManifest] = useState<ProjectEntry[]>([]);
  const [key, setKey] = useState(() => new URLSearchParams(location.search).get('project') ?? '');
  const [error, setError] = useState('');
  const { value: dark = false, set: setDark } = useLocalStorage<boolean>('core.design.dark', false);
  const entry = manifest.find((p) => p.key === key) ?? manifest[0];
  const current = entry
    ? projects.find((p) => p.key === entry.key)
    : (projects.find((p) => p.key === key) ?? projects[0]);
  const options = manifest.length
    ? manifest
    : projects.map((p) => ({ key: p.key, name: p.file?.name ?? p.key }));
  useEffect(() => {
    if (import.meta.env.MODE !== 'static') return;
    const controller = new AbortController();
    const { signal } = controller;
    async function load() {
      try {
        if (entry) {
          const project = await readJson<Project>(entry.path, signal);
          if (!signal.aborted) {
            setError('');
            setProjects([project]);
          }
        } else {
          const list = await readJson<ProjectEntry[]>('./projects/core-design.json', signal);
          if (!signal.aborted) setManifest(list);
        }
      } catch (e) {
        if (!signal.aborted) setError(String(e));
      }
    }
    load();
    return () => controller.abort();
  }, [entry]);
  useEffect(() => {
    if (!localServer) return;
    let seq = 0;
    async function reload() {
      const ticket = ++seq;
      try {
        const res = await fetch('/__design');
        if (!res.ok) throw new Error(await res.text());
        const data = await res.json();
        if (ticket === seq) setProjects(data);
      } catch (e) {
        setError(String(e));
      }
    }
    reload();
    if (!features.liveReload) return;
    let hot = import.meta.hot;
    let disposed = false;
    if (import.meta.env.MODE === 'package') {
      const clientPath = '/@vite/client';
      import(/* @vite-ignore */ clientPath).then(({ createHotContext }) => {
        if (disposed) return;
        hot = createHotContext('/design');
        hot?.on('design-change', reload);
      });
    } else hot?.on('design-change', reload);
    return () => {
      disposed = true;
      hot?.off('design-change', reload);
    };
  }, []);
  async function save(threads: Thread[]) {
    if (!features.comments || !current || !localServer) return;
    const p = { ...current, threads };
    const res = await fetch('/__design', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key: p.key, revision: p.revision, comments: threads })
    });
    if (!res.ok) throw new Error(await res.text());
    p.revision = (await res.json()).revision;

    setProjects((all) => all.map((item) => (item.key === p.key ? p : item)));
  }
  const desktop = window.innerWidth > 900;
  const layout = desktop ? 'desktop' : 'mobile';
  const { value: left = false, set: setLeft } = useLocalStorage<boolean>(
    `core.design.${layout}.left`,
    false
  );
  const { value: right = desktop, set: setRight } = useLocalStorage<boolean>(
    `core.design.${layout}.right`,
    desktop
  );

  return {
    state: {
      options,
      selectedKey: entry?.key ?? current?.key,
      loading: import.meta.env.MODE === 'static' && !current && !error,
      error,
      dark,
      current,
      left,
      right
    },
    functions: { setKey, setDark, save, setLeft, setRight }
  };
};
