import type { ApicraftSelection } from '@/src/types';

import { getSchemaTypeName } from './getSchemaTypeName';
import { getOperationName, getResponses, hasTypedResponse } from './operation';
import { getWritableModels } from './schema';

export const createTypeNames = ({ document, schemas, operations }: ApicraftSelection) => {
  const taken = new Set<string>();
  const allocate = (base: string) => {
    let name = base;
    for (let i = 2; taken.has(name); i++) name = base + i;
    taken.add(name);
    return name;
  };

  // Models take precedence over operation aliases, regardless of plugin order.
  const models = new Map<string, string>();
  for (const key of Object.keys(schemas)) models.set(key, allocate(getSchemaTypeName(key)));
  const writable = new Map<string, string>();
  for (const key of getWritableModels(document, schemas)) {
    writable.set(key, allocate(`${models.get(key)}Writable`));
  }

  const operationNames = new Map(
    operations.map((entry) => {
      const name = getOperationName(entry);
      const { responses, errors } = getResponses(document, entry.operation);
      return [
        entry,
        {
          data: allocate(`${name}Data`),
          errors: errors.size ? allocate(`${name}Errors`) : undefined,
          error: hasTypedResponse(errors) ? allocate(`${name}Error`) : undefined,
          responses: responses.size ? allocate(`${name}Responses`) : undefined,
          response: hasTypedResponse(responses) ? allocate(`${name}Response`) : undefined
        }
      ] as const;
    })
  );

  return {
    models,
    writable,
    operations: operationNames,
    clientOptions: allocate('ClientOptions'),
    allocate
  };
};
