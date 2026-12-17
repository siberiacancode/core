import type { BuildOptions, Plugin } from 'esbuild';

import { cosmiconfig } from 'cosmiconfig';
import { build, context, transform } from 'esbuild';
import { randomUUID } from 'node:crypto';
import { existsSync, rmSync, writeFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import { pathToFileURL } from 'node:url';

import { apicraftConfigSchema } from '../schemas';

const extensions = ['js', 'ts', 'mjs', 'mts', 'cjs', 'cts'];

export const configPath = (file?: string) => {
  if (file) return path.resolve(file);
  const found = extensions
    .map((extension) => path.resolve(`apicraft.config.${extension}`))
    .find((candidate) => existsSync(candidate));
  if (!found) throw new Error('Cannot find apicraft.config.(js|ts|mjs|mts|cjs|cts)');
  return found;
};

export const isScript = (file: string) => extensions.includes(path.extname(file).slice(1));

const SCRIPT = /\.[cm]?[jt]s$/;
const modulePaths: Plugin = {
  name: 'apicraft-module-paths',
  setup(build) {
    // Substitute before bundling so each import resolves paths from its own directory.
    build.onLoad({ filter: SCRIPT }, async ({ path: file }) => {
      const source = await readFile(file, 'utf8');
      const result = await transform(source, {
        loader: file.endsWith('ts') ? 'ts' : 'js',
        sourcefile: file,
        define: {
          __dirname: JSON.stringify(path.dirname(file)),
          __filename: JSON.stringify(file),
          'import.meta.url': JSON.stringify(pathToFileURL(file).href)
        }
      });
      return { contents: result.code, resolveDir: path.dirname(file), loader: 'js' };
    });
  }
};

const buildOptions = (file: string) =>
  ({
    entryPoints: [file],
    platform: 'node',
    format: 'esm',
    packages: 'external',
    bundle: true,
    write: false,
    logLevel: 'silent',
    plugins: [modulePaths],
    banner: {
      js: 'import { createRequire as __apicraftRequire } from "node:module"; const require = __apicraftRequire(import.meta.url);'
    }
  }) satisfies BuildOptions;

const evaluate = async (file: string, code: string) => {
  // A fresh module URL avoids Node's import cache. Keep package resolution relative to the config.
  const modulePath = path.join(path.dirname(file), `.apicraft-${randomUUID()}.mjs`);
  const cleanup = () => rmSync(modulePath, { force: true });
  writeFileSync(modulePath, code, { flag: 'wx', mode: 0o600 });
  process.once('exit', cleanup);
  try {
    const loaded = await import(pathToFileURL(modulePath).href);
    return apicraftConfigSchema.parse(loaded.default);
  } finally {
    process.off('exit', cleanup);
    cleanup();
  }
};

export const getConfig = async (file: string) => {
  if (!isScript(file)) {
    const result = await cosmiconfig('apicraft').load(file);
    return apicraftConfigSchema.parse(result?.config);
  }
  const result = await build(buildOptions(file));
  return evaluate(file, result.outputFiles[0].text);
};

export const watchConfig = async (
  file: string,
  onBuild: (load?: () => ReturnType<typeof getConfig>) => void
) => {
  const options = buildOptions(file);
  const builder = await context({
    ...options,
    logLevel: 'error',
    plugins: [
      ...options.plugins,
      {
        name: 'apicraft-watch',
        setup(build) {
          build.onEnd((result) => {
            const code = result.outputFiles?.[0]?.text;
            if (result.errors.length || !code) return onBuild();
            let cached: Awaited<ReturnType<typeof getConfig>> | undefined;
            onBuild(async () => {
              if (cached) return cached;
              const config = await evaluate(file, code);
              // A direct Response must be recreated by its original request, including credentials.
              const hasResponse = config.some(({ input }) =>
                (Array.isArray(input) ? input : [input]).some((item) => item instanceof Response)
              );
              if (!hasResponse) cached = config;
              return config;
            });
          });
        }
      }
    ]
  });
  await builder.watch();
  return builder;
};
