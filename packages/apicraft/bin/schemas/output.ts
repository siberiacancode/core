import * as z from 'zod';

export const outputSchema = z
  .union([
    z.string().min(1),
    z.strictObject({
      path: z.string().min(1),
      clean: z.boolean().optional(),
      indexFile: z.boolean().optional()
    })
  ])
  .transform((output) => {
    const {
      path,
      clean = false,
      indexFile = true
    } = typeof output === 'string' ? { path: output } : output;
    return { path, clean, indexFile };
  });

export type ApicraftOutput = z.input<typeof outputSchema>;
