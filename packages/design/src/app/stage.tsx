import {
  useContextMenu,
  useEventListener,
  useResizeObserver,
  useWindowEvent
} from '@siberiacancode/reactuse';
import {
  Hand,
  Maximize,
  MessageSquare,
  Minus,
  Moon,
  MousePointer2,
  Plus,
  Ruler,
  ScanSearch,
  Sun,
  TriangleAlert,
  X
} from 'lucide-react';
import { useEffectEvent, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import { Icon } from '@/components/ui/icon';

import type { Box, Camera, Point, Scene, SceneNode, Target, Thread } from '../index.ts';

import {
  anchor,
  designDocument,
  mountScene,
  prepareFonts,
  screen,
  world,
  zoomAt
} from '../index.ts';
import { createClickSequence, inRect, selectionRect, targetAt } from './selection.ts';

const tools = [
  ['v', 'Select', MousePointer2],
  ['h', 'Hand', Hand],
  ['m', 'Measure', Ruler],
  ['c', 'Comment', MessageSquare],
  ['i', 'Inspect', ScanSearch]
] as const;
interface Props {
  active: string;
  controls: HTMLDivElement | null;
  dark: boolean;
  editor: React.ReactNode;
  focus: { id: string; zoom?: boolean };
  mark: boolean;
  pageId: string;
  popupTarget?: Target;
  scene: Scene;
  selected?: SceneNode;
  selection: SceneNode[];
  threads: Thread[];
  comment: (a: Target) => void;
  dismiss: () => void;
  open: (t: Thread) => void;
  openMenu: (pos: Point, id: string) => void;
  pick: (id: string, pan?: boolean, add?: boolean) => void;
  selectArea: (ids: string[]) => void;
  switchTheme: () => void;
}
export const Stage = ({
  scene,
  openMenu,
  selected,
  pick,
  selection,
  selectArea,
  editor,
  popupTarget,
  dismiss,
  focus,
  comment,
  open,
  pageId,
  mark,
  threads,
  active,
  dark,
  switchTheme,
  controls
}: Props) => {
  const [warning, setWarning] = useState<Awaited<ReturnType<typeof prepareFonts>> | null>(null);
  const [clicks] = useState(createClickSequence);
  const stageRef = useRef<HTMLElement>(null);
  const surfaceRef = useRef<HTMLDivElement>(null);
  const rendererRef = useRef<ReturnType<typeof mountScene> | null>(null);
  const dragRef = useRef<{ start: Point; cam: Camera } | null>(null);
  const [size, setSize] = useState({ w: 1, h: 1 });
  const [cam, setCam] = useState<Camera>({ x: 0, y: 0, zoom: 1 });
  const [auto, setAuto] = useState(true);
  const [hover, setHover] = useState('');
  const [tool, setTool] = useState('v');
  const [space, setSpace] = useState(false);
  const [alt, setAlt] = useState(false);
  const [line, setLine] = useState<Point[]>([]);
  const [frame, setFrame] = useState<Document>();
  const { w, h } = size;
  const mid = { x: w / 2, y: h / 2 - 18 };
  const box = scene.box;
  const under = scene.byId.get(hover);
  const [area, setArea] = useState<Box>();
  const startRef = useRef<{ at: Point; hit?: SceneNode; add: boolean; deep: boolean } | null>(null);
  const popupRef = useRef<HTMLDivElement>(null);
  const [popupSize, setPopupSize] = useState({ w: 280, h: 130 });
  useResizeObserver(surfaceRef, ([entry]) =>
    setSize({ w: entry.contentRect.width, h: entry.contentRect.height })
  );
  useResizeObserver(popupRef, {
    enabled: !!editor,
    onChange: ([entry]) => setPopupSize({ w: entry.contentRect.width, h: entry.contentRect.height })
  });
  useLayoutEffect(() => {
    if (!popupTarget) return;
    const focus = () => popupRef.current?.querySelector('textarea')?.focus({ preventScroll: true });
    focus();
    const frame = requestAnimationFrame(focus);
    return () => cancelAnimationFrame(frame);
  }, [popupTarget]);
  const [pressed, setPressed] = useState<SceneNode>();
  const preview = area
    ? [
        ...new Set([
          ...(startRef.current?.add ? selection : []),
          ...inRect(scene.roots, area).map((id) => scene.byId.get(id)!)
        ])
      ]
    : pressed
      ? [pressed]
      : selection;
  const rawPoint = popupTarget && anchor(popupTarget, scene);
  const location = rawPoint ? screen(rawPoint, cam) : mid;
  const popupStyle = {
    left: Math.max(
      8,
      Math.min(
        w - popupSize.w - 8,
        location.x + 18 + popupSize.w > w ? location.x - popupSize.w - 18 : location.x + 18
      )
    ),
    top: Math.max(8, Math.min(h - popupSize.h - 12, location.y - 24))
  };
  useLayoutEffect(() => {
    let live = true;

    setWarning(null);
    prepareFonts(scene.roots).then((report) => {
      if (live) {
        setWarning(report.missing.length ? report : null);
      }
    });
    return () => {
      live = false;
    };
  }, [scene]);
  useLayoutEffect(() => {
    if (!auto) return;
    const zoom = Math.max(0.02, Math.min(1.4, (w - 88) / box.width, (h - 180) / box.height));
    setCam({
      zoom,
      x: w / 2 - (box.x + box.width / 2) * zoom,
      y: h / 2 - 8 - (box.y + box.height / 2) * zoom
    });
  }, [w, h, auto, box]);
  const focusSelection = useEffectEvent(() => {
    if (!focus.id || w === 1) return;
    const b = scene.byId.get(focus.id)?.box;
    const t = threads.find((t) => `@${t.id}` === focus.id);
    const p = b ? { x: b.x + b.width / 2, y: b.y + b.height / 2 } : t && anchor(t.target, scene);
    if (!p) return;
    if (focus.zoom && b) {
      const zoom = Math.max(
        0.02,
        Math.min(
          (w - 100) / Math.max(1, b.width),
          (h - 150) / Math.max(1, b.height),
          Math.max(cam.zoom, 1.5)
        )
      );
      setAuto(false);
      setCam({ zoom, x: mid.x - p.x * zoom, y: mid.y - p.y * zoom });
      return;
    }
    const pos = screen(p, cam);
    if (pos.x < 30 || pos.y < 25 || pos.x > w - 30 || pos.y > h - 75) {
      setAuto(false);
      setCam({ ...cam, x: mid.x - p.x * cam.zoom, y: mid.y - p.y * cam.zoom });
    }
  });
  useLayoutEffect(() => {
    focusSelection();
  }, [focus, size]);
  useLayoutEffect(() => {
    if (!frame) return;
    const mounted = mountScene(frame, scene);
    rendererRef.current = mounted;
    return () => {
      mounted.dispose();
      rendererRef.current = null;
    };
  }, [scene, frame]);
  useLayoutEffect(() => {
    rendererRef.current?.update(cam, w, h);
  }, [cam, scene, frame, w, h]);
  function point(e: { clientX: number; clientY: number }) {
    const r = surfaceRef.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }
  useContextMenu(surfaceRef, (pos, e) => {
    const hit = rendererRef.current?.hit(point({ clientX: pos.x, clientY: pos.y }));
    if (!hit) return;
    let existing: SceneNode | undefined = hit;
    while (existing && !selection.includes(existing)) existing = existing.parent;
    const node =
      'ctrlKey' in e && (e.ctrlKey || e.metaKey) ? hit : (existing ?? targetAt(hit, selected));
    if (node) {
      startRef.current = null;
      setPressed(undefined);
      setArea(undefined);
      setHover('');
      openMenu(pos, node.id);
    }
  });
  function change(t: string) {
    clicks.reset();
    setTool(t);
    setLine([]);
    setHover('');
  }
  function zoom(factor: number, p = mid) {
    setAuto(false);
    setCam((c) => zoomAt(c, p, factor));
  }
  useEventListener(
    stageRef,
    'wheel',
    (e) => {
      if ((e.target as Element).closest('.comment-popup,.code-preview')) return;
      e.preventDefault();
      clicks.reset();
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? h : 1;
      const dx = e.deltaX * unit;
      const dy = e.deltaY * unit;
      setAuto(false);
      setHover('');
      if (e.ctrlKey || e.metaKey) zoom(Math.exp(-dy * 0.003), point(e));
      else
        setCam((c) => ({
          ...c,
          x: c.x - (e.shiftKey && !dx ? dy : dx),
          y: c.y - (e.shiftKey ? 0 : dy)
        }));
    },
    { passive: false }
  );
  function key(e: KeyboardEvent) {
    if (e.defaultPrevented || document.querySelector('.layer-menu, .code-preview')) return;
    if ((e.target as HTMLElement)?.closest('input,textarea,select') || e.metaKey || e.ctrlKey)
      return;
    if (e.key === 'Alt') setAlt(true);
    if (e.code === 'Space') {
      e.preventDefault();
      setSpace(true);
    }
    if (e.key === 'Escape') {
      if (tool !== 'v') {
        change('v');
        return;
      }
      if (editor) {
        dismiss();
        return;
      }
      setPressed(undefined);
      startRef.current = null;
      setArea(undefined);
      change('v');
      pick(selection.length === 1 ? (selected?.parent?.id ?? '') : '');
    }
    if (e.key === 'Enter' && selected && !(e.target as Element).closest('button')) {
      const next = e.shiftKey
        ? selected.parent
        : selected.children.find((n) => n.source.visible !== false);
      if (next) pick(next.id);
    }
    if (e.key === '0') setAuto(true);
    if (tools.some(([k]) => k === e.key.toLowerCase())) change(e.key.toLowerCase());
  }
  function up(e: KeyboardEvent) {
    if (e.code === 'Space') setSpace(false);
    if (e.key === 'Alt') setAlt(false);
  }
  function reset() {
    clicks.reset();
    setAlt(false);
    setSpace(false);
    dragRef.current = null;
  }
  useWindowEvent('keydown', key);
  useWindowEvent('keyup', up);
  useWindowEvent('blur', () => {
    reset();
    setPressed(undefined);
    startRef.current = null;
    setArea(undefined);
  });
  function down(e: React.PointerEvent) {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    const at = point(e);
    const p = world(at, cam);
    const n = rendererRef.current?.hit(at, e.button === 0 && tool === 'v' ? 'active' : undefined);
    if (e.button === 2) {
      clicks.reset();
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    if (space || tool === 'h' || e.button === 1) {
      clicks.reset();
      dragRef.current = { start: at, cam };
      setAuto(false);
      setHover('');
      return;
    }
    if (editor && tool === 'c') {
      popupRef.current?.querySelector('textarea')?.focus();
      return;
    }
    if (tool === 'm') {
      setLine([p, p]);
      return;
    }
    if (tool === 'c') {
      e.preventDefault();
      comment(
        n
          ? {
              type: 'NODE',
              pageId,
              nodeId: n.id,
              position: {
                x: (p.x - n.box.x) / (n.box.width || 1),
                y: (p.y - n.box.y) / (n.box.height || 1)
              }
            }
          : { type: 'POINT', pageId, position: p }
      );
      change('v');
      return;
    }
    if (!e.shiftKey) setPressed(e.ctrlKey || e.metaKey || tool === 'i' ? n : targetAt(n, selected));
    startRef.current = {
      at: p,
      hit: n,
      add: e.shiftKey,
      deep: e.ctrlKey || e.metaKey || tool === 'i'
    };
  }
  function finish(e: React.PointerEvent) {
    rendererRef.current?.clear('active');
    const gesture = startRef.current;
    setPressed(undefined);
    startRef.current = null;
    if (!gesture) return;
    const end = world(point(e), cam);
    if (area) {
      clicks.reset();
      const ids = inRect(scene.roots, selectionRect(gesture.at, end));
      selectArea(gesture.add ? [...new Set([...selection.map((n) => n.id), ...ids])] : ids);
      setArea(undefined);
      return;
    }
    if (gesture.deep || gesture.add) clicks.reset();
    const hit = gesture.deep
      ? gesture.hit
      : gesture.add
        ? targetAt(gesture.hit, selected)
        : clicks.next(gesture.hit, selected, point(e), e.timeStamp);
    if (hit || !gesture.add) pick(hit?.id ?? '', false, gesture.add);
    setHover('');
  }
  function move(e: React.PointerEvent) {
    const at = point(e);
    const d = dragRef.current;
    if (d) {
      setCam({ ...d.cam, x: d.cam.x + at.x - d.start.x, y: d.cam.y + at.y - d.start.y });
      return;
    }
    const p = world(at, cam);
    if (tool === 'm' && e.buttons === 1 && line.length) setLine([line[0], p]);
    else if (startRef.current) {
      const from = startRef.current.at;
      if (Math.hypot(from.x - p.x, from.y - p.y) * cam.zoom > 4) {
        setArea(selectionRect(from, p));
        setHover('');
      }
    } else {
      const hit = rendererRef.current?.hit(at, 'hover');
      const target = e.ctrlKey || e.metaKey || tool === 'i' || alt ? hit : targetAt(hit, selected);
      setHover(target?.id ?? '');
    }
  }
  const dimensions = (n: SceneNode) =>
    `${
      Math.round(n.box.width) + (n.source.layoutSizingHorizontal === 'HUG' ? ' Hug' : '')
    } × ${Math.round(n.box.height)}${n.source.layoutSizingVertical === 'HUG' ? ' Hug' : ''}`;
  const outline = (n: SceneNode, sel: boolean) => {
    const p = screen(n.box, cam);
    return (
      <div
        key={n.id}
        style={{
          left: p.x,
          top: p.y,
          width: n.box.width * cam.zoom,
          height: n.box.height * cam.zoom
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
        {sel && preview.length === 1 && <b className='selection-name'>{n.source.name}</b>}
        {((sel && preview.length === 1) || (!sel && tool === 'i')) && (
          <span>
            {!sel && `${n.source.name} · `}
            {dimensions(n)}
          </span>
        )}
      </div>
    );
  };
  let measureLine = line;
  if (alt && selected && under && selected !== under) {
    const a = selected.box;
    const b = under.box;
    const axis = (x: number, w: number, y: number, v: number) =>
      x + w < y ? [x + w, y] : y + v < x ? [x, y + v] : [x, y];
    const [x, x2] = axis(a.x, a.width, b.x, b.width);
    const [y, y2] = axis(a.y, a.height, b.y, b.height);
    measureLine = [
      { x, y },
      { x: x2, y: y2 }
    ];
  }
  const [a, b] = measureLine.map((p) => screen(p, cam));
  return (
    <main ref={stageRef}>
      {warning && (
        <div className='font-warning' role='status'>
          <TriangleAlert />
          <div>
            <b>Missing fonts</b>
            <span>
              {warning.missing.join(', ')} · Using {warning.fallback} until you install the missing
              fonts on your computer and reload.
            </span>
          </div>
          <Icon title='Dismiss warning' onClick={() => setWarning(null)}>
            <X />
          </Icon>
        </div>
      )}
      <div
        ref={surfaceRef}
        className={
          space || tool === 'h'
            ? 'pan'
            : tool === 'c'
              ? 'comment-mode'
              : tool === 'm'
                ? 'ruler'
                : ''
        }
        aria-label='Design canvas'
        data-surface=''
        onLostPointerCapture={() => (dragRef.current = null)}

        onPointerCancel={() => {
          rendererRef.current?.clear('active');
          clicks.reset();
          setPressed(undefined);
          startRef.current = null;
          setArea(undefined);
          dragRef.current = null;
        }}
        onPointerDown={down}
        onPointerLeave={() => {
          setHover('');
          rendererRef.current?.clear('hover');
        }}
        onPointerMove={move}
        onPointerUp={finish}
      >
        <iframe
          sandbox='allow-same-origin'
          srcDoc={designDocument}
          tabIndex={-1}
          title='Design page'
          onLoad={(e) => setFrame(e.currentTarget.contentDocument ?? undefined)}
        />
      </div>
      {scene.roots.map((n) => {
        const p = screen(n.box, cam);
        return (
          <button
            key={n.id}
            className={`caption ${n === selected ? 'blue' : ''}`}
            style={{ left: p.x, top: p.y - 23 }}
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
      {under &&
        !preview.includes(under) &&
        ['i', 'v'].includes(tool) &&
        !space &&
        outline(under, false)}
      {preview.map((n) => outline(n, true))}
      {!scene.roots.length && <div className='blank'>This page is empty</div>}
      {area && (
        <div
          className='counter'
          style={{ left: screen(area, cam).x, top: screen(area, cam).y - 25 }}
        >
          {preview.length} selected
        </div>
      )}
      {area && (
        <div
          style={{
            left: screen(area, cam).x,
            top: screen(area, cam).y,
            width: area.width * cam.zoom,
            height: area.height * cam.zoom
          }}
          className='marquee'
        />
      )}
      {editor && (
        <>
          {rawPoint && !active && (
            <div className='pin draft-pin' style={{ left: location.x, top: location.y }}>
              <MessageSquare />
            </div>
          )}
          <div ref={popupRef} className='comment-popup' style={popupStyle}>
            {editor}
          </div>
        </>
      )}
      {a && b && (
        <svg className='measure'>
          <line x1={a.x} x2={b.x} y1={a.y} y2={b.y} />
          <text x={(a.x + b.x) / 2} y={(a.y + b.y) / 2 - 6}>
            {Math.round(Math.hypot(a.x - b.x, a.y - b.y) / cam.zoom)} px
          </text>
        </svg>
      )}
      {mark &&
        threads.map((t, i) => {
          if (t.target.type === 'DOCUMENT' || t.target.pageId !== pageId || t.status === 'resolved')
            return null;
          const pos = anchor(t.target, scene);
          if (!pos) return null;
          const p = screen(pos, cam);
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
            <Icon title='Zoom out' onClick={() => zoom(0.8)}>
              <Minus />
            </Icon>
            <button title='Actual size' onClick={() => zoom(1 / cam.zoom)}>
              {Math.round(cam.zoom * 100)}%
            </button>
            <Icon title='Zoom in' onClick={() => zoom(1.25)}>
              <Plus />
            </Icon>
            <Icon title='Fit (0)' onClick={() => setAuto(true)}>
              <Maximize />
            </Icon>
          </div>,
          controls
        )}
      <div className='float toolbar'>
        {tools.map(([key, label, I]) => (
          <Icon
            key={key}
            active={tool === key}
            title={`${label} (${key.toUpperCase()})`}
            onClick={() => change(key)}
          >
            <I />
          </Icon>
        ))}
        <i />
        <Icon title='Toggle theme' onClick={switchTheme}>
          {dark ? <Sun /> : <Moon />}
        </Icon>
      </div>
    </main>
  );
};
