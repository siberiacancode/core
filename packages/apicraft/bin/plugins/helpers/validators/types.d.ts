import type ts from 'typescript';

import type { PluginContext } from '../../../engine/types';
import type { ValidatorOptions } from '../../../schemas';
import type { OpenApiSchema } from '../schema';

export type ValidatorPlugin = PluginContext<ValidatorOptions>;

export interface Validator {
  file: string;
  input: string;
  namespace: string;
  output: string;
  array: (schema: OpenApiSchema, item: ts.Expression) => ts.Expression;
  enum: (values: ts.ArrayLiteralExpression) => ts.Expression;
  getImport: () => ts.ImportDeclaration;
  intersection: (values: ts.Expression[]) => ts.Expression;
  lazyType: (type: ts.TypeNode) => ts.TypeNode;
  metadata: (expression: ts.Expression, description: string) => ts.Expression;
  number: (schema: OpenApiSchema) => ts.Expression;
  objectCheck: (required: ts.ObjectLiteralExpression, schema: OpenApiSchema) => ts.Expression;
  oneOf: (values: ts.ArrayLiteralExpression) => ts.Expression;
  optional: (expression: ts.Expression, value?: ts.Expression) => ts.Expression;
  recursiveProperty?: (
    key: ts.PropertyName,
    expression: ts.Expression
  ) => ts.GetAccessorDeclaration;
  string: (schema: OpenApiSchema) => ts.Expression;
  unknown: () => ts.Expression;
  withRest: (shape: ts.ObjectLiteralExpression, additional: ts.Expression) => ts.Expression;
}
