import ts from 'typescript';

import type { Validator } from '../../helpers/validators';

import { getValidatorCall, getValidatorValue } from '../../helpers/validators';

const factory = ts.factory;

export const getObjectCheck: Validator['objectCheck'] = (required, schema) => {
  let check = getValidatorCall('z', 'looseObject', required);
  for (const [limit, operator] of [
    [schema.minProperties, ts.SyntaxKind.GreaterThanEqualsToken],
    [schema.maxProperties, ts.SyntaxKind.LessThanEqualsToken]
  ] as const) {
    if (limit === undefined) continue;
    const keys = getValidatorCall('Object', 'keys', factory.createIdentifier('value'));
    const count = factory.createPropertyAccessExpression(keys, 'length');
    const predicate = factory.createArrowFunction(
      undefined,
      undefined,
      [factory.createParameterDeclaration(undefined, undefined, 'value')],
      undefined,
      undefined,
      factory.createBinaryExpression(count, operator, getValidatorValue(limit))
    );
    check = getValidatorCall(check, 'refine', predicate);
  }
  // An intersection must only merge fields produced by the actual object schema.
  const discard = factory.createArrowFunction(
    undefined,
    undefined,
    [],
    undefined,
    undefined,
    factory.createObjectLiteralExpression()
  );
  return getValidatorCall(check, 'transform', discard);
};
