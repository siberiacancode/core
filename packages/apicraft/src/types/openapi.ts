import type {
  Config,
  NormalizedProblem,
  Oas3_1Definition,
  Oas3_1Schema,
  Oas3Definition,
  Oas3Operation,
  Oas3Parameter,
  Oas3PathItem,
  Oas3Response,
  Oas3Schema,
  Referenced
} from '@redocly/openapi-core';

import type { ApicraftParsedOption } from '@/bin/schemas';

export type ApicraftOpenApi30Document = Oas3Definition;
export type ApicraftOpenApi31Document = Oas3_1Definition;
export type ApicraftOpenApiDocument = ApicraftOpenApi30Document | ApicraftOpenApi31Document;

export type ApicraftOpenApiOperation = Oas3Operation;
export type ApicraftOpenApiParameter = Oas3Parameter;
export type ApicraftOpenApiPathItem = Oas3PathItem;
export type ApicraftOpenApiReferenced<T> = Referenced<T>;
export type ApicraftOpenApiResponse = Oas3Response;
export type ApicraftOpenApi31Schema = Oas3_1Schema;
export type ApicraftOpenApiSchema = ApicraftOpenApi31Schema | Oas3Schema;
export type ApicraftOpenApiProblem = NormalizedProblem;
export type ApicraftOpenApiConfig = Config;

export const HTTP_METHODS = [
  'get',
  'put',
  'post',
  'delete',
  'patch',
  'options',
  'head',
  'trace'
] as const;

export interface ApicraftOperationEntry {
  method: (typeof HTTP_METHODS)[number];
  operation: ApicraftOpenApiOperation;
  parameters: ApicraftOpenApiParameter[];
  path: string;
}

type ApicraftOpenApiComponents = NonNullable<ApicraftOpenApiDocument['components']>;

export interface ApicraftSelection {
  document: ApicraftOpenApiDocument;
  operations: ApicraftOperationEntry[];
  schemas: NonNullable<ApicraftOpenApiComponents['schemas']>;
}

export interface ApicraftGeneratedContent {
  files: Map<string, string>;
  output: ApicraftParsedOption['output'];
}
