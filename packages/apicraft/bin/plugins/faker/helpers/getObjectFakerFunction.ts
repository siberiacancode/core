import ts from 'typescript';

import { getExportedConst } from '../../helpers/getExportedConst';
import { getFakerFunctionName } from './getFakerFunctionName';

interface GetObjectFakerFunctionParams {
  nullable: boolean;
  typeName: string;
  value: ts.Expression;
}

export const getObjectFakerFunction = ({
  value,
  typeName,
  nullable
}: GetObjectFakerFunctionParams) => {
  const factory = ts.factory;
  const type = factory.createTypeReferenceNode(typeName);
  const overrides = factory.createIdentifier('overrides');
  const merge = factory.createCallExpression(
    factory.createIdentifier('deepMerge'),
    [nullable ? factory.createTypeReferenceNode('NonNullable', [type]) : type],
    [value, overrides]
  );
  const body = nullable
    ? factory.createConditionalExpression(
        factory.createStrictEquality(overrides, factory.createNull()),
        undefined,
        factory.createNull(),
        undefined,
        merge
      )
    : merge;

  return getExportedConst(
    getFakerFunctionName(typeName),
    factory.createArrowFunction(
      undefined,
      undefined,
      [
        factory.createParameterDeclaration(
          undefined,
          undefined,
          overrides,
          factory.createToken(ts.SyntaxKind.QuestionToken),
          factory.createTypeReferenceNode('Partial', [type])
        )
      ],
      type,
      factory.createToken(ts.SyntaxKind.EqualsGreaterThanToken),
      body
    )
  );
};
