import type { Dependency } from '../types';

import { createClient, request } from './client';

export interface Advisory {
  affected?: {
    package?: { name: string; ecosystem: string };
    ranges?: { events: { fixed?: string }[] }[];
  }[];
  aliases?: string[];
  database_specific?: { severity?: string };
  id: string;
  summary?: string;
}

interface BatchResult {
  next_page_token?: string;
  vulns?: { id: string }[];
}

export const createOsvClient = (osvUrl = 'https://api.osv.dev') => {
  const client = createClient(osvUrl);

  return {
    async queryBatch(pending: { dep: Dependency; token: string }[]) {
      const queries = pending.map(({ dep, token }) => ({
        package: { ecosystem: 'npm', name: dep.name },
        version: dep.version,
        page_token: token || undefined
      }));

      const { results } = await request((signal) =>
        client.post<{ results: BatchResult[] }>('/v1/querybatch', { queries }, { signal })
      );

      if (!Array.isArray(results) || results.length !== pending.length)
        throw new Error('Incomplete OSV response');

      return results;
    },

    async getAdvisory(id: string) {
      const data = await request((signal) =>
        client.get<Advisory>(`/v1/vulns/${encodeURIComponent(id)}`, { signal })
      );

      if (data.id !== id) throw new Error('Unexpected OSV advisory');

      return data;
    }
  };
};
