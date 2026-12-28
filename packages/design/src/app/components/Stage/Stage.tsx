import { Maximize, MessageSquare, Minus, Moon, Plus, Sun, TriangleAlert, X } from 'lucide-react';
import { createPortal } from 'react-dom';

import type { SceneNode } from '@/index';

import { IconButton } from '@/components/ui/icon-button';
import { anchor, designDocument, screen } from '@/index';

import type { UseStageParams } from './hooks';

import { tools } from './constants';
import { useStage } from './hooks';

export const Stage = (props: UseStageParams) => {
  const {
    scene,
    openMenu,
    selected,
    pick,
    editor,
    open,
    pageId,
    mark,
    threads,
    active,
    dark,
    switchTheme,
    controls
  } = props;
  const { refs, state, functions } = useStage(props);
  const dimensions = (n: SceneNode) =>
    `${
      Math.round(n.box.width) + (n.source.layoutSizingHorizontal === 'HUG' ? ' Hug' : '')
    } × ${Math.round(n.box.height)}${n.source.layoutSizingVertical === 'HUG' ? ' Hug' : ''}`;
  const captionSize = Math.min(11, Math.max(8, 11 * Math.sqrt(state.cam.zoom)));
  const outline = (n: SceneNode, sel: boolean) => {
    const p = screen(n.box, state.cam);
    return (
      <div
        key={n.id}
        style={{
          left: p.x,
          top: p.y,
          width: n.box.width * state.cam.zoom,
          height: n.box.height * state.cam.zoom
        }}
        className={`outlineBox ${sel ? 'selected' : ''}`}
      >
        {sel && (
          <>
            <i />
            <i />
            <i />
            <i />
          </>
        )}
        {sel && state.preview.length === 1 && n.box.width * state.cam.zoom >= 32 && (
          <b className='selection-name' style={{ fontSize: captionSize }}>
            {n.source.name}
          </b>
        )}
        {((sel && state.preview.length === 1) || (!sel && state.tool === 'i')) && (
          <span>
            {!sel && `${n.source.name} · `}
            {dimensions(n)}
          </span>
        )}
      </div>
    );
  };
  return (
    <main
      ref={refs.stageRef}
      aria-busy={props.loading}
      className='transition-opacity duration-150 aria-busy:pointer-events-none aria-busy:opacity-40 motion-reduce:transition-none'
    >
      {state.warning && (
        <div className='font-warning' role='status'>
          <TriangleAlert />
          <div>
            <b>Missing fonts</b>
            <span>
              {state.warning.missing.join(', ')} · Using {state.warning.fallback} until you add the
              missing fonts to the project’s fonts/ folder or use --fonts.
            </span>
          </div>
          <IconButton title='Dismiss warning' onClick={() => functions.setFontWarning(null)}>
            <X />
          </IconButton>
        </div>
      )}
      <div
        ref={refs.surfaceRef}
        className={
          state.space || state.tool === 'h' ? 'pan' : state.tool === 'c' ? 'comment-mode' : ''
        }
        aria-label='Design canvas'
        data-surface=''
        onLostPointerCapture={() => (refs.dragRef.current = null)}

        onPointerCancel={() => {
          refs.rendererRef.current?.clear('active');
          state.clicks.reset();
          functions.setPressed(undefined);
          refs.startRef.current = null;
          functions.setArea(undefined);
          refs.dragRef.current = null;
        }}
        onPointerDown={functions.down}
        onPointerLeave={() => {
          functions.setHover('');
          refs.rendererRef.current?.clear('hover');
        }}
        onPointerMove={functions.move}
        onPointerUp={functions.finish}
      >
        <iframe
          sandbox='allow-same-origin'
          srcDoc={designDocument}
          tabIndex={-1}
          title='Design page'
          onLoad={(e) => functions.setFrame(e.currentTarget.contentDocument ?? undefined)}
        />
      </div>
      {scene.roots.map((n) => {
        const p = screen(n.box, state.cam);
        const width = n.box.width * state.cam.zoom;
        if (width < 32 || n.source.visible === false) return null;
        return (
          <button
            key={n.id}
            style={{
              left: p.x,
              top: p.y - captionSize - 6,
              maxWidth: width,
              fontSize: captionSize
            }}
            className={`caption ${n === selected ? 'blue' : ''}`}
            title={n.source.name}
            onClick={(e) => pick(n.id, false, e.shiftKey)}
            onContextMenu={(e) => {
              e.preventDefault();
              openMenu({ x: e.clientX, y: e.clientY }, n.id);
            }}
          >
            {n.source.name}
          </button>
        );
      })}
      {state.under &&
        !state.preview.includes(state.under) &&
        ['i', 'v'].includes(state.tool) &&
        !state.space &&
        outline(state.under, false)}
      {state.preview.map((n) => outline(n, true))}
      {!scene.roots.length && <div className='blank'>This page is empty</div>}
      {state.area && (
        <div
          style={{
            left: screen(state.area, state.cam).x,
            top: screen(state.area, state.cam).y - 25
          }}
          className='counter'
        >
          {state.preview.length} selected
        </div>
      )}
      {state.area && (
        <div
          style={{
            left: screen(state.area, state.cam).x,
            top: screen(state.area, state.cam).y,
            width: state.area.width * state.cam.zoom,
            height: state.area.height * state.cam.zoom
          }}
          className='marquee'
        />
      )}
      {editor && (
        <>
          {state.rawPoint && !active && (
            <div
              className='pin draft-pin'
              style={{ left: state.location.x, top: state.location.y }}
            >
              <MessageSquare />
            </div>
          )}
          <div ref={refs.popupRef} className='comment-popup' style={state.popupStyle}>
            {editor}
          </div>
        </>
      )}
      {mark &&
        threads.map((t, i) => {
          if (t.target.type === 'DOCUMENT' || t.target.pageId !== pageId || t.status === 'resolved')
            return null;
          const pos = anchor(t.target, scene);
          if (!pos) return null;
          const p = screen(pos, state.cam);
          return (
            <button
              key={t.id}
              aria-label={`Comment ${i + 1}`}
              className={`pin ${active === t.id ? 'focused' : ''}`}
              style={{ left: p.x, top: p.y }}
              title={t.message}
              onClick={() => open(t)}
            >
              {t.author[0]?.toUpperCase()}
            </button>
          );
        })}
      {controls &&
        createPortal(
          <div className='topbar'>
            <IconButton title='Zoom out' onClick={() => functions.zoom(0.8)}>
              <Minus />
            </IconButton>
            <button title='Actual size' onClick={() => functions.zoom(1 / state.cam.zoom)}>
              {Math.round(state.cam.zoom * 100)}%
            </button>
            <IconButton title='Zoom in' onClick={() => functions.zoom(1.25)}>
              <Plus />
            </IconButton>
            <IconButton title='Fit (0)' onClick={functions.fit}>
              <Maximize />
            </IconButton>
          </div>,
          controls
        )}
      <div className='float toolbar'>
        {tools.map(([key, label, I]) => (
          <IconButton
            key={key}
            active={state.tool === key}
            shortcut={key.toUpperCase()}
            title={label}
            onClick={() => functions.change(key)}
          >
            <I />
          </IconButton>
        ))}
        <i />
        <IconButton title='Toggle theme' onClick={switchTheme}>
          {dark ? <Sun /> : <Moon />}
        </IconButton>
      </div>
    </main>
  );
};
