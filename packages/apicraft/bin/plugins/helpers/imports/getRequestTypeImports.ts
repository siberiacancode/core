import ts from 'typescript';

import type { InstancePlugin } from '@/src/types';

import { capitalize } from '../capitalize';
import { getImportTypes } from './getImportTypes';

export const getRequestTypeImports = (
  plugin: InstancePlugin,
  folderPath: string,
  hasErrors: boolean
) => {
  const { runtimeInstancePath, groupBy, generateOutput } = plugin.config;
  const client = capitalize(plugin.name);
  const names = ['Response', ...(hasErrors ? ['Error'] : [])];
  const specifiers = [
    ts.factory.createImportSpecifier(
      false,
      undefined,
      ts.factory.createIdentifier(`${client}RequestParams`)
    )
  ];

  // import type { ApicraftFetchesResponse as ApiResponse, ... } from '@siberiacancode/apicraft';
  if (!runtimeInstancePath) {
    for (const name of names) {
      specifiers.push(
        ts.factory.createImportSpecifier(
          false,
          ts.factory.createIdentifier(`Apicraft${client}${name}`),
          ts.factory.createIdentifier(`Api${name}`)
        )
      );
    }
  }

  const imports = [
    ts.factory.createImportDeclaration(
      undefined,
      ts.factory.createImportClause(true, undefined, ts.factory.createNamedImports(specifiers)),
      ts.factory.createStringLiteral('@siberiacancode/apicraft')
    )
  ];

  // import type { ApiResponse, ApiError } from './instance.gen';
  if (runtimeInstancePath && groupBy !== 'class') {
    imports.push(
      getImportTypes({
        folderPath,
        generateOutput,
        filePath: `${plugin.output}/instance`,
        typeNames: names.map((name) => `Api${name}`)
      })
    );
  }
  return imports;
};
