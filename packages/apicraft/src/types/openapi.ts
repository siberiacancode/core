import type {
  Config,
  NormalizedProblem,
  Oas3_1Definition,
  Oas3_1Schema,
  Oas3Definition
} from '@redocly/openapi-core';

export type ApicraftOpenApi30Document = Oas3Definition;
export type ApicraftOpenApi31Document = Oas3_1Definition;
export type ApicraftOpenApiDocument = ApicraftOpenApi30Document | ApicraftOpenApi31Document;

export type ApicraftOpenApi31Schema = Oas3_1Schema;
export type ApicraftOpenApiProblem = NormalizedProblem;
export type ApicraftOpenApiConfig = Config;
