import ts from 'typescript';

import { getFakerFunctionName } from './getFakerFunctionName';

interface GetPrimitiveFakerFunctionParams {
  typeName: string;
  value: ts.Expression;
}

// export const createTypeName = (overrides?: TypeName): TypeName => overrides ?? faker
export const getPrimitiveFakerFunction = ({ value, typeName }: GetPrimitiveFakerFunctionParams) =>
  ts.factory.createVariableStatement(
    [ts.factory.createModifier(ts.SyntaxKind.ExportKeyword)],
    ts.factory.createVariableDeclarationList(
      [
        ts.factory.createVariableDeclaration(
          ts.factory.createIdentifier(getFakerFunctionName(typeName)),
          undefined,
          undefined,
          ts.factory.createArrowFunction(
            undefined,
            undefined,
            [
              ts.factory.createParameterDeclaration(
                undefined,
                undefined,
                ts.factory.createIdentifier('overrides'),
                ts.factory.createToken(ts.SyntaxKind.QuestionToken),
                ts.factory.createTypeReferenceNode(
                  ts.factory.createIdentifier(typeName),
                  undefined
                ),
                undefined
              )
            ],
            ts.factory.createTypeReferenceNode(ts.factory.createIdentifier(typeName), undefined),
            ts.factory.createToken(ts.SyntaxKind.EqualsGreaterThanToken),
            ts.factory.createBinaryExpression(
              ts.factory.createIdentifier('overrides'),
              ts.factory.createToken(ts.SyntaxKind.QuestionQuestionToken),
              value
            )
          )
        )
      ],
      ts.NodeFlags.Const
    )
  );
