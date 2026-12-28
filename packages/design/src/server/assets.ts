import { createHash } from 'node:crypto';
import { realpath, stat } from 'node:fs/promises';
import { extname, resolve } from 'node:path';

import { localImage } from '../engine/images.ts';

export const assetName = (data: string | Uint8Array, extension: string) =>
  createHash('sha256').update(data).digest('hex') + extension.toLowerCase();

export function imageExtension(bytes: Uint8Array) {
  if ([137, 80, 78, 71, 13, 10, 26, 10].every((value, i) => bytes[i] === value)) return '.png';
  if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return '.jpg';
  throw new Error('Expected PNG or JPEG image data');
}

export type RegisterAsset = (path: string, name: string) => string;

export async function resolveImages(
  directory: string,
  images: Record<string, string>,
  register: RegisterAsset,
  report?: (ref: string, message: string) => void
) {
  const root = await realpath(directory);
  const resolved: Record<string, string> = Object.create(null);
  for (const [ref, value] of Object.entries(images)) {
    try {
      if (!localImage.test(value))
        throw new Error(`Run core-design images to download ${ref} first`);
      const path = resolve(root, value);
      if ((await realpath(path)) !== path) throw new Error(`Symlinks are unsupported: ${value}`);
      const file = await stat(path);
      if (!file.isFile()) throw new Error(`Expected image file: ${value}`);
      const name = assetName(JSON.stringify([path, file.size, file.mtimeMs]), extname(path));
      resolved[ref] = register(path, name);
    } catch (error) {
      if (!report) throw error;
      report(ref, String(error));
    }
  }
  return resolved;
}
