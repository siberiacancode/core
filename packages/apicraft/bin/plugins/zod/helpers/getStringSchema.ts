import ts from 'typescript';

import type { Validator } from '../../helpers/validators';

import { getValidatorCall, getValidatorPattern, getValidatorValue } from '../../helpers/validators';
import { withBounds } from './withBounds';

const getStringFormat = (format?: string) => {
  switch (format) {
    case 'uuid':
    case 'email':
    case 'ipv4':
    case 'ipv6':
      return getValidatorCall('z', format);
    case 'uri':
      return getValidatorCall('z', 'url');
    case 'date':
    case 'date-time': {
      const iso = ts.factory.createPropertyAccessExpression(
        ts.factory.createIdentifier('z'),
        'iso'
      );
      if (format === 'date') return getValidatorCall(iso, 'date');
      return getValidatorCall(iso, 'datetime', getValidatorValue({ offset: true }));
    }
    default:
      return getValidatorCall('z', 'string');
  }
};

export const getStringSchema: Validator['string'] = (schema) => {
  if (schema.format === 'binary')
    return getValidatorCall('z', 'instanceof', ts.factory.createIdentifier('Blob'));
  let expression = getStringFormat(schema.format);
  if (schema.pattern !== undefined)
    expression = getValidatorCall(expression, 'regex', getValidatorPattern(schema.pattern));
  return withBounds(expression, schema.minLength, schema.maxLength);
};
