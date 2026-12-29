import { describe, expect, it } from 'vitest';

import { files } from '../../test/fixtures/project';
import { useTestApi } from '../../test/fixtures/useTestApi';
import { analyzeDependencies } from './analyzeDependencies';
import { analyzeFreshness } from './analyzeFreshness';

describe('analyzeFreshness', () => {
  const api = useTestApi();
  const { packages } = analyzeDependencies(files);

  it('Should respect version ranges, release age and Node compatibility', async () => {
    const result = await analyzeFreshness(packages, {
      ...api,
      maturityPeriod: 7,
      nodeVersion: '22.0.0'
    });
    expect(result.errors).toEqual([]);
    expect(result.packages[0]).toMatchObject({
      current: '1.0.0',
      drift: 'major',
      patch: '1.0.1',
      minor: '1.1.0',
      latestCompatible: false,
      declarations: [{ wanted: '1.1.0', recommended: '1.0.1' }]
    });
    expect(result.packages[1].declarations[0].recommended).toBeNull();
  });

  it('Should count direct versions only and allow fresh releases by default', async () => {
    const result = await analyzeFreshness(packages, api);
    expect(result.summary).toMatchObject({ major: 1, none: 1, scanned: 2 });
    expect(result.packages[0].declarations[0].recommended).toBe('1.1.0');
  });
});
