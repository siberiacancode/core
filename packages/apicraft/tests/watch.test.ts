import { execFileSync, spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const cli = join(__dirname, '../dist/bin/bin.mjs');
const spec = (name: string, schema: object = { type: 'string' }) =>
  JSON.stringify({
    openapi: '3.1.0',
    info: { title: 'Watch', version: '1' },
    paths: {},
    components: { schemas: { [name]: schema } }
  });
const waitFor = (check: () => Promise<void> | void) =>
  vi.waitFor(check, { timeout: 6000, interval: 40 });

let cwd: string;
const write = (file: string, content: string) => writeFile(join(cwd, file), content);
const types = (directory = 'client') => readFile(join(cwd, directory, 'types.gen.ts'), 'utf8');

const start = (...args: string[]) => {
  const child = spawn(process.execPath, [cli, ...args], { cwd });
  let log = '';
  const append = (data: string) => {
    log += data;
  };
  child.stdout.setEncoding('utf8').on('data', append);
  child.stderr.setEncoding('utf8').on('data', append);
  const closed = once(child, 'close');
  const runs = () => log.split('Generation done!').length - 1;

  return {
    waitForRun: (count: number) => waitFor(() => expect(runs(), log).toBe(count)),
    waitForLog: (text: string) => waitFor(() => expect(log).toContain(text)),
    async stop() {
      if (child.exitCode === null && !child.signalCode) child.kill('SIGINT');
      const [code] = await closed;
      if (process.platform !== 'win32') expect(code, log).toBe(0);
    }
  };
};

let watcher: ReturnType<typeof start>;
beforeEach(async () => {
  cwd = await mkdtemp(join(__dirname, 'watch client-'));
});
afterEach(async () => {
  try {
    await watcher?.stop();
  } finally {
    await rm(cwd, { recursive: true, force: true });
  }
});

it('watches CLI inputs, nested references and missing files across failures', async () => {
  await write('open api.json', spec('Before'));
  watcher = start('-w', '-i', 'open api.json', '-o', 'client');
  await watcher.waitForRun(1);
  const original = await types();
  expect(original).toContain('type Before = string');
  await write(
    'outer.json',
    JSON.stringify({ type: 'object', properties: { child: { $ref: './inner.json' } } })
  );
  await write('open api.json', spec('Container', { $ref: './outer.json' }));
  await watcher.waitForLog('inner.json');
  expect(await types()).toBe(original);

  await write('inner.json', '{"type":"integer"}');
  await watcher.waitForRun(2);
  expect(await types()).toContain('type Inner = number');
  await write('inner.json', '{"type":"boolean"}');
  await watcher.waitForRun(3);
  const previous = await types();
  expect(previous).toContain('type Inner = boolean');

  await write('open api.json', '{}');
  await watcher.waitForLog('Expected OpenAPI');
  expect(await types()).toBe(previous);
  await write('open api.json', spec('Fixed'));
  await watcher.waitForRun(4);
  expect(await types()).toContain('type Fixed = string');
}, 20000);

it('rebuilds the default config and imported modules and recovers from syntax errors', async () => {
  await mkdir(join(cwd, 'вложенный'));
  await write('a.json', spec('Parent'));
  await write('вложенный/a.json', spec('First'));
  await write('вложенный/b.json', spec('Second'));
  const paths = (file: string) => `
    import {dirname,basename} from 'node:path';
    if(basename(__filename)!=='paths.ts' || basename(__dirname)!=='вложенный' || dirname(__filename)!==__dirname) throw new Error('Wrong module path');
    export const source:URL = new URL('./${file}',import.meta.url);
  `;
  await write('вложенный/paths.ts', paths('a.json'));
  const config = (directory: string) => `
    import {defineConfig} from '@siberiacancode/apicraft';
    import {source} from './вложенный/paths';
    export default defineConfig([{input:source,output:'${directory}'}]);
  `;
  await write('apicraft.config.ts', config('client'));
  execFileSync(process.execPath, [cli, 'generate'], { cwd });
  expect(await types()).toContain('type First = string');
  watcher = start('generate', '--watch');
  await watcher.waitForRun(1);
  expect(await types()).toContain('type First = string');
  await write('вложенный/paths.ts', paths('b.json'));
  await watcher.waitForRun(2);
  const previous = await types();
  expect(previous).toContain('type Second = string');
  await write('apicraft.config.ts', 'export default [');
  await watcher.waitForLog('ERROR');
  expect(await types()).toBe(previous);
  await write('apicraft.config.ts', config('updated'));
  await watcher.waitForRun(3);
  expect(await types('updated')).toBe(previous);
}, 20000);

it('refreshes every client, coalesces edits and follows only current dynamic sources', async ({
  onTestFinished
}) => {
  let remote = 'Old';
  let calls = 0;
  let active = 0;
  let peak = 0;
  const blocked = Promise.withResolvers<void>();
  const callsByFunction: string[] = [];
  const server = createServer(async (request, response) => {
    callsByFunction.push(request.url!);
    calls++;
    peak = Math.max(peak, ++active);
    if (calls === 2) await blocked.promise;
    response.end(spec(remote));
    active--;
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  onTestFinished(() => {
    blocked.resolve();
    server.closeAllConnections();
    server.close();
  });
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Expected TCP address');
  await write('a.json', spec('First'));
  await write('b.json', spec('Second'));
  await write('source.txt', 'a.json');
  await write(
    'my config.ts',
    `
    import {readFileSync} from 'node:fs';
    let run=0;
    export default [
      {input:()=>readFileSync('source.txt','utf8'),output:'client'},
      {input:()=>fetch('http://127.0.0.1:${address.port}/api.json?run='+ ++run),output:'remote'}
    ];
  `
  );
  watcher = start('-w', '-c', 'my config.ts');
  await watcher.waitForRun(1);
  expect(await types('remote')).toContain('type Old = string');
  remote = 'Fresh';
  await delay(450);
  expect(calls).toBe(1);

  await write('source.txt', 'b.json');
  for (const name of ['One', 'Two', 'Three']) {
    await write('a.json', spec(name));
    await delay(20);
  }
  await waitFor(() => expect(calls).toBe(2));
  await write('b.json', spec('Latest'));
  await delay(450);
  expect(calls).toBe(2);
  blocked.resolve();
  await watcher.waitForRun(3);
  expect(peak).toBe(1);
  expect(await types()).toContain('type Latest = string');
  expect(await types('remote')).toContain('type Fresh = string');

  await write('a.json', spec('Unused'));
  await delay(550);
  expect(calls).toBe(3);
  for (const name of ['Alpha', 'Beta', 'Final']) {
    await write('b.json', spec(name));
    await delay(20);
  }
  await watcher.waitForRun(4);
  expect(await types()).toContain('type Final = string');
  await delay(450);
  expect(calls).toBe(4);
  expect(callsByFunction).toEqual([1, 2, 3, 4].map((id) => `/api.json?run=${id}`));
}, 20000);

it.for(['response', '[response]'])(
  'recreates authenticated %s inputs on local changes',
  async (input, { onTestFinished }) => {
    let remote = 'Before';
    const server = createServer((request, response) => {
      if (request.headers.authorization !== 'Bearer test') response.statusCode = 401;
      response.end(spec(remote));
    });
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    onTestFinished(() => {
      server.closeAllConnections();
      server.close();
    });
    const address = server.address();
    if (!address || typeof address === 'string') throw new Error('Expected TCP address');
    await write('local.json', spec('Local'));
    await write(
      'apicraft.config.ts',
      `
    const response=await fetch('http://127.0.0.1:${address.port}/api.json',{headers:{authorization:'Bearer test'}});
    export default [{input:'local.json',output:'client'},{input:${input},output:'remote'}];
  `
    );
    watcher = start('-w');
    await watcher.waitForRun(1);
    expect(await types('remote')).toContain('type Before = string');
    remote = 'After';
    await write('local.json', spec('Updated'));
    await watcher.waitForRun(2);
    expect(await types('remote')).toContain('type After = string');
  }
);

// Windows child.kill uses TerminateProcess, which bypasses Node's Ctrl+C handler.
it.skipIf(process.platform === 'win32')(
  'removes temporary modules if interrupted during top-level await',
  async () => {
    await write(
      'apicraft.config.ts',
      `
    console.log('Evaluating config');
    await new Promise(resolve=>setTimeout(resolve,30000));
    export default [];
  `
    );
    watcher = start('-w');
    await watcher.waitForLog('Evaluating config');
    await watcher.stop();
    expect(await readdir(cwd)).toEqual(['apicraft.config.ts']);
  }
);
