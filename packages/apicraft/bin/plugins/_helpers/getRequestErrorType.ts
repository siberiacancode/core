import ts from 'typescript';

import { APICRAFT_TYPE_NAMES } from '../_constants';
import { getRequestErrorTypeName } from './getRequestErrorTypeName';

// export type RequestNameRequestError = ApicraftError<RequestErrors>;
export const getRequestErrorType = (requestName: string, errors: string) =>
  ts.factory.createTypeAliasDeclaration(
    [ts.factory.createModifier(ts.SyntaxKind.ExportKeyword)],
    getRequestErrorTypeName(requestName),
    undefined,
    ts.factory.createTypeReferenceNode(APICRAFT_TYPE_NAMES.error, [
      ts.factory.createTypeReferenceNode(errors)
    ])
  );
