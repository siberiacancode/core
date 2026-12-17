import ts from 'typescript';

export const getStringLiteral = (value: string) =>
  ts.setEmitFlags(ts.factory.createStringLiteral(value), ts.EmitFlags.NoAsciiEscaping);

export const getLiteral = (value: unknown) => {
  if (value === null) return ts.factory.createNull();
  if (typeof value === 'string') return getStringLiteral(value);
  if (typeof value === 'boolean') return value ? ts.factory.createTrue() : ts.factory.createFalse();

  if (typeof value !== 'number') throw new Error('Expected a primitive literal');
  const number = ts.factory.createNumericLiteral(Math.abs(value));
  return value < 0
    ? ts.factory.createPrefixUnaryExpression(ts.SyntaxKind.MinusToken, number)
    : number;
};
