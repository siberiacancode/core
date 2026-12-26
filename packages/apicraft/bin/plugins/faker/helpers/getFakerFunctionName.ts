import { capitalize, normalizeName } from '../../_helpers';

export const getFakerFunctionName = (name: string) =>
  `create${capitalize(normalizeName(name))}Fake`;
