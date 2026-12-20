# Angular project guidance

Use the conventions below when writing or changing code in this Angular project. Prefer the Angular APIs supported by the version installed here, and follow the existing project structure when it already provides a clear pattern.

## TypeScript

- Keep strict type checking enabled.
- Prefer type inference when the type is clear.
- Avoid `any`; use `unknown` when a value's type is uncertain.

## Angular

- Use standalone components, directives, and pipes. Do not set `standalone: true`; it is the default in Angular 20 and later.
- Do not set `changeDetection: ChangeDetectionStrategy.OnPush` explicitly; it is the default in Angular 22 and later.
- Prefer signals for local state. Use `computed()` for derived state and `linkedSignal()` when derived state must stay synchronized with multiple reactive sources.
- Keep state transformations pure. Update signals with `set()` or `update()`, not `mutate()`.
- Use `input()`, `output()`, and `model()` instead of the corresponding decorators and input/output pairs where applicable.
- Lazy-load feature routes.
- Put host bindings in the `host` property rather than using `@HostBinding` or `@HostListener`.
- Use `inject()` instead of constructor injection.
- Keep services focused on one responsibility. For new singleton services, prefer Angular's `@Service` decorator over `@Injectable({ providedIn: 'root' })` where supported by the installed Angular version.
- Use `NgOptimizedImage` for static images; it does not support inline base64 images.

## Components, templates, and styles

- Keep components small and focused on one responsibility. Put component logic in its TypeScript file.
- Use inline templates and styles for small, simple components. For larger or more complex components, put the template in an HTML file and styles in a CSS file. When using external files, use paths relative to the component TypeScript file.
- Keep templates simple. Use `@if`, `@for`, and `@switch` instead of the legacy structural directives.
- Use `class` and `style` bindings instead of `ngClass` and `ngStyle`.
- Import only the directives and pipes a template uses; do not import `CommonModule` just for those. Use built-in pipes where appropriate and import the pipes used by the template.
- Use the `async` pipe for observables in templates.
- Do not rely on globals such as `new Date()` in template expressions.

## Forms

- Prefer Signal Forms (`@angular/forms/signals`) for new forms when supported by the installed Angular version.
- Otherwise, prefer Reactive Forms over template-driven forms.

## Accessibility

- Build to WCAG 2.2 AA requirements, including keyboard access, focus management, sufficient color contrast, and appropriate accessible names and ARIA attributes.
- Aim for zero axe accessibility violations in the affected UI.

## Angular references

- [Angular style guide](https://angular.dev/style-guide)
- [Components](https://angular.dev/essentials/components)
- [Signals](https://angular.dev/essentials/signals)
- [Templates](https://angular.dev/essentials/templates)
- [Dependency injection](https://angular.dev/essentials/dependency-injection)
- [Inputs](https://angular.dev/guide/components/inputs)
- [Outputs](https://angular.dev/guide/components/outputs)
- [Template pipes](https://angular.dev/guide/templates/pipes)

## This repository

- This is the `learner` Angular application, using Angular 22. Application source lives in `src/`.
- Use npm; `package-lock.json` is the lockfile.
- Available project commands are `npm start`, `npm run build`, `npm test`, `npm run lint`, `npm run format`, and `npm run format:check`. The test dependencies include Vitest.
- After making code changes, run `npm run format` and `npm run lint`.
- When Angular CLI MCP is available, call `list_projects` first to identify the workspace and project. Load `get_best_practices` before changing Angular source, and use `run_target` for configured targets such as `build` and `test`.
