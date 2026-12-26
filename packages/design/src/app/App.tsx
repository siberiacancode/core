import { Button } from '@base-ui/react/button';
import { Tabs } from '@base-ui/react/tabs';
import { Tooltip } from '@base-ui/react/tooltip';
import { useContextMenu, useCopy, useWindowEvent } from '@siberiacancode/reactuse';
import {
  ArrowUp,
  Box,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Circle,
  CircleCheck,
  Copy,
  Diamond,
  Download,
  EyeOff,
  Frame,
  Layers,
  MessageSquare,
  PanelLeft,
  PanelRight,
  PenTool,
  Plus,
  Scan,
  Search,
  SlidersHorizontal,
  Square,
  Type,
  X
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import snapshot from 'virtual:designs';

import { Icon } from '@/components/ui/icon';

import type { Modes, Project, SceneNode, Target, Thread } from '../index.ts';

import { createDesignProject, hex, resolveVariable } from '../index.ts';
import { CodePanel } from './code.tsx';
import { ExportPanel } from './export.tsx';
import { copyData, LayerMenu } from './layer-menu.tsx';
import { Stage } from './stage.tsx';
import { Report } from './validation.tsx';

import '@fontsource-variable/geist/index.css';
import '@fontsource-variable/geist-mono/index.css';
import './styles/globals.css';

const dev = import.meta.env.DEV;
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
export const App = () => {
  const [projects, setProjects] = useState<Project[]>(initial);
  const [key, setKey] = useState('');
  const [error, setError] = useState('');
  const [dark, setDark] = useState(false);
  const current = projects.find((p) => p.key === key) ?? projects[0];
  useEffect(() => {
    if (!dev) return;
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
    import.meta.hot?.on('design-change', reload);
    return () => {
      import.meta.hot?.off('design-change', reload);
    };
  }, []);
  async function save(threads: Thread[]) {
    const p = { ...current, threads };
    if (dev) {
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
  const [left, setLeft] = useState(false);
  const [right, setRight] = useState(window.innerWidth > 900);
  const header = (
    <header className='float'>
      <svg
        aria-label='Core Design'
        className='mark'
        fill='currentColor'
        role='img'
        viewBox='0 0 24 24'
      >
        <path d='M1 12C1 5 5 1 12 1C12 8 8 12 1 12ZM12 23C12 16 16 12 23 12C23 19 19 23 12 23ZM1 13C8 13 11 16 11 23C4.5 23 1 19.5 1 13ZM13 1C19.5 1 23 4.5 23 11C16 11 13 8 13 1Z' />
      </svg>
      <label className='project'>
        <select
          aria-label='Project'
          value={current?.key ?? ''}
          onChange={(e) => setKey(e.target.value)}
        >
          {projects.map((p) => (
            <option key={p.key} value={p.key}>
              {p.file?.name ?? p.key}
            </option>
          ))}
        </select>
        <ChevronDown />
      </label>
      <Icon
        title='Layers'
        onClick={() => {
          if (innerWidth <= 900) setRight(false);
          setLeft(!left);
        }}
      >
        <PanelLeft />
      </Icon>
    </header>
  );
  return (
    <Tooltip.Provider delay={300}>
      <div className={`app ${dark ? 'dark' : ''}`}>
        {error || current?.error || !current ? (
          <>
            {header}
            {current?.error && current.issues?.length ? (
              <div className='invalid-report'>
                <h3>Invalid Figma JSON</h3>
                <Report issues={current.issues} />
              </div>
            ) : (
              <Empty
                hint={
                  error ||
                  current?.error ||
                  'Add a document.json file inside a project folder in designs.'
                }
                title={error || current?.error ? 'Could not open project' : 'No projects yet'}
              />
            )}
          </>
        ) : (
          <Workspace
            key={current.key}
            showLeft={() => {
              if (innerWidth <= 900) setRight(false);
              setLeft(true);
            }}
            showRight={() => {
              if (innerWidth <= 900) setLeft(false);
              setRight(true);
            }}
            switchInspector={() => {
              if (innerWidth <= 900) setLeft(false);
              setRight(!right);
            }}
            closeLeft={() => setLeft(false)}
            dark={dark}
            header={header}
            left={left}
            p={current}
            right={right}
            save={save}
            switchTheme={() => setDark(!dark)}
          />
        )}
      </div>
    </Tooltip.Provider>
  );
};
const draftCache = new Map<string, { draft?: Target; thread: string; text: string }>();
const Workspace = ({
  header,
  showLeft,
  showRight,
  p,
  save,
  left,
  right,
  closeLeft,
  dark,
  switchTheme,
  switchInspector
}: {
  header: React.ReactNode;
  showLeft: () => void;
  showRight: () => void;
  dark: boolean;
  switchTheme: () => void;
  switchInspector: () => void;
  closeLeft: () => void;
  p: Project;
  save: (t: Thread[]) => Promise<void>;
  left: boolean;
  right: boolean;
}) => {
  const { copy: writeClipboard } = useCopy();
  const [menu, setMenu] = useState<{ x: number; y: number }>();
  const layerList = useContextMenu<HTMLDivElement>((pos, e) => {
    const id = (e.target as Element).closest<HTMLElement>('[data-layer-id]')?.dataset.layerId;
    if (id && typeof result !== 'string' && result.byId.has(id)) openMenu(pos, id);
  });
  function openMenu(pos: { x: number; y: number }, id: string) {
    if (!ids.includes(id)) pick(id, true);
    setMenu(pos);
  }
  useWindowEvent('keydown', (e) => {
    if (
      e.code !== 'KeyC' ||
      !(e.ctrlKey || e.metaKey) ||
      e.shiftKey ||
      typeof result === 'string' ||
      !selection.length
    )
      return;
    if (
      (e.target as Element).closest('textarea,input,select,[contenteditable=true]') ||
      window.getSelection()?.toString()
    )
      return;
    e.preventDefault();
    setMenu(undefined);
    copy(copyData(selection, e.altKey ? 'css' : 'json'));
  });
  const [controls, setControls] = useState<HTMLDivElement | null>(null);
  const project = useMemo(() => createDesignProject(p.file, p.meta), [p.file, p.meta]);
  const { pages } = project;
  const [page, setPage] = useState(pages[0].id);
  const [modes, setModes] = useState<Modes>({});
  const pageId = pages.find((n) => n.id === page)?.id ?? pages[0].id;
  const [fontRevision, setFontRevision] = useState(0);
  useEffect(() => {
    const update = () => setFontRevision((v) => v + 1);
    document.fonts.addEventListener('loadingdone', update);
    document.fonts.ready.then(update);
    return () => document.fonts.removeEventListener('loadingdone', update);
  }, []);
  const result = useMemo(() => {
    try {
      return project.pageScene(pageId, modes);
    } catch (e) {
      return String(e);
    }
    // eslint-disable-next-line react/exhaustive-deps -- Recompute HUG metrics when local fonts load.
  }, [project, pageId, modes, fontRevision]);
  const [ids, setIds] = useState<string[]>([]);
  const [focus, setFocus] = useState<{ id: string; zoom?: boolean }>({ id: '' });
  const [tab, setTab] = useState('Design');
  const [filter, setFilter] = useState('');
  const [mark, setMark] = useState(true);
  const [message, setMessage] = useState('');
  const [draft, setDraft] = useState<Target>();
  const [thread, setThread] = useState('');
  const [busy, setBusy] = useState(false);
  const [text, setText] = useState('');
  const draftKey = `core.design.draft/${p.key}/${pageId}`;
  const previousKeyRef = useRef('');
  useEffect(() => {
    if (previousKeyRef.current !== draftKey) {
      previousKeyRef.current = draftKey;
      const cached = draftCache.get(draftKey);
      setDraft(cached?.draft);
      setThread(cached?.thread ?? '');
      setText(cached?.text ?? '');
      return;
    }
    draftCache.set(draftKey, { draft, thread, text });
  }, [draftKey, text, draft, thread]);
  function keepDraft() {
    if (!text.trim()) return false;
    document.querySelector<HTMLTextAreaElement>('.compose textarea')?.focus();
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
    if ((e.ctrlKey || e.metaKey) && e.code === 'KeyF') {
      e.preventDefault();
      startSearch();
    }
  });
  const matches = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q || !left || !finding || typeof result === 'string') return [];
    return pages.flatMap((pg) => {
      if (pg.id !== pageId && !everywhere) return [];
      try {
        const data = pg.id === pageId ? result : project.pageScene(pg.id, modes);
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
  }, [filter, left, finding, everywhere, result, pageId, project, pages, modes]);
  function jump(index: number) {
    if (!matches.length) return;
    const { pg, n } = matches[(index + matches.length) % matches.length];
    setPage(pg.id);
    setIds([n.id]);
    setFocus({ id: n.id, zoom: true });
    setTab((t) => (t === 'Code' ? t : 'Design'));
    if (innerWidth <= 900) closeLeft();
  }
  const cursor = matches.findIndex((m) => m.n.id === ids.at(-1));
  useEffect(() => {
    document.querySelector('.match.chosen')?.scrollIntoView({ block: 'nearest' });
  }, [cursor]);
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
  if (typeof result === 'string')
    return (
      <>
        {header}
        <Empty hint={result} title='Unable to display page' />
      </>
    );
  const scene = result;
  const selection = ids.flatMap((id) => scene.byId.get(id) ?? []);
  const selected = selection.at(-1);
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
    if (keepDraft()) return;
    if (innerWidth <= 900 && right) switchInspector();
    if (innerWidth <= 900) closeLeft();
    setThread('');
    setDraft(t);
    setText('');
    setMark(true);
  }
  function open(t: Thread) {
    if (keepDraft()) return;
    setMark(true);
    if (innerWidth <= 900 && right) switchInspector();
    if (innerWidth <= 900) closeLeft();
    setDraft(undefined);
    setThread(t.id);
    setText('');
    const a = t.target;
    if (a.type !== 'DOCUMENT') {
      if (a.pageId !== pageId) previousKeyRef.current = `core.design.draft/${p.key}/${a.pageId}`;
      setPage(a.pageId);
    }
    if (a.type === 'NODE') {
      setIds([a.nodeId]);
      setFocus({ id: `@${t.id}` });
    } else if (a.type === 'POINT') setFocus({ id: `@${t.id}` });
  }
  const nodeTarget: Target = selected
    ? { type: 'NODE', pageId, nodeId: selected.id, position: { x: 0.5, y: 0.5 } }
    : { type: 'PAGE', pageId };
  async function persist(threads: Thread[], _id: string, reset = false, removedThread?: Thread) {
    if (busy) return;
    setBusy(true);
    try {
      await save(threads);
      if (reset) {
        setText('');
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
      setText('');
    }
  }
  function submit() {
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
  return (
    <div className='workspace'>
      {menu && selected && (
        <LayerMenu
          nodes={
            selection.length === 1
              ? selection
              : [...scene.byId.values()].filter((n) => ids.includes(n.id))
          }
          viewCode={() => {
            setTab('Code');
            showRight();
          }}
          close={() => setMenu(undefined)}
          comment={() => comment(nodeTarget)}
          copy={copy}
          notify={setMessage}
          parent={(id) => pick(id, true)}
          position={menu}
          zoom={() => setFocus({ id: selected.id, zoom: true })}
        />
      )}
      {!left && header}
      {left && (
        <aside className='left'>
          {header}
          {finding ? (
            <div className='find'>
              <div className='find-input'>
                <Search />
                <input
                  ref={inputRef}
                  aria-label='Search layers'
                  placeholder='Find layers or text'
                  value={filter}
                  onChange={(e) => setFilter(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') {
                      setFinding(false);
                      setFilter('');
                    }
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      jump(cursor < 0 ? (e.shiftKey ? -1 : 0) : cursor + (e.shiftKey ? -1 : 1));
                    }
                  }}
                />
                <Icon
                  title='Close search'
                  onClick={() => {
                    setFinding(false);
                    setFilter('');
                  }}
                >
                  <X />
                </Icon>
              </div>
              <div className='find-options'>
                <b>{matches.length} results</b>
                <select
                  aria-label='Search scope'
                  value={everywhere ? 'all' : 'page'}
                  onChange={(e) => setEverywhere(e.target.value === 'all')}
                >
                  <option value='page'>This page</option>
                  <option value='all'>All pages</option>
                </select>
                <Icon title='Previous result' onClick={() => jump(cursor < 0 ? -1 : cursor - 1)}>
                  <ChevronUp />
                </Icon>
                <Icon title='Next result' onClick={() => jump(cursor + 1)}>
                  <ChevronDown />
                </Icon>
              </div>
              <div className='tree'>
                {matches.map(({ n, pg }, i) => (
                  <Button
                    key={n.id}
                    className={`match ${cursor === i ? 'chosen' : ''}`}
                    onClick={() => jump(i)}
                  >
                    {layerIcon(n)}
                    <span>
                      {n.source.name}
                      <small>
                        {pg.name}
                        {n.parent ? ` / ${n.parent.source.name}` : ''}
                      </small>
                    </span>
                  </Button>
                ))}
                {!matches.length && (
                  <Empty
                    hint={
                      filter
                        ? 'Try a different name or switch to all pages.'
                        : 'Search layer names and text. Enter jumps to a match.'
                    }
                    icon={<Search />}
                    title={filter ? 'No results' : 'Find on canvas'}
                  />
                )}
              </div>
            </div>
          ) : (
            <>
              <section>
                <h3>
                  Pages <span>{pages.length}</span>
                </h3>
                {pages.map((pg) => (
                  <Button
                    key={pg.id}
                    className={`row ${pageId === pg.id ? 'current' : ''}`}
                    onClick={() => {
                      setPage(pg.id);
                      pick('');
                      setFilter('');
                      setThread('');
                      setDraft(undefined);
                      if (innerWidth <= 900) closeLeft();
                    }}
                  >
                    {pg.id === pageId ? <Check /> : <span className='indent' />}
                    {pg.name}
                  </Button>
                ))}
              </section>
              <div className='layerhead'>
                <h3>
                  Layers{' '}
                  <Icon title='Find (Ctrl F)' onClick={startSearch}>
                    <Search />
                  </Icon>
                </h3>
              </div>
              <div ref={layerList.ref} className='tree'>
                {scene.roots.map((n) => (
                  <Tree
                    key={pageId + n.id}
                    flat={false}
                    ids={ids}
                    level={0}
                    n={n}
                    pick={pick}
                    selected={selected}
                  />
                ))}
                {!scene.roots.length && (
                  <Empty hint='Add a frame to this page to get started.' title='No layers' />
                )}
              </div>
            </>
          )}
        </aside>
      )}
      <Stage
        key={pageId}
        {...{
          scene,
          openMenu,
          selection,
          selected,
          selectArea: (values: string[]) => {
            setIds(values);
            setTab((t) => (t === 'Code' ? t : 'Design'));
            setFilter('');
          },
          popupTarget: draft ?? active?.target,
          dismiss,
          pick,
          focus,
          comment,
          open,
          pageId,
          mark,
          dark,
          switchTheme,
          controls
        }}
        editor={
          draft || active ? (
            <section aria-label='Comment' className='compose' role='dialog'>
              <h3>
                <span>{draft ? 'New comment' : 'Comment'}</span>
                {active && (
                  <Icon title='Approve and remove' onClick={() => approve(active)}>
                    <CircleCheck />
                  </Icon>
                )}
                <Icon title='Close comment' onClick={dismiss}>
                  <X />
                </Icon>
              </h3>
              {active && (
                <div className='conversation'>
                  {[active, ...active.replies].map((r) => (
                    <div key={r.createdAt + r.author}>
                      <Byline item={r} />
                      <p>{r.message}</p>
                    </div>
                  ))}
                </div>
              )}
              <div className='entry'>
                <textarea
                  autoFocus
                  key={active?.id ?? 'new'}
                  disabled={busy}
                  maxLength={5000}
                  placeholder={draft ? 'Write a comment…' : 'Reply…'}
                  rows={2}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') {
                      e.preventDefault();
                      dismiss();
                    }
                    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                      e.preventDefault();
                      submit();
                    }
                  }}
                />
                <Button
                  aria-label={draft ? 'Post comment' : 'Reply'}
                  className='icon active'
                  disabled={busy || !text.trim()}
                  onClick={submit}
                >
                  <ArrowUp />
                </Button>
              </div>
            </section>
          ) : null
        }
        active={thread}
        threads={p.threads}
      />
      <aside className={right ? 'right' : 'right compact'}>
        <div className='inspector-head'>
          <div ref={setControls} className='controls' />
          <Icon title='Inspector' onClick={switchInspector}>
            <PanelRight />
          </Icon>
        </div>
        {right && (
          <div className='inspector-body'>
            <Tabs.Root
              className='inspector-tabs'
              value={tab}
              onValueChange={(v) => setTab(String(v))}
            >
              <Tabs.List className='tabs'>
                {['Design', 'Variables', 'Comments', 'Code'].map((label) => (
                  <Tabs.Tab key={label} value={label}>
                    {label}
                    {label === 'Comments' && p.threads.some((t) => t.status !== 'resolved') && (
                      <sup />
                    )}
                  </Tabs.Tab>
                ))}
              </Tabs.List>
              <Tabs.Panel value='Code'>
                {tab === 'Code' && (
                  <CodePanel
                    copy={copy}
                    node={selection.length === 1 ? selected : undefined}
                    path={p.documentPath ?? `designs/${p.key}/document.json`}
                  />
                )}
              </Tabs.Panel>
              <Tabs.Panel value='Design'>
                {selection.length > 1 ? (
                  <section>
                    <h3>{selection.length} layers selected</h3>
                    {selection.map((n) => (
                      <Button key={n.id} className='row name' onClick={() => pick(n.id, true)}>
                        {layerIcon(n)}
                        <span>{n.source.name}</span>
                      </Button>
                    ))}
                  </section>
                ) : selected ? (
                  <Inspector comment={() => comment(nodeTarget)} copy={copy} n={selected} p={p} />
                ) : (
                  <section>
                    <h3>Canvas</h3>
                    <p>{pages.find((pg) => pg.id === pageId)?.name}</p>
                    <p>{scene.roots.length} top-level layers</p>
                    <Button className='outline' onClick={() => comment(nodeTarget)}>
                      <MessageSquare />
                      Comment on page
                    </Button>
                  </section>
                )}
                {!!selection.length && (
                  <ExportPanel
                    nodes={
                      selection.length === 1
                        ? selection
                        : [...scene.byId.values()].filter((n) => ids.includes(n.id))
                    }
                  />
                )}
                {scene.warnings.map((w) => (
                  <p key={w}>{w}</p>
                ))}
              </Tabs.Panel>
              <Tabs.Panel value='Variables'>
                {Object.values(p.meta.variableCollections).map((c) => (
                  <section key={c.id}>
                    <h3>
                      {c.name}
                      <select
                        aria-label={c.name}
                        value={modes[c.id] ?? c.defaultModeId}
                        onChange={(e) => setModes({ ...modes, [c.id]: e.target.value })}
                      >
                        {c.modes.map((m) => (
                          <option key={m.modeId} value={m.modeId}>
                            {m.name}
                          </option>
                        ))}
                      </select>
                    </h3>
                    {!Object.values(p.meta.variables).some(
                      (v) => v.variableCollectionId === c.id
                    ) && (
                      <Empty
                        hint='Add variables to this collection to see their values.'
                        title='Empty collection'
                      />
                    )}
                    {Object.values(p.meta.variables)
                      .filter((v) => v.variableCollectionId === c.id)
                      .map((v) => {
                        try {
                          const val = resolveVariable(p.meta, v.id, modes);
                          const str = typeof val === 'object' ? hex(val) : String(val);
                          return (
                            <Button key={v.id} className='prop' onClick={() => copy(str)}>
                              <span>{v.name}</span>
                              <code>
                                {typeof val === 'object' && <em style={{ background: str }} />}
                                {str}
                              </code>
                            </Button>
                          );
                        } catch (e) {
                          return <p key={v.id}>{String(e)}</p>;
                        }
                      })}
                  </section>
                ))}
                {!Object.keys(p.meta.variableCollections).length && (
                  <Empty
                    hint='Add a collection to variables.json to switch modes and inspect values.'
                    icon={<SlidersHorizontal />}
                    title='No variables yet'
                  />
                )}
              </Tabs.Panel>
              <Tabs.Panel value='Comments'>
                <section>
                  <h3>
                    Comments{' '}
                    <Icon title='Export comments.json' onClick={download}>
                      <Download />
                    </Icon>
                  </h3>
                  <div className='choices'>
                    {(['DOCUMENT', 'PAGE', 'NODE'] as const).map((type) => (
                      <Button
                        key={type}
                        disabled={type === 'NODE' && !selected}
                        onClick={() =>
                          comment(
                            type === 'DOCUMENT'
                              ? { type }
                              : type === 'PAGE'
                                ? { type, pageId }
                                : nodeTarget
                          )
                        }
                      >
                        <Plus />
                        {type === 'DOCUMENT' ? 'File' : type === 'PAGE' ? 'Page' : 'Layer'}
                      </Button>
                    ))}
                  </div>
                  <Button className='pin-toggle' onClick={() => setMark(!mark)}>
                    {mark ? 'Hide pins' : 'Show pins'}
                  </Button>
                </section>
                {!threads.length && (
                  <Empty
                    hint='Press C and click anywhere on the canvas to start a thread.'
                    icon={<MessageSquare />}
                    title='No comments yet'
                  />
                )}
                {threads.map((t) => {
                  const a = t.target;
                  const pg =
                    a.type === 'DOCUMENT' ? undefined : pages.find((pg) => pg.id === a.pageId);
                  return (
                    <section key={t.id} className={`thread ${thread === t.id ? 'chosen' : ''}`}>
                      <Button className='threadBody' onClick={() => open(t)}>
                        <Byline item={t} />
                        <p>{t.message}</p>
                        <small>
                          {a.type === 'DOCUMENT' ? 'File' : (pg?.name ?? 'Missing page')}
                          {a.type === 'NODE' && pg?.id === pageId
                            ? ` / ${scene.byId.get(a.nodeId)?.source.name ?? 'Missing layer'}`
                            : ''}
                        </small>
                        {!!t.replies.length && (
                          <div className='last'>
                            <Byline item={last(t)} />
                            <p>{last(t).message}</p>
                            <small>
                              {t.replies.length === 1 ? '1 reply' : `${t.replies.length} replies`}
                            </small>
                          </div>
                        )}
                        {t.status !== 'open' && <small> · {t.status}</small>}
                      </Button>
                      <Icon title='Approve and remove' onClick={() => approve(t)}>
                        <CircleCheck />
                      </Icon>
                    </section>
                  );
                })}
              </Tabs.Panel>
            </Tabs.Root>
          </div>
        )}
      </aside>
      {removed && (
        <div className='notice'>
          Comment removed{' '}
          <Button
            disabled={busy}
            onClick={() => {
              if (!p.threads.some((t) => t.id === removed.id))
                persist([...p.threads, removed], removed.id);
              else setRemoved(undefined);
            }}
          >
            Undo
          </Button>
        </div>
      )}
      {message && <div className='notice'>{message}</div>}
    </div>
  );
};
const layerIcon = (n: SceneNode) => {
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
const Tree = ({
  n,
  level,
  selected,
  ids,
  pick,
  flat
}: {
  n: SceneNode;
  level: number;
  selected?: SceneNode;
  ids: string[];
  pick: (id: string, pan: boolean, add?: boolean) => void;
  flat: boolean;
}) => {
  const [expanded, setExpanded] = useState(level === 0 && selected === n);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (n === selected) ref.current?.scrollIntoView({ block: 'nearest' });
    for (let parent = selected?.parent; parent; parent = parent.parent)
      if (parent === n) setExpanded(true);
  }, [selected, n]);
  return (
    <>
      <div
        ref={ref}
        className={`row layer ${ids.includes(n.id) ? 'chosen' : ''}`}
        data-layer-id={n.id}
        style={{ paddingLeft: level * 14 }}
      >
        {!flat && n.children.length ? (
          <Button aria-label={`Expand ${n.source.name}`} onClick={() => setExpanded(!expanded)}>
            {expanded ? <ChevronDown /> : <ChevronRight />}
          </Button>
        ) : (
          <span className='indent' />
        )}
        <Button className='name' onClick={(e) => pick(n.id, true, e.shiftKey)}>
          {layerIcon(n)}
          <span>{n.source.name}</span>
          {n.source.visible === false && <EyeOff />}
        </Button>
      </div>
      {expanded &&
        !flat &&
        n.children.map((child) => (
          <Tree key={child.id} n={child} {...{ selected, ids, pick, flat }} level={level + 1} />
        ))}
    </>
  );
};
const Inspector = ({
  n,
  copy,
  p,
  comment
}: {
  n: SceneNode;
  copy: (s: string) => void;
  p: Project;
  comment: () => void;
}) => {
  const s = n.source;
  const b = n.box;
  const fmt = (n: number) => String(Math.round(n * 100) / 100);
  const row = (name: string, value?: number | string) =>
    value != null && (
      <Button className='prop' onClick={() => copy(String(value))}>
        <span>{name}</span>
        <code>{value}</code>
      </Button>
    );
  return (
    <>
      <section>
        <h3 className='name'>
          {layerIcon(n)}
          <span>{s.name}</span>
          <Icon title='Comment on layer' onClick={comment}>
            <MessageSquare />
          </Icon>
        </h3>
        <small>
          {s.type} · {n.id}
        </small>
      </section>
      <section>
        <h3>
          Position <Scan />
        </h3>
        <div className='grid grid-cols-2 gap-2'>
          {row('X', fmt(b.x - (n.parent?.box.x ?? 0)))}
          {row('Y', fmt(b.y - (n.parent?.box.y ?? 0)))}
        </div>
      </section>
      <section>
        <h3>
          Layout <Frame />
        </h3>
        <div className='grid grid-cols-2 gap-2'>
          {row('W', fmt(b.width) + (s.layoutSizingHorizontal === 'HUG' ? ' Hug' : ''))}
          {row('H', fmt(b.height) + (s.layoutSizingVertical === 'HUG' ? ' Hug' : ''))}
        </div>
        {row('Direction', s.layoutMode)}
        {row('Gap', s.itemSpacing)}
        {s.paddingTop != null &&
          row('Padding', [s.paddingTop, s.paddingRight, s.paddingBottom, s.paddingLeft].join(' '))}
      </section>
      <section>
        <h3>Appearance</h3>
        {row('Opacity', `${fmt((s.opacity ?? 1) * 100)}%`)}
        {row('Radius', s.cornerRadius ?? 0)}
      </section>
      {s.style && (
        <section>
          <h3>Typography</h3>
          {row('Font', s.style.fontFamily)}
          {row('Size', s.style.fontSize)}
          {row('Weight', s.style.fontWeight)}
          {row('Line height', s.style.lineHeightPx)}
          {s.style.letterSpacing != null &&
            row('Letter spacing', `${fmt(s.style.letterSpacing)} px`)}
        </section>
      )}
      {n.fill && (
        <section>
          <h3>Fill</h3>
          <Button className='prop fill' onClick={() => copy(n.fill!)}>
            <code>
              <em style={{ background: n.fill }} />
              {n.fill}
            </code>
            <Copy />
          </Button>
        </section>
      )}
      {n.stroke && (
        <section>
          <h3>Stroke</h3>
          {row('Color', n.stroke)}
          {row('Width', s.strokeWeight)}
        </section>
      )}
      {!!Object.keys(n.bindings).length && (
        <section>
          <h3>Variables</h3>
          {Object.entries(n.bindings).map(([k, id]) => (
            <div key={k}>{row(k, p.meta.variables[id]?.name ?? id)}</div>
          ))}
        </section>
      )}
      {s.componentId && (
        <section>
          <h3>Instance</h3>
          {row('Component', s.componentId)}
          {Object.entries(s.componentProperties ?? {}).map(([k, v]) => (
            <div key={k}>{row(k, String(v.value))}</div>
          ))}
        </section>
      )}
    </>
  );
};

function last(t: Thread) {
  return t.replies.at(-1) ?? t;
}
const Byline = ({ item }: { item: Thread['replies'][number] }) => {
  const date = new Date(item.createdAt);
  return (
    <span className='byline'>
      <span>{item.author[0]}</span>
      <b>{item.author}</b>
      <time dateTime={item.createdAt} title={date.toLocaleString()}>
        {Number.isNaN(+date)
          ? ''
          : date.toLocaleString('ru-RU', {
              day: '2-digit',
              month: '2-digit',
              hour: '2-digit',
              minute: '2-digit'
            })}
      </time>
    </span>
  );
};
const Empty = ({ icon, title, hint }: { icon?: React.ReactNode; title: string; hint: string }) => (
  <div className='empty'>
    {icon ?? <Layers />}
    <b>{title}</b>
    <p>{hint}</p>
  </div>
);
