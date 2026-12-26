/** The saved text, or `null` if there is none or site data is blocked: even reading `localStorage` throws then. */
export function readStorage(key: string): string | null {
   try {
      return localStorage.getItem(key)
   } catch {
      return null
   }
}

/** Saves the text, unless the browser blocks site data: the game then goes on without saving. */
export function writeStorage(key: string, value: string): void {
   try {
      localStorage.setItem(key, value)
   } catch {
      // It still applies until the page is closed.
   }
}
