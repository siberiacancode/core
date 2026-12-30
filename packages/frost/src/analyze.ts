import process from 'node:process';
import { valid } from 'semver';

import type { AnalyzeOptions } from './types';

import { analyzeDependencies, analyzeFreshness, analyzeVulnerabilities } from './analyzers';
import { readProject } from './utils/helpers';

export async function analyze(options: AnalyzeOptions = {}) {
  const started = Date.now();

  if (
    options.maturityPeriod !== undefined &&
    (!Number.isSafeInteger(options.maturityPeriod) || options.maturityPeriod < 0)
  )
    throw new Error('Expected a non-negative number of days');

  if (options.nodeVersion && !valid(options.nodeVersion)) throw new Error('Invalid Node version');

  const files = 'lockFile' in options ? options : await readProject(options.cwd);
  const { packageManager, packages, duplicates, errors, summary } = analyzeDependencies(
    files,
    options
  );

  const [freshness, vulnerabilities] = await Promise.all([
    analyzeFreshness(packages, options),
    analyzeVulnerabilities(packages, options)
  ]);

  return {
    schemaVersion: 1 as const,
    createdAt: new Date(started).toISOString(),
    duration: Date.now() - started,
    project: {
      name: files.packageJson.name ?? 'unknown',
      version: files.packageJson.version ?? null,
      packageManager,
      nodeVersion: options.nodeVersion ?? process.versions.node
    },
    summary: {
      dependencies: summary,
      freshness: freshness.summary,
      vulnerabilities: vulnerabilities.summary
    },
    dependencies: { packages, duplicates },
    freshness: freshness.packages,
    vulnerabilities: vulnerabilities.found,
    errors: [...errors, ...freshness.errors, ...vulnerabilities.errors]
  };
}

export type AnalysisReport = Awaited<ReturnType<typeof analyze>>;
