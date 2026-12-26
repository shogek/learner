import { type OutputRef, type Type } from '@angular/core'
import { type ComponentFixture, TestBed } from '@angular/core/testing'
import {
   type CountryAnswerResult,
   type CountryCode,
   evaluateAnswers,
   getCountry,
   LearningFact,
} from './app/features/data/country-options'

type Fixture = ComponentFixture<unknown>

export async function render<T>(
   component: Type<T>,
   inputs: Readonly<Record<string, unknown>> = {},
): Promise<ComponentFixture<T>> {
   const fixture = TestBed.createComponent(component)
   await setInputs(fixture, inputs)
   return fixture
}

export async function setInputs(
   fixture: Fixture,
   inputs: Readonly<Record<string, unknown>>,
): Promise<void> {
   for (const [name, value] of Object.entries(inputs)) {
      fixture.componentRef.setInput(name, value)
   }
   await fixture.whenStable()
}

/** A list that everything the output emits from now on is added to. */
export function collect<T>(output: OutputRef<T>): readonly T[] {
   const emitted: T[] = []
   output.subscribe((value) => emitted.push(value))
   return emitted
}

export function query<T extends Element = HTMLElement>(
   fixture: Fixture,
   selector: string,
): T | null {
   return fixture.nativeElement.querySelector(selector)
}

/** The first element that matches. Fails the test when there is none. */
export function get<T extends Element = HTMLElement>(fixture: Fixture, selector: string): T {
   const element = query<T>(fixture, selector)
   if (!element) {
      throw new Error(`No element matches ${selector}`)
   }
   return element
}

export function getAll<T extends Element = HTMLElement>(fixture: Fixture, selector: string): T[] {
   return [...fixture.nativeElement.querySelectorAll(selector)]
}

/** Taps an element, or the first one that matches a selector, and waits for the page to update. */
export async function tap(fixture: Fixture, target: string | Element): Promise<void> {
   const element = typeof target === 'string' ? get<Element>(fixture, target) : target
   if (element instanceof HTMLElement) {
      // Does nothing to a disabled button, as in a browser.
      element.click()
   } else {
      element.dispatchEvent(new MouseEvent('click', { bubbles: true }))
   }
   await fixture.whenStable()
}

/** Types into the open picker's search field. */
export async function search(fixture: Fixture, text: string): Promise<void> {
   const field = get<HTMLInputElement>(fixture, '.picker-search')
   field.value = text
   field.dispatchEvent(new Event('input', { bubbles: true }))
   await fixture.whenStable()
}

/** The open picker's choices by English name, in the order shown. */
export function choiceNames(fixture: Fixture): (string | undefined)[] {
   return getAll(fixture, '.picker-choice').map(
      (choice) =>
         // A flag has its name only as a label.
         choice.getAttribute('aria-label') ??
         choice.querySelector('span')?.firstChild?.textContent?.trim(),
   )
}

/** The open picker's button for the country or sea with this English name. */
export function choice(fixture: Fixture, name: string): HTMLButtonElement {
   const index = choiceNames(fixture).indexOf(name)
   if (index === -1) {
      throw new Error(`The picker does not offer ${name}`)
   }
   return getAll<HTMLButtonElement>(fixture, '.picker-choice')[index]
}

/**
 * A completed country's result: both guesses right, except for the ones given.
 * e.g. resultOf('LV', { name: 'LT' }) => Latvia with the right flag but called Lithuania
 */
export function resultOf(
   target: CountryCode,
   { flag = target, name = target }: { flag?: CountryCode; name?: CountryCode } = {},
): CountryAnswerResult {
   return evaluateAnswers(getCountry(target), {
      [LearningFact.Flag]: getCountry(flag),
      [LearningFact.Name]: getCountry(name),
   })
}

/** As when the browser blocks site data: even reading `localStorage` throws, until the test ends. */
export function blockStorage(): void {
   const storage = vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
      throw new DOMException('Access is denied for this document.', 'SecurityError')
   })
   onTestFinished(() => storage.mockRestore())
}
