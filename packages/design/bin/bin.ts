#!/usr/bin/env -S node --experimental-strip-types
import process from 'node:process';

import { cli } from './cli.ts';
import { print } from './project.ts';

cli().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  print({ valid: false, issues: [{ severity: 'error', path: '$', message }] });
  process.exitCode = 1;
});
