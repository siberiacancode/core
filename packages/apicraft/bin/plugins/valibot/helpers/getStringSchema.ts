import type { Validator } from '../../helpers/validators';

import { getValidatorCall, getValidatorPattern } from '../../helpers/validators';
import { runtimeHelper } from '../../helpers/validators/runtimeHelper';
import { getLengthChecks } from './getLengthChecks';
import { pipe } from './pipe';

const formats = new Map([
  ['uuid', 'uuid'],
  ['email', 'email'],
  ['date', 'isoDate'],
  ['date-time', 'isoTimestamp'],
  ['uri', 'url'],
  ['ipv4', 'ipv4'],
  ['ipv6', 'ipv6']
]);

const calendarDate = runtimeHelper(
  'calendarDate',
  `(value:string) => {
  const date = value.slice(0,10);
  return new Date(date).toJSON()?.slice(0,10) === date;
}`
);

export const getStringSchema: Validator['string'] = (schema, helpers) => {
  if (schema.format === 'binary') return getValidatorCall('v', 'blob');
  const checks = getLengthChecks(schema.minLength, schema.maxLength);
  const format = formats.get(schema.format ?? '');
  if (format) checks.push(getValidatorCall('v', format));
  if (schema.format === 'date' || schema.format === 'date-time') {
    helpers.add(calendarDate);
    checks.push(getValidatorCall('v', 'check', calendarDate.identifier));
  }
  if (schema.pattern !== undefined)
    checks.push(getValidatorCall('v', 'regex', getValidatorPattern(schema.pattern)));
  return pipe(getValidatorCall('v', 'string'), checks);
};
