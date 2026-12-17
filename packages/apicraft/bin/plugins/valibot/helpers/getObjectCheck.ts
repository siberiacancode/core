import ts from 'typescript';

import type { Validator } from '../../helpers/validators';

import { getValidatorCall, getValidatorValue } from '../../helpers/validators';
import { pipe } from './pipe';

export const getObjectCheck: Validator['objectCheck'] = (required, schema) => {
  const checks: ts.Expression[] = [];
  if (schema.minProperties !== undefined)
    checks.push(getValidatorCall('v', 'minEntries', getValidatorValue(schema.minProperties)));
  if (schema.maxProperties !== undefined)
    checks.push(getValidatorCall('v', 'maxEntries', getValidatorValue(schema.maxProperties)));
  const discard = ts.factory.createArrowFunction(
    undefined,
    undefined,
    [],
    undefined,
    undefined,
    ts.factory.createObjectLiteralExpression()
  );
  checks.push(getValidatorCall('v', 'transform', discard));
  return pipe(getValidatorCall('v', 'looseObject', required), checks);
};
