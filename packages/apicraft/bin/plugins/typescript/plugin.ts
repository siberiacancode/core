import ts from 'typescript';

import type { ApicraftOpenApiResponse } from '@/src/types';

import type { TypeScriptPlugin } from './types';

import { resolve } from '../../engine/serializeDocument';
import { createTypeNames } from '../helpers/createTypeNames';
import { getStringLiteral } from '../helpers/getLiteral';
import { getSchemaTypeName } from '../helpers/getSchemaTypeName';
import {
  getContentSchema,
  getOperationName,
  getParameterGroups,
  getResponses
} from '../helpers/operation';
import { printStatements } from '../helpers/printStatements';
import { createSchemaType } from './helpers/createSchemaType';
import { createTypeDeclarations } from './helpers/createTypeDeclarations';
import { getClientOptions } from './helpers/getClientOptions';
import { getValuesType } from './helpers/getValuesType';

const factory = ts.factory;
const never = factory.createKeywordTypeNode(ts.SyntaxKind.NeverKeyword);

export const handler = (plugin: TypeScriptPlugin) => {
  const { document, operations, schemas } = plugin;
  const declarations = createTypeDeclarations(plugin.config);
  const { add, declare, property } = declarations;
  const names = createTypeNames(plugin);
  const { declareSchema, schemaType } = createSchemaType(plugin, names, declarations);

  for (const [key, schema] of Object.entries(schemas)) {
    declareSchema(names.models.get(key)!, schema, 'response');
    const alias = names.writable.get(key);
    if (alias) declareSchema(alias, schema, 'request');
  }

  const declareResponses = (
    mapName: string | undefined,
    name: string | undefined,
    responses: Map<string, ApicraftOpenApiResponse>
  ) => {
    if (!mapName) return;
    const fields = [...responses].map(([status, response]) =>
      property(
        status,
        schemaType(mapName + status, getContentSchema(response.content), 'response'),
        true,
        response
      )
    );
    declare(mapName, factory.createTypeLiteralNode(fields));
    if (name) declare(name, getValuesType(factory.createTypeReferenceNode(mapName)));
  };

  for (const entry of operations) {
    const { operation, path, parameters } = entry;
    const name = getOperationName(entry);
    const types = names.operations.get(entry)!;
    const body = operation.requestBody && resolve(document, operation.requestBody);
    const bodyType = body
      ? schemaType(`${name}Body`, getContentSchema(body.content), 'request')
      : never;
    const fields = [property('body', bodyType, !!body?.required, body)];
    const groups = getParameterGroups(parameters);
    for (const key of ['headers', 'path', 'query']) {
      const group = groups.get(key);
      if (!group) {
        if (key === 'path' || key === 'query') fields.push(property(key, never, false));
        continue;
      }
      const members = group.map((parameter) => {
        const schema = parameter.schema ?? getContentSchema(parameter.content);
        const type = schemaType(
          name + getSchemaTypeName(key) + getSchemaTypeName(parameter.name),
          schema,
          'request'
        );
        return property(parameter.name, type, !!parameter.required, parameter);
      });
      fields.push(
        property(
          key,
          factory.createTypeLiteralNode(members),
          group.some((parameter) => parameter.required)
        )
      );
    }
    fields.push(property('url', factory.createLiteralTypeNode(getStringLiteral(path)), true));
    declare(types.data, factory.createTypeLiteralNode(fields), {
      description: operation.description ?? operation.summary,
      deprecated: operation.deprecated
    });

    const { responses, errors } = getResponses(document, operation);
    declareResponses(types.errors, types.error, errors);
    declareResponses(types.responses, types.response, responses);
  }

  add(
    names.clientOptions,
    getClientOptions(names.clientOptions, document.servers?.map((server) => server.url) ?? [])
  );
  plugin.createFile('types').add(printStatements(declarations.statements));
};
