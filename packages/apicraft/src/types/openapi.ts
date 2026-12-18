import type {
  Config,
  NormalizedProblem,
  Oas3_1Definition,
  Oas3_1Schema,
  Oas3Definition,
  Oas3Operation,
  Oas3Parameter,
  Oas3PathItem,
  Referenced
} from '@redocly/openapi-core';

export type ApicraftOpenApi30Document = Oas3Definition;
export type ApicraftOpenApi31Document = Oas3_1Definition;
export type ApicraftOpenApiDocument = ApicraftOpenApi30Document | ApicraftOpenApi31Document;

export type ApicraftOpenApiOperation = Oas3Operation;
export type ApicraftOpenApiParameter = Oas3Parameter;
export type ApicraftOpenApiPathItem = Oas3PathItem;
export type ApicraftOpenApiReferenced<T> = Referenced<T>;
export type ApicraftOpenApi31Schema = Oas3_1Schema;
export type ApicraftOpenApiProblem = NormalizedProblem;
export type ApicraftOpenApiConfig = Config;
