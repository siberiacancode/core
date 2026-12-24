import ts from 'typescript';

import { capitalize } from './capitalize';

export const getRequestErrorTypeName = (requestName: string) =>
  `${capitalize(requestName)}RequestError`;

// export type RequestNameRequestError = ApiError<RequestErrors>;
export const getRequestErrorType = (requestName: string, errors: string) =>
  ts.factory.createTypeAliasDeclaration(
    [ts.factory.createModifier(ts.SyntaxKind.ExportKeyword)],
    getRequestErrorTypeName(requestName),
    undefined,
    ts.factory.createTypeReferenceNode('ApiError', [ts.factory.createTypeReferenceNode(errors)])
  );
