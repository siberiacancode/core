import fetches from '@siberiacancode/fetches';

export function createClient(baseURL: string) {
  const url = new URL(baseURL);
  if (!['http:', 'https:'].includes(url.protocol)) throw new Error('Expected HTTP(S) API URL');
  return fetches.create({ baseURL: url.href.replace(/\/$/, ''), parse: 'json' });
}

export async function request<T>(send: (signal: AbortSignal) => Promise<{ data: T }>) {
  for (let attempt = 0; ; attempt++) {
    try {
      return (await send(AbortSignal.timeout(15000))).data;
    } catch (error) {
      const status = (error as { response?: { status?: number } })?.response?.status;
      if (attempt || (status && status < 500 && status !== 429)) throw error;
      await new Promise((resolve) => setTimeout(resolve, 300));
    }
  }
}
