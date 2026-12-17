import { apicraft, defineConfig } from '@siberiacancode/apicraft';
import { execFileSync } from 'node:child_process';
import { copyFile, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import ts from 'typescript';
import { afterEach, beforeEach, expect, it } from 'vitest';

import { createEngine } from '../bin/engine/createEngine';
import { resolvePlugins } from '../bin/plugins/resolvePlugins';

const spec = join(__dirname, 'mock/spec.yaml');
const baseline = join(__dirname, 'fixtures/hey-api/types.gen.ts.fixture');
const tsc = createRequire(import.meta.url).resolve('typescript/bin/tsc');

let directory: string;
beforeEach(async () => {
  directory = await mkdtemp(join(tmpdir(), 'apicraft-types-'));
});
afterEach(async () => rm(directory, { recursive: true, force: true }));

const compile = async () => {
  await writeFile(
    join(directory, 'tsconfig.json'),
    JSON.stringify({
      compilerOptions: {
        strict: true,
        noEmit: true,
        target: 'ESNext',
        moduleResolution: 'bundler',
        types: []
      }
    })
  );
  execFileSync(process.execPath, [tsc, '--strict', '--project', directory], { stdio: 'inherit' });
};

const exportedTypes = async (file: string) => {
  const source = ts.createSourceFile(file, await readFile(file, 'utf8'), ts.ScriptTarget.Latest);
  return source.statements
    .flatMap((statement) => {
      if (
        !ts.canHaveModifiers(statement) ||
        !ts
          .getModifiers(statement)
          ?.some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword)
      )
        return [];
      if (!ts.isTypeAliasDeclaration(statement) && !ts.isInterfaceDeclaration(statement))
        throw new Error(`Unexpected export: ${statement.getText(source)}`);
      return [statement.name.text];
    })
    .sort();
};

it('matches Hey API exports in both directions and compiles the same strict consumer', async () => {
  const previous = join(directory, 'previous');
  const current = join(directory, 'current');
  await mkdir(previous);
  await copyFile(baseline, join(previous, 'types.gen.ts'));

  await apicraft([{ input: spec, output: current }]);

  const names = await exportedTypes(baseline);
  expect(await exportedTypes(join(current, 'types.gen.ts'))).toEqual(names);
  const compatibility = names.map(
    (name) => `type Check${name} = Assert<Equivalent<Old.${name}, Current.${name}>>;`
  );
  await writeFile(
    join(directory, 'compare.ts'),
    `
    import type * as Old from './previous/types.gen';
    import type * as Current from './current/types.gen';
    type Assert<T extends true> = T;
    type Equivalent<A, B> = [A, B] extends [B, A] ? true : false;
    ${compatibility.join('\n')}
  `
  );
  const consumer = `
    import type { GetUserByNameData, GetUserByNameResponse, GetUserByNameErrors, User, ErrorResponse, DeleteReportEntryResponses, ClientOptions } from './types.gen';
    declare function getUser(data: GetUserByNameData): GetUserByNameResponse;
    const url = '/api/users/{username}';
    const user: User = getUser({ path: { username: 'ann' }, url });
    getUser({ path: { username: 'ann' }, query: { include_inactive: true }, url });
    // @ts-expect-error A path parameter is required.
    getUser({ url });
    // @ts-expect-error A request body is not supported.
    getUser({ path: { username: 'ann' }, url, body: {} });
    // @ts-expect-error The URL is a literal.
    getUser({ path: { username: 'ann' }, url: '/wrong' });
    declare const error: GetUserByNameErrors[404];
    const failure: ErrorResponse = error;
    const empty: DeleteReportEntryResponses[200] = null;
    const client: ClientOptions = { baseUrl: 'https://other.example' };
  `;
  for (const output of [previous, current]) await writeFile(join(output, 'app.ts'), consumer);
  await compile();
});

it('generates TypeScript once per client and isolates overrides', async () => {
  const options = defineConfig([
    { input: spec, output: join(directory, 'default') },
    { input: spec, output: join(directory, 'empty'), plugins: [] },
    { input: spec, output: join(directory, 'explicit'), plugins: ['typescript'] },
    { input: spec, output: join(directory, 'other'), plugins: ['faker'] },
    {
      input: spec,
      output: join(directory, 'custom'),
      plugins: [{ name: 'typescript', declaration: 'interface', exportFromIndex: false }]
    }
  ]);

  await createEngine((option) => {
    const plugins = resolvePlugins(option);
    if (option.plugins?.includes('faker'))
      plugins.push({
        name: 'report',
        handler: ({ createFile }) => {
          createFile('report').add(ts.factory.createEmptyStatement());
        }
      });
    return plugins;
  }).generate(options);

  const expected = await readFile(join(directory, 'default/types.gen.ts'), 'utf8');
  expect(expected).not.toContain('/**');
  for (const output of ['default', 'empty', 'explicit', 'other']) {
    expect(await readFile(join(directory, output, 'types.gen.ts'), 'utf8')).toBe(expected);
    const index = await readFile(join(directory, output, 'index.ts'), 'utf8');
    expect(index.match(/types\.gen/g)).toHaveLength(1);
  }
  const custom = await readFile(join(directory, 'custom/types.gen.ts'), 'utf8');
  expect(custom).toContain('export interface User');
  expect(custom).toContain('tags?: Array<string>');
  expect(await readFile(join(directory, 'custom/index.ts'), 'utf8')).not.toContain('types.gen');
});

it('keeps recursive request and response types distinct and supports nullable fields and const enums', async () => {
  const ref = { $ref: '#/components/schemas/Node' };
  const content = { 'application/json': { schema: ref } };
  const input = {
    openapi: '3.1.0',
    info: { title: 'Nodes', version: '1' },
    components: {
      schemas: {
        Node: {
          type: 'object',
          required: ['details', 'label'],
          properties: {
            label: { type: ['string', 'null'] },
            children: { type: 'array', items: ref },
            details: { $ref: '#/components/schemas/Details' },
            kind: { type: 'string', enum: ['a', 'b'] },
            value: { oneOf: [{ type: 'boolean' }, { type: 'number' }] }
          }
        },
        Details: {
          type: 'object',
          required: ['id', 'secret'],
          properties: {
            id: { type: 'integer', readOnly: true },
            secret: { type: 'string', writeOnly: true },
            parent: ref
          }
        },
        Unused: { type: 'string' }
      }
    },
    paths: {
      '/nodes': {
        post: {
          operationId: 'saveNode',
          description: 'Save a node',
          deprecated: true,
          requestBody: { content, required: true },
          responses: { 200: { description: 'OK', content }, 202: { description: 'Accepted' } }
        }
      },
      '/skip': { get: { operationId: 'skip', responses: { 200: { description: 'OK' } } } }
    }
  };

  await apicraft([
    {
      input,
      output: directory,
      filters: { include: { paths: ['/nodes'] } },
      plugins: [{ name: 'typescript', jsdoc: true, arrayType: 'array', enums: 'const' }]
    }
  ]);

  const text = await readFile(join(directory, 'types.gen.ts'), 'utf8');
  expect(text).toContain('Save a node');
  expect(text).toContain('@deprecated');
  expect(text).toContain('export const NodeKind');
  expect(text).toContain('children?: NodeWritable[]');
  expect(text).not.toMatch(/Unused|SkipData/);
  await writeFile(
    join(directory, 'app.ts'),
    `
    import { NodeKind, type SaveNodeData, type SaveNodeResponses } from './types.gen';
    const body: SaveNodeData['body'] = { label: null, details: { secret: 'token' }, kind: NodeKind.A };
    body.children = [body];
    // @ts-expect-error Read-only fields are omitted from nested requests.
    body.children[0].details.id;
    // @ts-expect-error Nullable and required are independent.
    const missing: SaveNodeData['body'] = { details: { secret: 'token' } };
    const response: SaveNodeResponses[200] = { label: 'node', details: { id: 1 } };
    // @ts-expect-error Write-only fields are omitted from responses.
    response.details.secret;
    // @ts-expect-error Read-only fields cannot be reassigned.
    response.details.id = 2;
    const pending: SaveNodeResponses[202] = null;
  `
  );
  await compile();
});

it('reserves model names first and classifies default responses by the presence of 2xx', async () => {
  const ok = { description: 'OK', content: { 'application/json': { schema: { type: 'string' } } } };
  const id = { name: 'id', in: 'path', required: true, schema: { type: 'string' } };
  const cookie = { name: 'sid', in: 'cookie', required: true, schema: { type: 'string' } };
  const responses = { 103: ok, 301: ok, default: ok };
  const input = {
    openapi: '3.0.3',
    info: { title: 'Activities', version: '1' },
    components: { schemas: { GetUserResponse: { type: 'integer' } } },
    paths: {
      '/user': { get: { operationId: 'getUser', responses: { 200: ok } } },
      '/users/{id}': { get: { parameters: [id, cookie], responses } },
      '/statuses': { get: { operationId: 'listStatuses', responses: { ...responses, 200: ok } } }
    }
  };

  await apicraft([{ input, output: directory }]);

  const text = await readFile(join(directory, 'types.gen.ts'), 'utf8');
  expect(text).toContain('export type GetUserResponse = number');
  expect(text).toContain('export type GetUserResponse2 = GetUserResponses[keyof GetUserResponses]');
  expect(text).not.toMatch(/cookie|103:|301:|GetUsersByIdErrors/);
  await writeFile(
    join(directory, 'app.ts'),
    `
    import type { GetUsersByIdData, GetUsersByIdResponses, ListStatusesErrors, ListStatusesResponses } from './types.gen';
    const data: GetUsersByIdData = { path: { id: 'key' }, url: '/users/{id}' };
    const byId: GetUsersByIdResponses = { default: 'ok' };
    const errors: ListStatusesErrors = { default: 'error' };
    const statuses: ListStatusesResponses = { 200: 'ok' };
  `
  );
  await compile();
});

it('omits empty allOf branches without opening up standalone empty models', async () => {
  const input = {
    openapi: '3.0.3',
    info: { title: 'Posts', version: '1' },
    paths: {},
    components: {
      schemas: {
        Base: { type: 'object', properties: { id: { type: 'integer', readOnly: true } } },
        Post: {
          allOf: [
            { $ref: '#/components/schemas/Base' },
            { type: 'object', properties: { secret: { type: 'string', writeOnly: true } } },
            { type: 'object', required: ['title'], properties: { title: { type: 'string' } } }
          ]
        }
      }
    }
  };

  await apicraft([{ input, output: directory }]);

  await writeFile(
    join(directory, 'app.ts'),
    `
    import type { BaseWritable, Post, PostWritable } from './types.gen';
    const request: PostWritable = { title: 'Post', secret: 'token' };
    const response: Post = { id: 1, title: 'Post' };
    // @ts-expect-error The empty request model does not permit arbitrary keys.
    const extra: BaseWritable = { id: 1 };
    // @ts-expect-error The id field belongs to responses.
    request.id;
    // @ts-expect-error The secret field belongs to requests.
    response.secret;
  `
  );
  await compile();
});
