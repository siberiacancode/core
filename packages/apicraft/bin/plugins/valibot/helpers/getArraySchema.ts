import ts from 'typescript';

import type { Validator } from '../../helpers/validators';

import { getValidatorCall } from '../../helpers/validators';
import { uniqueItems } from '../../helpers/validators/uniqueItems';
import { getLengthChecks } from './getLengthChecks';
import { pipe } from './pipe';

// v.check(items => uniqueItems(items), 'Array items must be unique')
const getUniqueItemsCheck = () =>
  getValidatorCall(
    'v',
    'check',
    ts.factory.createArrowFunction(
      undefined,
      undefined,
      [ts.factory.createParameterDeclaration(undefined, undefined, 'items')],
      undefined,
      ts.factory.createToken(ts.SyntaxKind.EqualsGreaterThanToken),
      ts.factory.createCallExpression(uniqueItems.identifier, undefined, [
        ts.factory.createIdentifier('items')
      ])
    ),
    ts.factory.createStringLiteral('Array items must be unique')
  );

export const getArraySchema: Validator['array'] = (schema, item) => {
  const checks = getLengthChecks(schema.minItems, schema.maxItems);
  if (schema.uniqueItems) checks.push(getUniqueItemsCheck());
  return pipe(getValidatorCall('v', 'array', item), checks);
};
