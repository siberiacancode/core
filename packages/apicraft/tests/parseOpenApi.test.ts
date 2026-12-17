import type { InputSource, Oas3_1Definition, Oas3Definition } from '@siberiacancode/apicraft';

import { parseOpenApi } from '@siberiacancode/apicraft';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, expectTypeOf, it } from 'vitest';

const base = { openapi: '3.0.3', info: { title: 'API', version: '1' }, paths: {} };

it('exposes the parser and Redocly definitions through ESM and CommonJS', async () => {
  const common = createRequire(import.meta.url)('@siberiacancode/apicraft');
  const source: Oas3Definition = base;

  const document = await parseOpenApi(source);

  expectTypeOf(document).toEqualTypeOf<Oas3_1Definition | Oas3Definition>();
  expectTypeOf(parseOpenApi).parameter(0).toEqualTypeOf<InputSource>();
  expect(document).toMatchObject(base);
  expect(await common.parseOpenApi(source)).toEqual(document);
});

it('reads equivalent YAML and JSON from a URL, a Response and a document', async ({
  onTestFinished
}) => {
  const server = createServer((_, response) =>
    response.end(`openapi: 3.0.3
info: { title: API, version: "1" }
paths: {}
components:
  schemas:
    State: { type: string, enum: [pending, done] }`)
  );
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  onTestFinished(() => {
    server.close();
  });
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Missing port');
  const url = new URL(`http://127.0.0.1:${address.port}/api.yaml`);
  const source = {
    ...base,
    components: { schemas: { State: { type: 'string', enum: ['pending', 'done'] } } }
  };

  const document = await parseOpenApi(source);

  expect(await parseOpenApi(url)).toEqual(document);
  expect(await parseOpenApi(new Response(JSON.stringify(source)))).toEqual(document);
  expect(document).toEqual(source);
});

it('preserves metadata, media types, schema annotations and internal references', async () => {
  const schema = { $ref: '#/components/schemas/user-profile' };
  const source = {
    ...base,
    openapi: '3.1.0',
    info: { ...base.info, description: 'Store', contact: { name: 'Owner' } },
    components: {
      schemas: {
        'user-profile': {
          type: 'object',
          required: ['name'],
          properties: {
            id: { type: 'integer', readOnly: true },
            password: { type: 'string', writeOnly: true },
            name: { type: ['string', 'null'], minLength: 2, default: 'abc' },
            parent: schema
          }
        },
        Key: { $ref: '#/components/schemas/user-profile/properties/id' }
      }
    },
    paths: {
      '/users': {
        post: {
          operationId: 'saveUsers',
          tags: ['users'],
          deprecated: true,
          requestBody: { required: true, content: { 'application/json': { schema } } },
          responses: {
            201: {
              description: 'Created',
              content: {
                'application/json': { schema },
                'text/plain': { schema: { type: 'string' } }
              }
            },
            400: { description: 'Invalid' }
          }
        }
      }
    }
  };

  const document = await parseOpenApi(source);

  expect(document).toEqual(source);
});

it('bundles relative external references without expanding recursion', async ({
  onTestFinished
}) => {
  const directory = await mkdtemp(join(tmpdir(), 'apicraft-'));
  onTestFinished(() => rm(directory, { recursive: true, force: true }));
  await writeFile(
    join(directory, 'profile.yaml'),
    `type: object
properties:
  parent: { $ref: "./profile.yaml" }`
  );
  const api = join(directory, 'api.json');
  await writeFile(
    api,
    JSON.stringify({
      ...base,
      components: { schemas: { Users: { type: 'array', items: { $ref: './profile.yaml' } } } }
    })
  );

  const document = await parseOpenApi(api);

  const profile = { $ref: '#/components/schemas/profile' };
  expect(document.components?.schemas).toEqual({
    Users: { type: 'array', items: profile },
    profile: { type: 'object', properties: { parent: profile } }
  });
});

it.each([
  [{ type: 'invalid' }, 'struct'],
  [{ $ref: './missing.yaml' }, 'no-unresolved-refs']
])('reports the source and location of invalid unused schemas %o', async (schema, rule) => {
  const source = { ...base, components: { schemas: { Unused: schema } } };

  await expect(parseOpenApi(source)).rejects.toThrow(
    new RegExp(`openapi.json:1:\\d+ \\[${rule}\\]`)
  );
});

it('reports the source and version field for unsupported documents', async () => {
  await expect(parseOpenApi({ ...base, openapi: '2.0' })).rejects.toThrow('openapi.json#/openapi');
});

it('reports failed HTTP responses before parsing their bodies', async () => {
  await expect(parseOpenApi(new Response('Not found', { status: 404 }))).rejects.toThrow(
    'HTTP 404'
  );
});

it('resolves external schemas relative to the final URL after redirects', async ({
  onTestFinished
}) => {
  const server = createServer((request, response) => {
    if (request.url === '/start')
      return response.writeHead(302, { location: '/v1/api.json' }).end();
    if (request.url === '/v1/api.json')
      return response.end(
        JSON.stringify({
          ...base,
          components: { schemas: { Id: { $ref: './Id.json' } } }
        })
      );
    if (request.url === '/v1/Id.json') return response.end('{"type":"integer"}');
    return response.writeHead(404).end();
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  onTestFinished(() => {
    server.close();
  });
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Missing port');
  const url = `http://127.0.0.1:${address.port}/start`;

  const document = await parseOpenApi(url);

  expect(document.components?.schemas?.Id).toEqual({ type: 'integer' });
  expect(await parseOpenApi(new URL(url))).toEqual(document);
  expect(await parseOpenApi(await fetch(url))).toEqual(document);
});

it('keeps 3.1 keywords alongside external refs with colliding component names', async ({
  onTestFinished
}) => {
  const directory = await mkdtemp(join(tmpdir(), 'apicraft-'));
  onTestFinished(() => rm(directory, { recursive: true, force: true }));
  await writeFile(join(directory, 'User.json'), '{"type":"integer"}');
  const api = join(directory, 'api.json');
  await writeFile(
    api,
    JSON.stringify({
      ...base,
      openapi: '3.1.0',
      components: {
        schemas: {
          Limit: { $ref: '#/components/schemas/User/allOf/0' },
          User: {
            $ref: './User.json',
            description: 'User key',
            readOnly: true,
            allOf: [{ minimum: 1 }]
          }
        }
      }
    })
  );

  const document = await parseOpenApi(api);

  expect(document.components?.schemas?.Limit).toEqual({
    $ref: '#/components/schemas/User/allOf/0'
  });
  expect(document.components?.schemas?.User).toMatchObject({
    description: 'User key',
    readOnly: true,
    allOf: [{ minimum: 1 }, { $ref: expect.stringMatching(/^#\/components\/schemas\//) }]
  });
  expect(Object.values(document.components?.schemas ?? {})).toContainEqual({ type: 'integer' });
});

it('accepts discriminator mappings to component names', async () => {
  const schemas = {
    Cat: { type: 'object' },
    Dog: { type: 'object' },
    Pet: {
      oneOf: [{ $ref: '#/components/schemas/Cat' }, { $ref: '#/components/schemas/Dog' }],
      discriminator: { propertyName: 'kind', mapping: { cat: 'Cat', dog: 'Dog' } }
    }
  };

  const document = await parseOpenApi({ ...base, openapi: '3.1.0', components: { schemas } });

  expect(document.components?.schemas).toEqual(schemas);
});

it('validates references within siblings of 3.1 schema references', async () => {
  const schemas = {
    Base: { type: 'object' },
    Child: {
      $ref: '#/components/schemas/Base',
      properties: { id: { $ref: '#/components/schemas/Missing' } }
    }
  };

  await expect(
    parseOpenApi({ ...base, openapi: '3.1.0', components: { schemas } })
  ).rejects.toThrow('no-unresolved-refs');
});

it('includes the source in errors for circular aliases', async () => {
  const schemas = { A: { $ref: '#/components/schemas/B' }, B: { $ref: '#/components/schemas/A' } };

  await expect(parseOpenApi({ ...base, components: { schemas } })).rejects.toThrow(
    /openapi\.json.*circular/i
  );
});

it('validates path placeholders and duplicate operation parameters', async () => {
  const responses = { 200: { description: 'OK' } };
  const id = { name: 'id', in: 'path', required: true, schema: { type: 'string' } };
  const paths = {
    '/users/{id}': { get: { responses }, post: { responses, parameters: [id, id] } }
  };

  await expect(parseOpenApi({ ...base, paths })).rejects.toThrow('path-parameters-defined');
  await expect(parseOpenApi({ ...base, paths })).rejects.toThrow('operation-parameters-unique');
});

it('rejects optional path parameters', async () => {
  const parameters = [{ name: 'id', in: 'path', required: false, schema: { type: 'string' } }];
  const responses = { 200: { description: 'OK' } };
  const paths = { '/users/{id}': { get: { parameters, responses } } };

  await expect(parseOpenApi({ ...base, paths })).rejects.toThrow(
    'spec-no-invalid-parameter-combinations'
  );
});

it('includes the URL without credentials or query parameters when fetch fails', async () => {
  const source = 'https://user:password@example.org/api.json?token=secret';

  await expect(parseOpenApi(source)).rejects.toMatchObject({
    message: 'https://example.org/api.json: OpenAPI request failed',
    cause: expect.any(Error)
  });
});
