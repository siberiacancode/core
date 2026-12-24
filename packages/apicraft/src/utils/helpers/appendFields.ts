export const appendFields = (fields: object, target: FormData | URLSearchParams) => {
  const parents = new Set<object>();

  const visit = (key: string, value: unknown) => {
    if (value == null) return;
    if (value instanceof Blob) {
      if (!(target instanceof FormData)) throw new TypeError(`Files require FormData: ${key}`);
      target.append(key, value);
      return;
    }
    if (value instanceof Date) {
      target.append(key, value.toISOString());
      return;
    }
    if (typeof value !== 'object') {
      if (!['boolean', 'number', 'string'].includes(typeof value)) {
        throw new TypeError(`Unsupported field: ${key}`);
      }
      target.append(key, String(value));
      return;
    }
    if (!Array.isArray(value) && Object.prototype.toString.call(value) !== '[object Object]') {
      throw new TypeError(`Unsupported field: ${key}`);
    }
    if (parents.has(value)) throw new TypeError(`Circular reference at ${key}`);
    parents.add(value);
    if (Array.isArray(value)) {
      const indexed = value.some(
        (item) =>
          item != null &&
          typeof item === 'object' &&
          !(item instanceof Blob) &&
          !(item instanceof Date)
      );
      value.forEach((item, index) => visit(indexed ? `${key}[${index}]` : key, item));
    } else {
      for (const [name, item] of Object.entries(value)) {
        visit(`${key}[${name}]`, item);
      }
    }
    parents.delete(value);
  };

  for (const [key, value] of Object.entries(fields)) visit(key, value);
};
