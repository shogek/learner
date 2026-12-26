// Even reading `localStorage` throws while the browser blocks site data. The game then goes on without saving.

export function readStorage(key: string): string | null {
   try {
      return localStorage.getItem(key)
   } catch {
      return null
   }
}

export function writeStorage(key: string, value: string): void {
   try {
      localStorage.setItem(key, value)
   } catch {
      // It still applies until the page is closed.
   }
}
