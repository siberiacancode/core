import { describe, expect, it } from 'vitest';

import { parseRange } from './range';

describe('parseRange', () => {
  it('Should distinguish exact pins from ranges', () => {
    expect(parseRange('1.2.3')).toEqual({
      exact: true,
      operator: null,
      version: '1.2.3',
      raw: '1.2.3'
    });
    expect(parseRange('>=1 <3')).toMatchObject({ exact: false, operator: '>=', raw: '>=1 <3' });
  });

  it.each(['workspace:*', 'npm:lib@^1', 'link:../lib', 'file:./lib'])(
    'Should preserve %s protocol',
    (raw) => {
      const [protocol, version] = raw.split(':');
      expect(parseRange(raw)).toEqual({ raw, exact: false, operator: `${protocol}:`, version });
    }
  );

  it('Should distinguish absent ranges from wildcards', () => {
    expect(parseRange(null)).toBeNull();
    expect(parseRange('*')).toMatchObject({ operator: '*', exact: false });
  });
});
