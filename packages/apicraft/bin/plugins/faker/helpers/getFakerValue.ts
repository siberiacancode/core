import ts from 'typescript';

import type { OpenApiDocument } from '../../../engine/operations';
import type { Direction, OpenApiSchema } from '../../helpers/schema';

import { resolvePointer } from '../../../engine/operations';
import { getLiteral } from '../../helpers/getLiteral';
import { getProperties } from '../../helpers/schema';
import { getFakerCall } from './getFakerCall';
import { getFakerObjectPropName } from './getFakerObjectPropName';

const matchName = (name: string, ...keywords: string[]) =>
  keywords.some((keyword) => name.toLowerCase().includes(keyword.toLowerCase()));

const getFakerStringValueByName = (name: string): ts.Expression => {
  if (matchName(name, 'email')) return getFakerCall('internet', 'email');
  if (matchName(name, 'username', 'user_name')) return getFakerCall('internet', 'username');
  if (matchName(name, 'password')) return getFakerCall('internet', 'password');
  if (matchName(name, 'url', 'website', 'href', 'link')) return getFakerCall('internet', 'url');
  if (matchName(name, 'avatar', 'photo', 'image', 'picture', 'thumbnail'))
    return getFakerCall('image', 'url');
  if (matchName(name, 'firstname', 'first_name')) return getFakerCall('person', 'firstName');
  if (matchName(name, 'lastname', 'last_name')) return getFakerCall('person', 'lastName');
  if (matchName(name, 'fullname', 'full_name', 'displayname', 'display_name'))
    return getFakerCall('person', 'fullName');
  if (name.toLowerCase() === 'name') return getFakerCall('person', 'fullName');
  if (matchName(name, 'phone', 'tel', 'mobile', 'fax')) return getFakerCall('phone', 'number');
  if (matchName(name, 'company', 'organization', 'employer', 'firm'))
    return getFakerCall('company', 'name');
  if (matchName(name, 'address', 'street')) return getFakerCall('location', 'streetAddress');
  if (name.toLowerCase() === 'city' || matchName(name, 'cityname'))
    return getFakerCall('location', 'city');
  if (matchName(name, 'country')) return getFakerCall('location', 'country');
  if (matchName(name, 'zip', 'postal', 'postcode')) return getFakerCall('location', 'zipCode');
  if (matchName(name, 'color', 'colour')) return getFakerCall('color', 'human');
  if (matchName(name, 'description', 'bio', 'summary', 'content', 'body', 'text', 'message'))
    return getFakerCall('lorem', 'sentence');
  if (matchName(name, 'title', 'subject', 'heading', 'label'))
    return getFakerCall('lorem', 'words');
  if (matchName(name, 'slug')) return getFakerCall('lorem', 'slug');
  if (matchName(name, 'token', 'secret', 'apikey', 'api_key', 'accesskey', 'access_key'))
    return getFakerCall('string', 'alphanumeric', [ts.factory.createNumericLiteral('32')]);
  if (
    name.toLowerCase() === 'id' ||
    name.toLowerCase().endsWith('id') ||
    matchName(name, 'uuid', 'guid')
  )
    return getFakerCall('string', 'uuid');
  if (matchName(name, 'createdat', 'updatedat', 'deletedat', 'date', 'time', '_at'))
    return ts.factory.createCallExpression(
      ts.factory.createPropertyAccessExpression(
        getFakerCall('date', 'recent'),
        ts.factory.createIdentifier('toISOString')
      ),
      undefined,
      []
    );

  return getFakerCall('lorem', 'word');
};

const getFakerNumberValueByName = (name: string): ts.Expression => {
  if (matchName(name, 'latitude', '_lat')) return getFakerCall('location', 'latitude');
  if (matchName(name, 'longitude', '_lon', '_lng')) return getFakerCall('location', 'longitude');
  if (matchName(name, 'price', 'amount', 'cost', 'salary', 'fee'))
    return getFakerCall('number', 'float');
  if (matchName(name, 'count', 'total', 'quantity', 'size', 'length', 'age', 'year', 'limit'))
    return getFakerCall('number', 'int');

  return getFakerCall('number', 'int');
};

export const getFakerValue = (
  document: OpenApiDocument,
  direction: Direction,
  propName: string,
  schema: OpenApiSchema,
  parents = new Set<OpenApiSchema>()
): ts.Expression => {
  const next = new Set(parents).add(schema);
  const generate = (item: OpenApiSchema, key = propName) =>
    getFakerValue(document, direction, key, item, next);
  if (schema.$ref) {
    const target = resolvePointer(document, schema.$ref) as OpenApiSchema;
    if (parents.has(target)) {
      // A required recursive property has no finite value unless it is nullable.
      if ('nullable' in schema && schema.nullable) return ts.factory.createNull();
      throw new Error(`Cannot generate a finite Faker value for ${schema.$ref}`);
    }
    return generate(target);
  }

  if ('const' in schema) return getLiteral(schema.const);
  if (schema.enum?.length) return getLiteral(schema.enum[0]);
  const variant = schema.oneOf?.[0] ?? schema.anyOf?.[0];
  if (variant) return generate(variant);
  const type = Array.isArray(schema.type)
    ? schema.type.find((item) => item !== 'null')
    : schema.type;
  if (type === 'null') return ts.factory.createNull();
  if (type === 'array') {
    const item = schema.items;
    if (
      !item ||
      item === true ||
      (item.$ref && next.has(resolvePointer(document, item.$ref) as OpenApiSchema))
    )
      return ts.factory.createArrayLiteralExpression();
    return ts.factory.createArrayLiteralExpression([generate(item)]);
  }
  if (schema.allOf?.length === 1 && !schema.properties) return generate(schema.allOf[0]);
  if (type === 'object' || schema.properties || schema.allOf || schema.additionalProperties) {
    const entries: ts.ObjectLiteralElementLike[] = [];
    for (const item of schema.allOf ?? [])
      entries.push(ts.factory.createSpreadAssignment(generate(item)));
    for (const { key, property } of getProperties(document, schema, direction)) {
      if (
        property.$ref &&
        !schema.required?.includes(key) &&
        next.has(resolvePointer(document, property.$ref) as OpenApiSchema)
      )
        continue;
      entries.push(
        ts.factory.createPropertyAssignment(getFakerObjectPropName(key), generate(property, key))
      );
    }
    return ts.factory.createObjectLiteralExpression(entries, entries.length > 0);
  }
  if (type === 'boolean') return getFakerCall('datatype', 'boolean');
  if (type === 'integer' || type === 'number') return getFakerNumberValueByName(propName);
  if (type !== 'string') return getFakerCall('lorem', 'word');

  if (schema.format === 'date-time' || schema.format === 'date') {
    return ts.factory.createCallExpression(
      ts.factory.createPropertyAccessExpression(
        getFakerCall('date', 'recent'),
        ts.factory.createIdentifier('toISOString')
      ),
      undefined,
      []
    );
  }

  if (schema.format === 'binary')
    return ts.factory.createNewExpression(ts.factory.createIdentifier('Blob'), undefined, []);
  if (schema.format === 'email') return getFakerCall('internet', 'email');
  if (schema.format === 'uri' || schema.format === 'url') return getFakerCall('internet', 'url');
  if (schema.format === 'uuid') return getFakerCall('string', 'uuid');
  if (schema.format === 'password') return getFakerCall('internet', 'password');
  return getFakerStringValueByName(propName);
};
