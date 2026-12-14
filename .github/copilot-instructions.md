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

Roundtable is a mobile-first collection, not only a quiz maker. The hub at `/` presents each app as a card with an icon and a short description; the quiz library lives at `/quizzes`, and the local pass-and-play party game Undercover lives at `/undercover`. The Undercover menu at `/undercover` lists saved games as cards plus a `New game` card; a fresh game uses `/undercover/new`, and each saved game keeps its own address at `/undercover/play/:id`. Navigation back to the hub belongs in the single global page header: it shows the brand, an app-wide EN/RO language toggle, and an `All apps` link on every non-hub route, and hides that link on `/`. Do not duplicate `All apps` links inside the sub-apps. Each sub-app has its own toolbar for app-specific actions; Undercover's in-game toolbar contains the `Undercover` label (a link back to the saved-games menu) and the `Edit setup` button. Design and test for small touch screens first: large tap targets, sticky primary actions, and a layout that works one-handed with the device passed between players.

Add new apps as lazy standalone routes and link them from the hub with the shared `app-app-card` presentational component. Undercover keeps its rules and validation in `src/app/utils/undercover.utils.ts`, its bundled word pairs under `src/app/data/word-pairs/` (one file per category, aggregated by `src/app/data/undercover-word-pairs.ts`), and its phase views under `src/app/components/undercover/`. Crosswords keeps its generator and clue layout in `src/app/utils/crossword.utils.ts`, its bilingual word and clue bank under `src/app/data/crossword-words/`, and its screens under `src/app/components/crossword/`.

Undercover product rules to preserve:

- Civilians share one word, Undercover players get a similar word, and Mr White gets no word and must bluff.
- The device is passed in seating order (Player 1, then Player 2, and so on), never in a shuffled order.
- There are ten word categories with 200 pairs each, plus `Any category` (first in the list) which draws from all of them. Every pair and every word must stay unique within its category.
- Each pair is translated per language: English and Romanian. Keep the `en` and `ro` strings for an id aligned; word data lives in matching `*.ts` and `*.ro.ts` files under `src/app/data/word-pairs/`.
- Each discussion round suggests a random starter. By default Mr White is excluded; the `Mr White can start` setting (off by default) allows Mr White to be picked too.
- Player count is unlimited with a minimum of three. Undercover and Mr White have independent steppers; the only limit is that at least one civilian must remain. Do not add per-role caps beyond that civilian constraint.
- Voting reveals a player's role but never a civilian's word ("Their word stays hidden."). The game continues until all impostors are found or impostors reach parity with civilians; only the final result reveals every role and word.
- Editing the setup mid-game must preserve player names, role counts, category and the Mr White starter option, and `Back to game` must restore the exact phase that was left.
- Persist every active game locally (phase, players and words, reveal position, round, starter, elimination, winner and setup) and resume it from `/undercover/play/:id` after a reload. Support several saved games in parallel via the menu at `/undercover`, each resumable and deletable; `New game` on the result screen deletes that game and opens fresh setup. The last setup is remembered as well.

Crosswords product rules to preserve:

- Solo, timed play. The game is generated on the device from the bundled bank; no backend or runtime AI.
- Clues are rendered inside the grid: exactly one clue square per answer, each occupying a single cell. The clue is always orthogonally adjacent to the answer's first letter, and its arrow is straight or a 90° elbow — never diagonal — straddling the square's edge so the tip sits in the next cell.
- Romanian crossword grids use base A–Z letters only: normalize Ă/Â to A, Î to I, Ș to S and Ț to T in answers, letter trays and typed input. Clues remain in Romanian with diacritics. Deduplicate after folding so ȘI/SI cannot both appear.
- Include a large two-letter filler set per language (real words, initials, abbreviations, Roman numerals, chemical symbols, directions, state/county codes, exclamation clues). Answers may be 2–12 letters; do not reject a 2-letter answer.
- Language is app-wide: one EN/RO toggle in the global header, persisted in `localStorage` under `roundtable.language`. Word-based games read that language when they start a new game; do not add per-app language pickers. Existing saved games keep the language they were dealt in.
- Every non-answer square must be a clue or a proper blocked square; do not leave unused white cells inside the grid.
- English and Romanian are fully supported through the global header language toggle: 200 entries per main category plus four 120-entry extra themes per language, with clue text in the same language as the answer.
- Answers are uppercase, single words, 3–12 letters. Keep the seeded generator deterministic: the same seed and settings must produce the same puzzle.
- Input must work with the physical keyboard, the puzzle-letter tray, and the on-screen keyboard. Three hints reveal letters, and the timer can be paused.
- Do not validate or colour words while the player types. A `Check answers` button evaluates the grid: complete correct words turn green, complete wrong words turn red, and the puzzle is finished only when every word is correct. Editing clears the previous check marks.

Keep the same restrained visual direction across every app: warm off-white and forest/clay accents, Georgia headings, Inter body text, hairline borders, and no gradients.

Internationalization rules:

- The header EN/RO toggle is the single language control; it persists under `roundtable.language` and defaults to English.
- Every user-facing UI string must come from `I18nService.t()` with a key added to both `src/app/i18n/locales/en/<feature>.ts` and `src/app/i18n/locales/ro/<feature>.ts`. Do not hard-code UI copy in templates or components.
- Keep the English dictionary copy byte-identical when translating changes so existing Playwright selectors stay valid.
- Use `{param}` placeholders for counts/names and provide correct singular/plural wording in both languages.
- Translate browser titles via the `title.*` keys; do not translate user content (quiz titles/questions/answers, player names) or the product names Roundtable, Undercover, Crosswords and Mr White.
