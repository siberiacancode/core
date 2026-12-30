import process from 'node:process';
import { diff, gt, major, maxSatisfying, prerelease, satisfies, valid } from 'semver';

import type { PackageMetadata } from '../api/npm';
import type { AnalysisError, Dependency, Options } from '../types';

import { createRegistryClient } from '../api/npm';
import { concurrent, getErrorMessage } from '../utils/helpers';

const DAY = 86_400_000;

type VersionDrift = 'major' | 'minor' | 'none' | 'other' | 'patch';

const getVersionDrift = (current: string, latest: string): VersionDrift => {
  if (current === latest) return 'none';
  if (gt(current, latest)) return 'other';

  const change = diff(current, latest)?.replace(/^pre/, '');

  return change === 'major' || change === 'minor' || change === 'patch' ? change : 'other';
};

function getPackageFreshness(
  dependency: Dependency,
  metadata: PackageMetadata,
  options: Options,
  now: number
) {
  const { name, version: current, direct } = dependency;
  const latest = metadata['dist-tags'].latest;

  if (!valid(latest) || !metadata.versions[latest] || !metadata.versions[current])
    throw new Error('Missing version metadata');

  const versions = Object.keys(metadata.versions).filter((v) => valid(v) && !prerelease(v));
  const published = (v: string) => Date.parse(metadata.time?.[v] ?? '');

  const compatible = (v: string) => {
    const range = metadata.versions[v].engines?.node;

    return !range || satisfies(options.nodeVersion ?? process.versions.node, range);
  };

  const eligible = versions.filter(
    (v) =>
      !metadata.versions[v].deprecated &&
      compatible(v) &&
      (!options.maturityPeriod || published(v) <= now - options.maturityPeriod * DAY)
  );

  const delta = published(latest) - published(current);

  return {
    name,
    current,
    latest,
    drift: getVersionDrift(current, latest),
    releasesBehind: versions.filter((version) => gt(version, current) && !gt(version, latest))
      .length,
    patch: maxSatisfying(versions, `~${current}`),
    minor: maxSatisfying(versions, `>=${current} <${major(current) + 1}.0.0`),
    declarations: direct.map((entry) => {
      const range = entry.range;

      return {
        ...entry,
        wanted: range ? maxSatisfying(versions, range) : null,
        recommended: range
          ? maxSatisfying(
              eligible.filter((v) => !gt(current, v)),
              range
            )
          : null
      };
    }),
    deprecated: metadata.versions[current].deprecated ?? null,
    latestNode: metadata.versions[latest].engines?.node ?? null,
    latestCompatible: compatible(latest),
    ageDays: Number.isFinite(published(latest))
      ? Math.floor((now - published(latest)) / DAY)
      : null,
    libYear: Number.isFinite(delta) ? +(Math.max(0, delta) / (365.25 * DAY)).toFixed(3) : null
  };
}

export async function analyzeFreshness(dependencies: Dependency[], options: Options = {}) {
  const client = createRegistryClient(options.registry);
  const errors: AnalysisError[] = [];
  const now = Date.now();

  const grouped = Map.groupBy(
    dependencies.filter((dep) => dep.direct.length),
    (dep) => dep.name
  );

  const results = await concurrent([...grouped], async ([name, items]) => {
    try {
      const metadata = await client.getPackageMetadata(name);

      return items.map((dep) => getPackageFreshness(dep, metadata, options, now));
    } catch (error) {
      errors.push({ source: 'registry', target: name, message: getErrorMessage(error) });

      return [];
    }
  });

  const packages = results.flat();
  const counts = { major: 0, minor: 0, patch: 0, none: 0, other: 0 };
  let libYear = 0;

  for (const entry of packages) {
    counts[entry.drift]++;
    libYear += entry.libYear ?? 0;
  }

  return {
    packages,
    errors,
    summary: {
      scanned: packages.length,
      ...counts,
      libYear: +libYear.toFixed(3),
      deprecated: packages.filter((dep) => dep.deprecated).length
    }
  };
}
