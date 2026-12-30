import ansis, { Ansis } from 'ansis';
import process from 'node:process';

import type { Severity } from '../../src';

const enabled = !process.env.NO_COLOR && (process.stdout.isTTY || process.env.FORCE_COLOR);

export const color = enabled ? ansis : new Ansis(0);

export const severityColor = {
  critical: color.red.bold,
  high: color.level >= 2 ? color.hex('#ff963f') : color.redBright,
  moderate: color.yellow,
  low: color.blueBright,
  unknown: color.gray
} satisfies Record<Severity, Ansis>;

export const updateColor = {
  major: color.red,
  minor: color.cyan,
  patch: color.green,
  none: color.dim,
  other: color.gray
};

export const highlightVersion = (current: string, target: string | null) => {
  if (!target || target === current) return color.dim(target ?? '-');

  const [major, minor] = current.split('.');

  if (!target.startsWith(`${major}.`)) return updateColor.major.bold(target);

  const prefix = `${major}.${minor}.`;

  if (target.startsWith(prefix))
    return prefix + updateColor.patch.bold(target.slice(prefix.length));

  return `${major}.${updateColor.minor.bold(target.slice(major.length + 1))}`;
};
