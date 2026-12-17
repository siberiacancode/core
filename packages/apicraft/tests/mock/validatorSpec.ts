const ref = (name: string) => ({ $ref: `#/components/schemas/${name}` });
const content = (name: string) => ({ 'application/json': { schema: ref(name) } });
const choices = [
  { type: 'number', minimum: 0 },
  { type: 'integer', maximum: 4 }
];

export const validatorSpec = {
  openapi: '3.1.0',
  info: { title: 'Validator', version: '1' },
  paths: {
    '/api/nodes': {
      post: {
        operationId: 'addNode',
        parameters: [{ name: 'x-id', in: 'header', required: true, schema: { type: 'string' } }],
        requestBody: { required: true, content: content('Tree') },
        responses: {
          200: { description: 'Created', content: content('Tree') },
          201: { description: 'Known node', content: content('Node') },
          422: { description: 'Rejected', content: content('Problem') }
        }
      }
    }
  },
  components: {
    schemas: {
      Tree: { type: 'object', properties: { root: ref('Node') }, required: ['root'] },
      Node: {
        description: 'Tree node',
        type: 'object',
        required: ['id', 'secret', 'title'],
        properties: {
          id: { type: 'integer', readOnly: true },
          secret: { type: 'string', writeOnly: true },
          title: { type: 'string', pattern: '^[A-Z]', minLength: 2, maxLength: 6 },
          active: { type: 'boolean', default: false },
          parent: ref('Node'),
          hint: { type: ['string', 'null'] },
          weights: {
            type: 'array',
            minItems: 1,
            maxItems: 3,
            uniqueItems: true,
            items: { type: 'number', exclusiveMinimum: 0, multipleOf: 2 }
          }
        }
      },
      Nested: {
        type: 'object',
        properties: {
          branch: {
            type: 'object',
            required: ['value'],
            properties: { value: { type: 'string' }, child: ref('Nested/properties/branch') }
          }
        }
      },
      Base: {
        type: 'object',
        properties: {
          title: { type: 'string', default: 'untitled' },
          id: { type: 'number', readOnly: true },
          secret: { type: 'string', writeOnly: true }
        }
      },
      Derived: { allOf: [ref('Base')], required: ['title', 'id', 'secret'] },
      List: { type: 'array', minItems: 1, allOf: [{ type: 'array', items: { type: 'string' } }] },
      AnyValue: { type: 'object', required: ['value'], properties: { value: {} } },
      Sized: {
        type: 'object',
        minProperties: 1,
        maxProperties: 1,
        properties: { status: { type: 'string', default: 'pending' } }
      },
      Pair: { type: 'object', properties: { sibling: ref('Twin') } },
      Twin: { type: 'object', properties: { sibling: ref('Pair') } },
      Bounded: { type: 'integer', enum: [1, 2, 3], minimum: 2 },
      Problem: {
        type: 'object',
        additionalProperties: false,
        properties: { message: { type: 'string' } },
        required: ['message']
      },
      Extra: { type: 'object', additionalProperties: true },
      Exactly: { oneOf: choices },
      Either: { anyOf: choices },
      Both: { allOf: choices },
      Optional: { type: 'object', properties: { limit: { type: 'integer', default: 5 } } }
    }
  }
};
