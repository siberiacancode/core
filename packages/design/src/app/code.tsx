import { Button } from '@base-ui/react/button';
import { Menu } from '@base-ui/react/menu';
import { useResizeObserver, useWindowEvent } from '@siberiacancode/reactuse';
import { strToU8, zipSync } from 'fflate';
import { Check, CodeXml, Copy, Download, Ellipsis, Eye, Terminal, X } from 'lucide-react';
import Prism from 'prismjs';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import { Icon } from '@/components/ui/icon';

import type { CodeOptions } from '../codegen/index.ts';
import type { SceneNode } from '../engine/scene.ts';
import type { Format } from '../formats.ts';

import { generateCode } from '../codegen/index.ts';
import { cssOption, formats } from '../formats.ts';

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
const Preview = ({ node, html, close }: { node: SceneNode; html: string; close: () => void }) => {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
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
        <Icon title='Close preview' onClick={close}>
          <X />
        </Icon>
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
    document.querySelector('main')!
  );
};
const Source = ({ file, source }: { file: string; source: string }) => {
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
export const CodePanel = ({
  node,
  copy,
  path
}: {
  path: string;
  node?: SceneNode;
  copy: (s: string) => void;
}) => {
  const [format, setFormat] = useState<Format>('react-tailwind');
  const [layout, setLayout] = useState<CodeOptions['layout']>('exact');
  const [wrap, setWrap] = useState(false);
  const [result, setResult] = useState<Output>();
  const [file, setFile] = useState('');
  const [preview, setPreview] = useState(false);
  const [error, setError] = useState(false);
  useEffect(() => {
    let current = true;
    setError(false);
    setResult(undefined);
    setFile('');
    if (node)
      generateCode(node, { ...formats[format], layout }).then(
        (r) => {
          if (current) setResult(r);
        },
        () => {
          if (current) setError(true);
        }
      );
    else setPreview(false);
    return () => {
      current = false;
    };
  }, [node, format, layout]);
  if (!node)
    return (
      <div className='code-empty'>
        <CodeXml />
        <strong>Select a single layer or frame</strong>
        <span>Choose it on the canvas or in Layers to see its code.</span>
      </div>
    );
  const files = result?.files ?? {};
  const name = file in files ? file : Object.keys(files)[0];
  return (
    <div className={wrap ? 'code-panel wrap' : 'code-panel'}>
      <div className='code-bar'>
        <select
          aria-label='Code format'
          value={format}
          onChange={(e) => setFormat(e.target.value as Format)}
        >
          {Object.entries(formats).map(([id, f]) => (
            <option key={id} value={id}>
              {f.label}
            </option>
          ))}
        </select>
        <Icon
          active={preview}
          title={preview ? 'Canvas' : 'Preview'}
          onClick={() => result && setPreview(!preview)}
        >
          <Eye />
        </Icon>
        <Menu.Root>
          <Menu.Trigger aria-label='Code options' className='icon'>
            <Ellipsis />
          </Menu.Trigger>
          <Menu.Portal container={document.querySelector('.app') as HTMLElement}>
            <Menu.Positioner align='end' className='menu-position' sideOffset={5}>
              <Menu.Popup className='layer-menu'>
                <Menu.Item onClick={() => setLayout('exact')}>
                  Exact layout {layout === 'exact' && <Check className='end' />}
                </Menu.Item>
                <Menu.Item onClick={() => setLayout('adaptive')}>
                  Adaptive layout {layout === 'adaptive' && <Check className='end' />}
                </Menu.Item>
                <Menu.Item onClick={() => setWrap((v) => !v)}>
                  Wrap lines {wrap && <Check className='end' />}
                </Menu.Item>
                <Menu.Separator />
                <Menu.Item
                  onClick={() =>
                    copy(
                      `npm run --silent cli -- export ${quote(path)} --node ${quote(
                        node.id
                      )} --framework ${formats[format].framework} --css ${cssOption(format)} --layout ${layout}`
                    )
                  }
                >
                  <Terminal />
                  Copy CLI command
                </Menu.Item>
                <Menu.Item disabled={!result} onClick={() => result && download(result)}>
                  <Download />
                  Download ZIP
                </Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      </div>
      {result ? (
        <>
          <div className='code-files'>
            <select aria-label='Source file' value={name} onChange={(e) => setFile(e.target.value)}>
              {Object.keys(files).map((f) => (
                <option key={f}>{f}</option>
              ))}
            </select>
            <Icon title='Copy file' onClick={() => copy(files[name])}>
              <Copy />
            </Icon>
          </div>
          <Source file={name} source={files[name]} />
          {preview && <Preview close={() => setPreview(false)} html={result.preview} node={node} />}
        </>
      ) : (
        <span>{error ? 'Could not generate code for this layer.' : 'Generating…'}</span>
      )}
    </div>
  );
};
