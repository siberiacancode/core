import { useLocalStorage } from '@siberiacancode/reactuse';
import { useCallback, useEffect, useRef, useState } from 'react';
import snapshot from 'virtual:designs';

import type { Phase, ProjectEntry } from '@/app/loader/load';
import type { Project, Thread } from '@/index';
import type { DesignProps } from '@/react';

import { features, localServer } from '@/app/features';
import { readManifest } from '@/app/loader/load';
import { startLoading } from '@/app/loader/start';

export const useApp = ({ src, onError, onReady }: Partial<DesignProps>) => {
  const [projects, setProjects] = useState<Project[]>(snapshot);
  const [manifest, setManifest] = useState<ProjectEntry[]>([]);
  const [key, setKey] = useState(() => new URLSearchParams(location.search).get('project') ?? '');
  const [error, setError] = useState('');
  const [phase, setPhase] = useState<Phase>(
    src || localServer || import.meta.env.MODE === 'static' ? 'opening' : 'drawing'
  );
  const [ready, setReady] = useState<Project['file']>();
  const callbacksRef = useRef({ onReady, onError });
  useEffect(() => {
    callbacksRef.current = { onReady, onError };
  }, [onReady, onError]);
  const { value: dark = false, set: setDark } = useLocalStorage<boolean>('core.design.dark', false);
  const manifestUrl = src?.split(/[?#]/)[0].endsWith('core-design.json')
    ? src
    : import.meta.env.MODE === 'static'
      ? './projects/core-design.json'
      : undefined;
  const entry = manifest.find((p) => p.key === key) ?? manifest[0];
  const current = entry
    ? projects.find((p) => p.key === entry.key)
    : (projects.find((p) => p.key === key) ?? projects[0]);
  const options = manifest.length
    ? manifest
    : projects.map((p) => ({ key: p.key, name: p.file?.name ?? p.key }));
  const failure = error || current?.error;
  useEffect(() => {
    if (failure) callbacksRef.current.onError?.(new Error(failure));
  }, [failure]);
  const file = current?.file;
  const rendered = useCallback(() => {
    if (!file || file === ready) return;
    setReady(file);
    callbacksRef.current.onReady?.();
  }, [file, ready]);
  useEffect(() => {
    if (!manifestUrl) return;
    const controller = new AbortController();
    readManifest(manifestUrl, controller.signal)
      .then((list) => {
        if (!controller.signal.aborted) setManifest(list);
      })
      .catch((e) => {
        if (!controller.signal.aborted) setError(String(e));
      });
    return () => controller.abort();
  }, [manifestUrl]);
  useEffect(() => {
    if (manifestUrl && !entry) return;
    const source =
      entry && manifestUrl
        ? {
            kind: 'build' as const,
            url: new URL('../', new URL(manifestUrl, document.baseURI)).href,
            entry
          }
        : src
          ? {
              kind: 'document' as const,
              url: new URL(
                src.split(/[?#]/)[0].endsWith('.json')
                  ? src
                  : `${src.replace(/\/$/, '')}/document.json`,
                document.baseURI
              ).href
            }
          : localServer
            ? { kind: 'local' as const, url: new URL('/__design', location.href).href }
            : undefined;
    if (!source) return;
    let cancel: (() => void) | undefined;
    function reload() {
      if (!source) return;
      cancel?.();
      cancel = startLoading(source, {
        progress: setPhase,
        loaded(data) {
          setError('');
          setPhase('drawing');
          setProjects(data);
        },
        failed: setError
      });
    }
    reload();
    let hot = import.meta.hot;
    let disposed = false;
    if (features.liveReload && source.kind === 'local') {
      if (import.meta.env.MODE === 'package') {
        const clientPath = '/@vite/client';
        import(/* @vite-ignore */ clientPath).then(({ createHotContext }) => {
          if (disposed) return;
          hot = createHotContext('/design');
          hot?.on('design-change', reload);
        });
      } else hot?.on('design-change', reload);
    }
    return () => {
      disposed = true;
      cancel?.();
      hot?.off('design-change', reload);
    };
  }, [entry, manifestUrl, src]);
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
      phase,
      loading: !failure && (file ? file !== ready : phase !== 'drawing' || !!entry),
      error,
      dark,
      current,
      left,
      right
    },
    functions: {
      rendered,
      setError,
      setKey: (key: string) => {
        setKey(key);
        setError('');
        setPhase('opening');
      },
      setDark,
      save,
      setLeft,
      setRight
    }
  };
};
