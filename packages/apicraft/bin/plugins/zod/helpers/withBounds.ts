import type ts from 'typescript';

import { getValidatorCall, getValidatorValue } from '../../helpers/validators';

export const withBounds = (expression: ts.Expression, min?: number, max?: number) => {
  if (min !== undefined) expression = getValidatorCall(expression, 'min', getValidatorValue(min));
  if (max !== undefined) expression = getValidatorCall(expression, 'max', getValidatorValue(max));
  return expression;
};
