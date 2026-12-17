import ts from 'typescript';

import type { Validator } from '../../helpers/validators';

import { getValidatorCall, getValidatorValue } from '../../helpers/validators';
import { runtimeHelper } from '../../helpers/validators/runtimeHelper';
import { pipe } from './pipe';

const decimalMultiple = runtimeHelper(
  'decimalMultiple',
  `(step:number) => v.check((value:number) => {
  const ratio = value / step;
  return Number.isFinite(ratio) && Math.abs(ratio - Math.round(ratio)) <= Number.EPSILON * Math.abs(ratio);
}, 'Expected a multiple of ' + step)`
);

export const getNumberSchema: Validator['number'] = (schema, helpers) => {
  const checks: ts.Expression[] = [];
  if (schema.type === 'integer') checks.push(getValidatorCall('v', 'integer'));
  if (schema.minimum !== undefined)
    checks.push(getValidatorCall('v', 'minValue', getValidatorValue(schema.minimum)));
  if (schema.maximum !== undefined)
    checks.push(getValidatorCall('v', 'maxValue', getValidatorValue(schema.maximum)));
  const exclusiveMin = schema.exclusiveMinimum === true ? schema.minimum : schema.exclusiveMinimum;
  const exclusiveMax = schema.exclusiveMaximum === true ? schema.maximum : schema.exclusiveMaximum;
  if (typeof exclusiveMin === 'number')
    checks.push(getValidatorCall('v', 'gtValue', getValidatorValue(exclusiveMin)));
  if (typeof exclusiveMax === 'number')
    checks.push(getValidatorCall('v', 'ltValue', getValidatorValue(exclusiveMax)));
  if (schema.multipleOf !== undefined) {
    const step = getValidatorValue(schema.multipleOf);
    if (Number.isInteger(schema.multipleOf)) checks.push(getValidatorCall('v', 'multipleOf', step));
    else {
      helpers.add(decimalMultiple);
      checks.push(ts.factory.createCallExpression(decimalMultiple.identifier, undefined, [step]));
    }
  }
  return pipe(getValidatorCall('v', 'number'), checks);
};
