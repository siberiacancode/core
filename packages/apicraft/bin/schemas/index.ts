import * as z from 'zod';

const instanceNameSchema = z.enum(['fetches', 'axios', 'ofetch']);
const instanceSchema = z.discriminatedUnion('name', [
  z.object({
    name: z.enum(['axios', 'fetches']),
    runtimeInstancePath: z.string().optional()
  }),
  z.object({
    name: z.literal('ofetch'),
    raw: z.boolean().optional(),
    runtimeInstancePath: z.string().optional()
  })
]);

const pathSchema = z.string();

const includeExcludeSchema = z.object({
  exclude: z.array(z.string()).readonly().optional(),
  include: z.array(z.string()).readonly().optional()
});

const filtersSchema = z.object({
  deprecated: z.boolean().default(true).optional(),
  operations: includeExcludeSchema.optional(),
  orphans: z.boolean().default(false).optional(),
  parameters: includeExcludeSchema.optional(),
  preserveOrder: z.boolean().default(false).optional(),
  requestBodies: includeExcludeSchema.optional(),
  responses: includeExcludeSchema.optional(),
  schemas: includeExcludeSchema.optional(),
  tags: includeExcludeSchema.optional()
});

const enumsModeSchema = z.enum(['root', 'inline']);
const stringCaseSchema = z.enum(['camelCase', 'PascalCase', 'preserve', 'snake_case']);
const stringNameSchema = z.union([z.string(), z.function()]);

const parserTransformsSchema = z
  .object({
    enums: z
      .union([
        z.boolean(),
        enumsModeSchema,
        z.object({
          case: stringCaseSchema.optional(),
          enabled: z.boolean().optional(),
          mode: enumsModeSchema.optional(),
          name: stringNameSchema.optional()
        })
      ])
      .optional(),
    readWrite: z
      .union([
        z.boolean(),
        z.object({
          enabled: z.boolean().optional(),
          requests: z
            .union([
              stringNameSchema,
              z.object({ case: stringCaseSchema.optional(), name: stringNameSchema.optional() })
            ])
            .optional(),
          responses: z
            .union([
              stringNameSchema,
              z.object({ case: stringCaseSchema.optional(), name: stringNameSchema.optional() })
            ])
            .optional()
        })
      ])
      .optional()
  })
  .optional();

const parserSchema = z
  .object({
    filters: filtersSchema.optional(),
    hooks: z.record(z.string(), z.any()).optional(),
    pagination: z
      .object({
        keywords: z.array(z.string()).readonly().optional()
      })
      .optional(),
    patch: z.record(z.string(), z.any()).optional(),
    transforms: parserTransformsSchema,
    validate_EXPERIMENTAL: z.union([z.boolean(), z.enum(['strict', 'warn'])]).optional()
  })
  .strict()
  .optional();

const pluginNameSchema = z.enum([
  '@hey-api/client-angular',
  '@hey-api/client-axios',
  '@hey-api/client-fetch',
  '@hey-api/client-next',
  '@hey-api/client-nuxt',
  'legacy/angular',
  'legacy/axios',
  'legacy/fetch',
  'legacy/node',
  'legacy/xhr',
  '@angular/common',
  '@hey-api/schemas',
  '@hey-api/sdk',
  '@hey-api/transformers',
  '@pinia/colada',
  '@tanstack/angular-query-experimental',
  '@tanstack/react-query',
  '@tanstack/solid-query',
  '@tanstack/svelte-query',
  '@tanstack/vue-query',
  'typescript',
  'fastify',
  'valibot',
  'tanstack',
  'zod',
  'faker'
]);

const fakerPluginSchema = z.object({
  name: z.literal('faker'),
  runtimeInstancePath: z.string().optional()
});

const typescriptCaseSchema = z.enum([
  'camelCase',
  'PascalCase',
  'preserve',
  'snake_case',
  'SCREAMING_SNAKE_CASE'
]);
const typescriptEnumsModeSchema = z.enum(['javascript', 'typescript', 'typescript-const']);
const typescriptPluginSchema = z.object({
  name: z.literal('typescript'),
  case: stringCaseSchema.optional(),
  definitions: z
    .union([
      stringNameSchema,
      z.object({
        case: typescriptCaseSchema.optional(),
        name: stringNameSchema.optional()
      })
    ])
    .optional(),
  enums: z
    .union([
      z.boolean(),
      typescriptEnumsModeSchema,
      z.object({
        case: typescriptCaseSchema.optional(),
        constantsIgnoreNull: z.boolean().optional(),
        enabled: z.boolean().optional(),
        mode: typescriptEnumsModeSchema.optional()
      })
    ])
    .optional(),
  errors: z
    .union([
      stringNameSchema,
      z.object({
        case: typescriptCaseSchema.optional(),
        error: stringNameSchema.optional(),
        name: stringNameSchema.optional()
      })
    ])
    .optional(),
  exportFromIndex: z.boolean().optional(),
  output: z.string().optional(),
  requests: z
    .union([
      stringNameSchema,
      z.object({
        case: typescriptCaseSchema.optional(),
        name: stringNameSchema.optional()
      })
    ])
    .optional(),
  responses: z
    .union([
      stringNameSchema,
      z.object({
        case: typescriptCaseSchema.optional(),
        name: stringNameSchema.optional(),
        response: stringNameSchema.optional()
      })
    ])
    .optional(),
  webhooks: z
    .union([
      stringNameSchema,
      z.object({
        case: typescriptCaseSchema.optional(),
        name: stringNameSchema.optional(),
        payload: stringNameSchema.optional()
      })
    ])
    .optional(),
  include: z.string().optional(),
  style: z.enum(['PascalCase', 'preserve']).optional(),
  tree: z.boolean().optional()
});

export const apicraftOptionSchema = z
  .object({
    input: z
      .function()
      .output(z.any())
      .or(
        pathSchema.or(
          z.object({
            path: pathSchema.or(z.record(z.string(), z.unknown())),
            fetch: z.record(z.string(), z.any()).optional(),
            watch: z
              .boolean()
              .or(z.number())
              .or(
                z.object({
                  enabled: z.boolean().optional(),
                  interval: z.number().optional(),
                  timeout: z.number().optional()
                })
              )
              .optional()
          })
        )
      ),
    output: pathSchema.or(
      z.object({
        path: pathSchema,
        case: z
          .union([
            z.literal('camelCase'),
            z.literal('PascalCase'),
            z.literal('preserve'),
            z.literal('snake_case')
          ])
          .optional(),
        clean: z.boolean().optional(),
        format: z.union([z.literal('biome'), z.literal('prettier'), z.literal(false)]).optional(),
        indexFile: z.boolean().optional(),
        lint: z
          .union([z.literal('biome'), z.literal('eslint'), z.literal('oxlint'), z.literal(false)])
          .optional(),
        tsConfigPath: z
          .literal('off')
          .or(z.string().and(z.object({})))
          .optional()
      })
    ),
    parser: parserSchema,
    baseUrl: z.string().optional(),
    instance: z.union([instanceNameSchema, instanceSchema]).optional(),
    nameBy: z.enum(['path', 'operationId']).default('operationId').optional(),
    groupBy: z.enum(['paths', 'tags', 'class', 'standalone']).default('standalone').optional(),
    plugins: z
      .array(z.union([pluginNameSchema, typescriptPluginSchema, fakerPluginSchema]))
      .optional()
  })
  .strict();

export type ApicraftInstanceName = z.infer<typeof instanceNameSchema>;
export type ApicraftOption = z.infer<typeof apicraftOptionSchema>;

export const apicraftConfigSchema = z.array(apicraftOptionSchema);
export type ApicraftConfig = z.infer<typeof apicraftConfigSchema>;

export const generateApicraftOptionSchema = z.object({
  input: pathSchema.optional(),
  output: pathSchema.optional(),
  config: pathSchema.optional()
});
export type GenerateApicraftOption = z.infer<typeof generateApicraftOptionSchema>;

export type InstanceName = z.infer<typeof instanceNameSchema>;
