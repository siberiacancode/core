import type ts from 'typescript';

import { getValidatorCall } from '../../helpers/validators';

export const pipe = (schema: ts.Expression, actions: ts.Expression[]) =>
  actions.length ? getValidatorCall('v', 'pipe', schema, ...actions) : schema;
