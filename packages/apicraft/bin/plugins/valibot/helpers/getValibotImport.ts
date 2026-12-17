import ts from 'typescript';

// import * as v from 'valibot';
export const getValibotImport = () =>
  ts.factory.createImportDeclaration(
    undefined,
    ts.factory.createImportClause(
      false,
      undefined,
      ts.factory.createNamespaceImport(ts.factory.createIdentifier('v'))
    ),
    ts.factory.createStringLiteral('valibot')
  );
