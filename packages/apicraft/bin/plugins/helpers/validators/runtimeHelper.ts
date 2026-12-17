import ts from 'typescript';

export const runtimeHelper = (name: string, expression: string) => {
  const source = ts.createSourceFile(
    `${name}.ts`,
    `const ${name} = ${expression};`,
    ts.ScriptTarget.Latest
  );
  const statement = source.statements[0] as ts.VariableStatement;
  const identifier = statement.declarationList.declarations[0].name as ts.Identifier;
  return { statement, identifier };
};

export type RuntimeHelper = ReturnType<typeof runtimeHelper>;

// Only rename the actual helper nodes. Public identifiers may have exactly the same spelling.
export const withRuntimeHelpers = (
  helpers: Set<RuntimeHelper>,
  statements: ts.Statement[],
  taken: Set<string>
) => {
  const replacements = new Map<ts.Node, ts.Identifier>();
  const result = [...helpers].map((helper) => helper.statement as ts.Statement);
  result.push(...statements);
  for (const { identifier } of helpers) {
    let name = identifier.text;
    if (!taken.has(name)) continue;
    while (taken.has(name)) name += '_';
    replacements.set(identifier, ts.factory.createIdentifier(name));
  }
  if (!replacements.size) return result;
  return ts.transform(result, [
    (context) => {
      const visit: ts.Visitor = (node) =>
        replacements.get(node) ?? ts.visitEachChild(node, visit, context);
      return (statement) => ts.visitEachChild(statement, visit, context);
    }
  ]).transformed;
};
