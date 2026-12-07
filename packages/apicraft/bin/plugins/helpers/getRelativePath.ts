import nodePath from 'node:path';

export const getRelativePath = (from: string, to: string) => {
  const path = nodePath.relative(from, to).split(nodePath.sep).join('/');
  const segments = path.split('/');

  if (!path.startsWith('..') && !path.startsWith('.') && segments.length === 1) {
    return `./${path}`;
  }

  return path;
};
