import { describe, expect, it } from 'vitest';

import { files } from '../../test/fixtures/project';
import { useTestApi } from '../../test/fixtures/useTestApi';
import { analyzeDependencies } from './analyzeDependencies';
import { analyzeVulnerabilities } from './analyzeVulnerabilities';

describe('analyzeVulnerabilities', () => {
  const api = useTestApi();
  const { packages } = analyzeDependencies(files);
  it('Should follow OSV pagination and preserve the path to a transitive finding', async () => {
    const result = await analyzeVulnerabilities(packages, api);
    expect(result.errors).toEqual([]);
    expect(result.summary).toMatchObject({
      scanned: 3,
      total: 1,
      uniqueAdvisories: 1,
      severities: { high: 1 }
    });
    expect(result.found).toMatchObject([
      {
        name: 'helper',
        severity: 'high',
        aliases: ['CVE-test'],
        fixedVersion: '1.0.2',
        recommendation: 'review-parent',
        path: ['.', 'lib@1.0.0', 'helper@1.0.0']
      }
    ]);
  });
});
