import path from 'node:path';
import ts from 'typescript';

import type { Direction, OpenApiSchema } from '../schema';
import type { Validator, ValidatorPlugin } from './types';

import { resolvePointer } from '../../../engine/operations';
import { createTypeNames } from '../createTypeNames';
import { getRequestFilePath } from '../getRequestFilePath';
import { getRequests } from '../getRequestInfo';
import { getSchemaTypeName } from '../getSchemaTypeName';
import { getImportRequest } from '../imports';
import { getReferencedModel } from '../schema';
import { createValidatorFile } from './createValidatorFile';
import { declareOperation } from './declareOperation';
import { getValidatorCall } from './getValidatorCall';

const factory = ts.factory;

export const generateValidators = (
  plugin: ValidatorPlugin,
  validator: Validator,
  composed = false
) => {
  const { config, schemas, document } = plugin;
  const names = createTypeNames(plugin);
  const taken = new Set([validator.namespace]);
  const modelsPath = composed ? `${validator.file}/models` : validator.file;
  const visiting = new Set<string>();
  const declared = new Set<string>();
  const nestedNames = new Map<string, string>();
  const models = createValidatorFile(plugin, validator, taken, reference);

  // Emit dependencies first. Only back edges need a lazy schema and an explicit type.
  function model(
    name: string,
    schema: OpenApiSchema,
    direction: Direction
  ): ts.CallExpression | ts.Identifier {
    const identifier = factory.createIdentifier(models.getName('models', name));
    if (visiting.has(name)) {
      const type = factory.createImportTypeNode(
        factory.createLiteralTypeNode(
          factory.createStringLiteral(composed ? '../types.gen' : './types.gen')
        ),
        undefined,
        factory.createIdentifier(name)
      );
      const getter = factory.createArrowFunction(
        undefined,
        undefined,
        [],
        validator.lazyType(type),
        factory.createToken(ts.SyntaxKind.EqualsGreaterThanToken),
        identifier
      );
      return getValidatorCall(validator.namespace, 'lazy', getter);
    }
    if (!declared.has(name)) {
      visiting.add(name);
      const value = models.render(schema, direction, identifier);
      models.declare('models', name, value);
      visiting.delete(name);
      declared.add(name);
    }
    return identifier;
  }

  function component(key: string, direction: Direction) {
    const writable = direction === 'request' && names.writable.get(key);
    return model(
      writable || names.models.get(key)!,
      schemas[key],
      writable ? 'request' : 'response'
    );
  }

  function reference(ref: string, direction: Direction): ts.CallExpression | ts.Identifier {
    const key = getReferencedModel(ref);
    if (key) return component(key, direction);
    // Name nested pointers before following them, as in the TypeScript plugin.
    const pointer = `${direction}:${ref}`;
    let name = nestedNames.get(pointer);
    if (!name) {
      name = names.allocate(getSchemaTypeName(pointer));
      nestedNames.set(pointer, name);
    }
    return model(name, resolvePointer(document, ref) as OpenApiSchema, direction);
  }

  for (const key of Object.keys(schemas)) {
    component(key, 'response');
    if (names.writable.has(key)) component(key, 'request');
  }

  for (const request of getRequests(plugin, names)) {
    if (!composed) {
      declareOperation(plugin, request, models);
      continue;
    }
    const modulePath = getRequestFilePath({
      request,
      output: '.',
      groupBy: config.groupBy,
      folder: validator.file
    });
    const imports = new Set<string>();
    const file = createValidatorFile(plugin, validator, taken, (ref, direction): ts.Expression => {
      const identifier = reference(ref, direction);
      if (ts.isIdentifier(identifier)) imports.add(identifier.text);
      return identifier;
    });
    declareOperation(plugin, request, file);
    const declarations = imports.size
      ? [
          getImportRequest({
            requestName: [...imports],
            requestFilePath: modelsPath,
            generateOutput: config.generateOutput,
            folderPath: path.join(config.generateOutput, path.dirname(modulePath))
          })
        ]
      : [];
    file.write(modulePath, declarations);
  }
  models.write(modelsPath);
};
