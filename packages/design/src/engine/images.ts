import type { GetImageFillsResponse } from '@figma/rest-api-spec';

import { z } from 'zod';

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
            (value.startsWith('data:image/') &&
              !!imageBytes(value) &&
              value.split(',')[1]?.length % 4 === 0) ||
            (value.startsWith('https://') && URL.canParse(value)),
          'Expected an HTTPS URL or a PNG/JPEG data URL'
        )
    )
  })
});

// Keep the REST payload separate from the viewer's offline asset cache.
export function readImageFills(input: unknown) {
  const data: GetImageFillsResponse = imageFillsSchema.parse(input);
  return data.meta.images;
}

export function imageBytes(value?: string) {
  if (!value) return;
  const bytes = value.replace(/^data:image\/(?:png|jpeg);base64,/, '');
  return /^(?:iVBOR|\/9j\/)[A-Za-z0-9+/=]+$/.test(bytes) ? bytes : undefined;
}

// Only the caller decides which remote URLs to fetch and how to cache them.
export async function embedImageFills(
  input: GetImageFillsResponse,
  load: (url: string) => Promise<string>
) {
  const images: Record<string, string> = Object.create(null);
  for (const [ref, url] of Object.entries(readImageFills(input))) {
    const data = imageBytes(url) ?? imageBytes(await load(url));
    if (!data) throw new Error(`Invalid image data for ${ref}`);
    images[ref] = data;
  }
  return images;
}
