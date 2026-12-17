import ts from 'typescript';

import { getLiteral, getStringLiteral } from '../getLiteral';

export const getValidatorProperty = (name: string) => {
  const key = getStringLiteral(name);
  return name === '__proto__' ? ts.factory.createComputedPropertyName(key) : key;
};

export const getValidatorValue = (value: unknown): ts.Expression => {
  if (
    value === null ||
    typeof value === 'string' ||
    typeof value === 'number' ||
    typeof value === 'boolean'
  )
    return getLiteral(value);
  if (Array.isArray(value))
    return ts.factory.createArrayLiteralExpression(value.map(getValidatorValue));
  if (typeof value === 'object') {
    return ts.factory.createObjectLiteralExpression(
      Object.entries(value).map(([name, item]) =>
        ts.factory.createPropertyAssignment(getValidatorProperty(name), getValidatorValue(item))
      )
    );
  }
  throw new Error('Expected a JSON value in the validator schema');
};
