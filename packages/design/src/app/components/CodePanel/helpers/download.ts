import { strToU8, zipSync } from 'fflate';

import type { generateCode } from '@/codegen/index';

export const quote = (s: string) => `'${s.replaceAll("'", "'\\''")}'`;
type Output = Awaited<ReturnType<typeof generateCode>>;
export function download({ files, assets }: Output) {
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
