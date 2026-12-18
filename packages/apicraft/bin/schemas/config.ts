import * as z from 'zod';

import { filtersSchema } from './filters';
import { inputSchema } from './input';
import { outputSchema } from './output';
import { instanceSchema, pluginsSchema } from './plugins';

export const apicraftOptionSchema = z.strictObject({
  input: inputSchema,
  output: outputSchema,
  filters: filtersSchema.optional(),
  baseUrl: z.string().optional(),
  instance: instanceSchema.optional(),
  nameBy: z.enum(['path', 'operationId']).default('operationId'),
  groupBy: z.enum(['paths', 'tags', 'class', 'standalone']).default('standalone'),
  plugins: pluginsSchema.optional()
});

export type ApicraftOption = z.input<typeof apicraftOptionSchema>;
export type ApicraftParsedOption = z.output<typeof apicraftOptionSchema>;

export const apicraftConfigSchema = z.array(apicraftOptionSchema);
export type ApicraftConfig = z.input<typeof apicraftConfigSchema>;

export const generateApicraftOptionSchema = z.object({
  input: z.string().optional(),
  output: z.string().optional(),
  config: z.string().optional()
});
export type ApicraftGenerateOption = z.infer<typeof generateApicraftOptionSchema>;
