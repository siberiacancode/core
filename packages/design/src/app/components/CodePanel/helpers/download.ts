import { strToU8, zipSync } from 'fflate';

import type { generateCode } from '@/codegen/index';

export const quote = (s: string) => `'${s.replaceAll("'", "'\\''")}'`;
type Output = Awaited<ReturnType<typeof generateCode>>;
export async function download({ files, assets }: Output) {
  const entries: Record<string, Uint8Array> = Object.fromEntries(
    Object.entries(files).map(([name, value]) => [name, strToU8(value)])
  );
  await Promise.all(
    Object.entries(assets).map(async ([path, url]) => {
      const response = await fetch(url);
      if (!response.ok) throw new Error(`Could not load ${path}`);
      entries[path] = new Uint8Array(await response.arrayBuffer());
    })
  );
  const data = zipSync(entries);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([new Uint8Array(data)], { type: 'application/zip' }));
  a.download = 'design-code.zip';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
