import { runtimeHelper } from '../../helpers/validators/runtimeHelper';

// Reusing the first successful result avoids evaluating recursive branches twice.
export const exactlyOne = runtimeHelper(
  'exactlyOne',
  `<const T extends readonly v.GenericSchema[]>(schemas: T) => v.pipe(
  v.custom<v.InferInput<T[number]>>(() => true),
  v.rawTransform(({dataset,addIssue,NEVER}):v.InferOutput<T[number]> => {
    let match: v.SafeParseResult<T[number]> | undefined;
    for (const schema of schemas) {
      const result = v.safeParse(schema, dataset.value);
      if (!result.success) continue;
      if (match) {
        addIssue({message: 'Expected exactly one matching schema'});
        return NEVER;
      }
      match = result;
    }
    if (match) return match.output;
    addIssue({message:'No matching schema'});
    return NEVER;
  })
)`
);
