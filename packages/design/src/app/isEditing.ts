export function isEditing(target: EventTarget | undefined) {
  return (
    target instanceof Element &&
    ((target instanceof HTMLElement && target.isContentEditable) ||
      !!target.closest('input,textarea,select'))
  );
}
