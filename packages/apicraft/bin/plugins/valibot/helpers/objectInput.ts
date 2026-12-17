import { runtimeHelper } from '../../helpers/validators/runtimeHelper';

// Valibot object schemas otherwise accept arrays and may strip them to {}.
export const objectInput = runtimeHelper(
  'objectInput',
  `<T extends v.GenericSchema & {entries: v.ObjectEntries}>(schema:T) => ({
  ...v.pipe(v.custom<v.InferInput<T>>(input => !Array.isArray(input), 'Expected an object'), schema),
  entries: schema.entries as T['entries']
})`
);
