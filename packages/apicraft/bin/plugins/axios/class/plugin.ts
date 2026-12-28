import nodePath from 'node:path';
import ts from 'typescript';

import {
  capitalize,
  generateRequestName,
  getApicraftImport,
  getApicraftTypeImport,
  getImportRuntimeInstance,
  getImportRuntimeResponseType,
  getImportTypes,
  getRequestErrorTypeName,
  getRequestInfo,
  getRequestParamsType,
  getRequestReturnType,
  hasRuntimeResponseType
} from '@/bin/plugins/helpers';

import type { AxiosPlugin } from '../types';

import {
  getAxiosRequestCallExpression,
  getAxiosRequestParameterDeclaration,
  getImportAxios
} from '../helpers';

const CLASS_NAME = 'ApiInstance';

export const classHandler: AxiosPlugin['Handler'] = ({ plugin }) => {
  const classFilePath = nodePath.normalize(`${plugin.output}/instance`);
  const classFolderPath = nodePath.dirname(`${plugin.config.generateOutput}/${classFilePath}`);
  const classFile = plugin.createFile({
    id: 'axiosInstance',
    path: classFilePath
  });

  const serializers = new Set<string>();
  const typeImportNames = new Set<string>();
  const typeStatements: ts.Statement[] = [];
  const classElements: ts.ClassElement[] = [];

  const useRuntimeResponseType =
    !!plugin.config.runtimeInstancePath &&
    hasRuntimeResponseType(plugin.config.runtimeInstancePath);

  plugin.forEach('operation', (event) => {
    const request = event.operation;
    const requestName = generateRequestName(request, plugin.config.nameBy);
    const requestInfo = getRequestInfo(request);
    if (requestInfo.bodySerializer) serializers.add(requestInfo.bodySerializer);

    const requestDataTypeName = `${capitalize(request.id)}Data`;
    typeImportNames.add(requestDataTypeName);

    const requestResponseTypeName = `${capitalize(request.id)}Response`;
    if (requestInfo.hasSuccessResponse) typeImportNames.add(requestResponseTypeName);
    const requestErrorTypeName = getRequestErrorTypeName(request.id);
    if (requestInfo.hasErrorResponse) typeImportNames.add(requestErrorTypeName);

    const requestParamsTypeName = `${capitalize(requestName)}RequestParams`;
    typeStatements.push(
      getRequestParamsType({
        instanceName: 'axios',
        requestInfo,
        requestDataTypeName,
        requestParamsTypeName
      })
    );

    // Promise<ApicraftAxiosResponse<Response, Error>>
    const requestReturnType = getRequestReturnType({
      instanceName: 'axios',
      useRuntimeResponseType,
      requestInfo,
      requestResponseTypeName,
      requestErrorTypeName
    });

    // ({ path, body, query, config }: RequestParams)
    const requestParameter = getAxiosRequestParameterDeclaration({
      request,
      requestInfo,
      requestParamsTypeName
    });

    const requestBody = ts.factory.createBlock(
      [
        ts.factory.createReturnStatement(
          // instance.request({ method, url, data, params })
          getAxiosRequestCallExpression({
            request,
            requestInfo,
            groupBy: plugin.config.groupBy
          })
        )
      ],
      true
    );

    classElements.push(
      ts.factory.createMethodDeclaration(
        undefined,
        undefined,
        ts.factory.createIdentifier(requestName),
        undefined,
        undefined,
        [requestParameter],
        requestReturnType,
        requestBody
      )
    );
  });

  // import type { AxiosRequestParams } from '@siberiacancode/apicraft';
  const importApicraftTypes = getApicraftTypeImport([
    'AxiosRequestParams',
    ...(!useRuntimeResponseType ? ['ApicraftAxiosResponse'] : [])
  ]);

  // import type { RequestData, RequestResponse, ... } from './types.gen';
  const importTypes = getImportTypes({
    typeNames: Array.from(typeImportNames),
    folderPath: classFolderPath,
    generateOutput: plugin.config.generateOutput
  });

  // import type { AxiosInstance, CreateAxiosDefaults } from 'axios';
  const importAxiosTypes = ts.factory.createImportDeclaration(
    undefined,
    ts.factory.createImportClause(
      true,
      undefined,
      ts.factory.createNamedImports([
        ts.factory.createImportSpecifier(
          false,
          undefined,
          ts.factory.createIdentifier('AxiosInstance')
        ),
        ...(!plugin.config.runtimeInstancePath
          ? [
              ts.factory.createImportSpecifier(
                false,
                undefined,
                ts.factory.createIdentifier('CreateAxiosDefaults')
              )
            ]
          : [])
      ])
    ),
    ts.factory.createStringLiteral('axios'),
    undefined
  );

  // private instance: AxiosInstance;
  const classInstanceProperty = ts.factory.createPropertyDeclaration(
    [ts.factory.createModifier(ts.SyntaxKind.PublicKeyword)],
    ts.factory.createIdentifier('instance'),
    undefined,
    ts.factory.createTypeReferenceNode(ts.factory.createIdentifier('AxiosInstance'), undefined),
    undefined
  );

  // constructor(config?: CreateAxiosDefaults) { this.instance = axios.create(config); }
  const constructorDeclaration = ts.factory.createConstructorDeclaration(
    undefined,
    !plugin.config.runtimeInstancePath
      ? [
          ts.factory.createParameterDeclaration(
            undefined,
            undefined,
            ts.factory.createIdentifier('config'),
            ts.factory.createToken(ts.SyntaxKind.QuestionToken),
            ts.factory.createTypeReferenceNode(
              ts.factory.createIdentifier('CreateAxiosDefaults'),
              undefined
            ),
            undefined
          )
        ]
      : [],
    ts.factory.createBlock(
      [
        ts.factory.createExpressionStatement(
          ts.factory.createBinaryExpression(
            ts.factory.createPropertyAccessExpression(
              ts.factory.createThis(),
              ts.factory.createIdentifier('instance')
            ),
            ts.factory.createToken(ts.SyntaxKind.EqualsToken),
            plugin.config.runtimeInstancePath
              ? ts.factory.createIdentifier('runtimeInstance')
              : ts.factory.createCallExpression(
                  ts.factory.createPropertyAccessExpression(
                    ts.factory.createIdentifier('axios'),
                    ts.factory.createIdentifier('create')
                  ),
                  undefined,
                  plugin.config.baseUrl
                    ? [
                        ts.factory.createObjectLiteralExpression(
                          [
                            ts.factory.createPropertyAssignment(
                              ts.factory.createIdentifier('baseURL'),
                              ts.factory.createStringLiteral(plugin.config.baseUrl)
                            ),
                            ts.factory.createSpreadAssignment(ts.factory.createIdentifier('config'))
                          ],
                          false
                        )
                      ]
                    : [ts.factory.createIdentifier('config')]
                )
          )
        )
      ],
      true
    )
  );

  // export class ApiInstance {...}
  const classDeclaration = ts.factory.createClassDeclaration(
    [ts.factory.createModifier(ts.SyntaxKind.ExportKeyword)],
    ts.factory.createIdentifier(CLASS_NAME),
    undefined,
    undefined,
    [classInstanceProperty, constructorDeclaration, ...classElements]
  );

  // export const instance = new ApiInstance();
  const classInstance = ts.factory.createVariableStatement(
    [ts.factory.createModifier(ts.SyntaxKind.ExportKeyword)],
    ts.factory.createVariableDeclarationList(
      [
        ts.factory.createVariableDeclaration(
          ts.factory.createIdentifier('instance'),
          undefined,
          undefined,
          ts.factory.createNewExpression(ts.factory.createIdentifier(CLASS_NAME), undefined, [])
        )
      ],
      ts.NodeFlags.Const
    )
  );

  classFile.add(importApicraftTypes);
  if (serializers.size) classFile.add(getApicraftImport([...serializers]));
  classFile.add(importTypes);
  classFile.add(importAxiosTypes);

  if (useRuntimeResponseType) {
    // import type { ApicraftApiResponse } from runtimeInstancePath;
    classFile.add(
      getImportRuntimeResponseType({
        folderPath: classFolderPath,
        runtimeInstancePath: plugin.config.runtimeInstancePath!
      })
    );
  }
  if (plugin.config.runtimeInstancePath) {
    // import { instance as runtimeInstance } from runtimeInstancePath;
    classFile.add(
      getImportRuntimeInstance({
        folderPath: classFolderPath,
        runtimeInstancePath: plugin.config.runtimeInstancePath
      })
    );
  }

  if (!plugin.config.runtimeInstancePath) {
    // import axios from 'axios';
    classFile.add(getImportAxios());
  }

  typeStatements.forEach((alias) => classFile.add(alias));
  classFile.add(classDeclaration);
  classFile.add(classInstance);
};
