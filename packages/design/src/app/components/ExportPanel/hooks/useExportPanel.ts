import { useEffect, useMemo, useState } from 'react';

import type { SceneNode } from '@/index';

import { bounds, rasterSelection } from '@/index';

import { downloadSelection } from '../downloadSelection';

export interface UseExportPanelParams {
  nodes: SceneNode[];
}

export const useExportPanel = ({ nodes }: UseExportPanelParams) => {
  const [format, setFormat] = useState<'jpeg' | 'png'>('png');
  const [scale, setScale] = useState(1);
  const [enabled, setEnabled] = useState(true);
  const [preview, setPreview] = useState(false);
  const [src, setSrc] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const name = nodes.length === 1 ? nodes[0].source.name : 'Selection';
  const box = bounds(nodes);

  const request = useMemo(
    () => ({ nodes, preview, enabled, scale, format }),
    [nodes, preview, enabled, scale, format]
  );
  const [previousRequest, setPreviousRequest] = useState(request);
  if (previousRequest !== request) {
    setPreviousRequest(request);
    setSrc('');
    setError('');
  }
  useEffect(() => {
    let disposed = false;
    let url = '';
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

  return {
    state: { format, scale, enabled, src, error, busy, name, box },
    functions: { setFormat, setScale, setEnabled, setPreview, download }
  };
};
