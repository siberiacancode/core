import ts from 'typescript';

// T[keyof T]
export const getValuesType = (type: ts.TypeNode) =>
  ts.factory.createIndexedAccessTypeNode(
    type,
    ts.factory.createTypeOperatorNode(ts.SyntaxKind.KeyOfKeyword, type)
  );
