import { execFileSync } from 'node:child_process';
import { writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const load = createRequire(import.meta.url);
const tsc = load.resolve('typescript/bin/tsc');

export const compileValidators = async (directory: string, consumer: string) => {
  await writeFile(join(directory, 'consumer.ts'), consumer);
  await writeFile(join(directory, 'package.json'), JSON.stringify({ type: 'commonjs' }));
  await writeFile(
    join(directory, 'tsconfig.json'),
    JSON.stringify({
      compilerOptions: {
        strict: true,
        skipLibCheck: true,
        target: 'ESNext',
        module: 'Node16',
        types: [],
        rootDir: './',
        outDir: './dist'
      }
    })
  );
  execFileSync(process.execPath, [tsc, '--project', directory], { stdio: 'inherit' });
  return (name: string) => load(join(directory, 'dist', name));
};
