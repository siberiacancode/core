import { describe, expectTypeOf, it } from 'vitest';

import type { ParsedLockFile, SerializedLockFile } from './index';

import { parse, parseLockFileJson, serializeLockFile } from './index';

describe('parse types', () => {
  it('Should accept lockfile names and package manager identifiers', () => {
    expectTypeOf(parse).toBeCallableWith('', 'package-lock.json');
    expectTypeOf(parse).toBeCallableWith(
      '',
      'yarn',
      { dependencies: { lib: '^1' } },
      { 'packages/a': { name: 'a' } }
    );
    expectTypeOf(parse).returns.toEqualTypeOf<ParsedLockFile>();
    expectTypeOf<'unknown.lock'>().not.toExtend<Parameters<typeof parse>[1]>();
  });
  it('Should distinguish parsed and serialized graphs', () => {
    expectTypeOf(serializeLockFile).returns.toEqualTypeOf<SerializedLockFile>();
    expectTypeOf(parseLockFileJson).returns.toEqualTypeOf<ParsedLockFile>();
    expectTypeOf<SerializedLockFile['root']>().toBeString();
    expectTypeOf<ParsedLockFile['root']>().not.toBeString();
  });
});
