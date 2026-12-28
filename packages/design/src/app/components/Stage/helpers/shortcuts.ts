import type { tools } from '../constants';

type ShortcutEvent = Pick<KeyboardEvent, 'altKey' | 'code' | 'isComposing' | 'key'>;

export function toolShortcut(event: ShortcutEvent, enabledTools: typeof tools) {
  if (event.altKey || event.isComposing) return;
  const { code, key } = event;
  const fallback = !code || code === 'Unidentified';
  if (!fallback && !code.startsWith('Key')) return;
  const shortcut = (fallback ? key : code.slice(3)).toLowerCase();
  return enabledTools.find(([id]) => id === shortcut)?.[0];
}
