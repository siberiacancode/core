import { useEffect, useMemo, useState } from 'react';

import type { CodeOptions } from '@/codegen/index';
import type { SceneNode } from '@/engine/scene';
import type { Format } from '@/formats';

import { generateCode } from '@/codegen/index';
import { formats } from '@/formats';

import { download } from '../helpers';

export interface UseCodePanelParams {
  fontCss?: string;
  node?: SceneNode;
  path: string;
  copy: (s: string) => void;
}
type Output = Awaited<ReturnType<typeof generateCode>>;

export const useCodePanel = ({ node, fontCss }: UseCodePanelParams) => {
  const [format, setFormat] = useState<Format>('react-tailwind');
  const [layout, setLayout] = useState<CodeOptions['layout']>('exact');
  const [wrap, setWrap] = useState(false);
  const [result, setResult] = useState<Output>();
  const [file, setFile] = useState('');
  const [preview, setPreview] = useState(false);
  const [error, setError] = useState(false);
  const request = useMemo(
    () => ({ node, format, layout, fontCss }),
    [node, format, layout, fontCss]
  );
  const [previousRequest, setPreviousRequest] = useState(request);
  if (previousRequest !== request) {
    setPreviousRequest(request);
    if (!node) setPreview(false);
    setError(false);
    setResult(undefined);
    setFile('');
  }
  useEffect(() => {
    if (!node) return;
    let current = true;
    generateCode(node, { ...formats[format], layout }, fontCss).then(
      (r) => {
        if (current) setResult(r);
      },
      () => {
        if (current) setError(true);
      }
    );

    return () => {
      current = false;
    };
  }, [node, format, layout, fontCss]);

  const downloadZip = async () => {
    if (!result) return;
    setError(false);
    try {
      await download(result);
    } catch {
      setError(true);
    }
  };

  return {
    state: { format, layout, wrap, result, file, preview, error },
    functions: { downloadZip, setFormat, setLayout, setWrap, setFile, setPreview }
  };
};
