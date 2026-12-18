// ✅ important:
// These filter tests are temporary during the engine migration.
// Move the cases to the client generation suite once generated files expose the selected operations and schemas.

import type { ApicraftOperationEntry } from '@siberiacancode/apicraft';

import { apicraft, parseOpenApi } from '@siberiacancode/apicraft';
import { expect, it, vi } from 'vitest';

import { createEngine } from '../bin/engine/createEngine';
import { filterDocument } from '../bin/engine/filterDocument';
import { createPatternMatcher } from '../bin/engine/helpers/createPatternMatcher';
import { serializeDocument } from '../bin/engine/serializeDocument';

it('resolves shared parameters and keeps operation overrides local to their method', () => {
  const responses = { 200: { description: 'OK' } };
  const shared = { in: 'query', name: 'id', required: false } as const;
  const override = { ...shared, required: true };
  const header = { in: 'header', name: 'id' } as const;
  const operations = serializeDocument({
    openapi: '3.0.3',
    paths: {
      '/users': {
        parameters: [{ $ref: '#/components/parameters/Id' }],
        get: { parameters: [override, header], responses },
        post: { responses }
      }
    },
    components: { parameters: { Id: shared } }
  });

  expect(operations).toMatchObject([
    { path: '/users', method: 'get', parameters: [override, header] },
    { path: '/users', method: 'post', parameters: [shared] }
  ]);
});

it('reports circular path references', () => {
  expect(() =>
    serializeDocument({
      openapi: '3.0.3',
      paths: { '/users': { $ref: '#/paths/~1users' } }
    })
  ).toThrow('Circular reference: #/paths/~1users');
});

it.each([
  ['/users/:id', '/users/{id}', true],
  ['/users/:id', '/users/me', true],
  ['/users/:id', '/users/me/orders', false],
  ['/users/{id}', '/users/me', false],
  ['/users/{id}', '/users/{id}', true],
  ['/users/*', '/users/', false],
  ['/users/*/info', '/users//info', false],
  ['/users/*/info', '/users/{id}/info', true],
  ['/users/*', '/users/me/orders', false],
  ['/users/**', '/users/me/orders', true],
  ['/users/**', '/users', false],
  ['/v1.0/find*', '/v1.0/find', true],
  ['/v1.0/find*', '/v1X0/find', false],
  ['/users', '/users/', false]
] as const)('matches path pattern %s against %s', (pattern, path, expected) => {
  expect(createPatternMatcher([pattern], 'path')(path)).toBe(expected);
});

it('keeps name patterns separate from route parameters', () => {
  const match = createPatternMatcher([':tag', 'Shared*']);
  expect(match(':tag')).toBe(true);
  expect(match('users')).toBe(false);
  expect(match('Shared')).toBe(true);
  expect(match('SharedOrder')).toBe(true);
});

it.each([/users/g, /users/y])('preserves %s flags and resets state for each value', (pattern) => {
  pattern.lastIndex = 2;
  const match = createPatternMatcher([pattern]);
  expect(match('users')).toBe(true);
  expect(match('users')).toBe(true);
  expect(match('/users')).toBe(!pattern.sticky);
  expect(pattern.lastIndex).toBe(2);
});

it('runs match after built-in conditions and respects exclusions and schema dependencies', async () => {
  const responses = { 200: { description: 'OK' } };
  const input = await parseOpenApi({
    openapi: '3.0.3',
    info: { title: 'API', version: '1' },
    paths: {
      '/api/users/{id}': {
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        get: {
          operationId: 'getUser',
          parameters: [{ name: 'expand', in: 'query', schema: { type: 'string' } }],
          responses: {
            200: {
              description: 'OK',
              content: { 'application/json': { schema: { $ref: '#/components/schemas/User' } } }
            }
          }
        },
        post: { responses }
      },
      '/api/users/me': { get: { operationId: 'getMe', responses } },
      '/health': { get: { tags: ['public'], responses } },
      '/legacy': { get: { tags: ['public'], deprecated: true, responses } },
      '/internal': { get: { tags: ['public'], responses } }
    },
    components: { schemas: { User: { type: 'object' }, Unused: { type: 'string' } } }
  });

  const match = vi.fn(({ parameters }: ApicraftOperationEntry) =>
    parameters.some((parameter) => parameter.in === 'query')
  );
  const config = apicraft([
    {
      input,
      output: 'client',
      baseUrl: '/api',
      filters: {
        include: [
          { methods: ['GET'], paths: ['/api/users/:id'], match },
          { tags: ['public'], deprecated: false }
        ],
        exclude: { match: ({ path }) => path === '/internal' }
      }
    }
  ]);
  const { options } = createEngine(config);
  const { operations, schemas } = filterDocument(input, options[0].filters);

  expect(match).toHaveBeenCalledTimes(2);
  expect(match.mock.calls[0][0]).toMatchObject({
    path: '/api/users/{id}',
    method: 'get',
    operation: { operationId: 'getUser' },
    parameters: [{ name: 'id' }, { name: 'expand' }]
  });
  expect(operations.map(({ path }) => path)).toEqual(['/api/users/{id}', '/health']);
  expect(Object.keys(schemas)).toEqual(['User']);
});

it('rejects invalid match callbacks and non-boolean results', async () => {
  const input = {
    openapi: '3.0.3',
    info: { title: 'API', version: '1' },
    paths: { '/health': { get: { responses: { 200: { description: 'OK' } } } } }
  };
  const config = (filters: unknown) => [{ input, output: 'client', filters }];
  expect(() => createEngine(config({ include: { match: true } }))).toThrow('match');
  const document = await parseOpenApi(input);
  const apply = (filters: unknown) =>
    filterDocument(document, createEngine(config(filters)).options[0].filters);
  expect(() => apply({ include: [{ methods: ['POST'] }, { match: () => 'false' }] })).toThrow(
    'filters.include[1].match must return true or false synchronously for GET /health.'
  );
  expect(() => apply({ exclude: { match: async () => false } })).toThrow(
    'filters.exclude.match must return true or false synchronously for GET /health.'
  );
});
