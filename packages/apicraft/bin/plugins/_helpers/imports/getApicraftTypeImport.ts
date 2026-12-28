import type { TypeImportName } from './getTypeImport';

import { getTypeImport } from './getTypeImport';

// import type { Type } from '@siberiacancode/apicraft';
export const getApicraftTypeImport = (typeNames: TypeImportName[]) =>
  getTypeImport({ path: '@siberiacancode/apicraft', typeNames });
