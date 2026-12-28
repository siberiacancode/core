import { z } from 'zod';

// A REST response may contain signed download URLs. Only the images command fetches them.
export const localImage = /^(?:\.\/)?(?:[\w-]+\/)*[\w.-]+\.(?:png|jpe?g)$/i;
export const imageFillsSchema = z.object({
  error: z.literal(false),
  status: z.literal(200),
  meta: z.object({
    images: z.record(
      z.string().min(1),
      z
        .string()
        .refine(
          (value) =>
            localImage.test(value) || (value.startsWith('https://') && URL.canParse(value)),
          'Expected a relative PNG/JPEG path or a Figma HTTPS URL'
        )
    )
  })
});

export function readImageFills(input: unknown) {
  return imageFillsSchema.parse(input).meta.images;
}
