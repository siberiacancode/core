import ts from 'typescript';

export type TypeImportName = string | { alias: string; name: string };

interface GetTypeImportParams {
  path: string;
  typeNames: TypeImportName[];
}

// import type { Type, OtherType as Alias } from './module';
export const getTypeImport = ({ path, typeNames }: GetTypeImportParams) => {
  const specifiers = typeNames.map((type) =>
    typeof type === 'string'
      ? ts.factory.createImportSpecifier(false, undefined, ts.factory.createIdentifier(type))
      : ts.factory.createImportSpecifier(
          false,
          ts.factory.createIdentifier(type.name),
          ts.factory.createIdentifier(type.alias)
        )
  );

  return ts.factory.createImportDeclaration(
    undefined,
    ts.factory.createImportClause(true, undefined, ts.factory.createNamedImports(specifiers)),
    ts.factory.createStringLiteral(path)
  );
};
