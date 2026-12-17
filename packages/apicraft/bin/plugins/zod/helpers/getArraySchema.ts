import ts from 'typescript';

import type { Validator } from '../../helpers/validators';

import { getValidatorCall } from '../../helpers/validators';
import { withBounds } from './withBounds';

export const getArraySchema: Validator['array'] = (schema, item) => {
  const expression = withBounds(
    getValidatorCall('z', 'array', item),
    schema.minItems,
    schema.maxItems
  );
  if (!schema.uniqueItems) return expression;
  return getValidatorCall(
    expression,
    'refine',
    ts.factory.createIdentifier('uniqueItems'),
    ts.factory.createStringLiteral('Array items must be unique')
  );
};
