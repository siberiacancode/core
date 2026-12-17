import ts from 'typescript';

export const getValidatorCall = (
  target: string | ts.Expression,
  method: string,
  ...args: ts.Expression[]
) =>
  ts.factory.createCallExpression(
    ts.factory.createPropertyAccessExpression(
      typeof target === 'string' ? ts.factory.createIdentifier(target) : target,
      method
    ),
    undefined,
    args
  );
