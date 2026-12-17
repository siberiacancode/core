import type { Validator } from '../../helpers/validators';

import { getValidatorCall, getValidatorValue } from '../../helpers/validators';
import { withBounds } from './withBounds';

export const getNumberSchema: Validator['number'] = (schema) => {
  const method = schema.type === 'integer' ? 'int' : 'number';
  let expression = withBounds(getValidatorCall('z', method), schema.minimum, schema.maximum);
  const exclusiveMin = schema.exclusiveMinimum === true ? schema.minimum : schema.exclusiveMinimum;
  const exclusiveMax = schema.exclusiveMaximum === true ? schema.maximum : schema.exclusiveMaximum;
  if (typeof exclusiveMin === 'number')
    expression = getValidatorCall(expression, 'gt', getValidatorValue(exclusiveMin));
  if (typeof exclusiveMax === 'number')
    expression = getValidatorCall(expression, 'lt', getValidatorValue(exclusiveMax));
  if (schema.multipleOf !== undefined)
    expression = getValidatorCall(expression, 'multipleOf', getValidatorValue(schema.multipleOf));
  return expression;
};
