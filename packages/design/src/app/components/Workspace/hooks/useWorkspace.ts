import { useContextMenu, useCopy, useWindowEvent } from '@siberiacancode/reactuse';
import { useEffect, useMemo, useRef, useState } from 'react';

import type { Project, Target, Thread } from '@/index';

import { copyData } from '@/app/components/LayerMenu';
import { features } from '@/app/features';
import { isEditing } from '@/app/isEditing';
import { useViewerRoot } from '@/app/root';
import { createDesignProject } from '@/index';

import { last } from '../helpers';
import { usePageScene } from './usePageScene';

export interface UseWorkspaceParams {
  dark: boolean;
  header: React.ReactNode;
  left: boolean;
  p: Project;
  right: boolean;
  closeLeft: () => void;
  failed: (message: string) => void;
  rendered: () => void;
  save: (t: Thread[]) => Promise<void>;
  showLeft: () => void;
  showRight: () => void;
  switchInspector: () => void;
  switchTheme: () => void;
}
const draftCache = new Map<string, { draft?: Target; thread: string; text: string }>();

export const useWorkspace = ({
  failed,
  showLeft,
  p,
  save,
  left,
  right,
  closeLeft,
  switchInspector
}: UseWorkspaceParams) => {
  const root = useViewerRoot();
  const { copy: writeClipboard } = useCopy();
  const [menu, setMenu] = useState<{ x: number; y: number }>();
  const [controls, setControls] = useState<HTMLDivElement | null>(null);
  const project = useMemo(() => createDesignProject(p.file, p.meta), [p.file, p.meta]);
  const { pages } = project;
  const [initial] = useState(() => {
    const params = new URLSearchParams(location.search);
    if (params.get('project') !== p.key) return;
    const page = pages.find((pg) => pg.id === params.get('page'));
    if (page) return { page: page.id, id: params.get('node-id') ?? '' };
  });
  const { state, functions } = usePageScene({
    project,
    initialPage: initial?.page
  });
  useEffect(() => {
    if (typeof state.result === 'string') failed(state.result);
  }, [state.result, failed]);
  const [ids, setIds] = useState<string[]>(() => (initial?.id ? [initial.id] : []));
  const [focus, setFocus] = useState<{ id: string; zoom?: boolean }>(() => ({
    id: initial?.id ?? '',
    zoom: true
  }));
  const [tab, setTab] = useState('Design');
  const [filter, setFilter] = useState('');
  const [mark, setMark] = useState(true);
  const [message, setMessage] = useState('');
  const [draft, setDraft] = useState<Target>();
  const [thread, setThread] = useState('');
  const [busy, setBusy] = useState(false);
  const [initialText, setInitialText] = useState('');
  const textRef = useRef('');
  const draftKey = `core.design.draft/${p.key}/${state.pageId}`;
  const previousKeyRef = useRef('');
  useEffect(() => {
    if (previousKeyRef.current !== draftKey) {
      previousKeyRef.current = draftKey;
      const cached = draftCache.get(draftKey);
      setDraft(cached?.draft);
      setThread(cached?.thread ?? '');
      textRef.current = cached?.text ?? '';
      setInitialText(textRef.current);
      return;
    }
    draftCache.set(draftKey, { draft, thread, text: textRef.current });
  }, [draftKey, draft, thread]);
  function updateText(text: string) {
    textRef.current = text;
    draftCache.set(draftKey, { draft, thread, text });
  }
  function clearText() {
    textRef.current = '';
    setInitialText('');
  }
  function keepDraft() {
    if (!textRef.current.trim()) return false;
    root.querySelector<HTMLTextAreaElement>('.compose textarea')?.focus();
    setMessage('Send or close the current comment first');
    return true;
  }

  const [removed, setRemoved] = useState<Thread>();
  const [finding, setFinding] = useState(false);
  const [everywhere, setEverywhere] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  function startSearch() {
    showLeft();
    setFinding(true);
    requestAnimationFrame(() => {
      inputRef.current?.focus();
      inputRef.current?.select();
    });
  }
  useWindowEvent('keydown', (e) => {
    if (root !== document && e.target !== document.body && !e.composedPath().includes(root)) return;
    if ((e.ctrlKey || e.metaKey) && e.code === 'KeyF') {
      e.preventDefault();
      startSearch();
    }
  });
  const matches = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q || !left || !finding || typeof state.result === 'string') return [];
    return pages.flatMap((pg) => {
      if (pg.id !== state.pageId && !everywhere) return [];
      try {
        const data = functions.getScene(pg.id);
        return [...data.byId.values()]
          .filter(
            (n) =>
              n.source.name.toLowerCase().includes(q) ||
              n.source.characters?.toLowerCase().includes(q)
          )
          .map((n) => ({ n, pg }));
      } catch {
        return [];
      }
    });
  }, [filter, left, finding, everywhere, state.result, state.pageId, functions, pages]);
  function jump(index: number) {
    if (!matches.length) return;
    const { pg, n } = matches[(index + matches.length) % matches.length];
    functions.selectPage(pg.id);
    setIds([n.id]);
    setFocus({ id: n.id, zoom: true });
    setTab((t) => (t === 'Code' ? t : 'Design'));
    if (innerWidth <= 900) closeLeft();
  }
  const cursor = matches.findIndex((m) => m.n.id === ids.at(-1));
  useEffect(() => {
    root.querySelector('.match.chosen')?.scrollIntoView({ block: 'nearest' });
  }, [cursor, root]);
  const threads = p.threads
    .filter((t) => t.status !== 'resolved')
    .sort((a, b) => last(b).createdAt.localeCompare(last(a).createdAt));
  useEffect(() => {
    if (!removed) return;
    const timer = setTimeout(setRemoved, 7000, undefined);
    return () => clearTimeout(timer);
  }, [removed]);
  function approve(t: Thread) {
    if (busy) return;
    persist(
      p.threads.filter((item) => item.id !== t.id),
      t.id,
      true,
      t
    );
  }

  useEffect(() => {
    if (message) {
      const t = setTimeout(setMessage, 3400, '');
      return () => clearTimeout(t);
    }
  }, [message]);
  const selection = ids.flatMap((id) =>
    typeof state.result === 'string' ? [] : (state.result.byId.get(id) ?? [])
  );
  const selected = selection.at(-1);
  const nodeId = selected?.id;
  const href = useMemo(() => {
    const url = new URL(location.href);
    url.searchParams.set('project', p.key);
    url.searchParams.set('page', state.pageId);
    if (nodeId) url.searchParams.set('node-id', nodeId);
    else url.searchParams.delete('node-id');
    return url.href;
  }, [p.key, state.pageId, nodeId]);
  useEffect(() => {
    if (href !== location.href) history.replaceState(history.state, '', href);
  }, [href]);
  const layerList = useContextMenu<HTMLDivElement>((pos, e) => {
    const id = (e.target as Element).closest<HTMLElement>('[data-layer-id]')?.dataset.layerId;
    if (id && typeof state.result !== 'string' && state.result.byId.has(id)) openMenu(pos, id);
  });
  function openMenu(pos: { x: number; y: number }, id: string) {
    if (!ids.includes(id)) pick(id, true);
    setMenu(pos);
  }
  useWindowEvent('keydown', (e) => {
    if (root !== document && e.target !== document.body && !e.composedPath().includes(root)) return;
    if (
      e.code !== 'KeyC' ||
      !(e.ctrlKey || e.metaKey) ||
      e.shiftKey ||
      typeof state.result === 'string' ||
      !selection.length
    )
      return;
    if (isEditing(e.composedPath()[0]) || window.getSelection()?.toString()) return;
    e.preventDefault();
    setMenu(undefined);
    copy(copyData(selection, e.altKey ? 'css' : 'json'));
  });
  if (typeof state.result === 'string') return state.result;

  const componentId = selected?.source.componentId;
  const componentPage = componentId && project.componentPages.get(componentId);
  const goToComponent =
    componentId && componentPage
      ? () => {
          functions.selectPage(componentPage);
          pick(componentId);
          setFocus({ id: componentId, zoom: true });
          if (innerWidth <= 900) closeLeft();
        }
      : undefined;
  const active = p.threads.find((t) => t.id === thread);
  function pick(id: string, pan = false, add = false) {
    if (!pan) {
      setFilter('');
      setFinding(false);
    }
    setIds((prev) =>
      !id ? [] : !add ? [id] : prev.includes(id) ? prev.filter((v) => v !== id) : [...prev, id]
    );
    setTab((t) => (t === 'Code' ? t : 'Design'));
    if (pan) setFocus({ id });
  }
  function comment(t: Target) {
    if (!features.comments) return;
    if (keepDraft()) return;
    if (innerWidth <= 900 && right) switchInspector();
    if (innerWidth <= 900) closeLeft();
    setThread('');
    setDraft(t);
    clearText();
    setMark(true);
  }
  function open(t: Thread) {
    if (keepDraft()) return;
    setMark(true);
    if (innerWidth <= 900 && right) switchInspector();
    if (innerWidth <= 900) closeLeft();
    setDraft(undefined);
    setThread(t.id);
    clearText();
    const a = t.target;
    if (a.type !== 'DOCUMENT') {
      if (a.pageId !== state.pageId)
        previousKeyRef.current = `core.design.draft/${p.key}/${a.pageId}`;
      functions.selectPage(a.pageId);
    }
    if (a.type === 'NODE') {
      setIds([a.nodeId]);
      setFocus({ id: `@${t.id}` });
    } else if (a.type === 'POINT') setFocus({ id: `@${t.id}` });
  }
  const nodeTarget: Target = selected
    ? { type: 'NODE', pageId: state.pageId, nodeId: selected.id, position: { x: 0.5, y: 0.5 } }
    : { type: 'PAGE', pageId: state.pageId };
  async function persist(threads: Thread[], _id: string, reset = false, removedThread?: Thread) {
    if (busy) return;
    setBusy(true);
    try {
      await save(threads);
      if (reset) {
        clearText();
        setDraft(undefined);
      }
      if (reset) setThread('');
      if (removedThread) {
        setRemoved(removedThread);
        setMessage('');
      } else {
        setRemoved(undefined);
        setMessage('Saved');
      }
    } catch (e) {
      setMessage(String(e));
    } finally {
      setBusy(false);
    }
  }
  function dismiss() {
    if (!busy) {
      setThread('');
      setDraft(undefined);
      clearText();
    }
  }
  function submit() {
    const text = textRef.current;
    if (!text.trim()) return;
    const msg = { message: text.trim(), author: 'You', createdAt: new Date().toISOString() };
    if (draft) {
      const t: Thread = {
        id: crypto.randomUUID(),
        target: draft,
        status: 'open',
        replies: [],
        ...msg
      };
      persist([...p.threads, t], t.id, true);
    } else if (active)
      persist(
        p.threads.map((t) => (t.id === active.id ? { ...t, replies: [...t.replies, msg] } : t)),
        active.id,
        true
      );
  }
  function download() {
    const url = URL.createObjectURL(
      new Blob([JSON.stringify({ version: 1, comments: p.threads }, null, 2)], {
        type: 'application/json'
      })
    );
    const a = document.createElement('a');
    a.href = url;
    a.download = 'comments.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
  async function copy(value: string) {
    try {
      await writeClipboard(value);
      setMessage('Copied');
    } catch {
      // eslint-disable-next-line no-alert -- Allow manual copying when clipboard access is denied.
      window.prompt('Copy', value);
    }
  }

  return {
    refs: { inputRef },
    state: {
      menu,
      layerList,
      controls,
      pages,

      pending: state.pending,
      pageId: state.pageId,

      ids,
      focus,
      tab,
      filter,
      mark,
      message,
      draft,
      thread,
      busy,
      initialText,
      removed,
      finding,
      everywhere,
      matches,
      cursor,
      threads,
      scene: state.result,
      selection,
      selected,
      active,
      nodeTarget
    },
    functions: {
      setMenu,
      openMenu,
      goToComponent,
      copyLink: () => copy(href),
      setControls,
      selectPage: functions.selectPage,
      setIds,
      zoomToSelection: () => {
        if (selected) setFocus({ id: selected.id, zoom: true });
      },
      setTab,
      setFilter,
      setMark,
      setMessage,
      setDraft,
      setThread,
      updateText,
      undoRemoval: () => {
        if (!removed) return;
        if (p.threads.some((thread) => thread.id === removed.id)) setRemoved(undefined);
        else persist([...p.threads, removed], removed.id);
      },
      setFinding,
      setEverywhere,
      startSearch,
      jump,
      approve,
      pick,
      toggleVisibility: (id: string) => functions.toggleVisibility(state.pageId, id),
      comment,
      open,
      dismiss,
      submit,
      download,
      copy
    }
  };
};

export type WorkspaceData = Exclude<ReturnType<typeof useWorkspace>, string>;
