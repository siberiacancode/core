import ts from 'typescript';

// export const name = expression;
export const getExportedConst = (name: string, expression: ts.Expression) =>
  ts.factory.createVariableStatement(
    [ts.factory.createModifier(ts.SyntaxKind.ExportKeyword)],
    ts.factory.createVariableDeclarationList(
      [ts.factory.createVariableDeclaration(name, undefined, undefined, expression)],
      ts.NodeFlags.Const
    )
  );
