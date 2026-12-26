import { Button } from '@base-ui/react/button';
import { Download, Minus, Plus } from 'lucide-react';
import { useEffect, useState } from 'react';

import { Icon } from '@/components/ui/icon';

import type { SceneNode } from '../index.ts';

import { bounds, rasterSelection } from '../index.ts';

export const ExportPanel = ({ nodes }: { nodes: SceneNode[] }) => {
  const [format, setFormat] = useState<'jpeg' | 'png'>('png');
  const [scale, setScale] = useState(1);
  const [enabled, setEnabled] = useState(true);
  const [preview, setPreview] = useState(false);
  const [src, setSrc] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const name = nodes.length === 1 ? nodes[0].source.name : 'Selection';
  const box = bounds(nodes);

  useEffect(() => {
    let disposed = false;
    let url = '';
    setSrc('');
    setError('');
    if (preview && enabled)
      rasterSelection(nodes, Math.min(scale, 520 / Math.max(1, box.width, box.height)), format)
        .then((blob) => {
          if (!disposed) {
            url = URL.createObjectURL(blob);
            setSrc(url);
          }
        })
        .catch((e) => {
          if (!disposed) setError(e.message);
        });
    return () => {
      disposed = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [preview, enabled, scale, format, nodes, box.width, box.height]);
  async function download() {
    setBusy(true);
    setError('');
    try {
      await downloadSelection(nodes, scale, format);
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className='export'>
      <h3>
        Export
        <Icon title={enabled ? 'Remove export' : 'Add export'} onClick={() => setEnabled(!enabled)}>
          {enabled ? <Minus /> : <Plus />}
        </Icon>
      </h3>
      {enabled && (
        <>
          <div className='formats'>
            <select
              aria-label='Export scale'
              value={scale}
              onChange={(e) => setScale(Number(e.target.value))}
            >
              {[0.5, 1, 1.5, 2, 3, 4].map((v) => (
                <option key={v} value={v}>
                  {v}×
                </option>
              ))}
            </select>
            <select
              aria-label='Export format'
              value={format}
              onChange={(e) => setFormat(e.target.value === 'png' ? 'png' : 'jpeg')}
            >
              <option value='png'>PNG</option>
              <option value='jpeg'>JPEG</option>
            </select>
            <small>
              {Math.ceil(box.width * scale)} × {Math.ceil(box.height * scale)}
            </small>
          </div>
          <Button className='outline' disabled={busy} onClick={download}>
            <Download />
            <span>{busy ? 'Exporting…' : `Export ${name}`}</span>
          </Button>
          <details onToggle={(e) => setPreview(e.currentTarget.open)}>
            <summary>Preview</summary>
            {src && <img alt='Export preview' src={src} />}
          </details>
          {error && <p role='alert'>{error}</p>}
        </>
      )}
    </section>
  );
};

export async function downloadSelection(nodes: SceneNode[], scale: number, format: 'jpeg' | 'png') {
  const name = nodes.length === 1 ? nodes[0].source.name : 'Selection';
  const blob = await rasterSelection(nodes, scale, format);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${name.replace(/[\\/:*?"<>|]/g, '-') || 'Selection'}@${scale}x.${format}`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}
