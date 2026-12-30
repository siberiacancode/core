import type { Options } from '../src';

import { analyze, severities } from '../src';
import { formatReport } from './helpers/formatReport';

interface ReportOptions extends Options {
  cwd?: string;
  failOn?: string[];
  json?: boolean;
}

const allowedLevels: readonly string[] = severities;

export const report = async ({ failOn, json, ...options }: ReportOptions) => {
  if (failOn && (!failOn.length || failOn.some((level) => !allowedLevels.includes(level)))) {
    throw new Error('Invalid --fail-on level');
  }

  const analysis = await analyze(options);
  const failed = analysis.vulnerabilities.some(({ severity }) => failOn?.includes(severity));

  return {
    output: json ? JSON.stringify(analysis) : formatReport(analysis),
    code: analysis.errors.length ? 2 : failed ? 1 : 0
  };
};
