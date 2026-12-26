import { getRelativePath } from '../getRelativePath';
import { getTypeImport } from './getTypeImport';

interface GetImportTypesParams {
  filePath?: string;
  folderPath: string;
  generateOutput: string;
  typeNames: string[];
}

// import type { Type } from 'generated/types.gen';
export const getImportTypes = ({
  typeNames,
  folderPath,
  generateOutput,
  filePath = 'types'
}: GetImportTypesParams) =>
  getTypeImport({
    path: getRelativePath(folderPath, `${generateOutput}/${filePath}.gen`),
    typeNames
  });
