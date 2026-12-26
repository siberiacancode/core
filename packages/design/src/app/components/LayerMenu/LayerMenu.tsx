import { Menu } from '@base-ui/react/menu';
import {
  ArrowUp,
  Braces,
  ChevronRight,
  CodeXml,
  Component,
  Copy,
  Download,
  Image,
  Link,
  MessageSquare,
  Scan,
  Tag,
  Type
} from 'lucide-react';
import { useState } from 'react';

import type { Point, SceneNode } from '@/index';

import { downloadSelection } from '@/app/components/ExportPanel';
import { features } from '@/app/features';
import { generateSource } from '@/codegen/index';
import { gradient } from '@/engine/paints';
import { rasterSelection } from '@/index';

export function cssForLayer(n: SceneNode) {
  const s = n.source;
  const t = s.style;
  const px = (v?: number) => (v === undefined ? undefined : `${Math.round(v * 100) / 100}px`);
  const weights = s.individualStrokeWeights;
  const css = {
    width: px(n.box.width),
    height: px(n.box.height),
    [s.type === 'TEXT' ? 'color' : 'background']: n.fill ?? gradient(s, n.box),
    'border-radius': s.type === 'ELLIPSE' ? '50%' : px(s.cornerRadius),
    border: n.stroke ? [px(s.strokeWeight ?? 1), 'solid', n.stroke].join(' ') : undefined,
    'border-width':
      n.stroke && weights
        ? [weights.top, weights.right, weights.bottom, weights.left].map(px).join(' ')
        : undefined,
    'font-family': t?.fontFamily ? JSON.stringify(t.fontFamily) : undefined,
    'font-size': px(t?.fontSize),
    'font-weight': t?.fontWeight,
    'line-height': px(t?.lineHeightPx),
    'letter-spacing': px(t?.letterSpacing),
    opacity: s.opacity,
    ...(['HORIZONTAL', 'VERTICAL'].includes(s.layoutMode ?? '')
      ? {
          display: 'flex',
          'flex-direction': s.layoutMode === 'VERTICAL' ? 'column' : 'row',
          gap: s.itemSpacing != null && s.itemSpacing >= 0 ? px(s.itemSpacing) : undefined,
          padding: [s.paddingTop, s.paddingRight, s.paddingBottom, s.paddingLeft]
            .map((v) => px(v ?? 0))
            .join(' ')
        }
      : {})
  };
  return Object.entries(css)
    .filter(([, v]) => v != null)
    .map(([k, v]) => `${k}: ${v};`)
    .join('\n');
}
export function copyData(nodes: SceneNode[], kind: 'css' | 'json' | 'name' | 'text') {
  if (kind === 'json')
    return JSON.stringify(
      nodes.length === 1 ? nodes[0].source : nodes.map((n) => n.source),
      null,
      2
    );
  if (kind === 'css')
    return nodes
      .map((n) =>
        nodes.length === 1
          ? cssForLayer(n)
          : `/* ${n.source.name.replaceAll('*/', '* /')} */\n${cssForLayer(n)}`
      )
      .join('\n\n');
  return nodes.map((n) => (kind === 'name' ? n.source.name : n.source.characters)).join('\n');
}
interface LayerMenuProps {
  nodes: SceneNode[];
  position: Point;
  close: () => void;
  comment: () => void;
  copy: (value: string) => void;
  copyLink: () => void;
  goToComponent?: () => void;
  notify: (msg: string) => void;
  parent: (id: string) => void;
  viewCode: () => void;
  zoom: () => void;
}
export const LayerMenu = ({
  viewCode,
  copyLink,
  goToComponent,
  notify,
  position,
  nodes,
  close,
  copy,
  parent,
  zoom,
  comment
}: LayerMenuProps) => {
  const n = nodes.at(-1)!;
  async function copyImage() {
    try {
      if (!navigator.clipboard?.write || typeof ClipboardItem === 'undefined')
        throw new Error('Clipboard unavailable');
      await navigator.clipboard.write([
        new ClipboardItem({ 'image/png': rasterSelection(nodes, 1, 'png') })
      ]);
      notify('Copied');
    } catch {
      notify('Image copy unavailable. Use Export PNG.');
    }
  }
  const anchor = { getBoundingClientRect: () => new DOMRect(position.x, position.y, 0, 0) };
  const action = (kind: Parameters<typeof copyData>[1]) => () => copy(copyData(nodes, kind));
  const mod = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl+';
  const [portal] = useState(() => ({
    container: document.querySelector<HTMLElement>('.app') ?? undefined
  }));
  return (
    <Menu.Root
      open
      modal={false}
      onOpenChange={(v) => {
        if (!v) close();
      }}
    >
      <Menu.Portal {...portal}>
        <Menu.Positioner
          align='start'
          anchor={anchor}
          className='menu-position'
          collisionPadding={8}
          side='bottom'
        >
          <Menu.Popup aria-label='Layer actions' className='layer-menu' finalFocus={false}>
            <Menu.Item onClick={action('json')}>
              <Copy />
              Copy<kbd>{mod}C</kbd>
            </Menu.Item>
            {nodes.length === 1 && (
              <>
                <Menu.Item onClick={copyLink}>
                  <Link />
                  Copy link
                </Menu.Item>
                {goToComponent && (
                  <Menu.Item onClick={goToComponent}>
                    <Component />
                    Go to component
                  </Menu.Item>
                )}
                <Menu.Item onClick={viewCode}>
                  <CodeXml />
                  View code
                </Menu.Item>
              </>
            )}
            <Menu.SubmenuRoot>
              <Menu.SubmenuTrigger>
                {' '}
                <CodeXml />
                Copy as
                <ChevronRight className='end' />
              </Menu.SubmenuTrigger>
              <Menu.Portal {...portal}>
                <Menu.Positioner className='menu-position' collisionPadding={8} sideOffset={4}>
                  <Menu.Popup aria-label='Copy as' className='layer-menu'>
                    <Menu.Item onClick={action('css')}>
                      <CodeXml />
                      CSS<kbd>{mod}Alt+C</kbd>
                    </Menu.Item>
                    <Menu.Item onClick={action('json')}>
                      <Braces />
                      JSON
                    </Menu.Item>
                    {nodes.length === 1 && (
                      <>
                        {(['html', 'react'] as const).map((framework) => (
                          <Menu.Item
                            key={framework}
                            onClick={() => {
                              const source = generateSource(n, { framework, styles: 'tailwind' });
                              copy(framework === 'html' ? source.markup : source.code);
                            }}
                          >
                            <CodeXml />
                            {framework === 'html' ? 'HTML' : 'React'} + Tailwind
                          </Menu.Item>
                        ))}
                      </>
                    )}
                    <Menu.Item onClick={copyImage}>
                      <Image />
                      PNG
                    </Menu.Item>
                    <Menu.Item onClick={action('name')}>
                      <Tag />
                      Layer name
                    </Menu.Item>
                    {nodes.every((n) => n.source.type === 'TEXT') && (
                      <Menu.Item onClick={action('text')}>
                        <Type />
                        Text
                      </Menu.Item>
                    )}
                  </Menu.Popup>
                </Menu.Positioner>
              </Menu.Portal>
            </Menu.SubmenuRoot>
            <Menu.SubmenuRoot>
              <Menu.SubmenuTrigger>
                <Download />
                Export
                <ChevronRight className='end' />
              </Menu.SubmenuTrigger>
              <Menu.Portal {...portal}>
                <Menu.Positioner className='menu-position' collisionPadding={8} sideOffset={4}>
                  <Menu.Popup aria-label='Export' className='layer-menu'>
                    {(['png', 'jpeg'] as const).map((f) => (
                      <Menu.Item
                        key={f}
                        onClick={() =>
                          downloadSelection(nodes, 1, f).catch((e) => notify(String(e)))
                        }
                      >
                        {f.toUpperCase()}
                        <kbd>1×</kbd>
                      </Menu.Item>
                    ))}
                  </Menu.Popup>
                </Menu.Positioner>
              </Menu.Portal>
            </Menu.SubmenuRoot>
            {nodes.length === 1 && (
              <>
                <Menu.Separator />
                <Menu.Item onClick={zoom}>
                  <Scan />
                  Zoom to selection
                </Menu.Item>
                {n.parent && (
                  <Menu.Item onClick={() => parent(n.parent!.id)}>
                    <ArrowUp />
                    Select parent
                  </Menu.Item>
                )}
                {features.comments && (
                  <Menu.Item onClick={comment}>
                    <MessageSquare />
                    Add comment
                  </Menu.Item>
                )}
              </>
            )}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
};
