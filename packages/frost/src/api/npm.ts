import { createClient, request } from './client';

export interface PackageMetadata {
  'dist-tags': { latest: string };
  time?: Record<string, string>;
  versions: Record<string, { deprecated?: string; engines?: { node?: string } }>;
}

export const createRegistryClient = (registry = 'https://registry.npmjs.org') => {
  const client = createClient(registry);

  return {
    getPackageMetadata: (name: string) =>
      request((signal) => client.get<PackageMetadata>(`/${encodeURIComponent(name)}`, { signal }))
  };
};
