import ts from 'typescript';

import type { Direction, OpenApiSchema } from '../schema';
import type { RuntimeHelper } from './runtimeHelper';
import type { Validator, ValidatorPlugin } from './types';

import { resolve, resolvePointer } from '../../../engine/operations';
import { getProperties, getPropertyAccess } from '../schema';
import { getValidatorCall } from './getValidatorCall';
import { getValidatorProperty, getValidatorValue } from './getValidatorValue';
import { uniqueItems } from './uniqueItems';

const factory = ts.factory;
type Schema = boolean | OpenApiSchema | undefined;
type Reference = (ref: string, direction: Direction) => ts.Expression;

export const createExpressions = (
  { config, document }: ValidatorPlugin,
  validator: Validator,
  reference: Reference
) => {
  const helpers = new Set<RuntimeHelper>();
  const { recursiveProperty } = validator;
  const call = (method: string, ...args: ts.Expression[]) =>
    getValidatorCall(validator.namespace, method, ...args);
  const describe = (expression: ts.Expression, description?: string) =>
    config.metadata && description ? validator.metadata(expression, description) : expression;

  const optional = (expression: ts.Expression, schema?: Schema) => {
    let value: unknown;
    if (config.defaults !== false && typeof schema === 'object') {
      value = schema.default;
      if (value === undefined && schema.$ref)
        value = resolve<OpenApiSchema>(document, schema).default;
    }
    return validator.optional(
      expression,
      value === undefined ? undefined : getValidatorValue(value)
    );
  };

  const property = (key: string, expression: ts.Expression) =>
    factory.createPropertyAssignment(getValidatorProperty(key), expression);

  const guardObject = (value: ts.Expression) => {
    if (!validator.objectHelper) return value;
    helpers.add(validator.objectHelper);
    return factory.createCallExpression(validator.objectHelper.identifier, undefined, [value]);
  };

  const object = (fields: ts.ObjectLiteralElementLike[], additional?: boolean | ts.Expression) => {
    const shape = factory.createObjectLiteralExpression(fields, true);
    if (typeof additional === 'object') return guardObject(validator.withRest(shape, additional));
    if (additional === true) return guardObject(call('looseObject', shape));
    if (additional === false || config.objectMode === 'strict')
      return guardObject(call('strictObject', shape));
    return guardObject(call(config.objectMode === 'passthrough' ? 'looseObject' : 'object', shape));
  };

  const union = (items: ts.Expression[], exclusive = false) => {
    if (!items.length) return call('never');
    if (items.length === 1) return items[0];
    const array = factory.createArrayLiteralExpression(items);
    if (exclusive && validator.oneOfHelper) helpers.add(validator.oneOfHelper);
    return exclusive ? validator.oneOf(array) : call('union', array);
  };

  const literal = (value: unknown) =>
    value === null ? call('null') : call('literal', getValidatorValue(value));

  const primitive = (
    schema: OpenApiSchema,
    direction: Direction,
    self?: ts.Identifier
  ): ts.Expression => {
    switch (schema.type) {
      case 'array':
        if (schema.uniqueItems) helpers.add(uniqueItems);
        return validator.array(schema, render(schema.items, direction));
      case 'string':
        return validator.string(schema, helpers);
      case 'integer':
      case 'number':
        return validator.number(schema, helpers);
      case 'boolean':
      case 'null':
        return call(schema.type);
      default: {
        const fields = getProperties(document, schema, direction).map(
          ({ key, property: field }) => {
            // Zod can infer both sides of defaults through a getter on a direct self-reference.
            const recursive =
              self &&
              recursiveProperty &&
              field.$ref &&
              resolvePointer(document, field.$ref) === schema &&
              Object.keys(field).length === 1;
            const value = recursive ? self : render(field, direction);
            const expression = schema.required?.includes(key)
              ? value
              : describe(optional(value, field), field.description);
            if (recursive) return recursiveProperty(getValidatorProperty(key), expression);
            return property(key, expression);
          }
        );
        const additional = schema.additionalProperties;
        return object(
          fields,
          typeof additional === 'object' ? render(additional, direction) : additional
        );
      }
    }
  };

  const inheritedRequired = (schema: OpenApiSchema, direction: Direction) => {
    const required = new Set(
      schema.required?.filter((key) => !Object.hasOwn(schema.properties ?? {}, key))
    );
    if (!required.size) return [];
    const seen = new Set<OpenApiSchema>();
    const visit = (item: OpenApiSchema) => {
      if (seen.has(item)) return;
      seen.add(item);
      for (const key of required) {
        const field = item.properties?.[key];
        if (!field) continue;
        const { readOnly, writeOnly } = getPropertyAccess(document, field);
        if (direction === 'request' ? readOnly : writeOnly) required.delete(key);
      }
      if (item.$ref) visit(resolvePointer(document, item.$ref) as OpenApiSchema);
      item.allOf?.forEach(visit);
    };
    visit(schema);
    return [...required].map((key) => property(key, validator.unknown()));
  };

  function render(schema: Schema, direction: Direction, self?: ts.Identifier): ts.Expression {
    if (typeof schema !== 'object') return schema === false ? call('never') : validator.unknown();
    const parts: ts.Expression[] = [];
    if (schema.$ref) parts.push(reference(schema.$ref, direction));
    const nested = (item: OpenApiSchema) => render(item, direction);
    if (schema.allOf) {
      const items = schema.allOf.map(nested);
      if (config.objectMode === 'strict' && validator.strictAllOf && items.length > 1) {
        const targets = schema.allOf.map((item) =>
          item.$ref && Object.keys(item).length === 1
            ? resolve<OpenApiSchema>(document, item)
            : item
        );
        const combined = validator.strictAllOf(
          targets,
          items,
          (target) => getProperties(document, target, direction).map(({ key }) => key),
          helpers
        );
        if (combined) parts.push(combined);
        else parts.push(...items);
      } else parts.push(...items);
    }
    if (schema.anyOf) parts.push(union(schema.anyOf.map(nested)));
    if (schema.oneOf) parts.push(union(schema.oneOf.map(nested), true));

    if ('const' in schema) parts.push(literal(schema.const));
    if (schema.enum) {
      const values = schema.enum;
      if (values.length && values.every((value) => typeof value === 'string'))
        parts.push(
          validator.enum(factory.createArrayLiteralExpression(values.map(getValidatorValue)))
        );
      else parts.push(union(values.map(literal)));
    }

    if (Array.isArray(schema.type)) {
      parts.push(union(schema.type.map((type) => primitive({ ...schema, type }, direction))));
    } else if (
      schema.properties ||
      schema.additionalProperties !== undefined ||
      (schema.type && (schema.type !== 'object' || !parts.length))
    ) {
      parts.push(primitive(schema, direction, self));
    }

    // Validate the original keys separately so stripping and defaults cannot change the result.
    const required = inheritedRequired(schema, direction);
    if (required.length || schema.minProperties !== undefined || schema.maxProperties !== undefined)
      parts.push(validator.objectCheck(factory.createObjectLiteralExpression(required), schema));
    let expression = parts[0] ?? validator.unknown();
    if (parts.length > 1) expression = validator.intersection(parts);
    if ('nullable' in schema && schema.nullable) expression = call('nullable', expression);
    return describe(expression, schema.description);
  }

  return { helpers, render, property, optional, object, describe, union, call };
};
