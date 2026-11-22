// Native modal dialogs make the background inert, but Tab at an edge can
// still land on the browser/body. Keep keyboard navigation on visible controls.
export function trapDialogTab(event) {
  if (event.key !== 'Tab' || event.altKey || event.ctrlKey || event.metaKey) return
  const dialog = event.currentTarget
  const controls = [...dialog.querySelectorAll('button, input, textarea, select, a[href], [tabindex]')]
    .filter(node => node.tabIndex >= 0 && !node.matches(':disabled, [inert]') && node.getClientRects().length > 0)
  const first = controls[0], last = controls.at(-1)
  if (!first) { event.preventDefault(); return }
  const focus = dialog.ownerDocument.activeElement
  if (event.shiftKey && (focus === first || !controls.includes(focus))) {
    event.preventDefault(); last.focus()
  } else if (!event.shiftKey && (focus === last || !controls.includes(focus))) {
    event.preventDefault(); first.focus()
  }
}
