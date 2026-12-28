export function toolShortcut(e: KeyboardEvent) {
  if (e.altKey || e.isComposing) return;
  if (!e.code || e.code === 'Unidentified') return e.key.toLowerCase();
  if (e.code.startsWith('Key')) return e.code.slice(3).toLowerCase();
}
