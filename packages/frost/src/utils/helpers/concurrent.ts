export async function concurrent<T, R>(items: T[], run: (item: T) => Promise<R>) {
  const results: R[] = [];
  let index = 0;

  async function worker() {
    while (index < items.length) {
      const i = index++;
      results[i] = await run(items[i]);
    }
  }

  await Promise.all(Array.from({ length: Math.min(items.length, 6) }, worker));

  return results;
}
