import { gt, minSatisfying, valid } from 'semver';

import type { Advisory } from '../api/osv';
import type { AnalysisError, Dependency, Options, Severity } from '../types';

import { createOsvClient } from '../api/osv';
import { severities } from '../types';
import { concurrent, getErrorMessage } from '../utils/helpers';

const BATCH_SIZE = 500;

function getFinding(dep: Dependency, advisory: Advisory) {
  const { name, version, path } = dep;

  const fixes =
    advisory.affected
      ?.filter((a) => a.package?.ecosystem === 'npm' && a.package.name === name)
      .flatMap((a) => a.ranges ?? [])
      .flatMap((range) => range.events)
      .map((event) => event.fixed)
      .filter((v): v is string => !!v && !!valid(v) && gt(v, version)) ?? [];

  const fixedVersion = minSatisfying(fixes, `>${version}`);

  const label = advisory.database_specific?.severity?.toLowerCase();
  const severity: Severity =
    label === 'medium' ? 'moderate' : (severities.find((s) => s === label) ?? 'unknown');

  const recommendation: 'review-or-replace' | 'review-parent' | 'update-direct' = !fixedVersion
    ? 'review-or-replace'
    : dep.direct.length
      ? 'update-direct'
      : 'review-parent';

  return {
    id: advisory.id,
    aliases: advisory.aliases ?? [],
    summary: advisory.summary ?? null,
    url: `https://osv.dev/vulnerability/${encodeURIComponent(advisory.id)}`,
    name,
    version,
    path,
    severity,
    fixedVersion,
    recommendation
  };
}

export async function analyzeVulnerabilities(dependencies: Dependency[], options: Options = {}) {
  const client = createOsvClient(options.osvUrl);
  const errors: AnalysisError[] = [];
  const matches = new Map<string, Set<Dependency>>();
  let scanned = 0;

  for (let i = 0; i < dependencies.length; i += BATCH_SIZE) {
    const batch = dependencies.slice(i, i + BATCH_SIZE);
    let pending = batch.map((dep) => ({ dep, token: '' }));

    try {
      while (pending.length) {
        const results = await client.queryBatch(pending);
        const next: typeof pending = [];

        results.forEach((result, index) => {
          const { dep, token } = pending[index];

          for (const { id } of result.vulns ?? []) {
            if (!id) throw new Error('Missing advisory id');

            const entries = matches.get(id) ?? new Set<Dependency>();
            entries.add(dep);
            matches.set(id, entries);
          }

          if (result.next_page_token) {
            if (result.next_page_token === token) throw new Error('Repeated OSV page');

            next.push({ dep, token: result.next_page_token });
          } else scanned++;
        });

        pending = next;
      }
    } catch (error) {
      errors.push({
        source: 'osv',
        target: `batch ${i / BATCH_SIZE + 1}`,
        message: getErrorMessage(error)
      });
    }
  }

  const results = await concurrent([...matches], async ([id, deps]) => {
    let advisory: Advisory = { id };

    try {
      advisory = await client.getAdvisory(id);
    } catch (error) {
      errors.push({ source: 'osv', target: id, message: getErrorMessage(error) });
    }

    return [...deps].map((dep) => getFinding(dep, advisory));
  });

  const found = results.flat();
  const counts = { critical: 0, high: 0, moderate: 0, low: 0, unknown: 0 };

  for (const item of found) counts[item.severity]++;

  found.sort((a, b) => severities.indexOf(a.severity) - severities.indexOf(b.severity));

  return {
    found,
    errors,
    summary: { scanned, total: found.length, uniqueAdvisories: matches.size, severities: counts }
  };
}
