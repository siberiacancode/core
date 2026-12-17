import type ts from 'typescript';

import type { PluginContext } from '../../../engine/types';
import type { ValidatorOptions } from '../../../schemas';
import type { OpenApiSchema } from '../schema';
import type { RuntimeHelper } from './runtimeHelper';

export type ValidatorPlugin = PluginContext<ValidatorOptions & { indexNames?: Set<string> }>;

export interface Validator {
  file: string;
  input: string;
  namespace: string;
  objectHelper?: RuntimeHelper;
  oneOfHelper?: RuntimeHelper;
  output: string;
  array: (schema: OpenApiSchema, item: ts.Expression) => ts.Expression;
  enum: (values: ts.ArrayLiteralExpression) => ts.Expression;
  getImport: () => ts.ImportDeclaration;
  intersection: (values: ts.Expression[]) => ts.Expression;
  lazyType: (type: ts.TypeNode) => ts.TypeNode;
  metadata: (expression: ts.Expression, description: string) => ts.Expression;
  number: (schema: OpenApiSchema, helpers: Set<RuntimeHelper>) => ts.Expression;
  objectCheck: (required: ts.ObjectLiteralExpression, schema: OpenApiSchema) => ts.Expression;
  oneOf: (values: ts.ArrayLiteralExpression) => ts.Expression;
  optional: (expression: ts.Expression, value?: ts.Expression) => ts.Expression;
  recursiveProperty?: (
    key: ts.PropertyName,
    expression: ts.Expression
  ) => ts.GetAccessorDeclaration;
  strictAllOf?: (
    schemas: OpenApiSchema[],
    items: ts.Expression[],
    getKeys: (schema: OpenApiSchema) => string[],
    helpers: Set<RuntimeHelper>
  ) => ts.Expression | undefined;
  string: (schema: OpenApiSchema, helpers: Set<RuntimeHelper>) => ts.Expression;
  unknown: () => ts.Expression;
  withRest: (shape: ts.ObjectLiteralExpression, additional: ts.Expression) => ts.Expression;
}
