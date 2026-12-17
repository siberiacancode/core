import type ts from 'typescript';

import { getValidatorCall, getValidatorValue } from '../../helpers/validators';

export const getLengthChecks = (min?: number, max?: number) => {
  const checks: ts.Expression[] = [];
  if (min !== undefined) checks.push(getValidatorCall('v', 'minLength', getValidatorValue(min)));
  if (max !== undefined) checks.push(getValidatorCall('v', 'maxLength', getValidatorValue(max)));
  return checks;
};
