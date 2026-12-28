import nodePath from 'node:path';
import ts from 'typescript';

import type { InstancePlugin } from '../types';

import { APICRAFT_TYPE_NAMES } from '../_constants';
import { getClientTypeNames } from './getClientTypeNames';
import { getRelativePath } from './getRelativePath';
import { getRuntimeTypes } from './getRuntimeTypes';
import { getApicraftTypeImport, getTypeImport } from './imports';

const getStatusMapParameter = (name: string) =>
  ts.factory.createTypeParameterDeclaration(
    undefined,
    name,
    ts.factory.createTypeReferenceNode(APICRAFT_TYPE_NAMES.statusMap),
    ts.factory.createTypeLiteralNode([])
  );

// { [Status in keyof Responses]: ApicraftApiData<Responses[Status], Status> }
const getMappedPayload = (
  name: string,
  type: typeof APICRAFT_TYPE_NAMES.apiData | typeof APICRAFT_TYPE_NAMES.apiError
) => {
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

  const clientTypes = getClientTypeNames(plugin.name);
  const folderPath = nodePath.join(generateOutput, plugin.output);
  const path = getRelativePath(folderPath, runtimeInstancePath);
  const runtimeTypes = getRuntimeTypes(runtimeInstancePath);
  const overrides = [
    APICRAFT_TYPE_NAMES.apiData,
    APICRAFT_TYPE_NAMES.apiError,
    APICRAFT_TYPE_NAMES.apiResponse
  ].filter((name) => runtimeTypes.includes(name));
  // import type { ApicraftStatusMap, ApicraftFetchesResponse, ApicraftFetchesError } from '@siberiacancode/apicraft';
  const typeImports = [
    getApicraftTypeImport([APICRAFT_TYPE_NAMES.statusMap, clientTypes.response, clientTypes.error])
  ];
  if (overrides.length) {
    // import type { ApicraftApiData, ApicraftApiError, ApicraftApiResponse } from runtimeInstancePath;
    typeImports.push(getTypeImport({ path, typeNames: overrides }));
  }

  const responses = overrides.includes(APICRAFT_TYPE_NAMES.apiData)
    ? getMappedPayload('Responses', APICRAFT_TYPE_NAMES.apiData)
    : ts.factory.createTypeReferenceNode('Responses');
  const errors = overrides.includes(APICRAFT_TYPE_NAMES.apiError)
    ? getMappedPayload('Errors', APICRAFT_TYPE_NAMES.apiError)
    : ts.factory.createTypeReferenceNode('Errors');
  const response = ts.factory.createTypeReferenceNode(clientTypes.response, [responses, errors]);

  // Errors extends ApicraftStatusMap | undefined = undefined
  const optionalErrors = ts.factory.createTypeParameterDeclaration(
    undefined,
    'Errors',
    ts.factory.createUnionTypeNode([
      ts.factory.createTypeReferenceNode(APICRAFT_TYPE_NAMES.statusMap),
      ts.factory.createKeywordTypeNode(ts.SyntaxKind.UndefinedKeyword)
    ]),
    ts.factory.createKeywordTypeNode(ts.SyntaxKind.UndefinedKeyword)
  );

  // export type ApicraftResponse<Responses, Errors> = ApicraftApiResponse<...>;
  const apiResponse = ts.factory.createTypeAliasDeclaration(
    [ts.factory.createModifier(ts.SyntaxKind.ExportKeyword)],
    APICRAFT_TYPE_NAMES.response,
    [getStatusMapParameter('Responses'), optionalErrors],
    overrides.includes(APICRAFT_TYPE_NAMES.apiResponse)
      ? ts.factory.createTypeReferenceNode(APICRAFT_TYPE_NAMES.apiResponse, [response])
      : response
  );

  // export type ApicraftError<Errors> = ApicraftFetchesError<...>;
  const apiError = ts.factory.createTypeAliasDeclaration(
    [ts.factory.createModifier(ts.SyntaxKind.ExportKeyword)],
    APICRAFT_TYPE_NAMES.error,
    [getStatusMapParameter('Errors')],
    ts.factory.createTypeReferenceNode(clientTypes.error, [errors])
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
