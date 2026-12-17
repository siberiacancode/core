import nodePath from 'node:path';

import type { ApicraftOption } from '../../schemas';
import type { PreparedRequest } from './getRequestInfo';

import { normalizeName } from './normalizeName';

interface GetRequestFilePathsParams {
  folder?: string;
  groupBy: ApicraftOption['groupBy'];
  output: string;
  request: PreparedRequest;
}

export const getRequestFilePath = ({
  request,
  groupBy,
  output,
  folder = 'requests'
}: GetRequestFilePathsParams) => {
  if (groupBy === 'tags') {
    const tag = request.operation.tags?.[0] ?? 'default';

    return nodePath.normalize(`${output}/${folder}/${normalizeName(tag)}/${request.requestName}`);
  }

  if (groupBy === 'paths') {
    return nodePath.normalize(
      `${output}/${folder}/${request.path}/${request.method.toLowerCase()}`
    );
  }

  throw new Error(`Unsupported groupBy option ${groupBy}`);
};
