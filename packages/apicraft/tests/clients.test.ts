import { apicraft, defineConfig } from '@siberiacancode/apicraft';
import { execFileSync } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { expect, it } from 'vitest';

import { createEngine } from '../bin/engine/createEngine';
import { getRelativePath } from '../bin/plugins/helpers/getRelativePath';
import { resolvePlugins } from '../bin/plugins/resolvePlugins';

const tsc = createRequire(import.meta.url).resolve('typescript/bin/tsc');
const spec = join(__dirname, 'mock/spec.yaml');

it.each([
  ['/client', '/client/lib/api instance', './lib/api instance'],
  ['C:\\client', 'C:\\client\\lib\\api instance', './lib/api instance'],
  ['C:\\client\\hooks', 'C:\\client\\requests\\users', '../requests/users'],
  ['\\\\host\\share\\client', '\\\\host\\share\\client\\lib\\api', './lib/api']
])('converts %s to a portable relative module path', (from, to, expected) => {
  expect(getRelativePath(from, to)).toBe(expected);
});

it('applies filters once and shares the original document regardless of plugin order', async ({
  onTestFinished
}) => {
  const directory = await mkdtemp(join(__dirname, 'clients-'));
  onTestFinished(() => rm(directory, { recursive: true, force: true }));
  const response = {
    description: 'OK',
    content: { 'application/json': { schema: { $ref: '#/components/schemas/User' } } }
  };
  const operation = (operationId: string) => ({
    get: { operationId, responses: { 200: response } }
  });
  const input = {
    openapi: '3.0.3',
    info: { title: 'API', version: '1' },
    paths: {
      '/api/users': operation('getUsers'),
      '/api/api/repeated': operation('getRepeated'),
      '/apiary/users': operation('getApiary'),
      '/skip': operation('skip')
    },
    components: { schemas: { User: { type: 'string' }, Unused: { type: 'integer' } } }
  };
  const options = defineConfig([
    {
      input,
      output: directory,
      filters: { include: { paths: ['/api/**', '/apiary/users'] } },
      instance: 'axios',
      baseUrl: '/api',
      plugins: ['faker', 'tanstack']
    }
  ]);

  await createEngine((option) => resolvePlugins(option).reverse()).generate(options);

  const read = (file: string) => readFile(join(directory, `${file}.gen.ts`), 'utf8');
  const requests = await read('requests');
  const hooks = await read('hooks');
  const fakers = await read('fakers');
  expect(requests).toContain('url: "/users"');
  expect(requests).toContain('url: "/api/repeated"');
  expect(requests).toContain('url: "/apiary/users"');
  expect(await read('types')).toContain('url: "/api/users"');
  expect(requests).not.toContain('skip');
  expect(hooks).toContain('useGetUsersSuspenseQuery');
  expect(hooks).not.toContain('Skip');
  expect(fakers).toContain('createUserFake');
  expect(fakers).not.toContain('Unused');
});

it('compiles requests, hooks and custom responses, then executes Faker overrides', async ({
  onTestFinished
}) => {
  const directory = await mkdtemp(join(__dirname, 'client with spaces-'));
  onTestFinished(() => rm(directory, { recursive: true, force: true }));
  const runtime = join(directory, 'http');
  await writeFile(
    `${runtime}.ts`,
    `
    import axios, { type AxiosResponse } from 'axios';
    export const instance = axios.create();
    export type ApicraftApiResponse<Data, Error> = AxiosResponse<Data | Error>;
  `
  );

  const runtimeOfetch = join(directory, 'http-ofetch');
  await writeFile(
    `${runtimeOfetch}.ts`,
    `
    import { ofetch, type $Fetch, type FetchOptions, type FetchRequest, type ResponseType } from 'ofetch';
    interface Instance extends $Fetch {
      <T>(request: FetchRequest, options?: FetchOptions<ResponseType>): Promise<T>;
    }
    export const instance: Instance = ofetch.create({ baseURL: '/api' });
  `
  );

  await apicraft([
    {
      input: spec,
      output: join(directory, 'axios'),
      instance: { name: 'axios', runtimeInstancePath: runtime },
      plugins: ['tanstack', 'faker']
    },
    {
      input: spec,
      output: join(directory, 'fetches'),
      instance: 'fetches',
      groupBy: 'class',
      plugins: ['tanstack']
    },
    {
      input: spec,
      output: join(directory, 'ofetch'),
      instance: { name: 'ofetch', runtimeInstancePath: runtimeOfetch },
      groupBy: 'paths',
      plugins: ['tanstack']
    }
  ]);

  const requests = await readFile(join(directory, 'axios/requests.gen.ts'), 'utf8');
  expect(requests).toContain('import type { ApicraftApiResponse } from "../http"');
  await writeFile(
    join(directory, 'consumer.ts'),
    `
    import { getUserByName, useGetUserByNameQuery, createNewUserFake, type User, type ErrorResponse } from './axios';
    import { instance, useGetUserByNameMutation } from './fetches';
    import { getUserByName as ofetch, useGetUserByNameSuspenseQuery } from './ofetch';
    import type { ApicraftApiResponse } from './http';
    const request = { path: { username: 'test' } };
    const response: Promise<ApicraftApiResponse<User, ErrorResponse>> = getUserByName(request);
    useGetUserByNameQuery({ request });
    instance.getUserByName(request);
    useGetUserByNameMutation();
    ofetch(request);
    useGetUserByNameSuspenseQuery({ request });
    createNewUserFake({ profile: { first_name: 'Ada' } });
    // @ts-expect-error Path is required.
    getUserByName({});
  `
  );
  await writeFile(
    join(directory, 'tsconfig.json'),
    JSON.stringify({
      compilerOptions: {
        strict: true,
        skipLibCheck: true,
        target: 'ESNext',
        moduleResolution: 'bundler',
        types: [],
        rootDir: './',
        outDir: './dist'
      }
    })
  );
  execFileSync(process.execPath, [tsc, '--strict', '--project', directory], { stdio: 'inherit' });
  const result = execFileSync(
    process.execPath,
    [
      '--input-type=module',
      '-e',
      `
    import { createNewUserFake } from './dist/axios/fakers.gen.js';
    console.log(JSON.stringify(createNewUserFake({ profile: { first_name: 'Ada' } })));
  `
    ],
    { cwd: directory, encoding: 'utf8' }
  );
  expect(JSON.parse(result)).toMatchObject({
    email: expect.any(String),
    profile: { first_name: 'Ada', 'last-name': expect.any(String), tags: [expect.any(String)] }
  });
});

it('accepts explicit null and partial overrides in nullable Faker models and primitive allOf', async ({
  onTestFinished
}) => {
  const directory = await mkdtemp(join(__dirname, 'nullable-'));
  onTestFinished(() => rm(directory, { recursive: true, force: true }));
  const base = { info: { title: 'Nullable', version: '1' }, paths: {} };
  const fields = {
    properties: { id: { type: 'integer' }, name: { type: 'string' } },
    required: ['name', 'id']
  };
  const legacy = {
    ...base,
    openapi: '3.0.3',
    components: { schemas: { User: { type: 'object', nullable: true, ...fields } } }
  };
  const modern = {
    ...base,
    openapi: '3.1.0',
    components: {
      schemas: {
        Account: { type: ['object', 'null'], ...fields },
        Token: { allOf: [{ type: 'string' }] }
      }
    }
  };

  await apicraft([{ input: [legacy, modern], output: directory, plugins: ['faker'] }]);

  await writeFile(
    join(directory, 'consumer.ts'),
    `
    import { createUserFake, createAccountFake, createTokenFake } from './fakers.gen';
    createUserFake(null);
    createUserFake({ name: 'Ann' });
    createAccountFake(null);
    createAccountFake({ id: 12 });
    const text: string = createTokenFake('token');
  `
  );
  await writeFile(
    join(directory, 'tsconfig.json'),
    JSON.stringify({
      compilerOptions: {
        strict: true,
        target: 'ESNext',
        moduleResolution: 'bundler',
        rootDir: './',
        outDir: './dist',
        types: [],
        skipLibCheck: true
      }
    })
  );
  execFileSync(process.execPath, [tsc, '--strict', '--project', directory], { stdio: 'inherit' });
  const result = execFileSync(
    process.execPath,
    [
      '--input-type=module',
      '-e',
      `
    import { createUserFake, createAccountFake, createTokenFake } from './dist/fakers.gen.js';
    console.log(JSON.stringify([createUserFake(null), createUserFake({name:'Ann'}), createAccountFake(null), createAccountFake({id:12}), createTokenFake('token')]));
  `
    ],
    { cwd: directory, encoding: 'utf8' }
  );
  expect(JSON.parse(result)).toEqual([
    null,
    { name: 'Ann', id: expect.any(Number) },
    null,
    { id: 12, name: expect.any(String) },
    'token'
  ]);
});
