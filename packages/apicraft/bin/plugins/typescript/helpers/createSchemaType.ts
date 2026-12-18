import ts from 'typescript';

import type { ApicraftOpenApiSchema } from '@/src/types';

import type { createTypeNames } from '../../helpers/createTypeNames';
import type { Direction } from '../../helpers/schema';
import type { TypeScriptPlugin } from '../types';
import type { createTypeDeclarations } from './createTypeDeclarations';

import { resolve } from '../../../engine/serializeDocument';
import { getLiteral } from '../../helpers/getLiteral';
import { getSchemaTypeName } from '../../helpers/getSchemaTypeName';
import { getProperties, getReferencedModel, resolveSchemaRef } from '../../helpers/schema';
import { addJsDoc } from './addJsDoc';
import { getEnumDeclaration } from './getEnumDeclaration';

const factory = ts.factory;
const keyword = factory.createKeywordTypeNode;
const literal = (value: unknown) => factory.createLiteralTypeNode(getLiteral(value));

export const createSchemaType = (
  { document, config }: TypeScriptPlugin,
  names: ReturnType<typeof createTypeNames>,
  declarations: ReturnType<typeof createTypeDeclarations>
) => {
  const nestedRefs = new Map<string, string>();

  const objectType = (name: string, schema: ApicraftOpenApiSchema, direction: Direction) => {
    const members: ts.TypeElement[] = [];
    const types: ts.TypeNode[] = [];
    const properties = getProperties(document, schema, direction);
    for (const { key, property, readOnly } of properties) {
      const type = schemaType(name + getSchemaTypeName(key), property, direction);
      const required = !!schema.required?.includes(key);
      members.push(declarations.property(key, type, required, property, readOnly));
      types.push(type);
      if (!required) types.push(keyword(ts.SyntaxKind.UndefinedKeyword));
    }

    const additional = schema.additionalProperties;
    const freeForm = !Object.keys(schema.properties ?? {}).length && additional !== false;
    if (additional || freeForm) {
      const value =
        typeof additional === 'object'
          ? schemaType(`${name}Value`, additional, direction)
          : keyword(ts.SyntaxKind.UnknownKeyword);
      const key = factory.createParameterDeclaration(
        undefined,
        undefined,
        'key',
        undefined,
        keyword(ts.SyntaxKind.StringKeyword)
      );
      members.push(
        factory.createIndexSignature(
          undefined,
          [key],
          factory.createUnionTypeNode([value, ...types])
        )
      );
    }
    return members.length
      ? factory.createTypeLiteralNode(members)
      : factory.createTypeReferenceNode('Record', [
          keyword(ts.SyntaxKind.StringKeyword),
          keyword(ts.SyntaxKind.NeverKeyword)
        ]);
  };

  const referenceType = (ref: string, direction: Direction) => {
    const model = getReferencedModel(ref);
    if (model) {
      const alias = direction === 'request' && names.writable.get(model);
      return factory.createTypeReferenceNode(alias || names.models.get(model)!);
    }

    // Name nested pointers before following them so recursive JSON pointers terminate.
    const key = `${direction}:${ref}`;
    let name = nestedRefs.get(key);
    if (!name) {
      name = names.allocate(getSchemaTypeName(key));
      nestedRefs.set(key, name);
      const target = resolveSchemaRef(document, ref);
      declareSchema(name, target, direction);
    }
    return factory.createTypeReferenceNode(name);
  };

  // A standalone empty object forbids extra keys. Inside an intersection it
  // would also forbid the fields contributed by every other allOf member.
  const emptied = (schema: ApicraftOpenApiSchema, direction: Direction) => {
    const target = resolve<ApicraftOpenApiSchema>(document, schema);
    return (
      !target.additionalProperties &&
      !target.allOf &&
      !target.anyOf &&
      !target.oneOf &&
      Object.keys(target.properties ?? {}).length > 0 &&
      !getProperties(document, target, direction).length
    );
  };

  const valueType = (
    name: string,
    schema: ApicraftOpenApiSchema,
    direction: Direction,
    named = false
  ): ts.TypeNode => {
    if ('const' in schema) return literal(schema.const);
    if (schema.enum) {
      if (config.enums !== 'const') return factory.createUnionTypeNode(schema.enum.map(literal));
      if (!named) name = names.allocate(name);
      const values = [...schema.enum];
      if ('nullable' in schema && schema.nullable && !values.includes(null)) values.push(null);
      const { declaration, type } = getEnumDeclaration(name, values);
      if (config.jsdoc) addJsDoc(declaration, schema.description, schema.deprecated);
      declarations.add(name, declaration, type);
      return factory.createTypeReferenceNode(name);
    }
    if (Array.isArray(schema.type)) {
      return factory.createUnionTypeNode(
        schema.type.map((type) => valueType(name, { ...schema, type }, direction))
      );
    }

    const parts: ts.TypeNode[] = [];
    if (schema.$ref) parts.push(referenceType(schema.$ref, direction));
    for (const kind of ['allOf', 'anyOf', 'oneOf'] as const) {
      const items = schema[kind];
      if (!items) continue;
      const visible = kind === 'allOf' ? items.filter((item) => !emptied(item, direction)) : items;
      if (!visible.length) continue;
      const types = visible.map((item, index) => schemaType(name + kind + index, item, direction));
      parts.push(
        kind === 'allOf'
          ? factory.createIntersectionTypeNode(types)
          : factory.createUnionTypeNode(types)
      );
    }
    if (parts.length) {
      if (schema.additionalProperties || getProperties(document, schema, direction).length)
        parts.push(objectType(name, schema, direction));
      return parts.length === 1 ? parts[0] : factory.createIntersectionTypeNode(parts);
    }

    if (schema.allOf && !schema.properties && !schema.additionalProperties)
      return objectType(name, { additionalProperties: false }, direction);

    switch (schema.type) {
      case 'array': {
        const item = schemaType(`${name}Item`, schema.items, direction);
        return config.arrayType === 'array'
          ? factory.createArrayTypeNode(item)
          : factory.createTypeReferenceNode('Array', [item]);
      }
      case 'object':
        return objectType(name, schema, direction);
      case 'integer':
      case 'number':
        return keyword(ts.SyntaxKind.NumberKeyword);
      case 'boolean':
        return keyword(ts.SyntaxKind.BooleanKeyword);
      case 'string':
        return schema.format === 'binary'
          ? factory.createTypeReferenceNode('Blob')
          : keyword(ts.SyntaxKind.StringKeyword);
      case 'null':
        return literal(null);
      default:
        return schema.properties || schema.additionalProperties !== undefined
          ? objectType(name, schema, direction)
          : keyword(ts.SyntaxKind.UnknownKeyword);
    }
  };

  const schemaType = (
    name: string,
    schema: boolean | ApicraftOpenApiSchema | undefined,
    direction: Direction,
    named = false
  ): ts.TypeNode => {
    if (!schema || schema === true)
      return keyword(schema === false ? ts.SyntaxKind.NeverKeyword : ts.SyntaxKind.UnknownKeyword);
    const type = valueType(name, schema, direction, named);
    return 'nullable' in schema && schema.nullable
      ? factory.createUnionTypeNode([type, literal(null)])
      : type;
  };

  const declareSchema = (name: string, schema: ApicraftOpenApiSchema, direction: Direction) => {
    const type = schemaType(name, schema, direction, true);
    if (schema.enum && config.enums === 'const') return;
    declarations.declare(name, type, schema);
  };

  return { schemaType, declareSchema };
};
