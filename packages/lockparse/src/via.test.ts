import { describe, expect, it } from 'vitest';

import workspace from '../test/fixtures/workspace.json';
import { parse } from './parse';
import { findVia, formatVia } from './via';

describe('findVia', () => {
  const graph = parse(
    JSON.stringify({
      ...workspace,
      packages: {
        ...workspace.packages,
        '': { ...workspace.packages[''], devDependencies: { helper: '^2' } }
      }
    }),
    'npm'
  );

  it('Should return direct and transitive paths in depth order without following cycles', () => {
    const [result] = findVia(graph, 'helper', '2.0.0');
    expect(result.chains.map(({ depth, entry }) => [depth, entry])).toEqual([
      [1, 'helper@2.0.0'],
      [2, 'lib@1.2.0']
    ]);
    expect(result.truncated).toBe(false);
    expect(formatVia(result)).toContain('root > lib@1.2.0 (^1.0.0) > helper@2.0.0 (^2)');
  });

  it('Should exclude development paths when only dependencies are requested', () => {
    const [result] = findVia(graph, 'helper', undefined, { types: ['dependencies'] });
    expect(result.entries).toEqual([{ id: 'lib@1.2.0', name: 'lib', type: 'dependencies' }]);
    expect(result.chains).toHaveLength(1);
    expect(result.chains[0].depth).toBe(2);
  });

  it.each([{ maxDepth: 1 }, { maxChains: 1 }])(
    'Should keep all entry points when truncating by %o',
    (options) => {
      const [result] = findVia(graph, 'helper', undefined, options);
      expect(result.chains).toHaveLength(1);
      expect(result.entries).toHaveLength(2);
      expect(result.truncated).toBe(true);
      expect(formatVia(result)).toContain('more chains omitted');
    }
  );

  it('Should return no paths for an absent version', () => {
    expect(findVia(graph, 'helper', '3.0.0')).toEqual([]);
  });
});
