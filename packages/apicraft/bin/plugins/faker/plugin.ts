import ts from 'typescript';

import type { Direction, OpenApiSchema } from '../helpers/schema';
import type { FakerPlugin } from './types';

import { resolve } from '../../engine/operations';
import { getApicraftImport, getImportTypes } from '../helpers';
import { createTypeNames } from '../helpers/createTypeNames';
import {
  getFakerImport,
  getFakerValue,
  getImportFakerRuntimeInstance,
  getObjectFakerFunction,
  getPrimitiveFakerFunction
} from './helpers';

export const handler: (plugin: FakerPlugin) => void = (plugin) => {
  const fakersFolderPath = plugin.config.generateOutput;
  const fakersFile = plugin.createFile('fakers');
  const names = createTypeNames(plugin);
  const typeImportNames: string[] = [];
  const fakerStatements: ts.Statement[] = [];

  const add = (schema: OpenApiSchema, typeName: string, direction: Direction) => {
    typeImportNames.push(typeName);
    const value = getFakerValue(plugin.document, direction, typeName, schema);
    if (ts.isObjectLiteralExpression(value)) {
      const target = resolve<OpenApiSchema>(plugin.document, schema);
      const nullable =
        ('nullable' in target && target.nullable) ||
        (Array.isArray(target.type) && target.type.includes('null'));
      fakerStatements.push(getObjectFakerFunction({ value, typeName, nullable }));
    } else {
      fakerStatements.push(getPrimitiveFakerFunction({ value, typeName }));
    }
  };

  for (const [key, schema] of Object.entries(plugin.schemas)) {
    add(schema, names.models.get(key)!, 'response');
    const writable = names.writable.get(key);
    if (writable) add(schema, writable, 'request');
  }

  if (plugin.config.runtimeInstancePath) {
    // import { faker } from runtimeInstancePath;
    fakersFile.add(
      getImportFakerRuntimeInstance({
        folderPath: fakersFolderPath,
        runtimeInstancePath: plugin.config.runtimeInstancePath
      })
    );
  }
  if (!plugin.config.runtimeInstancePath) {
    // import { faker } from '@faker-js/faker';
    fakersFile.add(getFakerImport());
  }
  // import { deepMerge } from '@siberiacancode/apicraft';
  fakersFile.add(getApicraftImport('deepMerge'));
  // import type { TypeA, TypeB, ... } from './types.gen';
  fakersFile.add(
    getImportTypes({
      typeNames: [...typeImportNames],
      folderPath: fakersFolderPath,
      generateOutput: plugin.config.generateOutput
    })
  );

  fakerStatements.forEach((statement) => fakersFile.add(statement));
};
