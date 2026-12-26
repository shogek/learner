# Angular project guidance

Use the conventions below when writing or changing code in this Angular project. Prefer the Angular APIs supported by the version installed here, and follow the existing project structure when it already provides a clear pattern.

## TypeScript

- Keep strict type checking enabled.
- Prefer type inference when the type is clear.
- Avoid `any`; use `unknown` when a value's type is uncertain.
- Always brace `if`, `else` and loop bodies; ESLint's `curly` rule enforces it.
- In `src/`, import from another folder with an alias from `tsconfig.json` (`@features/…`, `@icons/…`, `@shared/…`, `@test-helpers`), and from the same folder with `./`.
- Write a comment about a function, variable, property or type as JSDoc (`/** … */`) right above it, so it shows when hovering over the name. Use `//` only for a step inside the code, which has no name.

## Angular

- Follow the [Angular style guide](https://angular.dev/style-guide). In particular:
   - Class names have no `Component` or `Directive` suffix: `AtlasMap` in `atlas-map.ts`.
   - Name event handlers for what they do, not for the event: `selectCountryUnlessDragged()`, not `onCountryClick()`.
   - Put inputs, outputs, queries and injected dependencies first in a class, before other properties and methods. Use `protected` for members only the template reads.
- Use standalone components, directives, and pipes. Do not set `standalone: true`; it is the default in Angular 20 and later.
- Do not set `changeDetection: ChangeDetectionStrategy.OnPush` explicitly; it is the default in Angular 22 and later.
- Prefer signals for local state. Use `computed()` for derived state and `linkedSignal()` when derived state must stay synchronized with multiple reactive sources.
- Keep state transformations pure. Update signals with `set()` or `update()`, not `mutate()`.
- Use `input()`, `output()`, and `model()` instead of the corresponding decorators and input/output pairs where applicable.
- Put host bindings in the `host` property rather than using `@HostBinding` or `@HostListener`.
- Use `inject()` instead of constructor injection.

## Components, templates, and styles

- Keep components small and focused on one responsibility. Put component logic in its TypeScript file.
- Put templates in an HTML file and styles in a CSS file next to the component's TypeScript file.
- Give each icon its own component in `src/app/icons/`, e.g. `<app-search-icon />`, instead of an `<svg>` in another template. Inside an SVG, which shows only SVG elements, it sits on a `<g>`: `<svg:g appSeaIcon />`.
- Import a shared stylesheet in the component's CSS file, e.g. `@import '@shared/picker.css';`: `styleUrls` cannot use the aliases.
- Keep templates simple. Use `@if`, `@for`, and `@switch` instead of the legacy structural directives.
- Use `class` and `style` bindings instead of `ngClass` and `ngStyle`.
- Import only the directives and pipes a template uses; do not import `CommonModule` just for those.
- Do not rely on globals such as `new Date()` in template expressions.
- Use the colour variables defined in `src/styles.css` instead of repeating colour values.
- Build modal dialogs on a native `<dialog>` with the `appModalDialog` directive from `src/app/shared/modal-dialog.ts`.

## Accessibility

- The game is played by touch or with a mouse. Do not add code for keyboards or screen readers, such as key handlers, focus management or ARIA roles.
- Keep WCAG 2.2 AA color contrast, and do not rely on color alone.
- Buttons that show only an icon or a flag keep an `aria-label` that says what they are. The tests find the flags by it.

## Tests

- Put a component's or helper's `.spec.ts` file next to the code it tests.
- Start test names with `should` and mark each test's `// Arrange`, `// Act` and `// Assert` sections.

## Angular references

- [Angular style guide](https://angular.dev/style-guide)
- [Components](https://angular.dev/essentials/components)
- [Signals](https://angular.dev/essentials/signals)
- [Templates](https://angular.dev/essentials/templates)
- [Dependency injection](https://angular.dev/essentials/dependency-injection)
- [Inputs](https://angular.dev/guide/components/inputs)
- [Outputs](https://angular.dev/guide/components/outputs)

## This repository

- This is the `learner` Angular application, using Angular 22. Application source lives in `src/`; each feature component has its own folder in `src/app/features/`, shared code is in `src/app/shared/` and icons are in `src/app/icons/`.
- `docs/requirements.md` is the product source of truth. Update it in the same change when behaviour changes.
- `src/app/features/data/country-boundaries.ts` is generated; never edit it by hand. See `docs/map-data.md`.
- Use npm; `package-lock.json` is the lockfile.
- Available project commands are `npm start`, `npm run build`, `npm test`, `npm run lint`, `npm run format`, `npm run format:check`, and `npm run generate:boundaries`. The test dependencies include Vitest.
- After making code changes, run `npm run format`, `npm run lint` and `npx ng test --watch=false`. The deploy workflow runs the same checks.
- When Angular CLI MCP is available, call `list_projects` first to identify the workspace and project. Load `get_best_practices` before changing Angular source, and use `run_target` for configured targets such as `build` and `test`.
