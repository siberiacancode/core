import ts from 'typescript';

import { getStringLiteral } from '../../helpers/getLiteral';

// export type ClientOptions = { baseUrl: ... | (string & {}) };
export const getClientOptions = (name: string, servers: string[]) => {
  const urls: ts.TypeNode[] = servers.map((url) =>
    ts.factory.createLiteralTypeNode(getStringLiteral(url))
  );
  if (!urls.length) {
    const text = ts.factory.createKeywordTypeNode(ts.SyntaxKind.StringKeyword);
    urls.push(
      ts.factory.createTemplateLiteralType(ts.factory.createTemplateHead(''), [
        ts.factory.createTemplateLiteralTypeSpan(text, ts.factory.createTemplateMiddle('://')),
        ts.factory.createTemplateLiteralTypeSpan(text, ts.factory.createTemplateTail(''))
      ])
    );
  }
  const fallback = ts.factory.createParenthesizedType(
    ts.factory.createIntersectionTypeNode([
      ts.factory.createKeywordTypeNode(ts.SyntaxKind.StringKeyword),
      ts.factory.createTypeLiteralNode([])
    ])
  );

  return ts.factory.createTypeAliasDeclaration(
    [ts.factory.createModifier(ts.SyntaxKind.ExportKeyword)],
    name,
    undefined,
    ts.factory.createTypeLiteralNode([
      ts.factory.createPropertySignature(
        undefined,
        'baseUrl',
        undefined,
        ts.factory.createUnionTypeNode([...urls, fallback])
      )
    ])
  );
};
