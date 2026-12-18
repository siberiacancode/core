import * as z from 'zod';

import type { ApicraftOpenApiDocument } from '@/src/types';

const inputSource = z.union([
  z.string().min(1),
  z.instanceof(URL),
  z.looseObject({ openapi: z.string() })
]);

export type ApicraftInputSource = ApicraftOpenApiDocument | z.infer<typeof inputSource>;

export const inputSchema = z.union([
  inputSource as z.ZodType<ApicraftInputSource, ApicraftInputSource>,
  z.custom<() => ApicraftInputSource | Promise<ApicraftInputSource>>(
    (value) => typeof value === 'function'
  )
]);

export type ApicraftInput = z.infer<typeof inputSchema>;
