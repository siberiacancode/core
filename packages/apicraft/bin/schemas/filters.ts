import * as z from 'zod';

import type { ApicraftOperationEntry } from '@/src/types';

import { HTTP_METHODS } from '@/src/types';

const methods = HTTP_METHODS.map((method) => method.toUpperCase() as Uppercase<typeof method>);
const patterns = z.array(z.union([z.string().min(1), z.instanceof(RegExp)])).min(1);

const rule = z
  .strictObject({
    paths: patterns.optional(),
    tags: patterns.optional(),
    operationIds: patterns.optional(),
    methods: z.array(z.enum(methods)).min(1).optional(),
    deprecated: z.boolean().optional(),
    match: z
      .custom<(entry: ApicraftOperationEntry) => boolean>((value) => typeof value === 'function')
      .optional()
  })
  .refine(
    (value) => Object.values(value).some((entry) => entry !== undefined),
    'Provide a filter condition'
  );

const filterRule = z.union([rule, z.array(rule).min(1)]);

export const filtersSchema = z.strictObject({
  include: filterRule.optional(),
  exclude: filterRule.optional(),
  schemas: z.union([z.enum(['used', 'all']), patterns]).optional()
});

export type ApicraftFilterRule = z.infer<typeof rule>;
export type ApicraftFilters = z.infer<typeof filtersSchema>;
