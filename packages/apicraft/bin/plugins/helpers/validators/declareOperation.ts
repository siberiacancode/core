import type ts from 'typescript';

import type { PreparedRequest } from '../getRequestInfo';
import type { createValidatorFile } from './createValidatorFile';
import type { ValidatorPlugin } from './types';

import { resolve } from '../../../engine/operations';
import { capitalize } from '../capitalize';
import { getContentSchema, getParameterGroups, getResponses } from '../operation';

export const declareOperation = (
  { config, document }: ValidatorPlugin,
  { operation, parameters, requestName }: PreparedRequest,
  file: ReturnType<typeof createValidatorFile>
) => {
  const name = capitalize(requestName);
  const { render, declare, property, optional, object, describe, union, call } = file;
  if (config.requests !== false) {
    const fields: ts.PropertyAssignment[] = [];
    const part = (key: string, expression: ts.Expression, required: boolean) => {
      const parts: boolean | readonly string[] | undefined = config.requestParts;
      if (parts === true || (parts && parts.includes(key)))
        expression = declare('requests', name, expression, key);
      fields.push(property(key, required ? expression : optional(expression)));
    };
    for (const [key, group] of getParameterGroups(parameters)) {
      const members = group.map((parameter) => {
        const schema = parameter.schema ?? getContentSchema(parameter.content);
        const value = render(schema, 'request');
        return property(
          parameter.name,
          describe(parameter.required ? value : optional(value, schema), parameter.description)
        );
      });
      part(
        key,
        object(members),
        group.some((parameter) => parameter.required)
      );
    }
    if (operation.requestBody) {
      const body = resolve(document, operation.requestBody);
      const value = render(getContentSchema(body.content), 'request');
      part('body', describe(value, body.description), !!body.required);
    }
    declare('requests', name, describe(object(fields), operation.description ?? operation.summary));
  }

  const groups = getResponses(document, operation);
  for (const key of ['responses', 'errors'] as const) {
    if (config[key] === false || !groups[key].size) continue;
    const statuses = key === 'responses' ? config.responseStatuses : config.errorStatuses;
    const values = [...groups[key]].map(([status, response]) => {
      const schema = getContentSchema(response.content);
      const value = schema === undefined ? call('undefined') : render(schema, 'response');
      const expression = describe(value, response.description);
      return statuses ? declare(key, name, expression, status) : expression;
    });
    declare(key, name, union(values));
  }
};
