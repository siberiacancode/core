import { z } from 'zod';

import type { SceneNode } from '../engine/scene.ts';

const presets = new Map([
  ['spin', 'from { rotate: 0deg; } to { rotate: 360deg; }'],
  ['pulse', '50% { opacity: 0.4; }'],
  ['bounce', '0%, 100% { translate: 0 0; } 50% { translate: 0 -25%; }']
]);

// Only accept keyframe blocks. Never interpolate selectors, URLs or arbitrary stylesheet text.
function customFrames(name: string, css: string) {
  const match = /^@keyframes\s+([\w-]+)\s*\{([\s\S]*)\}$/.exec(css.trim());
  if (!match || match[1] !== name) return;
  const body = match[2].trim();
  const block = /([^{]+)\{([^{}]+)\}\s*/gy;
  while (block.lastIndex < body.length) {
    const frame = block.exec(body);
    if (
      !frame ||
      !frame[1].split(',').every((part) => /^(?:from|to|\d+(?:\.\d+)?%)$/.test(part.trim()))
    )
      return;
    for (const declaration of frame[2].split(';')) {
      if (!declaration.trim()) continue;
      if (
        !/^(?:opacity|transform|rotate|scale|translate|background-color|color|border-radius|width|height)\s*:[\w%.,()#+\s-]+$/.test(
          declaration.trim()
        ) ||
        /(?:url|var|attr)\s*\(/i.test(declaration)
      )
        return;
    }
  }
  return body;
}

const timingFields = [
  /^-?(?:\d+(?:\.\d+)?|\.\d+)m?s$/,
  /^(?:linear|ease(?:-in-out|-in|-out)?)$/,
  /^(?:infinite|\d+(?:\.\d+)?|\.\d+)$/,
  /^(?:normal|reverse|alternate(?:-reverse)?)$/,
  /^(?:both|forwards|backwards|none)$/,
  /^(?:running|paused)$/
];

const schema = z
  .object({
    animation: z.string(),
    keyframes: z.string().optional()
  })
  .transform(({ animation, keyframes }, ctx) => {
    const [name, duration, ...options] = animation.trim().split(/\s+/);
    function invalid(field: string, message: string) {
      ctx.addIssue({ code: 'custom', path: [field], message });
      return z.NEVER;
    }
    if (!/^[a-z][\w-]*$/i.test(name)) return invalid('animation', 'Expected an animation name');
    if (!/^(?:\d+(?:\.\d+)?|\.\d+)m?s$/.test(duration))
      return invalid('animation', 'Expected a duration in s or ms');
    const used = new Set<number>();
    for (const token of options) {
      const field = timingFields.findIndex((pattern) => pattern.test(token));
      if (field < 0 || used.has(field))
        return invalid('animation', `Invalid or repeated animation option: ${token}`);
      used.add(field);
    }
    const frames = keyframes === undefined ? presets.get(name) : customFrames(name, keyframes);
    if (!frames)
      return keyframes === undefined
        ? invalid('animation', 'Unknown animation preset')
        : invalid('keyframes', 'Expected a matching @keyframes rule with supported properties');
    return {
      origin: { type: 'plugin' as const, name, custom: keyframes !== undefined },
      frames,
      timing: [duration, ...options].join(' ')
    };
  });

export const animations = {
  name: 'design-animations',
  parse(data: unknown) {
    const result = schema.safeParse(data);
    if (!result.success) return { issues: result.error.issues };
    return {
      apply(node: SceneNode) {
        node.animation = result.data;
      }
    };
  }
};
