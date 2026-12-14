# Roundtable

Roundtable is a mobile-first collection of local-first apps for game nights. It started as a quiz maker for creating question sets and presenting them from the host's point of view, and now also includes Undercover, a pass-and-play party game, and Crosswords, a timed bilingual word puzzle. Every app runs entirely in the browser on the current device: no account, network service, or backend is required. It is built with Angular 22, standalone components, strict TypeScript settings, Angular Material, and Playwright end-to-end tests.

## Run locally

Use a supported Node.js release (`^22.22.3`, `^24.15.0`, or `>=26.0.0`), then install dependencies and start the development server:

```bash
npm install
npm start
```

Open `http://localhost:4200/` to use the app.

## Apps and routes

The hub is a mobile-first landing page: each app appears as a card with an icon and a short description, and the device is passed between players rather than shared with a mouse and keyboard. A single global page header carries the brand, an EN/RO language toggle saved on this device, and an `All apps` link; that link is shown on every route except `/`, where the cards provide navigation. The language toggle translates the entire interface — headers, buttons, labels, validation, results and browser titles — and all word-based game content follows the same choice. Each sub-app has its own toolbar for app-specific actions — Undercover's in-game toolbar holds the `Undercover` label, which returns to the saved-games menu, and an `Edit setup` button.

- `/` — the hub: a mobile-first collection of app cards linking to every app. The global header hides its `All apps` link here.
- `/quizzes` — the quiz library, where you create, import/export, present, and edit quizzes. The global header's `All apps` link returns to the hub.
- `/quizzes/new` — the quiz editor for a new quiz.
- `/quizzes/:id/edit` and `/quizzes/:id/present` — edit or present a quiz.
- `/undercover` — the Undercover menu: saved games as cards plus a `New game` card; each saved game can be resumed or deleted.
- `/undercover/new` — a fresh game setup.
- `/undercover/play/:id` — a specific saved game, restored to its last phase.
- `/crosswords` — the crossword start screen: pick a grid size, then start a timed puzzle. The global header language toggle chooses English or Romanian.
- `/crosswords/play` — the current crossword puzzle; the level and optional seed come from the query string.

All apps store their data on the current device. No account, network service, or backend is required.

The language toggle in the header switches the whole interface between English and Romanian and is saved locally under `roundtable.language`. English is the default. UI strings are not hard-coded: they live in `src/app/i18n/locales/en/` and `src/app/i18n/locales/ro/`, one file per feature, and are rendered through `I18nService.t()`. Browser tab titles follow the same language. User-authored content — quiz titles, questions and answers, player names — is never translated; game word banks switch with the toggle.

## Undercover rules

Most players are civilians and all share the same secret word. One or more Undercover players get a similar but different word and try to blend in. Mr White gets no word at all and must listen and bluff their way through the discussion. The device is passed around in player order — Player 1, then Player 2, and so on — so each player sees only their own word, then everyone discusses and votes.

Voting reveals whether the eliminated player was a civilian or an impostor, but a civilian's word is **never** shown during play — only their role. The game continues until every impostor has been found or the impostors reach parity with the remaining civilians. Only then does the final result reveal every player's role and word. Each discussion round suggests a random starter; Mr White is skipped unless the `Mr White can start` option is enabled.

Setup has no player cap (the minimum is three). Undercover and Mr White counts have independent steppers and any combination is allowed as long as at least one civilian remains. You can edit the setup mid-game — names, counts, category and starter option are preserved — and use `Back to game` to return to the exact phase you left. Every game is saved on this device as it progresses, so reloading or returning to the same game link resumes the same phase, round and player. The `/undercover` menu lists all saved games as cards, most recent first, each showing its players and current round; you can keep several games going in parallel, resume any of them, or delete one with its `×` button. `New game` on the result screen deletes that finished game and opens a fresh setup, while the last setup is remembered so the next game is quicker to start.

## Crosswords

Crosswords is a solo timed puzzle. Each game is generated in the browser from a bilingual word bank: answers are placed with a fast multi-pass crossword placer, and each answer's clue square is reserved as the word is placed, always touching the answer's first letter. Two-letter fillers — real two-letter words, initials, abbreviations, Roman numerals, chemical symbols, directions, state/county codes and exclamation clues — fill the tight gaps. Clue squares use straight or 90° elbow arrows that straddle the square's edge and point into the next cell; there are no diagonal arrows. Every remaining square is a proper blocked crossword square, so the grid has no unused white cells. Grid cells always use base A–Z letters: Romanian Ă/Â fold to A, Î to I, Ș to S and Ț to T, and typed diacritics are accepted as those base letters; the clues themselves stay in Romanian. Choose a grid size (9 × 9, 11 × 11 or 13 × 13); the global header language toggle supplies English or Romanian clues, and the board runs up to 20, 32 or 40 interlocking words.

Tap a clue or a letter to select a word, then type on the physical keyboard or use the puzzle-letter tray; an on-screen keyboard is one tap away. Nothing is marked while you fill the grid: `Check answers` colours complete words green or red, and the puzzle finishes only when every word is correct. Three hints can reveal a letter. The timer counts down from six, five or four minutes depending on the grid, can be paused, and the result screen shows words solved, time used and hints used.

## Quiz data

The starter collection is stored in [`public/data/quizzes.json`](public/data/quizzes.json) and is copied into production builds as a static asset. On first load, the app reads that bundled JSON. Quizzes created in the browser are saved in local storage on that device and take precedence over the bundled starter collection on later visits.

Static-hosted JSON cannot be modified by browser code. To edit the starter collection for all users, update the JSON file before building and deploying. Browser-created quizzes are local to the current browser and are not synchronized between devices.

## Undercover data

Word pairs live under `src/app/data/word-pairs/`, one English file and one Romanian translation per category, combined by `src/app/data/undercover-word-pairs.ts`. There are ten categories — Food & drink, Outdoors, Everyday life, Animals, Travel, At home, Sports, Movies & TV, Music, and Work & school — with 200 pairs each. `Any category` is the first option and draws from all of them. The global header language toggle chooses English or Romanian words when a game starts; each saved game keeps the language it was dealt in. Saved games and the last setup are persisted in local storage; each saved game holds its own phase, players, reveal position, round, elimination, winner and setup, so reloads and parallel games stay independent. The saved-games menu lives at `/undercover`, and a game keeps its own address under `/undercover/play/:id`.

## Crossword data

Crossword answers and clues live under `src/app/data/crossword-words/`, one file per theme with an English and a Romanian export. The ten main categories contribute 200 entries per language each, and four extra themes (clothing, buildings, technology, body & health) add 120 more per language. `src/app/data/crossword-words.ts` folds Romanian diacritics to base A–Z letters, deduplicates, and flattens the banks — over 2,000 unique answers per language — and `src/app/utils/crossword.utils.ts` generates each puzzle from a seeded random source, so a `seed` query parameter reproduces a game exactly. Puzzles are generated on the device and nothing is uploaded.

## Build and test

```bash
npm run build
npm test
```

`npm test` runs the Playwright browser tests for the hub, quiz creation, local persistence, validation, host presentation, the full Undercover game loop, and crossword generation and play. The test command starts its own Angular server on port 4300.

## Project layout

- `src/app/components/hub/` — mobile-first landing page with app cards linking to the collection.
- `src/app/components/quiz-list/` — quiz library and entry point for creating or presenting a quiz.
- `src/app/components/quiz-editor/` — smart quiz form orchestrator.
- `src/app/components/quiz-presenter/` — host view orchestration and question navigation.
- `src/app/components/undercover/` — the saved-games menu, smart game orchestrator, and presentational setup, reveal, discussion, voting, and result views.
- `src/app/components/crossword/` — the crossword start screen, smart puzzle orchestrator, and the clue-in-grid board.
- `src/app/i18n/` — runtime translations: the `I18nService`, the English/Romanian dictionaries, and one locale file per feature.
- `src/app/components/shared/` — reusable presentational components for app cards, quiz cards, editable questions, answers, and presentation slides.
- `src/app/data/` — bundled seed data for quizzes, Undercover word pairs, and crossword words and clues.
- `src/app/models/` and `src/app/types/` — domain models and form/UI types.
- `src/app/services/` — bundled-data loading, browser persistence, and the Undercover settings and saved-games stores.
- `src/app/utils/` — validators, data checks, game rules, crossword generation and clue layout, and shared helpers.
- `public/data/quizzes.json` — bundled starter quizzes.
- `.github/copilot-instructions.md` — product and architecture requirements for future work.
