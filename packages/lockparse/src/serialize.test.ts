import { describe, expect, it } from 'vitest';

import workspace from '../test/fixtures/workspace.json';
import { parse } from './parse';
import {
  deserializeLockFile,
  parseLockFileJson,
  serializeLockFile,
  stringifyLockFile
} from './serialize';

describe('serializeLockFile', () => {
  it('Should preserve hoisted dependencies, shared references and cycles', () => {
    const graph = parse(JSON.stringify(workspace), 'npm');
    const result = parseLockFileJson(stringifyLockFile(graph));
    const [lib] = result.root.dependencies;
    expect(lib.name).toBe('lib');
    expect(result.workspaces?.['packages/app'].dependencies[0]).toBe(lib);
    expect(lib.dependencies[0].dependencies[0]).toBe(lib);
    expect(lib.requires[0].from).toBe(lib);
  });

  it('Should record the dependency path through the root requirement', () => {
    const data = serializeLockFile(parse(JSON.stringify(workspace), 'npm'));
    const helper = data.nodes.find((node) => node.name === 'helper');
    expect(helper?.via).toMatchObject([
      {
        chain: [data.root, 'lib@1.2.0', 'helper@2.0.0'],
        node: { name: 'lib', type: 'dependencies' }
      }
    ]);
  });

  it('Should reject dangling references when deserializing a graph', () => {
    const data = serializeLockFile(parse(JSON.stringify(workspace), 'npm'));
    expect(() => deserializeLockFile({ ...data, root: 'missing' })).toThrow(
      'Dangling reference: missing'
    );
  });
});
