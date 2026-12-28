import ts from 'typescript';

import { DEFAULT_REQUEST_ERROR_TYPE_NAME } from '../constants';

export const getHookErrorType = (requestErrorTypeName?: string) => {
  const fallback = ts.factory.createTypeReferenceNode(DEFAULT_REQUEST_ERROR_TYPE_NAME);
  if (!requestErrorTypeName) return fallback;
  return ts.factory.createUnionTypeNode([
    ts.factory.createTypeReferenceNode(requestErrorTypeName),
    fallback
  ]);
};
