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

// Saved progress and settings must not leak from one test into the next.
beforeEach(() => localStorage.clear())
