import ts from 'typescript';

import type { Validator } from '../../helpers/validators';

import { getValidatorCall, getValidatorValue } from '../../helpers/validators';
import { getArraySchema } from './getArraySchema';
import { getNumberSchema } from './getNumberSchema';
import { getObjectCheck } from './getObjectCheck';
import { getStringSchema } from './getStringSchema';
import { getZodImport } from './getZodImport';

export const zod: Validator = {
  input: 'input',
  output: 'output',
  metadata: (expression, description) =>
    getValidatorCall(expression, 'meta', getValidatorValue({ description })),
  objectCheck: getObjectCheck,
  unknown: () => getValidatorCall('z', 'nonoptional', getValidatorCall('z', 'unknown')),
  recursiveProperty: (key, expression) =>
    ts.factory.createGetAccessorDeclaration(
      undefined,
      key,
      [],
      undefined,
      ts.factory.createBlock([ts.factory.createReturnStatement(expression)], true)
    ),
  file: 'zod',
  namespace: 'z',
  getImport: getZodImport,
  array: getArraySchema,
  number: getNumberSchema,
  string: getStringSchema,
  enum: (values) => getValidatorCall('z', 'enum', values),
  oneOf: (items) => getValidatorCall('z', 'xor', items),
  lazyType: (type) =>
    ts.factory.createTypeReferenceNode(
      ts.factory.createQualifiedName(ts.factory.createIdentifier('z'), 'ZodType'),
      [type, type]
    ),
  optional(expression, value) {
    const optional = getValidatorCall('z', 'optional', expression);
    return value ? getValidatorCall(optional, 'default', value) : optional;
  },
  withRest: (shape, additional) =>
    getValidatorCall(getValidatorCall('z', 'object', shape), 'catchall', additional),
  intersection: (items) => items.reduce((a, b) => getValidatorCall('z', 'intersection', a, b))
};
