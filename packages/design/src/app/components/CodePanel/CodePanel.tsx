import { Menu } from '@base-ui/react/menu';
import { Check, CodeXml, Copy, Download, Ellipsis, Eye, Terminal } from 'lucide-react';

import type { Format } from '@/formats';

import { useViewerRoot } from '@/app/root';
import { IconButton } from '@/components/ui/icon-button';
import { cssOption, formats } from '@/formats';

import type { UseCodePanelParams } from './hooks';

import { Preview, Source } from './components';
import { download, quote } from './helpers';
import { useCodePanel } from './hooks';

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
