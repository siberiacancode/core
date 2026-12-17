import ts from 'typescript';

import type { Direction } from '../schema';
import type { Validator, ValidatorPlugin } from './types';

import { capitalize } from '../capitalize';
import { getExportedConst } from '../getExportedConst';
import { createExpressions } from './createExpressions';
import { getValidatorName } from './getValidatorName';
import { withRuntimeHelpers } from './runtimeHelper';

const factory = ts.factory;

export const createValidatorFile = (
  plugin: ValidatorPlugin,
  validator: Validator,
  taken: Set<string>,
  reference: (ref: string, direction: Direction) => ts.Expression
) => {
  const expressions = createExpressions(plugin, validator, reference);
  const statements: ts.Statement[] = [];
  const { types, exportFromIndex, indexNames } = plugin.config;
  const reserve = (name: string) => {
    if (taken.has(name))
      throw new Error(`Duplicate validator name: ${name}. Change names or prefix.`);
    taken.add(name);
    if (exportFromIndex === false || !indexNames) return;
    if (indexNames.has(name))
      throw new Error(
        `Duplicate validator export "${name}" in index.ts. Change the names template or prefix, or set exportFromIndex to false for one plugin.`
      );
    indexNames.add(name);
  };
  const getName = (group: Parameters<typeof getValidatorName>[2], name: string, detail?: string) =>
    getValidatorName(plugin.config, validator.namespace, group, name, detail);

  const declare = (
    group: Parameters<typeof getValidatorName>[2],
    name: string,
    expression: ts.Expression,
    detail?: string
  ) => {
    const key = getName(group, name, detail);
    reserve(key);
    statements.push(getExportedConst(key, expression));
    const identifier = factory.createIdentifier(key);
    for (const kind of ['input', 'output'] as const) {
      if (!types || (types !== true && !types[kind])) continue;
      const alias = capitalize(key) + capitalize(kind);
      reserve(alias);
      const type = factory.createTypeReferenceNode(
        factory.createQualifiedName(factory.createIdentifier(validator.namespace), validator[kind]),
        [factory.createTypeQueryNode(identifier)]
      );
      statements.push(
        factory.createTypeAliasDeclaration(
          [factory.createModifier(ts.SyntaxKind.ExportKeyword)],
          alias,
          undefined,
          type
        )
      );
    }
    return identifier;
  };

  const write = (path: string, imports: ts.Statement[] = []) => {
    if (!statements.length) return;
    plugin
      .createFile(path)
      .add(
        validator.getImport(),
        ...imports,
        ...withRuntimeHelpers(expressions.helpers, statements, taken)
      );
  };

  return { ...expressions, getName, declare, write };
};
