import nodeFs from 'node:fs';
import ts from 'typescript';

export const getRuntimeTypes = (path: string) => {
  const file = path.endsWith('.ts') ? path : `${path}.ts`;
  if (!nodeFs.existsSync(file)) return [];
  const source = ts.createSourceFile(
    file,
    nodeFs.readFileSync(file, 'utf8'),
    ts.ScriptTarget.Latest
  );
  const names: string[] = [];
  for (const statement of source.statements) {
    if (!ts.isTypeAliasDeclaration(statement) && !ts.isInterfaceDeclaration(statement)) continue;
    if (statement.modifiers?.some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword)) {
      names.push(statement.name.text);
    }
  }
  return names;
};
