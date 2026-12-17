import path from 'node:path';

export const getRelativePath = (from: string, to: string) => {
  const paths = path.win32.isAbsolute(from) && !path.posix.isAbsolute(from) ? path.win32 : path;
  const relative = paths.relative(from, to).replaceAll('\\', '/');
  if (paths.isAbsolute(relative)) throw new Error(`Cannot import across drives: ${from} -> ${to}`);
  return relative.startsWith('../') ? relative : `./${relative}`;
};
