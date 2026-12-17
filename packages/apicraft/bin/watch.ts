import { unwatchFile, watchFile } from 'node:fs';
import process from 'node:process';

import type { ApicraftConfig } from './schemas';

import { isScript, watchConfig } from './helpers';

type LoadConfig = () => Promise<ApicraftConfig>;

export const watch = async (
  file: string | undefined,
  initial: LoadConfig,
  generate: (config: ApicraftConfig, trackFile: (file: string) => void) => Promise<void>
) => {
  const watched = new Set<string>();
  let load: LoadConfig | undefined = initial;
  let timer: NodeJS.Timeout | undefined;
  let running = false;
  let pending = false;
  let closed = false;

  const schedule = () => {
    if (closed) return;
    clearTimeout(timer);
    timer = setTimeout(run, 150);
  };

  const run = async () => {
    if (closed || !load) return;
    if (running) {
      pending = true;
      return;
    }
    running = true;
    const files = new Set<string>();
    const track = (source: string) => {
      if (closed) return;
      files.add(source);
      if (watched.has(source)) return;
      watched.add(source);
      watchFile(source, { interval: 100 }, schedule);
    };
    try {
      if (file && !isScript(file)) track(file);
      await generate(await load(), track);
      for (const previous of watched) {
        if (files.has(previous)) continue;
        unwatchFile(previous, schedule);
        watched.delete(previous);
      }
    } catch (error) {
      console.error(error instanceof Error ? error.message : error);
    } finally {
      running = false;
      if (pending) {
        pending = false;
        schedule();
      }
    }
  };

  const builder =
    file && isScript(file)
      ? await watchConfig(file, (next) => {
          load = next;
          schedule();
        })
      : undefined;

  const close = async () => {
    closed = true;
    clearTimeout(timer);
    for (const source of watched) unwatchFile(source, schedule);
    await builder?.dispose();
    process.exit(0);
  };
  process.once('SIGINT', close);
  process.once('SIGTERM', close);

  if (!builder) await run();
  console.info('Watching for changes... Press Ctrl+C to stop.');
};
