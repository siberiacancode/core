import ts from 'typescript';

import { capitalize } from '../../helpers/capitalize';
import { getExportedConst } from '../../helpers/getExportedConst';
import { getLiteral } from '../../helpers/getLiteral';
import { normalizeName } from '../../helpers/normalizeName';
import { getPropertyName } from './getPropertyName';
import { getValuesType } from './getValuesType';

export const getEnumDeclaration = (name: string, values: unknown[]) => {
  const keys = new Set<string>();
  const entries = values.map((value, index) => {
    const base = capitalize(normalizeName(String(value))) || `Value${index}`;
    let key = base;
    for (let i = 2; keys.has(key); i++) key = base + i;
    keys.add(key);
    return ts.factory.createPropertyAssignment(getPropertyName(key), getLiteral(value));
  });

  // export const Status = { ... } as const;
  const declaration = getExportedConst(
    name,
    ts.factory.createAsExpression(
      ts.factory.createObjectLiteralExpression(entries, true),
      ts.factory.createTypeReferenceNode('const')
    )
  );

  // export type Status = (typeof Status)[keyof typeof Status];
  const type = ts.factory.createTypeAliasDeclaration(
    [ts.factory.createModifier(ts.SyntaxKind.ExportKeyword)],
    name,
    undefined,
    getValuesType(ts.factory.createTypeQueryNode(ts.factory.createIdentifier(name)))
  );

  return { declaration, type };
};
