import ts from 'typescript';

import type { Validator } from '../../helpers/validators';

import { getValidatorCall, getValidatorValue } from '../../helpers/validators';
import { exactlyOne } from './exactlyOne';
import { getArraySchema } from './getArraySchema';
import { getNumberSchema } from './getNumberSchema';
import { getObjectCheck } from './getObjectCheck';
import { getStrictAllOf } from './getStrictAllOf';
import { getStringSchema } from './getStringSchema';
import { getValibotImport } from './getValibotImport';
import { objectInput } from './objectInput';
import { pipe } from './pipe';

export const valibot: Validator = {
  file: 'valibot',
  namespace: 'v',
  input: 'InferInput',
  output: 'InferOutput',
  getImport: getValibotImport,
  array: getArraySchema,
  number: getNumberSchema,
  string: getStringSchema,
  objectCheck: getObjectCheck,
  strictAllOf: getStrictAllOf,
  unknown: () => getValidatorCall('v', 'nonOptional', getValidatorCall('v', 'unknown')),
  metadata: (expression, description) =>
    pipe(expression, [
      getValidatorCall('v', 'description', getValidatorValue(description)),
      getValidatorCall('v', 'metadata', getValidatorValue({ description }))
    ]),
  enum: (values) => getValidatorCall('v', 'picklist', values),
  oneOf: (items) => ts.factory.createCallExpression(exactlyOne.identifier, undefined, [items]),
  lazyType: (type) =>
    ts.factory.createTypeReferenceNode(
      ts.factory.createQualifiedName(ts.factory.createIdentifier('v'), 'GenericSchema'),
      [type, type]
    ),
  optional: (expression, value) =>
    value
      ? getValidatorCall('v', 'optional', expression, value)
      : getValidatorCall('v', 'optional', expression),
  withRest: (shape, additional) => getValidatorCall('v', 'objectWithRest', shape, additional),
  intersection: (items) =>
    getValidatorCall('v', 'intersect', ts.factory.createArrayLiteralExpression(items)),
  objectHelper: objectInput,
  oneOfHelper: exactlyOne
};
