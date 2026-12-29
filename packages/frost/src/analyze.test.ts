import { describe, expect, it } from 'vitest';

import { cwd, files } from '../test/fixtures/project';
import { useTestApi } from '../test/fixtures/useTestApi';
import { analyze } from './analyze';

describe('analyze', () => {
  const api = useTestApi();

  it('Should return a JSON-safe report from in-memory project files', async () => {
    const report = await analyze({ ...files, ...api });
    expect(report.errors).toEqual([]);
    expect(report.schemaVersion).toBe(1);
    expect(report.project).toMatchObject({ name: 'app', packageManager: 'pnpm' });
    expect(report.summary.dependencies).toEqual({
      total: 3,
      direct: 2,
      transitive: 1,
      duplicates: 1,
      workspaces: 1
    });
    expect(report.summary.vulnerabilities.scanned).toBe(3);
    expect(JSON.parse(JSON.stringify(report))).toEqual(report);
  });

  it('Should keep freshness results when OSV is unavailable', async () => {
    const report = await analyze({ ...files, ...api, osvUrl: `${api.osvUrl}/unavailable` });
    expect(report.errors).toMatchObject([{ source: 'osv' }]);
    expect(report.summary.vulnerabilities.scanned).toBe(0);
    expect(report.freshness).toHaveLength(2);
  });

  it('Should keep OSV findings when the registry is unavailable', async () => {
    const report = await analyze({ ...files, ...api, registry: `${api.registry}/unavailable` });
    expect(report.errors).toMatchObject([{ source: 'registry', target: 'lib' }]);
    expect(report.summary.freshness.scanned).toBe(0);
    expect(report.summary.vulnerabilities.total).toBe(1);
  });

  it('Should reject invalid settings before reading any project files', async () => {
    await expect(analyze({ maturityPeriod: -1 })).rejects.toThrow('non-negative');
    await expect(analyze({ nodeVersion: 'latest' })).rejects.toThrow('Invalid Node version');
  });
});

describe('analyze project sources', () => {
  const api = useTestApi();

  it('Should produce the same filtered report from a directory and in-memory files', async () => {
    const options = {
      ...api,
      production: true,
      include: ['lib', 'helper'],
      exclude: ['helper'],
      maturityPeriod: 7
    };
    const local = await analyze({ cwd, ...options });
    const remote = await analyze({ ...files, ...options });
    expect(local.errors).toEqual([]);
    expect(local.summary.dependencies.total).toBe(1);
    expect(local).toEqual({
      ...remote,
      createdAt: expect.any(String),
      duration: expect.any(Number)
    });
  });
});
