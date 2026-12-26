import type { Argv } from 'yargs';

import { readFile, stat } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import process from 'node:process';

import { createDesignProject, validateDesign } from '../src/index.ts';

export const projectOptions = (args: Argv) =>
  args
    .positional('input', {
      type: 'string',
      demandOption: true,
      description: 'Path to a document or project directory'
    })
    .option('images', { type: 'string', description: 'Path to a Figma image fills response' })
    .option('variables', { type: 'string', description: 'Path to the variables file' })
    .option('page', { type: 'string', description: 'Filter by page ID' });

export interface ProjectOptions {
  images?: string;
  input: string;
  page?: string;
  variables?: string;
}
export const print = (value: unknown) => process.stdout.write(`${JSON.stringify(value)}\n`);
async function load(path: string) {
  const text = await readFile(path, 'utf8');
  try {
    return JSON.parse(text);
  } catch (e) {
    throw new Error(`${path} ${String(e)}`);
  }
}
export const loadProject = async ({ input, variables, images, page }: ProjectOptions) => {
  const path = (await stat(input)).isDirectory() ? join(input, 'document.json') : input;
  const data = await load(path);
  const meta = await load(variables ?? join(dirname(path), 'variables.json')).catch((e) => {
    if (!variables && e.code === 'ENOENT') return undefined;
    throw e;
  });
  const fills = await load(images ?? join(dirname(path), 'images.json')).catch((e) => {
    if (!images && e.code === 'ENOENT') return undefined;
    throw e;
  });
  const result = validateDesign(data, meta, fills);
  const { valid, issues } = result;
  if (!result.valid) {
    print({ valid, issues });
    process.exitCode = 1;
    return;
  }
  const project = createDesignProject(result.file, result.meta);
  const pages = project.pages.filter((p) => !page || p.id === page);
  if (!pages.length) throw new Error(`Unknown page ${page}`);
  return { valid, issues, pages, project };
};
