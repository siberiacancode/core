import nodePath from 'node:path';
import ts from 'typescript';

import { getRelativePath } from '../getRelativePath';

interface GetImportInstanceParams {
  folderPath: string;
  generateOutput: string;
  output: string;
}

// import { instance } from '../../instance.gen';
export const getImportInstance = ({
  output,
  generateOutput,
  folderPath
}: GetImportInstanceParams) =>
  ts.factory.createImportDeclaration(
    undefined,
    ts.factory.createImportClause(
      false,
      undefined,
      ts.factory.createNamedImports([
        ts.factory.createImportSpecifier(false, undefined, ts.factory.createIdentifier('instance'))
      ])
    ),
    ts.factory.createStringLiteral(
      getRelativePath(folderPath, nodePath.normalize(`${generateOutput}/${output}/instance.gen`))
    )
  );
