import { Button } from '@base-ui/react/button';
import { Tabs } from '@base-ui/react/tabs';
import {
  ArrowUp,
  Check,
  ChevronDown,
  ChevronUp,
  CircleCheck,
  Download,
  MessageSquare,
  PanelRight,
  Plus,
  Search,
  SlidersHorizontal,
  X
} from 'lucide-react';
import { createPortal } from 'react-dom';

import { CodePanel } from '@/app/components/CodePanel';
import { CommentByline } from '@/app/components/CommentByline';
import { EmptyState } from '@/app/components/EmptyState';
import { ExportPanel } from '@/app/components/ExportPanel';
import { Inspector } from '@/app/components/Inspector';
import { renderLayerIcon } from '@/app/components/LayerIcon';
import { LayerMenu } from '@/app/components/LayerMenu';
import { LayerTree } from '@/app/components/LayerTree';
import { Stage } from '@/app/components/Stage';
import { last } from '@/app/components/Workspace/last';
import { features } from '@/app/features';
import { IconButton } from '@/components/ui/icon-button';
import { hex, resolveVariable } from '@/index';

import type { UseWorkspaceParams } from './hooks';

import { useWorkspace } from './hooks';

export const Workspace = (props: UseWorkspaceParams) => {
  const { header, showRight, p, left, right, closeLeft, dark, switchTheme, switchInspector } =
    props;
  const workspace = useWorkspace(props);
  if (typeof workspace === 'string')
    return (
      <>
        {header}
        <EmptyState hint={workspace} title='Unable to display page' />
      </>
    );
  const { refs, state, functions } = workspace;
  const { active, removed, selected } = state;
  return (
    <div className='workspace'>
      {p.fontCss && createPortal(<style data-design-fonts=''>{p.fontCss}</style>, document.head)}
      {state.menu && selected && (
        <LayerMenu
          nodes={
            state.selection.length === 1
              ? state.selection
              : [...state.scene.byId.values()].filter((n) => state.ids.includes(n.id))
          }
          viewCode={() => {
            functions.setTab('Code');
            showRight();
          }}
          close={() => functions.setMenu(undefined)}
          comment={() => functions.comment(state.nodeTarget)}
          copy={functions.copy}
          copyLink={functions.copyLink}
          goToComponent={functions.goToComponent}
          notify={functions.setMessage}
          parent={(id) => functions.pick(id, true)}
          position={state.menu}
          zoom={() => functions.setFocus({ id: selected.id, zoom: true })}
        />
      )}
      {!left && header}
      {left && (
        <aside className='left'>
          {header}
          {state.finding ? (
            <div className='find'>
              <div className='find-input'>
                <Search />
                <input
                  ref={refs.inputRef}
                  aria-label='Search layers'
                  placeholder='Find layers or text'
                  value={state.filter}
                  onChange={(e) => functions.setFilter(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') {
                      functions.setFinding(false);
                      functions.setFilter('');
                    }
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      functions.jump(
                        state.cursor < 0
                          ? e.shiftKey
                            ? -1
                            : 0
                          : state.cursor + (e.shiftKey ? -1 : 1)
                      );
                    }
                  }}
                />
                <IconButton
                  title='Close search'
                  onClick={() => {
                    functions.setFinding(false);
                    functions.setFilter('');
                  }}
                >
                  <X />
                </IconButton>
              </div>
              <div className='find-options'>
                <b>{state.matches.length} results</b>
                <select
                  aria-label='Search scope'
                  value={state.everywhere ? 'all' : 'page'}
                  onChange={(e) => functions.setEverywhere(e.target.value === 'all')}
                >
                  <option value='page'>This page</option>
                  <option value='all'>All pages</option>
                </select>
                <IconButton
                  title='Previous result'
                  onClick={() => functions.jump(state.cursor < 0 ? -1 : state.cursor - 1)}
                >
                  <ChevronUp />
                </IconButton>
                <IconButton title='Next result' onClick={() => functions.jump(state.cursor + 1)}>
                  <ChevronDown />
                </IconButton>
              </div>
              <div className='tree'>
                {state.matches.map(({ n, pg }, i) => (
                  <Button
                    key={n.id}
                    className={`match ${state.cursor === i ? 'chosen' : ''}`}
                    onClick={() => functions.jump(i)}
                  >
                    {renderLayerIcon(n)}
                    <span>
                      {n.source.name}
                      <small>
                        {pg.name}
                        {n.parent ? ` / ${n.parent.source.name}` : ''}
                      </small>
                    </span>
                  </Button>
                ))}
                {!state.matches.length && (
                  <EmptyState
                    hint={
                      state.filter
                        ? 'Try a different name or switch to all pages.'
                        : 'Search layer names and text. Enter jumps to a match.'
                    }
                    icon={<Search />}
                    title={state.filter ? 'No results' : 'Find on canvas'}
                  />
                )}
              </div>
            </div>
          ) : (
            <>
              <section>
                <h3>
                  Pages <span>{state.pages.length}</span>
                </h3>
                {state.pages.map((pg) => (
                  <Button
                    key={pg.id}
                    className={`row ${state.pageId === pg.id ? 'current' : ''}`}
                    onClick={() => {
                      functions.setPage(pg.id);
                      functions.pick('');
                      functions.setFilter('');
                      functions.setThread('');
                      functions.setDraft(undefined);
                      if (innerWidth <= 900) closeLeft();
                    }}
                  >
                    {pg.id === state.pageId ? <Check /> : <span className='indent' />}
                    {pg.name}
                  </Button>
                ))}
              </section>
              <div className='layerhead'>
                <h3>
                  Layers{' '}
                  <IconButton title='Find (Ctrl F)' onClick={functions.startSearch}>
                    <Search />
                  </IconButton>
                </h3>
              </div>
              <div ref={state.layerList.ref} className='tree'>
                {state.scene.roots.map((n) => (
                  <LayerTree
                    key={state.pageId + n.id}
                    flat={false}
                    ids={state.ids}
                    level={0}
                    n={n}
                    pick={functions.pick}
                    selected={selected}
                  />
                ))}
                {!state.scene.roots.length && (
                  <EmptyState hint='Add a frame to this page to get started.' title='No layers' />
                )}
              </div>
            </>
          )}
        </aside>
      )}
      <Stage
        key={state.pageId}
        {...{
          rendered: props.rendered,
          scene: state.scene,
          openMenu: functions.openMenu,
          selection: state.selection,
          selected,
          selectArea: (values: string[]) => {
            functions.setIds(values);
            functions.setTab((t) => (t === 'Code' ? t : 'Design'));
            functions.setFilter('');
          },
          popupTarget: state.draft ?? active?.target,
          dismiss: functions.dismiss,
          pick: functions.pick,
          focus: state.focus,
          comment: functions.comment,
          open: functions.open,
          pageId: state.pageId,
          mark: features.comments && state.mark,
          dark,
          switchTheme,
          controls: state.controls
        }}
        editor={
          features.comments && (state.draft || active) ? (
            <section aria-label='Comment' className='compose' role='dialog'>
              <h3>
                <span>{state.draft ? 'New comment' : 'Comment'}</span>
                {active && (
                  <IconButton title='Approve and remove' onClick={() => functions.approve(active)}>
                    <CircleCheck />
                  </IconButton>
                )}
                <IconButton title='Close comment' onClick={functions.dismiss}>
                  <X />
                </IconButton>
              </h3>
              {active && (
                <div className='conversation'>
                  {[active, ...active.replies].map((r) => (
                    <div key={r.createdAt + r.author}>
                      <CommentByline item={r} />
                      <p>{r.message}</p>
                    </div>
                  ))}
                </div>
              )}
              <div className='entry'>
                <textarea
                  autoFocus
                  key={active?.id ?? 'new'}
                  disabled={state.busy}
                  maxLength={5000}
                  placeholder={state.draft ? 'Write a comment…' : 'Reply…'}
                  rows={2}
                  value={state.text}
                  onChange={(e) => functions.setText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') {
                      e.preventDefault();
                      functions.dismiss();
                    }
                    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                      e.preventDefault();
                      functions.submit();
                    }
                  }}
                />
                <Button
                  aria-label={state.draft ? 'Post comment' : 'Reply'}
                  className='icon active'
                  disabled={state.busy || !state.text.trim()}
                  onClick={functions.submit}
                >
                  <ArrowUp />
                </Button>
              </div>
            </section>
          ) : null
        }
        active={state.thread}
        threads={p.threads}
      />
      <aside className={right ? 'right' : 'right compact'}>
        <div className='inspector-head'>
          <div ref={functions.setControls} className='controls' />
          <IconButton title='Inspector' onClick={switchInspector}>
            <PanelRight />
          </IconButton>
        </div>
        {right && (
          <div className='inspector-body'>
            <Tabs.Root
              className='inspector-tabs'
              value={state.tab}
              onValueChange={(v) => functions.setTab(String(v))}
            >
              <Tabs.List className='tabs'>
                {['Design', 'Variables', 'Comments', 'Code']
                  .filter((label) => features.comments || label !== 'Comments')
                  .map((label) => (
                    <Tabs.Tab key={label} value={label}>
                      {label}
                      {label === 'Comments' && p.threads.some((t) => t.status !== 'resolved') && (
                        <sup />
                      )}
                    </Tabs.Tab>
                  ))}
              </Tabs.List>
              <Tabs.Panel value='Code'>
                {state.tab === 'Code' && (
                  <CodePanel
                    copy={functions.copy}
                    fontCss={p.fontCss}
                    node={state.selection.length === 1 ? selected : undefined}
                    path={p.documentPath ?? `designs/${p.key}/document.json`}
                  />
                )}
              </Tabs.Panel>
              <Tabs.Panel value='Design'>
                {state.selection.length > 1 ? (
                  <section>
                    <h3>{state.selection.length} layers selected</h3>
                    {state.selection.map((n) => (
                      <Button
                        key={n.id}
                        className='row name'
                        onClick={() => functions.pick(n.id, true)}
                      >
                        {renderLayerIcon(n)}
                        <span>{n.source.name}</span>
                      </Button>
                    ))}
                  </section>
                ) : selected ? (
                  <Inspector
                    comment={() => functions.comment(state.nodeTarget)}
                    copy={functions.copy}
                    n={selected}
                    p={p}
                  />
                ) : (
                  <section>
                    <h3>Canvas</h3>
                    <p>{state.pages.find((pg) => pg.id === state.pageId)?.name}</p>
                    <p>{state.scene.roots.length} top-level layers</p>
                    {features.comments && (
                      <Button
                        className='outline'
                        onClick={() => functions.comment(state.nodeTarget)}
                      >
                        <MessageSquare />
                        Comment on page
                      </Button>
                    )}
                  </section>
                )}
                {!!state.selection.length && (
                  <ExportPanel
                    nodes={
                      state.selection.length === 1
                        ? state.selection
                        : [...state.scene.byId.values()].filter((n) => state.ids.includes(n.id))
                    }
                  />
                )}
              </Tabs.Panel>
              <Tabs.Panel value='Variables'>
                {Object.values(p.meta.variableCollections).map((c) => (
                  <section key={c.id}>
                    <h3>
                      {c.name}
                      <select
                        aria-label={c.name}
                        value={state.modes[c.id] ?? c.defaultModeId}
                        onChange={(e) =>
                          functions.setModes({ ...state.modes, [c.id]: e.target.value })
                        }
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
                      <EmptyState
                        hint='Add variables to this collection to see their values.'
                        title='Empty collection'
                      />
                    )}
                    {Object.values(p.meta.variables)
                      .filter((v) => v.variableCollectionId === c.id)
                      .map((v) => {
                        try {
                          const val = resolveVariable(p.meta, v.id, state.modes);
                          const str = typeof val === 'object' ? hex(val) : String(val);
                          return (
                            <Button key={v.id} className='prop' onClick={() => functions.copy(str)}>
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
                  <EmptyState
                    hint='Add a collection to variables.json to switch modes and inspect values.'
                    icon={<SlidersHorizontal />}
                    title='No variables yet'
                  />
                )}
              </Tabs.Panel>
              {features.comments && (
                <Tabs.Panel value='Comments'>
                  <section>
                    <h3>
                      Comments{' '}
                      <IconButton title='Export comments.json' onClick={functions.download}>
                        <Download />
                      </IconButton>
                    </h3>
                    <div className='choices'>
                      {(['DOCUMENT', 'PAGE', 'NODE'] as const).map((type) => (
                        <Button
                          key={type}
                          disabled={type === 'NODE' && !selected}
                          onClick={() =>
                            functions.comment(
                              type === 'DOCUMENT'
                                ? { type }
                                : type === 'PAGE'
                                  ? { type, pageId: state.pageId }
                                  : state.nodeTarget
                            )
                          }
                        >
                          <Plus />
                          {type === 'DOCUMENT' ? 'File' : type === 'PAGE' ? 'Page' : 'Layer'}
                        </Button>
                      ))}
                    </div>
                    <Button className='pin-toggle' onClick={() => functions.setMark(!state.mark)}>
                      {state.mark ? 'Hide pins' : 'Show pins'}
                    </Button>
                  </section>
                  {!state.threads.length && (
                    <EmptyState
                      hint='Press C and click anywhere on the canvas to start a thread.'
                      icon={<MessageSquare />}
                      title='No comments yet'
                    />
                  )}
                  {state.threads.map((t) => {
                    const a = t.target;
                    const pg =
                      a.type === 'DOCUMENT'
                        ? undefined
                        : state.pages.find((pg) => pg.id === a.pageId);
                    return (
                      <section
                        key={t.id}
                        className={`thread ${state.thread === t.id ? 'chosen' : ''}`}
                      >
                        <Button className='threadBody' onClick={() => functions.open(t)}>
                          <CommentByline item={t} />
                          <p>{t.message}</p>
                          <small>
                            {a.type === 'DOCUMENT' ? 'File' : (pg?.name ?? 'Missing page')}
                            {a.type === 'NODE' && pg?.id === state.pageId
                              ? ` / ${state.scene.byId.get(a.nodeId)?.source.name ?? 'Missing layer'}`
                              : ''}
                          </small>
                          {!!t.replies.length && (
                            <div className='last'>
                              <CommentByline item={last(t)} />
                              <p>{last(t).message}</p>
                              <small>
                                {t.replies.length === 1 ? '1 reply' : `${t.replies.length} replies`}
                              </small>
                            </div>
                          )}
                          {t.status !== 'open' && <small> · {t.status}</small>}
                        </Button>
                        <IconButton title='Approve and remove' onClick={() => functions.approve(t)}>
                          <CircleCheck />
                        </IconButton>
                      </section>
                    );
                  })}
                </Tabs.Panel>
              )}
            </Tabs.Root>
          </div>
        )}
      </aside>
      {removed && (
        <div className='notice'>
          Comment removed{' '}
          <Button
            disabled={state.busy}
            onClick={() => {
              if (!p.threads.some((t) => t.id === removed.id))
                functions.persist([...p.threads, removed], removed.id);
              else functions.setRemoved(undefined);
            }}
          >
            Undo
          </Button>
        </div>
      )}
      {state.message && <div className='notice'>{state.message}</div>}
    </div>
  );
};
