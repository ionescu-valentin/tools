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

## Hub and Undercover extension

Roundtable is a mobile-first collection, not only a quiz maker. The hub at `/` presents each app as a card with an icon and a short description; the quiz library lives at `/quizzes`, and the local pass-and-play party game Undercover lives at `/undercover`. The Undercover menu at `/undercover` lists saved games as cards plus a `New game` card; a fresh game uses `/undercover/new`, and each saved game keeps its own address at `/undercover/play/:id`. Navigation back to the hub belongs in the single global page header: it shows the brand and an `All apps` link on every non-hub route, and hides that link on `/`. Do not duplicate `All apps` links inside the sub-apps. Each sub-app has its own toolbar for app-specific actions; Undercover's in-game toolbar contains the `Undercover` label (a link back to the saved-games menu) and the `Edit setup` button. Design and test for small touch screens first: large tap targets, sticky primary actions, and a layout that works one-handed with the device passed between players.

Add new apps as lazy standalone routes and link them from the hub with the shared `app-app-card` presentational component. Undercover keeps its rules and validation in `src/app/utils/undercover.utils.ts`, its bundled word pairs under `src/app/data/word-pairs/` (one file per category, aggregated by `src/app/data/undercover-word-pairs.ts`), and its phase views under `src/app/components/undercover/`.

Undercover product rules to preserve:

- Civilians share one word, Undercover players get a similar word, and Mr White gets no word and must bluff.
- The device is passed in seating order (Player 1, then Player 2, and so on), never in a shuffled order.
- There are ten word categories with 200 pairs each, plus `Any category` (first in the list) which draws from all of them. Every pair and every word must stay unique within its category.
- Each pair is translated per language: English and Romanian. Keep the `en` and `ro` strings for an id aligned; word data lives in matching `*.ts` and `*.ro.ts` files under `src/app/data/word-pairs/`.
- Each discussion round suggests a random starter. By default Mr White is excluded; the `Mr White can start` setting (off by default) allows Mr White to be picked too.
- Player count is unlimited with a minimum of three. Undercover and Mr White have independent steppers; the only limit is that at least one civilian must remain. Do not add per-role caps beyond that civilian constraint.
- Voting reveals a player's role but never a civilian's word ("Their word stays hidden."). The game continues until all impostors are found or impostors reach parity with civilians; only the final result reveals every role and word.
- Editing the setup mid-game must preserve player names, role counts, category, language and the Mr White starter option, and `Back to game` must restore the exact phase that was left.
- Persist every active game locally (phase, players and words, reveal position, round, starter, elimination, winner and setup) and resume it from `/undercover/play/:id` after a reload. Support several saved games in parallel via the menu at `/undercover`, each resumable and deletable; `New game` on the result screen deletes that game and opens fresh setup. The last setup is remembered as well.

Keep the same restrained visual direction across every app: warm off-white and forest/clay accents, Georgia headings, Inter body text, hairline borders, and no gradients.
