import type { InstancePlugin } from '../../types';
import type { TypeImportName } from './getTypeImport';

import { APICRAFT_TYPE_NAMES } from '../../_constants';
import { getClientTypeNames } from '../getClientTypeNames';
import { getApicraftTypeImport } from './getApicraftTypeImport';
import { getImportTypes } from './getImportTypes';

interface GetRequestTypeImportsParams {
  folderPath: string;
  hasErrors: boolean;
  plugin: InstancePlugin;
}

export const getRequestTypeImports = ({
  plugin,
  folderPath,
  hasErrors
}: GetRequestTypeImportsParams) => {
  const { runtimeInstancePath, groupBy, generateOutput } = plugin.config;
  const clientTypes = getClientTypeNames(plugin.name);
  const keys: ('error' | 'response')[] = hasErrors ? ['response', 'error'] : ['response'];
  const typeNames: TypeImportName[] = [clientTypes.requestParams];

  // import type { ApicraftFetchesResponse as ApicraftResponse, ... } from '@siberiacancode/apicraft';
  if (!runtimeInstancePath) {
    for (const key of keys) {
      typeNames.push({ name: clientTypes[key], alias: APICRAFT_TYPE_NAMES[key] });
    }
  }

  const imports = [getApicraftTypeImport(typeNames)];

  // import type { ApicraftResponse, ApicraftError } from './instance.gen';
  if (runtimeInstancePath && groupBy !== 'class') {
    imports.push(
      getImportTypes({
        folderPath,
        generateOutput,
        filePath: `${plugin.output}/instance`,
        typeNames: keys.map((key) => APICRAFT_TYPE_NAMES[key])
      })
    );
  }
  return imports;
};
