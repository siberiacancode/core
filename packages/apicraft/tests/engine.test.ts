import { apicraft, defineConfig } from '@siberiacancode/apicraft';
import { execFileSync } from 'node:child_process';
import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import ts from 'typescript';
import { afterEach, beforeEach, expect, it } from 'vitest';
import yargs from 'yargs';

import type { PluginContext } from '../bin/engine/types';

import { createEngine } from '../bin/engine/createEngine';
import { definePluginConfig } from '../bin/engine/definePluginConfig';
import { loadInputs } from '../bin/engine/loadInputs';
import { resolve } from '../bin/engine/operations';
import { createGenerate } from '../bin/generate';

const base = { openapi: '3.0.3', info: { title: 'API', version: '1' } };
const responses = { 200: { description: 'OK' } };
const input = {
  ...base,
  paths: {
    '/api/users': {
      get: {
        operationId: 'listUsers',
        tags: ['users'],
        responses: { 200: { $ref: '#/components/responses/List' } }
      },
      post: { operationId: 'addUser', tags: ['users'], responses }
    },
    '/api/old': { get: { operationId: 'listOld', tags: ['users'], deprecated: true, responses } },
    '/health': { get: { operationId: 'health', responses } }
  },
  components: {
    responses: {
      List: {
        description: 'OK',
        content: {
          'application/json': {
            schema: { type: 'array', items: { $ref: '#/components/schemas/User' } }
          }
        }
      }
    },
    schemas: {
      User: { type: 'object', properties: { group: { $ref: '#/components/schemas/Group' } } },
      Group: { type: 'object', properties: { owner: { $ref: '#/components/schemas/User' } } },
      'extra-item': { type: 'string' },
      Unused: { type: 'number' }
    }
  }
};

let directory: string;
beforeEach(async () => {
  directory = await mkdtemp(join(__dirname, 'engine-'));
});
afterEach(async () => rm(directory, { recursive: true, force: true }));

const report = definePluginConfig({
  name: 'report',
  handler({ operations, schemas, createFile, config }: PluginContext<{ file: string }>) {
    const values = [
      ...operations.map(({ method, path }) => `${method} ${path}`),
      ...Object.keys(schemas)
    ];
    createFile(config.file).add(
      ts.factory.createExportAssignment(
        undefined,
        false,
        ts.factory.createStringLiteral(values.join(', '))
      )
    );
  }
});

it('passes the same selection to plugins and keeps outputs and options independent', async () => {
  const config = defineConfig([
    {
      input,
      output: join(directory, 'users'),
      baseUrl: '/api',
      plugins: ['faker'],
      filters: {
        include: [
          { paths: ['/api/**'], methods: ['GET'], tags: [/^user/g], operationIds: ['list*'] },
          { paths: ['/health'] }
        ],
        exclude: { deprecated: true },
        schemas: ['extra-*']
      }
    },
    { input, output: join(directory, 'post'), filters: { include: { methods: ['POST'] } } }
  ]);

  await createEngine((option) => [
    report({ file: option.plugins?.includes('faker') ? 'first' : 'second' }),
    report({ file: 'private', exportFromIndex: false })
  ]).generate(config);

  const first = await readFile(join(directory, 'users/first.gen.ts'), 'utf8');
  expect(first).toContain('export default "get /api/users, get /health, User, Group, extra-item";');
  expect(await readFile(join(directory, 'users/private.gen.ts'), 'utf8')).toBe(first);
  expect(await readFile(join(directory, 'users/index.ts'), 'utf8')).toMatch(
    /export \* from '\.\/first.gen';$/
  );
  expect(await readFile(join(directory, 'post/second.gen.ts'), 'utf8')).toContain(
    'export default "post /api/users";'
  );
  expect(await readdir(join(directory, 'post'))).not.toContain('first.gen.ts');
});

it('runs the command and programmatic engine with the same config and AST plugin', async () => {
  const output = join(directory, 'client');
  const file = join(directory, 'apicraft.config.ts');
  const options = defineConfig([{ input, output }]);
  await writeFile(
    file,
    `import { defineConfig } from '@siberiacancode/apicraft';
    export default defineConfig(${JSON.stringify(options)});`
  );
  const engine = createEngine(() => [report({ file: 'report' })]);

  await engine.generate(options);
  const expected = await readFile(join(output, 'report.gen.ts'), 'utf8');
  await rm(output, { recursive: true });
  await yargs(['generate', '-c', file])
    .exitProcess(false)
    .command(createGenerate(engine.generate))
    .parseAsync();

  expect(await readFile(join(output, 'report.gen.ts'), 'utf8')).toBe(expected);
  expect(expected).toContain('User, Group, extra-item, Unused');
});

it('imports config without writing and exposes identical CLI and public entry points', async () => {
  const output = join(directory, 'client');
  const file = join(directory, 'config.js');
  const options = defineConfig([{ input, output }]);
  await writeFile(
    file,
    `import { defineConfig } from '@siberiacancode/apicraft';
    export default defineConfig(${JSON.stringify(options)});`
  );

  execFileSync(process.execPath, [file]);
  expect(await readdir(directory)).toEqual(['config.js']);
  await apicraft(options);
  const expected = await readFile(join(output, 'index.ts'), 'utf8');
  await rm(output, { recursive: true });
  execFileSync(process.execPath, [join(__dirname, '../dist/bin/bin.mjs'), '-c', file]);

  expect(await readFile(join(output, 'index.ts'), 'utf8')).toBe(expected);
});

it('merges files and dynamic arrays with source-relative refs and shared models', async () => {
  const local = join(directory, 'local.json');
  await writeFile(join(directory, 'Id.json'), '{"type":"integer"}');
  await writeFile(
    local,
    JSON.stringify({
      ...base,
      paths: { '/items': { get: { responses } } },
      components: { schemas: { Id: { $ref: './Id.json' } } }
    })
  );
  const remote = {
    ...base,
    paths: { '/items': { post: { responses } } },
    components: { schemas: { Id: { type: 'integer' } } }
  };

  const document = await loadInputs([
    local,
    async () => [new Response(JSON.stringify(remote))],
    () => ({ ...base, paths: {} })
  ]);

  expect(document.paths?.['/items']).toEqual({ get: { responses }, post: { responses } });
  expect(document.components?.schemas).toEqual({ Id: { type: 'integer' } });
});

it.each([
  [{ ...base, paths: {}, components: { schemas: { User: { type: 'boolean' } } } }, 'schema User'],
  [{ ...base, paths: { '/health': { get: { responses } } } }, 'GET /health'],
  [
    { ...base, paths: { '/other': { get: { operationId: 'addUser', responses } } } },
    'operationId addUser'
  ]
] as const)('reports both sources for conflicts in %s', async (other, conflict) => {
  await expect(loadInputs([input, other])).rejects.toThrow(`${conflict} in input[0] and input[1]`);
});

it('rejects legacy parser settings and third-party plugins before writing', async () => {
  const option = { input, output: directory };

  // @ts-expect-error The former parser configuration is no longer accepted.
  await expect(apicraft([{ ...option, parser: {} }])).rejects.toThrow('parser');
  // @ts-expect-error Only built-in plugins are supported.
  await expect(apicraft([{ ...option, plugins: ['third-party'] }])).rejects.toThrow('plugins');
  expect(await readdir(directory)).toEqual([]);
});

it('writes nested folders with spaces and uses portable module specifiers', async () => {
  const output = join(directory, 'generated client');
  const engine = createEngine(() => [
    report({ file: 'API files\\users' }),
    report({ file: 'extra/health' })
  ]);

  await engine.generate([{ input, output }]);

  const index = await readFile(join(output, 'index.ts'), 'utf8');
  expect(index).toContain("export * from './API files/users.gen';");
  expect(index).toContain("export * from './extra/health.gen';");
  expect(await readdir(join(output, 'API files'))).toEqual(['users.gen.ts']);
});

it.each([
  '/tmp/foo',
  '../escape',
  'nested\\..\\..\\escape',
  'C:\\Users\\name',
  'C:relative',
  '\\\\server\\share',
  'a/NUL'
])('rejects unsafe file names %s', async (file) => {
  const engine = createEngine(() => [report({ file })]);

  await expect(engine.generate([{ input, output: directory }])).rejects.toThrow(
    'Invalid generated path'
  );
  expect(await readdir(directory)).toEqual([]);
});

it.each([
  ['API/users', 'api\\Users'],
  ['Café', 'Cafe\u0301']
])('rejects colliding file names %s and %s', async (first, second) => {
  const engine = createEngine(() => [report({ file: first }), report({ file: second })]);

  await expect(engine.generate([{ input, output: directory }])).rejects.toThrow(
    'Duplicate generated file'
  );
  expect(await readdir(directory)).toEqual([]);
});

it.each([false, true])(
  'preserves path and operation parameter references with overlapping paths %s',
  async (shared) => {
    const parameter = (name: string, type: string) => ({ name, in: 'query', schema: { type } });
    const first = {
      ...base,
      paths: {
        '/bar': {
          parameters: [parameter('name', 'string')],
          get: { parameters: [parameter('count', 'integer')], responses }
        }
      },
      components: {
        schemas: {
          Name: { $ref: '#/paths/~1bar/parameters/0/schema' },
          Count: { $ref: '#/paths/~1bar/get/parameters/0/schema' }
        }
      }
    };
    const second = {
      ...base,
      paths: shared
        ? {
            '/bar': { parameters: [parameter('flag', 'boolean')], post: { responses } }
          }
        : {}
    };

    const document = await loadInputs([first, second]);

    const { schemas } = document.components!;
    expect(resolve(document, schemas!.Name)).toEqual({ type: 'string' });
    expect(resolve(document, schemas!.Count)).toEqual({ type: 'integer' });
    if (shared) {
      expect(document.paths?.['/bar']).toMatchObject({
        get: { parameters: [{ name: 'count' }, { name: 'name' }] },
        post: { parameters: [{ name: 'flag' }] }
      });
    } else expect(document.paths).toEqual(first.paths);
  }
);

it('keeps nested client output and stale files when only the parent requests cleaning', async () => {
  const child = join(directory, 'users');
  await createEngine(() => [report({ file: 'old' })]).generate([
    { input, output: child },
    { input, output: directory }
  ]);

  await createEngine(() => [report({ file: 'current' })]).generate([
    { input, output: child },
    { input, output: { path: directory, clean: true } }
  ]);

  expect(await readdir(child)).toEqual(['current.gen.ts', 'index.ts', 'old.gen.ts']);
  expect(await readdir(directory)).toEqual(['current.gen.ts', 'index.ts', 'users']);
});

it('detects colliding client targets before cleaning or writing files', async () => {
  const engine = createEngine(({ baseUrl }) => [report({ file: baseUrl! })]);
  const options = defineConfig([
    { input, baseUrl: 'Café/users', output: { path: directory, clean: true } },
    { input, baseUrl: 'Users', output: join(directory, 'CAFE\u0301') }
  ]);

  await expect(engine.generate(options)).rejects.toThrow('Duplicate generated file');
  expect(await readdir(directory)).toEqual([]);
});
