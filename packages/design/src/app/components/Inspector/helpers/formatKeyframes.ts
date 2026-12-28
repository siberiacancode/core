export function formatKeyframes(name: string, frames: string) {
  const blocks = Array.from(frames.matchAll(/([^{]+)\{([^}]+)\}/g), ([, selector, body]) => {
    const declarations = body
      .split(';')
      .map((value) => value.trim())
      .filter(Boolean);
    return `  ${selector.trim()} {\n    ${declarations.join(';\n    ')};\n  }`;
  });
  return `@keyframes ${name} {\n${blocks.join('\n')}\n}`;
}
