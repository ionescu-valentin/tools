# Roundtable app requirements

Apply these product and architecture requirements to future work on this app.

## Original prompt

I want this app to be a quiz maker that will allow the following:

- Creating and viewing multiple quizzes (list of quizzes, create button that starts a quiz creation session)
- Quiz creation: add multiple questions to quiz using add question button, each question must have at least one answer, otionally adding more. One or more can be marked as correct. Each question has an optional fun fact
- playing a quiz: selecting a quiz from the list starts displaying the questions onw by one, allowing to go back and forth. (this quiz will be presented from the host's perspective, not the contenstats, so no answers need to actually be picker, only displayed on the screen directly so that tthe host knows what's the correct answer)

Architecture:

- split the code in components following industry standards and clean code practices
- store data in a json file and allow reading from it, the file must persist and be available in the production build in order to act as a local database
- use libraries, packages, style and theme libs as suitable, but don't install unnecessary packages. Go with the easiest and smoothest options.
- Do NOT style the app as a basic vibe coded app (purple blue elements, gradients, glowing items, etc, - that's cheap)

Save this prompt in an instructions file for further reference

## Implementation constraints

- Keep the code split into focused Angular components and services, following established Angular and clean-code practices.
- Include the JSON quiz collection in production builds as the bundled seed database. Persist browser-created quizzes locally; deployed static JSON is read-only and cannot be written by browser code.
- Avoid unnecessary dependencies.
- Preserve the restrained visual direction: no gradients, glow effects, or generic purple/blue styling.

## Refinement requirements

- Use a popular, simple, Angular-compatible component or styling library. Prefer its components and design tokens over custom CSS/SCSS. Keep custom styling only where required for layout, accessibility, or the restrained Roundtable brand theme.
- Do not add unit tests or `*.spec.ts` files. Cover the main application flows with end-to-end tests only.
- Keep all types and interfaces in dedicated type/model files. Keep utilities, validators, and helper functions in dedicated utility files; do not define them in component or service implementation files.
- Extract repeated template markup into shared, reusable presentational components.
- Prefer dumb presentational components for template and view concerns, and smart orchestrator components for application and form logic. Avoid mixing substantial view styling and orchestration logic in the same component.

## Angular patterns and visual styling

- Keep feature-specific custom CSS/SCSS next to the component that uses it. Keep `src/styles.scss` for the Angular Material theme, resets, design tokens, and genuinely shared styles only.
- Use the current Angular 22 APIs and reactive patterns: signals for state, computed signals instead of getters or derived template logic, and effects for reactive side effects where appropriate.
- Use Angular Signal Forms (`@angular/forms/signals`) for forms; do not use `FormBuilder` or Reactive Forms.
- Keep templates declarative; move non-trivial conditions, formatting, and derived display values into computed signals.
- Preserve the preferred typography: Inter/system sans-serif body text and Georgia serif headings, with the established restrained type scale.
- Keep buttons square or nearly square; do not use fully rounded/pill-shaped buttons.
