import type { Argv } from 'yargs';

import { readFile, stat } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import process from 'node:process';

import type { RegisterAsset } from '../src/server/assets.ts';

import { createDesignProject, validateDesign } from '../src/index.ts';
import { resolveImages } from '../src/server/assets.ts';
import { projectFonts } from '../src/server/fonts.ts';

export const projectOptions = (args: Argv) =>
  args
    .positional('input', {
      type: 'string',
      demandOption: true,
      description: 'Path to a document or project directory'
    })
    .option('fonts', { type: 'string', description: 'Directory of project fonts' })
    .option('images', { type: 'string', description: 'Path to a Figma image fills response' })
    .option('variables', { type: 'string', description: 'Path to the variables file' })
    .option('page', { type: 'string', description: 'Filter by page ID' });

export interface ProjectOptions {
  fonts?: string;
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
export const loadProject = async (
  { input, variables, images, fonts, page }: ProjectOptions,
  command: 'export' | 'list' | 'validate'
) => {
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
  const result = validateDesign(data, meta, fills, { validateScenes: command === 'validate' });
  const { valid, issues } = result;
  if (!result.valid) {
    print({ valid, issues });
    process.exitCode = 1;
    return;
  }
  const resources = new Map<string, string>();
  const register: RegisterAsset = (file, name) => {
    const key = `./assets/${name}`;
    resources.set(key, file);
    return key;
  };
  if (command !== 'list' && result.file.images) {
    result.file.images = await resolveImages(
      dirname(images ?? path),
      result.file.images,
      register,
      (ref, message) =>
        issues.push({ severity: 'error', path: `images.json.meta.images.${ref}`, message })
    );
    if (issues.some((issue) => issue.severity === 'error')) {
      print({ valid: false, issues });
      process.exitCode = 1;
      return;
    }
  }
  const folder = fonts ?? join(dirname(path), 'fonts');
  const missing = new Set<string>();
  const fontCss =
    command === 'list'
      ? ''
      : await projectFonts(folder, result.file.document, register, missing).catch((error) => {
          if (!fonts && error.code === 'ENOENT') return '';
          throw error;
        });
  if (command === 'validate')
    for (const name of missing)
      issues.push({
        severity: 'warning',
        path: 'fonts',
        message: `No project font file for ${name}`
      });
  const project = createDesignProject(result.file, result.meta);
  const pages = project.pages.filter((p) => !page || p.id === page);
  if (!pages.length) throw new Error(`Unknown page ${page}`);
  return { valid, issues, pages, project, fontCss, resources, images: result.file.images };
};
