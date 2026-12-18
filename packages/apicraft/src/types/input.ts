import type { ApicraftOpenApiDocument } from './openapi';

export type ApicraftInputSource =
  | string
  | ApicraftOpenApiDocument
  | URL
  | { openapi: string; [key: string]: unknown };
