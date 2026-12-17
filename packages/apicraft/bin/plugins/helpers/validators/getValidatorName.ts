import type { ValidatorOptions } from '../../../schemas';

import { capitalize } from '../capitalize';

const LEADING_UNDERSCORE = /^_([A-Z])/;
const IDENTIFIER = /^[a-z_$][\w$]*$/i;
const suffixes = { models: '', requests: 'Data', responses: 'Response', errors: 'Error' };

export const getValidatorName = (
  config: ValidatorOptions,
  namespace: string,
  group: keyof typeof suffixes,
  name: string,
  detail = ''
) => {
  const part = group === 'requests' ? capitalize(detail) : '';
  const status = part ? '' : capitalize(detail);
  const template = config.names?.[group] ?? `{prefix}{name}${part ? '' : suffixes[group]}`;
  let result = template
    .replaceAll('{prefix}', () => config.prefix ?? namespace)
    .replaceAll('{name}', () => name.replace(LEADING_UNDERSCORE, '$1'))
    .replaceAll('{part}', part)
    .replaceAll('{status}', status);
  if (part && !template.includes('{part}')) result += part;
  if (status && !template.includes('{status}')) result += status;
  if (!IDENTIFIER.test(result)) throw new Error(`Invalid validator name: ${result}`);
  return result;
};
