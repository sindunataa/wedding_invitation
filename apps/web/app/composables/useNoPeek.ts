/**
 * Keeps casual guests from poking at the invitation: no right-click menu (except in form fields, so
 * pasting into the RSVP and wishes still works), no dragging or long-press saving of photos, and the
 * usual keys for page source and developer tools (F12, Ctrl/Cmd+U, Ctrl+Shift+I/J/C, Cmd+Option+I/J/C/U,
 * Ctrl/Cmd+S) do nothing. Only a deterrent: browsers keep these tools in their own menus, and
 * everything the invitation shows is still sent to the guest's browser.
 */
const DEVTOOLS_CODES = new Set(['KeyI', 'KeyJ', 'KeyC']);

function editable(target: EventTarget | null) {
  return target instanceof Element && !!target.closest('input, textarea, select, [contenteditable="true"]');
}

function onContextMenu(e: MouseEvent) {
  if (!editable(e.target)) e.preventDefault();
}

function onDragStart(e: DragEvent) {
  if (e.target instanceof HTMLImageElement || e.target instanceof HTMLVideoElement) e.preventDefault();
}

function onKeyDown(e: KeyboardEvent) {
  const mod = e.ctrlKey || e.metaKey;
  const blocked =
    e.key === 'F12' ||
    (mod && e.shiftKey && DEVTOOLS_CODES.has(e.code)) || // Ctrl+Shift+I/J/C
    (e.metaKey && e.altKey && (DEVTOOLS_CODES.has(e.code) || e.code === 'KeyU')) || // Mac: Cmd+Option+I/J/C/U
    (mod && !e.shiftKey && !e.altKey && (e.code === 'KeyU' || e.code === 'KeyS')); // source, save page
  if (blocked) {
    e.preventDefault();
    e.stopPropagation();
  }
}

export function useNoPeek() {
  onMounted(() => {
    document.documentElement.classList.add('inv-no-peek');
    document.addEventListener('contextmenu', onContextMenu);
    document.addEventListener('dragstart', onDragStart);
    window.addEventListener('keydown', onKeyDown, { capture: true });
  });
  onBeforeUnmount(() => {
    document.documentElement.classList.remove('inv-no-peek');
    document.removeEventListener('contextmenu', onContextMenu);
    document.removeEventListener('dragstart', onDragStart);
    window.removeEventListener('keydown', onKeyDown, { capture: true });
  });
}
