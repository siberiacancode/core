import ts from 'typescript';

import { getStringLiteral } from '../../helpers/getLiteral';

const IDENTIFIER = /^[a-z_$][\w$]*$/i;
const INTEGER = /^(?:0|[1-9]\d*)$/;

export const getPropertyName = (name: string) => {
  if (IDENTIFIER.test(name)) return ts.factory.createIdentifier(name);
  if (INTEGER.test(name) && Number.isSafeInteger(Number(name)))
    return ts.factory.createNumericLiteral(name);
  return getStringLiteral(name);
};
