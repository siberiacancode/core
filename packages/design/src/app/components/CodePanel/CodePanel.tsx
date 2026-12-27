import { Button } from '@base-ui/react/button';
import { Menu } from '@base-ui/react/menu';
import { useResizeObserver, useWindowEvent } from '@siberiacancode/reactuse';
import { strToU8, zipSync } from 'fflate';
import { Check, CodeXml, Copy, Download, Ellipsis, Eye, Terminal, X } from 'lucide-react';
import Prism from 'prismjs';
import { useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import type { generateCode } from '@/codegen/index';
import type { SceneNode } from '@/engine/scene';
import type { Format } from '@/formats';

import { useViewerRoot } from '@/app/root';
import { IconButton } from '@/components/ui/icon-button';
import { cssOption, formats } from '@/formats';

import type { UseCodePanelParams } from './hooks';

import { useCodePanel } from './hooks';

import 'prismjs/components/prism-typescript';
import 'prismjs/components/prism-jsx';
import 'prismjs/components/prism-tsx';

const quote = (s: string) => `'${s.replaceAll("'", "'\\''")}'`;
type Output = Awaited<ReturnType<typeof generateCode>>;
function download({ files, assets }: Output) {
  const data = zipSync({
    ...Object.fromEntries(Object.entries(files).map(([name, value]) => [name, strToU8(value)])),
    ...Object.fromEntries(
      Object.entries(assets).map(([path, uri]) => [
        path,
        Uint8Array.from(atob(uri.split(',')[1]), (c) => c.charCodeAt(0))
      ])
    )
  });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([new Uint8Array(data)], { type: 'application/zip' }));
  a.download = 'design-code.zip';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
interface PreviewProps {
  html: string;
  node: SceneNode;
  close: () => void;
}
const Preview = ({ node, html, close }: PreviewProps) => {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const previewContainer = useViewerRoot().querySelector('main')!;
  const [actual, setActual] = useState(false);
  useResizeObserver(ref, ([entry]) => setSize(entry.contentRect));
  useWindowEvent('keydown', (e) => {
    if (e.key === 'Escape') close();
  });
  const width = Math.max(1, Math.ceil(node.box.width));
  const height = Math.max(1, Math.ceil(node.box.height));
  const scale = actual
    ? 1
    : Math.max(0, Math.min(1, (size.width - 36) / width, (size.height - 36) / height));
  return createPortal(
    <div className='code-preview'>
      <div className='preview-head'>
        <strong>Preview</strong>
        <span>
          {width} × {height}
        </span>
        <Button onClick={() => setActual(!actual)}>{actual ? 'Fit' : '100%'}</Button>
        <IconButton title='Close preview' onClick={close}>
          <X />
        </IconButton>
      </div>
      <div ref={ref} className='preview-scroll'>
        <div
          style={{
            width: width * scale,
            height: height * scale,
            overflow: 'hidden',
            margin: 'auto',
            flexShrink: 0
          }}
        >
          <iframe
            style={{
              width,
              height,
              transform: `scale(${scale})`,
              transformOrigin: 'top left'
            }}
            sandbox=''
            srcDoc={html}
            title='Design preview'
          />
        </div>
      </div>
    </div>,
    previewContainer
  );
};
interface SourceProps {
  file: string;
  source: string;
}
const Source = ({ file, source }: SourceProps) => {
  const lang = file.endsWith('css') ? 'css' : file.endsWith('tsx') ? 'tsx' : 'markup';
  const first = source.slice(0, 4800);
  const html = useMemo(() => Prism.highlight(first, Prism.languages[lang], lang), [first, lang]);
  return (
    <pre key={file}>
      {/* eslint-disable-next-line react/dom-no-dangerously-set-innerhtml -- Prism escapes source text before highlighting. */}
      <span dangerouslySetInnerHTML={{ __html: html }} />
      {source.slice(first.length)}
    </pre>
  );
};
export const CodePanel = (props: UseCodePanelParams) => {
  const menuContainer = useViewerRoot().querySelector<HTMLElement>('.app') ?? undefined;
  const { node, copy, path } = props;
  const { state, functions } = useCodePanel(props);
  if (!node)
    return (
      <div className='code-empty'>
        <CodeXml />
        <strong>Select a single layer or frame</strong>
        <span>Choose it on the canvas or in Layers to see its code.</span>
      </div>
    );
  const files = state.result?.files ?? {};
  const name = state.file in files ? state.file : Object.keys(files)[0];
  return (
    <div className={state.wrap ? 'code-panel wrap' : 'code-panel'}>
      <div className='code-bar'>
        <select
          aria-label='Code format'
          value={state.format}
          onChange={(e) => functions.setFormat(e.target.value as Format)}
        >
          {Object.entries(formats).map(([id, f]) => (
            <option key={id} value={id}>
              {f.label}
            </option>
          ))}
        </select>
        <IconButton
          active={state.preview}
          title={state.preview ? 'Canvas' : 'Preview'}
          onClick={() => state.result && functions.setPreview(!state.preview)}
        >
          <Eye />
        </IconButton>
        <Menu.Root>
          <Menu.Trigger aria-label='Code options' className='icon'>
            <Ellipsis />
          </Menu.Trigger>
          <Menu.Portal container={menuContainer}>
            <Menu.Positioner align='end' className='menu-position' sideOffset={5}>
              <Menu.Popup className='layer-menu'>
                <Menu.Item onClick={() => functions.setLayout('exact')}>
                  Exact layout {state.layout === 'exact' && <Check className='end' />}
                </Menu.Item>
                <Menu.Item onClick={() => functions.setLayout('adaptive')}>
                  Adaptive layout {state.layout === 'adaptive' && <Check className='end' />}
                </Menu.Item>
                <Menu.Item onClick={() => functions.setWrap((v) => !v)}>
                  Wrap lines {state.wrap && <Check className='end' />}
                </Menu.Item>
                <Menu.Separator />
                <Menu.Item
                  onClick={() =>
                    copy(
                      `pnpm --silent run cli export ${quote(path)} --node ${quote(
                        node.id
                      )} --framework ${formats[state.format].framework} --css ${cssOption(state.format)} --layout ${state.layout}`
                    )
                  }
                >
                  <Terminal />
                  Copy CLI command
                </Menu.Item>
                <Menu.Item
                  disabled={!state.result}
                  onClick={() => state.result && download(state.result)}
                >
                  <Download />
                  Download ZIP
                </Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      </div>
      {state.result ? (
        <>
          <div className='code-files'>
            <select
              aria-label='Source file'
              value={name}
              onChange={(e) => functions.setFile(e.target.value)}
            >
              {Object.keys(files).map((f) => (
                <option key={f}>{f}</option>
              ))}
            </select>
            <IconButton title='Copy file' onClick={() => copy(files[name])}>
              <Copy />
            </IconButton>
          </div>
          <Source file={name} source={files[name]} />
          {state.preview && (
            <Preview
              html={
                props.fontCss
                  ? state.result.preview.replace('<style>', `<style>${props.fontCss}`)
                  : state.result.preview
              }
              close={() => functions.setPreview(false)}
              node={node}
            />
          )}
        </>
      ) : (
        <span>{state.error ? 'Could not generate code for this layer.' : 'Generating…'}</span>
      )}
    </div>
  );
};
