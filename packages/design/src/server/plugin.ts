import type { Plugin } from 'vite';

import { createHash, randomUUID } from 'node:crypto';
import { readdir, readFile, rename, unlink, writeFile } from 'node:fs/promises';
import { join, relative, resolve } from 'node:path';
import process from 'node:process';

import type { Project } from '../comments.ts';
import type { ViewerMode } from '../features.ts';

import { commentsSchema } from '../comments.ts';
import { validateDesign } from '../engine/validate.ts';
import { resolveFeatures } from '../features.ts';
import { fontFile, projectFonts } from './fonts.ts';

const empty = { version: 1, comments: [] };
async function optional(path: string, fallback: unknown) {
  try {
    return JSON.parse(await readFile(path, 'utf8'));
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') return fallback;
    throw e;
  }
}
const revision = (value: unknown) =>
  createHash('sha256').update(JSON.stringify(value)).digest('hex');
export async function scan(
  directory: string,
  filename?: string,
  fonts?: string,
  mode: ViewerMode = 'ui'
) {
  const features = resolveFeatures(mode);
  const projects: Project[] = [];
  async function walk(dir: string, key: string) {
    const entries = await readdir(dir, { withFileTypes: true });
    const files = entries.filter((e) => e.isFile()).map((e) => e.name);
    if (files.includes(filename ?? 'document.json')) {
      try {
        if (
          entries.some(
            (e) =>
              e.isSymbolicLink() &&
              (e.name === 'comments.json'
                ? features.comments
                : ['images.json', 'variables.json'].includes(e.name))
          )
        )
          throw new Error('Symlinks are unsupported');
        const raw = JSON.parse(await readFile(join(dir, filename ?? 'document.json'), 'utf8'));
        const vars = await optional(join(dir, 'variables.json'), {
          variables: {},
          variableCollections: {}
        });
        const images = await optional(join(dir, 'images.json'), undefined);
        const result = validateDesign(raw, vars, images, { validateScenes: mode === 'build' });
        if (!result.valid) {
          projects.push({ key, error: 'Invalid Figma JSON', issues: result.issues } as Project);
        } else {
          const { file, issues } = result;
          const folder =
            fonts ??
            (entries.some((entry) => entry.isDirectory() && entry.name === 'fonts')
              ? join(dir, 'fonts')
              : undefined);
          const fontCss = folder ? await projectFonts(folder, file.document) : undefined;
          const comments = features.comments
            ? await optional(join(dir, 'comments.json'), empty)
            : undefined;
          projects.push({
            key,
            file,
            fontCss,
            documentPath: relative(
              mode === 'ui' ? process.cwd() : directory,
              join(dir, filename ?? 'document.json')
            ),
            issues,
            meta: vars.meta ?? vars,
            threads: features.comments ? commentsSchema.parse(comments).comments : [],
            revision: features.comments ? revision(comments) : ''
          });
        }
      } catch (e) {
        projects.push({ key, error: String(e) } as Project);
      }
    }
    if (filename) return;
    for (const entry of entries)
      if (entry.isDirectory() && !entry.name.startsWith('.') && entry.name !== 'node_modules')
        await walk(join(dir, entry.name), key === '.' ? entry.name : `${key}/${entry.name}`);
  }
  await walk(directory, '.');
  return projects.sort((a, b) => a.key.localeCompare(b.key));
}
export function design(directory = 'designs', filename?: string, fonts?: string): Plugin {
  const root = resolve(directory);
  const fontRoot = fonts ? resolve(fonts) : undefined;
  let busy = false;
  let embedProjects = false;
  return {
    name: 'local-design',
    configResolved(config) {
      embedProjects =
        config.command === 'build' && !['package', 'react', 'static'].includes(config.mode);
    },
    resolveId(id) {
      if (id === 'virtual:designs') return `\0${id}`;
    },
    async load(id) {
      if (id === '\0virtual:designs')
        return `export default ${JSON.stringify(embedProjects ? await scan(root, filename, fontRoot, 'build') : [])}`;
    },
    configureServer(server) {
      server.watcher.add(root);
      if (fontRoot) server.watcher.add(fontRoot);
      server.watcher.on('all', (_, file) => {
        if (
          (fontFile.test(file) &&
            (file.startsWith(root) || (fontRoot && file.startsWith(fontRoot)))) ||
          (file.startsWith(root) &&
            (/(?:document|variables|images|comments)\.json$/.test(file) ||
              (filename && file === join(root, filename))))
        )
          server.ws.send({ type: 'custom', event: 'design-change' });
      });
      server.middlewares.use('/__design', async (req, res) => {
        res.setHeader('Content-Type', 'application/json');
        res.setHeader('Cache-Control', 'no-store');
        function send(code: number, data: unknown) {
          res.statusCode = code;
          res.end(JSON.stringify(data));
        }
        try {
          if (req.method === 'GET') return send(200, await scan(root, filename, fontRoot));
          if (
            req.method !== 'POST' ||
            req.headers['content-type'] !== 'application/json' ||
            !req.headers.origin ||
            new URL(req.headers.origin).host !== req.headers.host
          )
            return send(403, 'Local JSON requests only');
          let body = '';
          for await (const part of req.setEncoding('utf8')) {
            body += part;
            if (body.length > 2000000) return send(413, 'Too large');
          }
          const { key, revision: base, comments } = JSON.parse(body);
          const data = commentsSchema.parse({ version: 1, comments });
          if (busy) return send(409, 'Save in progress');
          busy = true;
          try {
            const project = (await scan(root, filename, fontRoot)).find(
              (p) => p.key === key && !p.error
            );
            if (!project || base !== project.revision)
              return send(409, 'Comments changed on disk. Reload and retry.');
            const dest = join(root, project.key, 'comments.json');
            const temp = `${dest}.${randomUUID()}`;
            try {
              await writeFile(temp, `${JSON.stringify(data, null, 2)}\n`, { flag: 'wx' });
              if (revision(await optional(dest, empty)) !== base)
                return send(409, 'Comments changed on disk');
              await rename(temp, dest);
            } finally {
              await unlink(temp).catch(() => {});
            }
            return send(200, { revision: revision(data) });
          } finally {
            busy = false;
          }
        } catch (e) {
          send(400, String(e));
        }
      });
    }
  };
}
