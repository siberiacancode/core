import type { ApicraftOpenApiDocument, ApicraftSelection } from '@/src/types';

import type { ApicraftFilters } from '../schemas';

import { collectSchemas, createOperationMatcher } from './helpers';
import { serializeDocument } from './serializeDocument';

export const filterDocument = (
  document: ApicraftOpenApiDocument,
  filters?: ApicraftFilters
): ApicraftSelection => {
  const include = createOperationMatcher(filters, 'include');
  const exclude = createOperationMatcher(filters, 'exclude');
  const operations = serializeDocument(document).filter((entry) => {
    if (include && !include(entry)) return false;
    if (exclude && exclude(entry)) return false;
    return true;
  });

  const selection = filters?.schemas ?? (include || exclude ? 'used' : 'all');
  const schemas = collectSchemas(document, operations, selection);
  return { document, operations, schemas };
};
