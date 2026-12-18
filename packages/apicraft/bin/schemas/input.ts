import * as z from 'zod';

import type { ApicraftInputSource } from '@/src/types';

const source: z.ZodType<ApicraftInputSource> = z.union([
  z.string().min(1),
  z.instanceof(URL),
  z.looseObject({ openapi: z.string() })
]);

export const sourcesSchema = z.union([source, z.array(source).min(1)]);
type Sources = z.infer<typeof sourcesSchema>;

const inputItem = z.union([
  source,
  z.custom<() => Promise<Sources> | Sources>((value) => typeof value === 'function')
]);

export const inputOptionSchema = z.union([inputItem, z.array(inputItem).min(1)]);
