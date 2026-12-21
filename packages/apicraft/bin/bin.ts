#!/usr/bin/env node

import process from 'node:process';

import { cli } from './cli';

cli().catch((error: unknown) => {
  console.error('ApiCraft generation failed:', error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
