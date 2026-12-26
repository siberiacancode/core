export const formats = {
  html: { label: 'HTML + CSS', framework: 'html', styles: 'css' },
  'html-tailwind': { label: 'HTML + Tailwind', framework: 'html', styles: 'tailwind' },
  'react-tailwind': { label: 'React + Tailwind', framework: 'react', styles: 'tailwind' },
  'react-modules': { label: 'React + CSS Modules', framework: 'react', styles: 'modules' },
  'vue-tailwind': { label: 'Vue + Tailwind', framework: 'vue', styles: 'tailwind' },
  'vue-modules': { label: 'Vue + CSS Modules', framework: 'vue', styles: 'modules' }
} as const;
export type Format = keyof typeof formats;

export const cssOption = (format: Format) =>
  formats[format].styles === 'css' ? 'plain' : formats[format].styles;

export const resolveFormat = (options: {
  framework?: string;
  css?: string;
  format?: string;
}): 'json' | Format => {
  const { framework = 'html', css, format } = options;
  if (format !== undefined) {
    if (options.framework !== undefined || css !== undefined)
      throw new Error('Use --format separately from --framework and --css');
    if (format === 'json' || Object.hasOwn(formats, format)) return format as 'json' | Format;
    throw new Error(
      'Use --framework html|react|vue and --css plain|modules|tailwind or --format json'
    );
  }
  const choices = (Object.keys(formats) as Format[]).filter(
    (key) => formats[key].framework === framework
  );
  if (!choices.length) throw new Error('Expected --framework html|react|vue');
  const requested = css ?? cssOption(choices[0]);
  const match = choices.find((key) => cssOption(key) === requested);
  if (!match)
    throw new Error(`For --framework ${framework} use --css ${choices.map(cssOption).join('|')}`);
  return match;
};
