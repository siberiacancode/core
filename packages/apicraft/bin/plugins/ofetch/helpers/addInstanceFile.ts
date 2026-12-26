import nodePath from 'node:path';
import ts from 'typescript';

import { getRuntimeInstanceStatements } from '@/bin/plugins/_helpers';

import type { OFetchPlugin } from '../types';

import { getImportOfetch } from './getImportOfetch';
import { getImportOfetchTypes } from './getImportOfetchTypes';
import { getOfetchInstanceType } from './getOfetchInstanceType';

export const addInstanceFile = (plugin: OFetchPlugin['Instance']) => {
  const instanceFile = plugin.createFile({
    id: 'ofetchInstance',
    path: nodePath.normalize(`${plugin.output}/instance`)
  });

  if (plugin.config.runtimeInstancePath) {
    instanceFile.add(...getRuntimeInstanceStatements(plugin));
    return;
  }

  // import { ofetch } from 'ofetch';
  const importOfetch = getImportOfetch();
  // import type { $Fetch, FetchOptions, FetchRequest, ResponseType } from 'ofetch';
  const importOfetchTypes = getImportOfetchTypes([
    '$Fetch',
    'FetchOptions',
    'FetchRequest',
    'ResponseType'
  ]);
  // interface Instance extends $Fetch {...}
  const instanceType = getOfetchInstanceType();

  // export const instance: Instance = ofetch.create({ baseURL: '/api/v1' });
  const createInstance = ts.factory.createVariableStatement(
    [ts.factory.createModifier(ts.SyntaxKind.ExportKeyword)],
    ts.factory.createVariableDeclarationList(
      [
        ts.factory.createVariableDeclaration(
          ts.factory.createIdentifier('instance'),
          undefined,
          ts.factory.createTypeReferenceNode(ts.factory.createIdentifier('Instance'), undefined),
          ts.factory.createCallExpression(
            ts.factory.createPropertyAccessExpression(
              ts.factory.createIdentifier('ofetch'),
              ts.factory.createIdentifier('create')
            ),
            undefined,
            [
              ts.factory.createObjectLiteralExpression(
                plugin.config.baseUrl
                  ? [
                      ts.factory.createPropertyAssignment(
                        ts.factory.createIdentifier('baseURL'),
                        ts.factory.createStringLiteral(plugin.config.baseUrl)
                      )
                    ]
                  : [],
                false
              )
            ]
          )
        )
      ],
      ts.NodeFlags.Const
    )
  );

  instanceFile.add(importOfetch);
  instanceFile.add(importOfetchTypes);
  instanceFile.add(instanceType);
  instanceFile.add(createInstance);
};
