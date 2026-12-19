import { apicraft, generate } from '@siberiacancode/apicraft';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import yargs from 'yargs';

import { createEngine } from '../bin/engine/createEngine';
import { generate as generateCommand } from '../bin/generate';
import * as helpers from '../bin/helpers';
import * as plugins from '../bin/plugins/setup';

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
afterEach(async () => {
  vi.restoreAllMocks();
  await rm(directory, { recursive: true, force: true });
});

const report = plugins.defineConfig<{ file: string }>({
  name: 'report',
  handler({ operations, schemas, createFile, config }) {
    const values = [
      ...operations.map(({ method, path }) => `${method} ${path}`),
      ...Object.keys(schemas)
    ];
    createFile(config.file).add(`export default ${JSON.stringify(values.join(', '))};`);
  }
});

it('passes the same selection to plugins and keeps outputs and options independent', async () => {
  const config = apicraft([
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

  vi.spyOn(plugins, 'resolvePlugins').mockImplementation((option) => [
    report({ file: option.plugins?.includes('faker') ? 'first' : 'second' }),
    report({ file: 'private', exportFromIndex: false })
  ]);
  await createEngine(config).generate();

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

it('runs the command and programmatic engine with the same config and plugin', async () => {
  const output = join(directory, 'client');
  const file = join(directory, 'apicraft.config.ts');
  const options = apicraft([{ input, output }]);
  await writeFile(
    file,
    `import { apicraft } from '@siberiacancode/apicraft';
    export default apicraft(${JSON.stringify(options)});`
  );
  vi.spyOn(plugins, 'resolvePlugins').mockReturnValue([report({ file: 'report' })]);

  await createEngine(options).generate();
  const expected = await readFile(join(output, 'report.gen.ts'), 'utf8');
  await rm(output, { recursive: true });
  await yargs(['generate', '-c', file]).exitProcess(false).command(generateCommand).parseAsync();

  expect(await readFile(join(output, 'report.gen.ts'), 'utf8')).toBe(expected);
  expect(expected).toContain('User, Group, extra-item, Unused');
});

it('imports config without writing and exposes identical CLI and public entry points', async () => {
  const output = join(directory, 'client');
  const file = join(directory, 'config.js');
  const options = apicraft([{ input, output }]);
  await writeFile(
    file,
    `import { apicraft } from '@siberiacancode/apicraft';
    export default apicraft(${JSON.stringify(options)});`
  );

  execFileSync(process.execPath, [file]);
  expect(await readdir(directory)).toEqual(['config.js']);
  await generate(options);
  const expected = await readFile(join(output, 'index.ts'), 'utf8');
  await rm(output, { recursive: true });
  execFileSync(process.execPath, [join(__dirname, '../dist/bin/bin.mjs'), '-c', file]);

  expect(await readFile(join(output, 'index.ts'), 'utf8')).toBe(expected);
});

it('reports generation errors once and exits with a failure status', async () => {
  const file = join(directory, 'config.cjs');
  await writeFile(
    file,
    "module.exports = [{ input: async () => { throw new Error('Source unavailable'); }, output: 'client' }];"
  );

  const result = spawnSync(process.execPath, [join(__dirname, '../dist/bin/bin.mjs'), '-c', file], {
    cwd: directory,
    encoding: 'utf8'
  });

  expect(result.status).toBe(1);
  expect(result.stderr.trim()).toBe('ApiCraft generation failed: Source unavailable');
  expect(result.stdout).not.toContain('Generation done');
});

it('loads one source per config and keeps clients with overlapping routes independent', async () => {
  const local = join(directory, 'local.json');
  await writeFile(local, JSON.stringify(input));
  const other = { ...base, paths: { '/health': { get: { responses } } } };
  const config = apicraft([
    { input: () => local, output: join(directory, 'first') },
    { input: async () => other, output: join(directory, 'second') }
  ]);
  vi.spyOn(plugins, 'resolvePlugins').mockReturnValue([report({ file: 'report' })]);
  await createEngine(config).generate();

  const first = await readFile(join(directory, 'first/report.gen.ts'), 'utf8');
  const second = await readFile(join(directory, 'second/report.gen.ts'), 'utf8');
  expect(first).toContain('get /api/users, post /api/users, get /api/old, get /health');
  expect(second).toContain('export default "get /health";');
});

it('rejects arrays as direct and dynamic inputs', async () => {
  // @ts-expect-error Each configuration accepts exactly one source.
  expect(() => generate([{ input: [input], output: directory }])).toThrow('input');
  // @ts-expect-error An input function also returns exactly one source.
  await expect(generate([{ input: async () => [input], output: directory }])).rejects.toThrow(
    'Invalid source'
  );
  expect(await readdir(directory)).toEqual([]);
});

it('rejects an empty path returned by an input function', async () => {
  await expect(generate([{ input: () => '', output: directory }])).rejects.toThrow();
  expect(await readdir(directory)).toEqual([]);
});

it('validates every client before the CLI installs dependencies or loads inputs', async () => {
  const loadInput = vi.fn(() => input);
  const config = [{ input: loadInput, output: directory }, { input }];
  const getConfig = vi.spyOn(helpers, 'getConfig').mockResolvedValue(config);
  const installDependencies = vi.spyOn(helpers, 'installDependencies').mockResolvedValue(undefined);

  await expect(generateCommand.handler({})).rejects.toThrow('output');
  expect(installDependencies).not.toHaveBeenCalled();
  expect(loadInput).not.toHaveBeenCalled();

  getConfig.mockResolvedValue([config[0]]);
  await generateCommand.handler({});
  expect(installDependencies).toHaveBeenCalledOnce();
  expect(installDependencies).toHaveBeenCalledBefore(loadInput);
});

it('rejects legacy parser settings and third-party plugins before writing', async () => {
  const option = { input, output: directory };

  // @ts-expect-error The former parser configuration is no longer accepted.
  expect(() => generate([{ ...option, parser: {} }])).toThrow('parser');
  // @ts-expect-error Only built-in plugins are supported.
  expect(() => generate([{ ...option, plugins: ['third-party'] }])).toThrow('plugins');
  expect(await readdir(directory)).toEqual([]);
});

it('normalizes output before generation and respects indexFile and plugin exports', async () => {
  const first = join(directory, 'first');
  const second = join(directory, 'second');
  const options = apicraft([
    { input, output: first },
    { input, output: { path: second, indexFile: false }, nameBy: 'path', groupBy: 'tags' }
  ]);
  vi.spyOn(plugins, 'resolvePlugins').mockReturnValue([
    report({ file: 'private', exportFromIndex: false })
  ]);
  const engine = createEngine(options);
  expect(options[0].output).toBe(first);
  expect(engine.options).toMatchObject([
    {
      output: { path: first, clean: false, indexFile: true },
      nameBy: 'operationId',
      groupBy: 'standalone'
    },
    { output: { path: second, clean: false, indexFile: false }, nameBy: 'path', groupBy: 'tags' }
  ]);

  await engine.generate();
  expect(await readFile(join(first, 'index.ts'), 'utf8')).toMatch(/export \{\};$/);
  expect(await readdir(second)).toEqual(['private.gen.ts']);
});

it('writes nested folders with spaces and uses portable module specifiers', async () => {
  const output = join(directory, 'generated client');
  vi.spyOn(plugins, 'resolvePlugins').mockReturnValue([
    report({ file: 'API files\\users' }),
    report({ file: 'extra/health' }),
    report({ file: "users/O'Brien" })
  ]);

  await createEngine([{ input, output }]).generate();

  const index = await readFile(join(output, 'index.ts'), 'utf8');
  expect(index).toContain("export * from './API files/users.gen';");
  expect(index).toContain("export * from './extra/health.gen';");
  expect(index).toContain("export * from './users/O\\'Brien.gen';");
  expect(await readdir(join(output, 'API files'))).toEqual(['users.gen.ts']);
});

it('preserves multiple additions to the same plugin file', async () => {
  vi.spyOn(plugins, 'resolvePlugins').mockReturnValue([
    {
      name: 'statements',
      handler({ createFile }) {
        const file = createFile('client');
        file.add('"first";');
        file.add('');
        file.add('"second";');
      }
    }
  ]);

  await createEngine([{ input, output: directory }]).generate();

  const content = await readFile(join(directory, 'client.gen.ts'), 'utf8');
  expect(content).toContain('"first";\n\n"second";');
});

it('writes one banner per file and cleans files with the previous header', async () => {
  const header = '// This file is auto-generated by @siberiacancode/apicraft';
  const banner = `${header}\n// Do not edit manually. Regeneration will overwrite your changes.\n\n`;
  await writeFile(join(directory, 'old.gen.ts'), `${header}\n\nexport {};`);
  await writeFile(join(directory, 'manual.gen.ts'), 'export {};');
  vi.spyOn(plugins, 'resolvePlugins').mockReturnValue([report({ file: 'api/users' })]);

  const engine = createEngine([{ input, output: { path: directory, clean: true } }]);
  await engine.generate();
  await engine.generate();

  expect(await readdir(directory)).toEqual(['api', 'index.ts', 'manual.gen.ts']);
  for (const name of ['api/users.gen.ts', 'index.ts']) {
    const content = await readFile(join(directory, name), 'utf8');
    expect(content.startsWith(banner)).toBe(true);
    expect(content.indexOf(header, 1)).toBe(-1);
  }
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
  vi.spyOn(plugins, 'resolvePlugins').mockReturnValue([report({ file })]);
  await writeFile(
    join(directory, 'old.gen.ts'),
    '// This file is auto-generated by @siberiacancode/apicraft'
  );
  const engine = createEngine([{ input, output: { path: directory, clean: true } }]);

  await expect(engine.generate()).rejects.toThrow('Invalid generated path');
  expect(await readdir(directory)).toEqual(['old.gen.ts']);
});

it.each([
  ['users', 'users'],
  ['API/users', 'api\\Users'],
  ['Café', 'Cafe\u0301']
])('rejects colliding file names %s and %s', async (first, second) => {
  vi.spyOn(plugins, 'resolvePlugins').mockReturnValue([
    report({ file: first }),
    report({ file: second })
  ]);
  const engine = createEngine([{ input, output: directory }]);

  await expect(engine.generate()).rejects.toThrow('Duplicate generated file');
  expect(await readdir(directory)).toEqual([]);
});

it('skips cleanup for all clients when a later client fails to write', async () => {
  const first = join(directory, 'first');
  const second = join(directory, 'second');
  const resolvePlugins = vi.spyOn(plugins, 'resolvePlugins');
  resolvePlugins.mockReturnValue([report({ file: 'old' })]);
  const engine = createEngine([
    { input, output: { path: first, clean: true } },
    { input, output: { path: second, clean: true } }
  ]);
  await engine.generate();

  resolvePlugins
    .mockReturnValueOnce([report({ file: 'current' })])
    .mockReturnValueOnce([report({ file: 'users' }), report({ file: 'users.gen.ts/orders' })]);

  await expect(engine.generate()).rejects.toThrow();
  expect(await readdir(first)).toContain('current.gen.ts');
  expect(await readdir(first)).toContain('old.gen.ts');
  expect(await readdir(second)).toContain('old.gen.ts');
});

it('keeps nested client output and stale files when only the parent requests cleaning', async () => {
  const child = join(directory, 'users');
  const resolvePlugins = vi.spyOn(plugins, 'resolvePlugins');
  resolvePlugins.mockReturnValue([report({ file: 'old' })]);
  await createEngine([
    { input, output: child },
    { input, output: directory }
  ]).generate();

  resolvePlugins.mockReturnValue([report({ file: 'current' })]);
  await createEngine([
    { input, output: child },
    { input, output: { path: directory, clean: true } }
  ]).generate();

  expect(await readdir(child)).toEqual(['current.gen.ts', 'index.ts', 'old.gen.ts']);
  expect(await readdir(directory)).toEqual(['current.gen.ts', 'index.ts', 'users']);
});

it('detects colliding client targets before cleaning or writing files', async () => {
  const options = apicraft([
    { input, baseUrl: 'Café/users', output: { path: directory, clean: true } },
    { input, baseUrl: 'Users', output: join(directory, 'CAFE\u0301') }
  ]);

  vi.spyOn(plugins, 'resolvePlugins').mockImplementation(({ baseUrl }) => [
    report({ file: baseUrl! })
  ]);
  const engine = createEngine(options);
  await expect(engine.generate()).rejects.toThrow('Duplicate generated file');
  expect(await readdir(directory)).toEqual([]);
});
