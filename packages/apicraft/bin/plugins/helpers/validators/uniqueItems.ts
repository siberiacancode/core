import { runtimeHelper } from './runtimeHelper';

// JSON object member order has no bearing on the uniqueness of an array item.
export const uniqueItems = runtimeHelper(
  'uniqueItems',
  `(items: unknown[]) => {
  const keys = items.map((item) => JSON.stringify(item, (_, value) => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return value;
    return Object.fromEntries(Object.keys(value).sort().map((key) => [key, value[key]]));
  }));
  return new Set(keys).size === items.length;
}`
);
