import * as z from 'zod';

import { filtersSchema } from './filters';
import { inputOptionSchema } from './input';
import { instanceSchema, pluginsSchema } from './plugins';

export const apicraftOptionSchema = z.strictObject({
  input: inputOptionSchema,
  output: z.union([
    z.string().min(1),
    z.strictObject({
      path: z.string().min(1),
      clean: z.boolean().optional(),
      indexFile: z.boolean().optional()
    })
  ]),
  filters: filtersSchema.optional(),
  baseUrl: z.string().optional(),
  instance: instanceSchema.optional(),
  nameBy: z.enum(['path', 'operationId']).default('operationId').optional(),
  groupBy: z.enum(['paths', 'tags', 'class', 'standalone']).default('standalone').optional(),
  plugins: pluginsSchema.optional()
});

export type ApicraftOption = z.infer<typeof apicraftOptionSchema>;

export const apicraftConfigSchema = z.array(apicraftOptionSchema);
export type ApicraftConfig = z.infer<typeof apicraftConfigSchema>;

export const generateApicraftOptionSchema = z.object({
  input: z.string().optional(),
  output: z.string().optional(),
  config: z.string().optional(),
  watch: z.boolean().optional()
});
export type GenerateApicraftOption = z.infer<typeof generateApicraftOptionSchema>;
