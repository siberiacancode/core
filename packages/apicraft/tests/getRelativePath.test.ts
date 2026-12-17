import nodePath from 'node:path';
import { describe, expect, it } from 'vitest';

import { getRelativePath } from '../bin/plugins/helpers/getRelativePath';

describe('getRelativePath', () => {
  it('should return a relative path with forward slashes', () => {
    const from = nodePath.resolve('generated', 'requests', 'user');
    const to = nodePath.resolve('generated', 'types.gen');

    expect(getRelativePath(from, to)).toBe('../../types.gen');
  });

  it('should prefix paths in the same directory with ./', () => {
    const from = nodePath.resolve('generated');
    const to = nodePath.resolve('generated', 'types.gen');

    expect(getRelativePath(from, to)).toBe('./types.gen');
  });

  it('should normalize nested paths', () => {
    const from = nodePath.resolve('generated');
    const to = nodePath.resolve('generated', 'requests', 'user.gen');

    expect(getRelativePath(from, to)).toBe('requests/user.gen');
  });
});
