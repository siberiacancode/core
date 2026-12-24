import nodePath from 'node:path';
import ts from 'typescript';

import type { InstancePlugin } from '@/src/types';

import { capitalize } from './capitalize';
import { getRelativePath } from './getRelativePath';
import { getRuntimeTypes } from './getRuntimeTypes';

const getStatusMapParameter = (name: string) =>
  ts.factory.createTypeParameterDeclaration(
    undefined,
    name,
    ts.factory.createTypeReferenceNode('ApicraftStatusMap'),
    ts.factory.createTypeLiteralNode([])
  );

// { [Status in keyof Responses]: ApicraftApiData<Responses[Status], Status> }
const getMappedPayload = (name: string, type: 'ApicraftApiData' | 'ApicraftApiError') => {
  const map = ts.factory.createTypeReferenceNode(name);
  const status = ts.factory.createTypeReferenceNode('Status');
  return ts.factory.createMappedTypeNode(
    undefined,
    ts.factory.createTypeParameterDeclaration(
      undefined,
      'Status',
      ts.factory.createTypeOperatorNode(ts.SyntaxKind.KeyOfKeyword, map)
    ),
    undefined,
    undefined,
    ts.factory.createTypeReferenceNode(type, [
      ts.factory.createIndexedAccessTypeNode(map, status),
      status
    ]),
    undefined
  );
};

export const getRuntimeInstanceStatements = (plugin: InstancePlugin) => {
  const { runtimeInstancePath, generateOutput, groupBy } = plugin.config;
  if (!runtimeInstancePath) return [];

  const client = capitalize(plugin.name);
  const folderPath = nodePath.join(generateOutput, plugin.output);
  const path = getRelativePath(folderPath, runtimeInstancePath);
  const runtimeTypes = getRuntimeTypes(runtimeInstancePath);
  const overrides = ['ApicraftApiData', 'ApicraftApiError', 'ApicraftApiResponse'].filter((name) =>
    runtimeTypes.includes(name)
  );
  const imports = [
    {
      path: '@siberiacancode/apicraft',
      names: ['ApicraftStatusMap', `Apicraft${client}Response`, `Apicraft${client}Error`]
    }
  ];
  if (overrides.length) {
    imports.push({ path, names: overrides });
  }

  const typeImports = imports.map(({ path, names }) =>
    ts.factory.createImportDeclaration(
      undefined,
      ts.factory.createImportClause(
        true,
        undefined,
        ts.factory.createNamedImports(
          names.map((name) =>
            ts.factory.createImportSpecifier(false, undefined, ts.factory.createIdentifier(name))
          )
        )
      ),
      ts.factory.createStringLiteral(path)
    )
  );

  const responses = overrides.includes('ApicraftApiData')
    ? getMappedPayload('Responses', 'ApicraftApiData')
    : ts.factory.createTypeReferenceNode('Responses');
  const errors = overrides.includes('ApicraftApiError')
    ? getMappedPayload('Errors', 'ApicraftApiError')
    : ts.factory.createTypeReferenceNode('Errors');
  const response = ts.factory.createTypeReferenceNode(`Apicraft${client}Response`, [
    responses,
    errors
  ]);

  // export type ApiResponse<Responses, Errors> = ApicraftApiResponse<...>;
  const apiResponse = ts.factory.createTypeAliasDeclaration(
    [ts.factory.createModifier(ts.SyntaxKind.ExportKeyword)],
    'ApiResponse',
    [getStatusMapParameter('Responses'), getStatusMapParameter('Errors')],
    overrides.includes('ApicraftApiResponse')
      ? ts.factory.createTypeReferenceNode('ApicraftApiResponse', [response])
      : response
  );

  // export type ApiError<Errors> = ApicraftFetchesError<...>;
  const apiError = ts.factory.createTypeAliasDeclaration(
    [ts.factory.createModifier(ts.SyntaxKind.ExportKeyword)],
    'ApiError',
    [getStatusMapParameter('Errors')],
    ts.factory.createTypeReferenceNode(`Apicraft${client}Error`, [errors])
  );

  const statements: ts.Statement[] = [...typeImports, apiResponse, apiError];
  if (groupBy !== 'class') {
    // export { instance } from runtimeInstancePath;
    statements.push(
      ts.factory.createExportDeclaration(
        undefined,
        false,
        ts.factory.createNamedExports([
          ts.factory.createExportSpecifier(
            false,
            undefined,
            ts.factory.createIdentifier('instance')
          )
        ]),
        ts.factory.createStringLiteral(path)
      )
    );
  }
  return statements;
};
