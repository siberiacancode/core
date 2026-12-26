import { useLocalStorage } from '@siberiacancode/reactuse';
import { useEffect, useState } from 'react';
import snapshot from 'virtual:designs';

import type { Project, Thread } from '@/index';

const localServer = import.meta.env.DEV || import.meta.env.MODE === 'package';
const keyFor = (p: Project) => `core.design/${p.key}/${p.file.name}`;
function initial() {
  return snapshot.map((p) => {
    try {
      const saved = localStorage.getItem(keyFor(p));
      return saved ? { ...p, threads: JSON.parse(saved) } : p;
    } catch {
      return p;
    }
  });
}

export const useApp = () => {
  const [projects, setProjects] = useState<Project[]>(initial);
  const [key, setKey] = useState(() => new URLSearchParams(location.search).get('project') ?? '');
  const [error, setError] = useState('');
  const { value: dark = false, set: setDark } = useLocalStorage<boolean>('core.design.dark', false);
  const current = projects.find((p) => p.key === key) ?? projects[0];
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
    const p = { ...current, threads };
    if (localServer) {
      const res = await fetch('/__design', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: p.key, revision: p.revision, comments: threads })
      });
      if (!res.ok) throw new Error(await res.text());
      p.revision = (await res.json()).revision;
    } else localStorage.setItem(keyFor(p), JSON.stringify(threads));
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
    state: { projects, error, dark, current, left, right },
    functions: { setKey, setDark, save, setLeft, setRight }
  };
};
