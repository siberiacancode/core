import { describe, expect, it } from 'vitest';

import { parse, parseLockFileJson, stringifyLockFile } from './index';

const manifest = { name: 'app', dependencies: { lib: '^1.0.0' } };
const examples = [
  [
    'package-lock.json',
    JSON.stringify({ packages: { '': manifest, 'node_modules/lib': { version: '1.2.0' } } })
  ],
  [
    'bun.lock',
    JSON.stringify({
      workspaces: { '': manifest },
      packages: { lib: ['lib@1.2.0', '', {}, 'hash'] }
    })
  ],
  [
    'pnpm-lock.yaml',
    `lockfileVersion: '9.0'
importers:
  .:
    dependencies:
      lib:
        specifier: ^1.0.0
        version: 1.2.0`
  ],
  ['yarn.lock', '# yarn lockfile v1\nlib@^1.0.0:\n  version "1.2.0"'],
  ['yarn.lock', '__metadata:\n  version: 8\n"lib@npm:^1.0.0":\n  version: 1.2.0']
] as const;

describe('parse', () => {
  it.each(examples)('Should read %s and preserve range and version', (filename, input) => {
    const graph = parse(input, filename, manifest);
    const result = parseLockFileJson(stringifyLockFile(graph));
    expect(result.root.requires).toHaveLength(1);
    expect(result.root.requires[0]).toMatchObject({
      node: { name: 'lib', version: '1.2.0' },
      range: { raw: '^1.0.0' }
    });
  });
  it('Should reject unsupported pnpm formats instead of reporting an empty project', () => {
    expect(() => parse('lockfileVersion: 6\nimporters: {}', 'pnpm')).toThrow();
  });
});
