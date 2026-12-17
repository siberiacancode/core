import { apicraft } from '@siberiacancode/apicraft';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import * as v from 'valibot';
import { beforeAll, expect, it } from 'vitest';

import { compileValidators } from './helpers/compileValidators';
import { validatorSpec } from './mock/validatorSpec';

const spec = join(__dirname, 'mock/spec.yaml');
let directory: string;
let load: Awaited<ReturnType<typeof compileValidators>>;
const output = (name: string) => join(directory, name);
const read = (file: string) => readFile(output(file), 'utf8');

beforeAll(async () => {
  directory = await mkdtemp(join(__dirname, 'valibot with spaces-'));
  const options = { input: spec, baseUrl: '/api' };
  const extras = {
    requestParts: true,
    responseStatuses: true,
    errorStatuses: true,
    types: true,
    metadata: true
  };
  await apicraft([
    {
      input: {
        ...validatorSpec,
        paths: {},
        components: {
          schemas: {
            One: {
              oneOf: [
                {
                  type: 'object',
                  properties: { next: { $ref: '#/components/schemas/One' } },
                  required: ['next']
                },
                { type: 'string' }
              ]
            }
          }
        }
      },
      output: output('collision'),
      plugins: [{ name: 'valibot', prefix: 'exactly' }]
    },
    { ...options, output: output('basic'), plugins: ['valibot'] },
    {
      ...options,
      output: output('paths'),
      groupBy: 'paths',
      filters: { include: { paths: ['/api/users', '/api/users/**'] } },
      plugins: [{ name: 'valibot', ...extras }]
    },
    {
      ...options,
      output: output('tags'),
      groupBy: 'tags',
      nameBy: 'path',
      plugins: [
        { name: 'zod', prefix: 'test' },
        {
          name: 'valibot',
          prefix: 'test',
          requestParts: ['path'],
          responseStatuses: true,
          errorStatuses: true,
          names: {
            models: '{prefix}{name}Model',
            requests: '{prefix}{name}{part}Input',
            responses: 'ok{name}',
            errors: 'fail{status}{name}'
          }
        }
      ]
    },
    {
      ...options,
      output: output('direct'),
      groupBy: 'class',
      plugins: [
        {
          name: 'valibot',
          prefix: 'z',
          defaults: false,
          objectMode: 'passthrough',
          exportFromIndex: false,
          requests: false
        },
        'zod'
      ]
    },
    {
      ...options,
      output: { path: output('no-index'), indexFile: false },
      plugins: ['valibot', { name: 'zod', prefix: 'v' }]
    },
    {
      input: validatorSpec,
      output: output('tree'),
      plugins: [
        { name: 'zod', ...extras },
        { name: 'valibot', ...extras }
      ]
    },
    {
      input: validatorSpec,
      output: output('strict'),
      groupBy: 'paths',
      plugins: [{ name: 'valibot', objectMode: 'strict', responses: false }]
    }
  ]);
  load = await compileValidators(
    directory,
    `
    import * as v from 'valibot';
    import { vNewUser, type VNewUserInput, type VNewUserOutput } from './paths';
    import type { VExactlyInput, VExactlyOutput, VNodeInput } from './tree';
    const draft: VNewUserInput = {username:'Ada',email:'ada@example.org'};
    const user: VNewUserOutput = v.parse(vNewUser,draft);
    const status: string = user.status;
    // @ts-expect-error status is required after validation
    const invalid: VNewUserOutput = draft;
    // @ts-expect-error oneOf retains the union of input types
    const invalidChoice: VExactlyInput = 'text';
    // @ts-expect-error oneOf retains the union of output types
    const invalidResult: VExactlyOutput = 'text';
    // @ts-expect-error a recursive parent must be an object
    const invalidParent: VNodeInput = {id: 1, title: 'Ada', parent:42};
    import {zUser as direct} from './direct/valibot.gen';
    import {vUser as withoutIndex} from './no-index/valibot.gen';
  `
  );
  return () => rm(directory, { recursive: true, force: true });
});

it('runs without Zod or HTTP and validates the original request and response data', async () => {
  const basic = load('basic');
  const code = await read('basic/valibot.gen.ts');
  expect(code).toContain('from "valibot"');
  expect(code).not.toContain('zod');
  expect(basic.vGetUserByNamePath).toBeUndefined();
  const path = { username: 'Ada' };
  expect(v.parse(basic.vGetUserByNameData, { path })).toEqual({ path });
  expect(v.safeParse(basic.vGetUserByNameData, { path: {} }).success).toBe(false);
  const user = {
    username: 'Ada',
    email: 'ada@example.org',
    id: '8a7b3ade-f2d4-47df-8a8a-f5d4fb8c414d'
  };
  expect(v.parse(basic.vGetUserByNameResponse, user)).toEqual(user);
  for (const field of [
    { id: 'bad' },
    { email: 'bad' },
    { status: 'invalid' },
    { metadata: { a: 42 } }
  ]) {
    expect(v.safeParse(basic.vUser, { ...user, ...field }).success).toBe(false);
  }
});

it('shares filtered models and keeps parts and statuses beside grouped operations', async () => {
  const paths = load('paths');
  expect(paths.vTask).toBeUndefined();
  expect(await read('paths/valibot/users/{username}/get.gen.ts')).toContain('"../../models.gen"');
  expect(await read('paths/valibot/users/post.gen.ts')).toContain('"../models.gen"');
  expect((await read('paths/valibot/models.gen.ts')).match(/const vUser =/g)).toHaveLength(1);
  expect(paths.vGetUserByNameHeaders).toBeUndefined();
  expect(v.getDescription(paths.vGetUserByNameData)).toBe('Get user by username');
  expect(v.getMetadata(paths.vGetUserByNameResponse200)).toMatchObject({
    description: 'Found user'
  });
  const user = { username: 'Ada', email: 'ada@example.org' };
  expect(v.parse(paths.vCreateUserRecordBody, user)).toEqual({ ...user, status: 'pending' });
  expect(v.safeParse(paths.vCreateUserRecordError422, { message: 1 }).success).toBe(false);
  expect(v.safeParse(paths.vCreateUserRecordError, { message: 1 }).success).toBe(false);
  const tags = load('tags');
  expect(await read('tags/valibot/user/getUserByUsername.gen.ts')).toContain('testUserModel');
  expect(tags.testUser).toBeDefined();
  expect(tags.testGetUserByUsernameQueryInput).toBeUndefined();
  expect(v.parse(tags.testGetUserByUsernamePathInput, user)).toEqual({ username: 'Ada' });
  expect(tags.okGetUserByUsername200).toBeDefined();
  expect(tags.fail404GetUserByUsername).toBeDefined();
});

it('keeps validator settings independent and permits duplicate names outside the index', () => {
  const user = { username: 'Ada', email: 'ada@example.org' };
  const direct = load('direct/valibot.gen.js');
  expect(v.parse(direct.zNewUser, { ...user, extra: 1 })).toEqual({ ...user, extra: 1 });
  expect(direct.zGetUserByNameData).toBeUndefined();
  expect(load('direct').zNewUser.parse({ ...user, extra: 1 })).toEqual({
    ...user,
    status: 'pending'
  });
  expect(load('no-index/valibot.gen.js').vUser).toBeDefined();
  expect(load('no-index/zod.gen.js').vUser).toBeDefined();

  const strict = load('strict');
  expect(v.parse(strict.vCombined, { title: 'Ada', limit: 1 })).toEqual({ title: 'Ada', limit: 1 });
  expect(v.safeParse(strict.vCombined, { title: 'Ada', limit: 1, extra: true }).success).toBe(
    false
  );
  expect(v.safeParse(strict.vClosed, { message: 'oops', title: 'Ada' }).success).toBe(false);
  expect(strict.vAddNodeResponse).toBeUndefined();
  expect(strict.vAddNodeError).toBeDefined();
  expect(v.parse(strict.vExtra, { extra: true })).toEqual({ extra: true });
  expect(v.safeParse(strict.vOptional, { extra: true }).success).toBe(false);
});

it('matches Zod on recursion, directional fields, compositions and object constraints', () => {
  const tree = load('tree');
  const node = { title: 'Ada', id: 1, secret: 'key', hint: null };
  const body = { root: { ...node, parent: node } };
  expect(v.getDescription(tree.vNode)).toBe('Tree node');
  const compare = (name: string, input: unknown) => {
    const zod = tree[`z${name}`].safeParse(input);
    const valibot = v.safeParse(tree[`v${name}`], input);
    expect(valibot.success, name).toBe(zod.success);
    if (zod.success) expect(valibot.output, name).toEqual(zod.data);
  };
  compare('AddNodeData', { headers: { 'x-id': 'req' }, body });
  compare('AddNodeResponse', body);
  compare('AddNodeResponse200', node);
  compare('AddNodeResponse201', node);
  compare('AddNodeHeaders', {});
  compare('AddNodeBody', { root: { id: 1, title: 'Ada' } });
  compare('Node', { ...node, weights: [2, 4] });
  for (const weights of [[0], [1], [2, 2], [], [2, 4, 6, 8]]) compare('Node', { ...node, weights });
  for (const name of ['Exactly', 'Both', 'Either', 'Bounded']) {
    for (const input of [1, 2, 5, -2, 1.5, 'str']) compare(name, input);
  }
  for (const input of [{}, { other: 1 }, { other: 1, status: 'ok' }]) compare('Sized', input);
  compare('Derived', { id: 1 });
  compare('Derived', { id: 1, title: 'Ada' });
  compare('DerivedWritable', { secret: 'key', title: 'Ada' });
  compare('Problem', { message: 'oops', extra: 1 });
  compare('AnyValue', {});
  compare('AnyValue', { value: null });
  compare('Nested', { branch: { value: 'parent', child: { value: 1 } } });
  for (const value of [[], [1], ['ok']]) compare('List', value);
});

it('reports collisions in final schema names and inferred types before writing', async () => {
  const options = { input: spec, output: output('conflict') };
  await expect(
    apicraft([{ ...options, plugins: ['zod', { name: 'valibot', names: { models: 'z{name}' } }] }])
  ).rejects.toThrow(/zUser.*prefix.*exportFromIndex/);
  await expect(
    apicraft([
      {
        ...options,
        plugins: [
          { name: 'valibot', prefix: 'Z', types: { input: true } },
          { name: 'zod', types: true }
        ]
      }
    ])
  ).rejects.toThrow(/ZUserInput.*prefix.*exportFromIndex/);
  await expect(read('conflict/index.ts')).rejects.toMatchObject({ code: 'ENOENT' });
});

it('checks arrays before object coercion and merges strict keys while retaining shared constraints', () => {
  const tree = load('tree');
  const strict = load('strict');
  for (const schema of [
    tree.vOptional,
    tree.vExtra,
    strict.vOptional,
    tree.vDictionary,
    strict.vCombined
  ]) {
    expect(v.safeParse(schema, []).success).toBe(false);
  }
  expect(v.parse(tree.vMixed, [])).toEqual([]);
  const valid = { id: 'ab', name: 'A', value: 1 };
  expect(v.parse(strict.vOverlapping, valid)).toEqual(valid);
  for (const changes of [{ id: 'a' }, { id: 'abcde' }, { extra: 1 }]) {
    expect(v.safeParse(strict.vOverlapping, { ...valid, ...changes }).success).toBe(false);
  }
});

it('checks fractional multiples and rejects calendar overflows', () => {
  const tree = load('tree');
  expect(v.safeParse(tree.vAmount, 0.3).success).toBe(true);
  expect(v.safeParse(tree.vAmount, 0.35).success).toBe(false);
  for (const [date, valid] of [
    ['2023-02-31', false],
    ['2024-02-29', true]
  ] as const) {
    expect(v.safeParse(tree.vDay, date).success).toBe(valid);
    expect(v.safeParse(tree.vTimestamp, `${date}T12:00:00Z`).success).toBe(valid);
  }
});

it('parses a recursive oneOf branch once and keeps its public name distinct from the helper', () => {
  let input: unknown = 'leaf';
  for (let i = 0; i < 24; i++) input = { next: input };
  expect(v.parse(load('collision').exactlyOne, input)).toEqual(input);
});
