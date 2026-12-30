#!/usr/bin/env node
import process from 'node:process';

import { cli } from './cli';

cli()
  .then(({ code, output }) => {
    if (output) process.stdout.write(`${output}\n`);

    process.exitCode = code;
  })
  .catch((error: unknown) => {
    const message = error instanceof Error ? error.message : String(error);

    if (process.argv.includes('--json')) {
      const errors = [{ source: 'input', message }];
      process.stdout.write(`${JSON.stringify({ schemaVersion: 1, errors })}\n`);
    }

    process.stderr.write(`frost: ${message}\n`);
    process.exitCode = 2;
  });
