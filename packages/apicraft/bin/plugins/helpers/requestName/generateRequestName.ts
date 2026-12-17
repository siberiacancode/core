import type { OperationEntry } from '../../../engine/operations';
import type { ApicraftOption } from '../../../schemas';

import { lowercase } from '../lowercase';
import { getOperationName } from '../operation';
import { generatePathRequestName } from './generatePathRequestName';

export const generateRequestName = (request: OperationEntry, nameBy: ApicraftOption['nameBy']) =>
  nameBy === 'path' || !request.operation.operationId
    ? generatePathRequestName(request.method, request.path)
    : lowercase(getOperationName(request));
