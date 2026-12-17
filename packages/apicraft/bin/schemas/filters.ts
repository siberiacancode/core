import * as z from 'zod';

const patterns = z.array(z.union([z.string().min(1), z.instanceof(RegExp)])).min(1);

const rule = z
  .strictObject({
    paths: patterns.optional(),
    tags: patterns.optional(),
    operationIds: patterns.optional(),
    methods: z
      .array(z.enum(['GET', 'PUT', 'POST', 'DELETE', 'PATCH', 'HEAD', 'OPTIONS', 'TRACE']))
      .min(1)
      .optional(),
    deprecated: z.boolean().optional()
  })
  .refine(
    (value) => Object.values(value).some((entry) => entry !== undefined),
    'Provide a filter condition'
  );

const rules = z.union([rule, z.array(rule).min(1)]);

export const filtersSchema = z.strictObject({
  include: rules.optional(),
  exclude: rules.optional(),
  schemas: z.union([z.enum(['used', 'all']), patterns]).optional()
});

export type FilterRule = z.infer<typeof rule>;
export type Filters = z.infer<typeof filtersSchema>;
