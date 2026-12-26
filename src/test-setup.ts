// jsdom has no <dialog> behaviour; this stands in for the browser's in every test.
HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
   this.open = true
}
HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
   if (this.open) {
      this.open = false
      this.dispatchEvent(new Event('close'))
   }
}

// Nor does it have animations, so nothing in it is ever on the way in or out.
HTMLDialogElement.prototype.getAnimations ??= () => []

// jsdom rejects pointer ids it did not create itself.
Element.prototype.setPointerCapture = () => undefined

// The map glides to a place over many frames. As for a player who prefers less motion, tests see it arrive at once.
const browserMatchMedia = window.matchMedia
window.matchMedia = (query) =>
   query === '(prefers-reduced-motion: reduce)'
      ? ({ matches: true } as MediaQueryList)
      : browserMatchMedia(query)

// Saved progress and settings must not leak from one test into the next.
beforeEach(() => localStorage.clear())
