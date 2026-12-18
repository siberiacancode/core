import ts from 'typescript';

import type { ApicraftTypeScriptOptions } from '../../../schemas';

import { addJsDoc } from './addJsDoc';
import { getPropertyName } from './getPropertyName';

const factory = ts.factory;
const exported = [factory.createModifier(ts.SyntaxKind.ExportKeyword)];

interface Documentation {
  deprecated?: boolean;
  description?: string;
}

export const createTypeDeclarations = (options: ApicraftTypeScriptOptions) => {
  const names = new Set<string>();
  const statements: ts.Statement[] = [];

  const add = (name: string, ...nodes: ts.Statement[]) => {
    if (names.has(name)) throw new Error(`Duplicate type name: ${name}`);
    names.add(name);
    statements.push(...nodes);
  };

  const declare = (name: string, type: ts.TypeNode, docs?: Documentation) => {
    const declaration =
      options.declaration === 'interface' && ts.isTypeLiteralNode(type)
        ? factory.createInterfaceDeclaration(exported, name, undefined, undefined, type.members)
        : factory.createTypeAliasDeclaration(exported, name, undefined, type);
    if (options.jsdoc) addJsDoc(declaration, docs?.description, docs?.deprecated);
    add(name, declaration);
  };

  const property = (
    key: string,
    type: ts.TypeNode,
    required: boolean,
    docs?: Documentation,
    readonly = false
  ) => {
    const node = factory.createPropertySignature(
      readonly ? [factory.createModifier(ts.SyntaxKind.ReadonlyKeyword)] : undefined,
      getPropertyName(key),
      required ? undefined : factory.createToken(ts.SyntaxKind.QuestionToken),
      type
    );
    if (options.jsdoc) addJsDoc(node, docs?.description, docs?.deprecated);
    return node;
  };

  return { statements, add, declare, property };
};
