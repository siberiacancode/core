import ts from 'typescript';

import { getStringLiteral } from '../getLiteral';

export const getValidatorPattern = (pattern: string) =>
  ts.factory.createNewExpression(ts.factory.createIdentifier('RegExp'), undefined, [
    getStringLiteral(new RegExp(pattern).source)
  ]);
