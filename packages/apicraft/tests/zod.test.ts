import { apicraft } from '@siberiacancode/apicraft';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { beforeAll, expect, it } from 'vitest';

import { compileValidators } from './helpers/compileValidators';
import { validatorSpec } from './mock/validatorSpec';

const spec = join(__dirname, 'mock/spec.yaml');

let directory: string;
let load: Awaited<ReturnType<typeof compileValidators>>;
const output = (name: string) => join(directory, name);

beforeAll(async () => {
  directory = await mkdtemp(join(__dirname, 'zod with spaces-'));
  const options = { input: spec, baseUrl: '/api' };
  await apicraft([
    { ...options, output: output('basic'), plugins: ['zod'] },
    {
      ...options,
      output: output('paths'),
      groupBy: 'paths',
      filters: { include: { paths: ['/api/users', '/api/users/**'] } },
      plugins: [
        {
          name: 'zod',
          requestParts: true,
          responseStatuses: true,
          errorStatuses: true,
          types: true,
          metadata: true
        }
      ]
    },
    {
      ...options,
      output: output('tags'),
      groupBy: 'tags',
      nameBy: 'path',
      plugins: [
        {
          name: 'zod',
          prefix: 'check',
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
      output: output('class'),
      groupBy: 'class',
      plugins: [
        {
          name: 'zod',
          defaults: false,
          objectMode: 'passthrough',
          exportFromIndex: false,
          requests: false
        }
      ]
    },
    {
      input: validatorSpec,
      output: output('tree'),
      plugins: [
        {
          name: 'zod',
          requestParts: true,
          types: true,
          metadata: true,
          responseStatuses: true,
          errorStatuses: true
        }
      ]
    },
    {
      input: validatorSpec,
      output: output('strict'),
      groupBy: 'paths',
      plugins: [{ name: 'zod', objectMode: 'strict', responses: false }]
    },
    {
      input: validatorSpec,
      output: output('loose'),
      plugins: [{ name: 'zod', objectMode: 'passthrough', errors: false }]
    }
  ]);
  load = await compileValidators(
    directory,
    `
    import type { ZNodeInput, ZNodeOutput, ZPairInput } from './tree';
    // @ts-expect-error a recursive parent must be an object
    const invalidParent: ZNodeInput = {id: 1, title: 'Ada', parent:42};
    // @ts-expect-error mutually recursive properties also preserve their input type
    const invalidPair: ZPairInput = {sibling: {sibling:42}};
    const validParent: ZNodeInput = {id: 1, title: 'Ada', parent:{id:2,title:'Bea'}};
    declare const validated: ZNodeOutput;
    const active: boolean = validated.parent!.active;
    import {zNewUser, type NewUser, type ZNewUserInput, type ZNewUserOutput, type ZGetUserByNameDataInput, type GetUserByNameData} from './paths';
    const input: ZNewUserInput = {username:'Ada',email:'ada@example.org'};
    const output: ZNewUserOutput = zNewUser.parse(input);
    const status: string = output.status;
    const user: NewUser = output;
    // @ts-expect-error status is required after validation
    const invalid: ZNewUserOutput = input;
    const data: ZGetUserByNameDataInput = {path:{username:'Ada'}};
    const request: Omit<GetUserByNameData, 'url'> = data;
    import { zNewUser as direct } from './class/zod.gen';
    // @ts-expect-error direct imports only
    import { zNewUser as missing } from './class';
  `
  );
  return () => rm(directory, { recursive: true, force: true });
});

it('validates required fields, formats, enums, dictionaries and defaults', () => {
  const basic = load('basic');
  const user = { username: 'Ada', email: 'ada@example.org' };
  const response = { ...user, id: '8a7b3ade-f2d4-47df-8a8a-f5d4fb8c414d' };
  const path = { username: user.username };
  expect(basic.zGetUserByNameData.parse({ path })).toEqual({ path });
  expect(basic.zGetUserByNameData.safeParse({ path: {} }).success).toBe(false);
  expect(basic.zGetUserByNameResponse.parse(response)).toEqual(response);
  expect(basic.zGetUserByNameError.safeParse({ message: 123 }).success).toBe(false);
  expect(basic.zGetUserByNamePath).toBeUndefined();
  expect(basic.zGetUserByNameError404).toBeUndefined();
  expect(basic.zNewUser.parse({ ...user, extra: true })).toEqual({ ...user, status: 'pending' });
  for (const field of [
    { id: 'bad' },
    { email: 'bad' },
    { status: 'invalid' },
    { metadata: { a: 42 } }
  ]) {
    expect(basic.zUser.safeParse({ ...response, ...field }).success).toBe(false);
  }
});

it('shares models across filtered operation files and emits parts, statuses and metadata', async () => {
  const user = { username: 'Ada', email: 'ada@example.org' };
  const path = { username: user.username };
  const response = { ...user, id: '8a7b3ade-f2d4-47df-8a8a-f5d4fb8c414d' };
  const paths = load('paths');
  expect(paths.zTask).toBeUndefined();
  expect(paths.zGetUserByNamePath.parse(path)).toEqual(path);
  expect(paths.zGetUserByNameQuery.parse({ include_inactive: true })).toEqual({
    include_inactive: true
  });
  expect(paths.zGetUserByNameBody).toBeUndefined();
  expect(paths.zGetUserByNameHeaders).toBeUndefined();
  expect(paths.zGetUserByNameResponse200.meta().description).toBe('Found user');
  expect(paths.zGetUserByNameData.meta().description).toBe('Get user by username');
  expect(paths.zCreateUserRecordBody.parse(user).status).toBe('pending');
  expect(paths.zCreateUserRecordError422.safeParse({ message: false }).success).toBe(false);
  expect(paths.zCreateUserRecordResponse.parse(response)).toEqual(response);
  const read = (file: string) => readFile(output(file), 'utf8');
  expect(await read('paths/zod/users/{username}/get.gen.ts')).toContain('"../../models.gen"');
  expect(await read('paths/zod/users/post.gen.ts')).toContain('"../models.gen"');
  expect((await read('paths/zod/models.gen.ts')).match(/const zUser =/g)).toHaveLength(1);
  const tags = load('tags');
  expect(await read('tags/zod/user/getUserByUsername.gen.ts')).toContain('checkUserModel');
  expect(tags.checkGetUserByUsernamePathInput.parse(path)).toEqual(path);
  expect(tags.checkGetUserByUsernameQueryInput).toBeUndefined();
  expect(tags.okGetUserByUsername200.parse(response)).toEqual(response);
  expect(tags.fail404GetUserByUsername.parse({ message: 'Not found' })).toEqual({
    message: 'Not found'
  });
  const direct = load('class/zod.gen.js');
  expect(direct.zNewUser.parse({ ...user, extra: true })).toEqual({ ...user, extra: true });
  expect(direct.zGetUserByNameData).toBeUndefined();
  expect(direct.zGetUserByNameResponse).toBeDefined();
});

it('handles nested read and write models, recursive references and constraints', () => {
  const tree = load('tree');
  const node = { title: 'Ada', id: 1, secret: 'key', hint: null };
  const body = { root: { ...node, parent: node } };
  const request = { headers: { 'x-id': 'req' }, body };
  const writable = { title: 'Ada', secret: 'key', hint: null, active: false };
  const readable = { title: 'Ada', id: 1, hint: null, active: false };
  expect(tree.zAddNodeData.parse(request).body).toEqual({
    root: { ...writable, parent: writable }
  });
  expect(tree.zAddNodeBody.safeParse({ root: readable }).success).toBe(false);
  expect(tree.zAddNodeHeaders.safeParse({}).success).toBe(false);
  expect(tree.zAddNodeResponse.parse(body)).toEqual({ root: { ...readable, parent: readable } });
  expect(tree.zAddNodeResponse201.parse(node)).toEqual(readable);
  expect(tree.zAddNodeResponse200.safeParse(node).success).toBe(false);
  expect(tree.zNode.meta().description).toBe('Tree node');
  expect(tree.zNode.parse({ ...node, weights: [2, 4] }).weights).toEqual([2, 4]);
  for (const weights of [[0], [1], [2, 2], [], [2, 4, 6, 8]])
    expect(tree.zNode.safeParse({ ...node, weights }).success).toBe(false);
  for (const title of ['a', 'abc', 'Too long'])
    expect(tree.zNode.safeParse({ ...node, title }).success).toBe(false);
});

it('distinguishes overlapping oneOf, anyOf and allOf branches', () => {
  const tree = load('tree');
  expect(tree.zExactly.safeParse(2).success).toBe(false);
  expect(tree.zExactly.safeParse(5).success).toBe(true);
  expect(tree.zEither.safeParse(2).success).toBe(true);
  expect(tree.zBoth.safeParse(2).success).toBe(true);
  expect(tree.zBoth.safeParse(5).success).toBe(false);

  expect(tree.zNested.safeParse({ branch: { value: 'parent', child: { value: 1 } } }).success).toBe(
    false
  );
  expect(
    tree.zNested.safeParse({ branch: { value: 'parent', child: { value: 'ok' } } }).success
  ).toBe(true);
  expect(tree.zBounded.safeParse(1).success).toBe(false);
  expect(tree.zBounded.safeParse(2).success).toBe(true);
  expect(tree.zBounded.safeParse(4).success).toBe(false);
});

it('applies object policies and independent response and error switches', () => {
  const readable = { title: 'Ada', id: 1 };
  const strict = load('strict');
  expect(strict.zAddNodeResponse).toBeUndefined();
  expect(strict.zAddNodeError).toBeDefined();
  expect(strict.zExtra.parse({ extra: true })).toEqual({ extra: true });
  expect(strict.zNode.safeParse({ ...readable, extra: true }).success).toBe(false);
  const loose = load('loose');
  expect(loose.zAddNodeError).toBeUndefined();
  expect(loose.zProblem.safeParse({ message: 'bad', extra: true }).success).toBe(false);
  expect(loose.zOptional.parse({ other: 1 })).toEqual({ other: 1, limit: 5 });
});

it('checks inherited requirements and object size against the input before defaults and stripping', () => {
  const tree = load('tree');
  expect(tree.zDerived.safeParse({ id: 1 }).success).toBe(false);
  expect(tree.zDerived.safeParse({ title: 'name' }).success).toBe(false);
  expect(tree.zDerived.parse({ title: 'name', id: 1 })).toEqual({ title: 'name', id: 1 });
  expect(tree.zDerivedWritable.safeParse({ secret: 'key' }).success).toBe(false);
  expect(tree.zDerivedWritable.parse({ title: 'name', secret: 'key' })).toEqual({
    title: 'name',
    secret: 'key'
  });
  expect(tree.zAnyValue.safeParse({}).success).toBe(false);
  expect(tree.zAnyValue.parse({ value: null })).toEqual({ value: null });
  expect(tree.zSized.safeParse({}).success).toBe(false);
  expect(tree.zSized.parse({ other: 1 })).toEqual({ status: 'pending' });
  expect(tree.zSized.safeParse({ other: 1, status: 'ok' }).success).toBe(false);
  expect(tree.zList.safeParse([]).success).toBe(false);
  expect(tree.zList.safeParse([1]).success).toBe(false);
  expect(tree.zList.parse(['ok'])).toEqual(['ok']);
});
