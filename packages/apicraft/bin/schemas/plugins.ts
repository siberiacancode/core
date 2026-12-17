import * as z from 'zod';

const runtimeOptions = z.strictObject({ runtimeInstancePath: z.string().optional() });
export type RuntimeOptions = z.infer<typeof runtimeOptions>;

const instanceNameSchema = z.enum(['fetches', 'axios', 'ofetch']);
export type ApicraftInstanceName = z.infer<typeof instanceNameSchema>;
export type InstanceName = ApicraftInstanceName;
export const instanceSchema = z.union([
  instanceNameSchema,
  runtimeOptions.extend({ name: instanceNameSchema })
]);

const template = z.string().min(1).optional();

const validatorOptions = z.strictObject({
  prefix: z
    .string()
    .regex(/^[a-z_$][\w$]*$/i)
    .optional(),
  objectMode: z.enum(['strip', 'strict', 'passthrough']).optional(),
  requests: z.boolean().optional(),
  responses: z.boolean().optional(),
  errors: z.boolean().optional(),
  defaults: z.boolean().optional(),
  requestParts: z
    .union([z.boolean(), z.array(z.enum(['path', 'query', 'headers', 'body']))])
    .optional(),
  responseStatuses: z.boolean().optional(),
  errorStatuses: z.boolean().optional(),
  names: z
    .strictObject({ models: template, requests: template, responses: template, errors: template })
    .optional(),
  metadata: z.boolean().optional(),
  types: z
    .union([
      z.boolean(),
      z.strictObject({ input: z.boolean().optional(), output: z.boolean().optional() })
    ])
    .optional(),
  exportFromIndex: z.boolean().optional()
});

const typescriptOptions = z.strictObject({
  declaration: z.enum(['type', 'interface']).optional(),
  arrayType: z.enum(['generic', 'array']).optional(),
  enums: z.enum(['union', 'const']).optional(),
  jsdoc: z.boolean().optional(),
  exportFromIndex: z.boolean().optional()
});

export type ValidatorOptions = z.infer<typeof validatorOptions>;
export type TypeScriptOptions = z.infer<typeof typescriptOptions>;

const pluginSchema = z.union([
  z.enum(['typescript', 'zod', 'valibot', 'tanstack', 'faker']),
  runtimeOptions.extend({ name: z.literal('faker') }),
  typescriptOptions.extend({ name: z.literal('typescript') }),
  validatorOptions.extend({ name: z.literal('zod') }),
  validatorOptions.extend({ name: z.literal('valibot') })
]);

export const pluginsSchema = z.array(pluginSchema).refine((plugins) => {
  const names = plugins.map((plugin) => (typeof plugin === 'string' ? plugin : plugin.name));
  return new Set(names).size === names.length;
}, 'Configure each plugin once');
