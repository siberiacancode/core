import ts from 'typescript';

import type { Validator } from '../../helpers/validators';

import { getValidatorCall, getValidatorValue } from '../../helpers/validators';
import { runtimeHelper } from '../../helpers/validators/runtimeHelper';

// Check the full set of keys once. Each branch still validates its own fields,
// including any constraints on keys shared with other branches.
const strictKeys = runtimeHelper(
  'strictKeys',
  `(keys:string[]) => v.pipe(
  v.custom<Record<string,unknown>>(input => !!input && typeof input === 'object' &&
    !Array.isArray(input) && Object.keys(input).every(key => keys.includes(key))),
  v.transform(() => ({}))
)`
);

export const getStrictAllOf: NonNullable<Validator['strictAllOf']> = (
  schemas,
  items,
  getKeys,
  helpers
) => {
  const keys = new Set<string>();
  for (const schema of schemas) {
    const { properties } = schema;
    if (
      !properties ||
      schema.$ref ||
      (schema.type && schema.type !== 'object') ||
      schema.additionalProperties !== undefined ||
      schema.minProperties !== undefined ||
      schema.maxProperties !== undefined ||
      schema.allOf ||
      schema.oneOf ||
      schema.anyOf ||
      schema.enum ||
      'const' in schema ||
      ('nullable' in schema && schema.nullable) ||
      schema.required?.some((key) => !Object.hasOwn(properties, key))
    )
      return;
    for (const key of getKeys(schema)) keys.add(key);
  }
  helpers.add(strictKeys);
  const check = ts.factory.createCallExpression(strictKeys.identifier, undefined, [
    getValidatorValue([...keys])
  ]);
  const objects = items.map((item) =>
    getValidatorCall('v', 'object', ts.factory.createPropertyAccessExpression(item, 'entries'))
  );
  return getValidatorCall(
    'v',
    'intersect',
    ts.factory.createArrayLiteralExpression([check, ...objects])
  );
};
