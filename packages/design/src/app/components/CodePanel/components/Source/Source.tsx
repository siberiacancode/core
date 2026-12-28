import Prism from 'prismjs';
import { useMemo } from 'react';

import 'prismjs/components/prism-typescript';
import 'prismjs/components/prism-jsx';
import 'prismjs/components/prism-tsx';

interface SourceProps {
  file: string;
  source: string;
}
export const Source = ({ file, source }: SourceProps) => {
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
