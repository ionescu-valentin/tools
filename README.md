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

Crosswords is a solo puzzle with timed and free-play modes. Each game is generated in the browser from a bilingual word bank. A puzzle draws most of its answers from one theme (Food & drink, Animals, Travel, Sports, Music, etc.), chosen from the menu or picked automatically, with generic fillers completing the grid. Two- to five-letter fillers — real short words, initials, abbreviations, Roman numerals, chemical symbols, directions, state/county codes and hidden-word puns — fill the tight gaps. Clue squares use straight or 90° elbow arrows that straddle the square's edge and point into the next cell; there are no diagonal arrows. Grid cells always use base A–Z letters: Romanian Ă/Â fold to A, Î to I, Ș to S and Ț to T, and typed diacritics are accepted as those base letters; the clues themselves stay in Romanian. Choose a grid size (9 × 9, 11 × 11 or 13 × 13) and a mode — Timed, which counts down from six, five or four minutes, or Free play, which has no timer — and difficulty also selects the vocabulary: Easy draws shorter everyday words, Medium mixes them, and Hard prefers longer, rarer or abbreviation-style answers. The global header language toggle supplies English or Romanian clues.

Puzzles generated from the setup fields use the fast multi-pass crossword placer, reserving each answer's clue square as the word is placed, followed by a blocked-region mini-fill pass that turns small holes into tiny clued answers wherever the shape allows. Curated catalog puzzles use a separate pattern-first catalog generator instead: each size has a pool of dense clue/letter templates with zero blocked squares, every cell is either a letter or a used clue square, and each catalog entry is assigned its own layout (`templateId`) so grids do not share the same pattern. The slot-fill solver assigns crossing dictionary answers to all answer slots. Catalog templates keep their theme and difficulty bias, and the fixed catalog entries ship validated precomputed answers for both languages so opening a card is immediate.

Tap a clue or a letter to select a word, then type on the physical keyboard or use the puzzle-letter tray; an on-screen keyboard is one tap away. Selecting a clue lands the cursor on the first empty cell and typing jumps over letters already filled by crossing words; tap a filled cell to correct that word instead. Nothing is marked while you fill the grid: `Check answers` colours complete words green or red, and the puzzle finishes only when every word is correct. Three hints can reveal a letter. In Timed mode the countdown can be paused; when it reaches zero the result screen shows words solved, time used and hints used, and offers Play again, New puzzle, or Continue without time, which resumes the same grid with no timer. Free play starts with the timer off and shows words solved and hints used on the result screen without a time figure.

Below the setup card, the Puzzle catalog lists curated grids with fixed seeds, each showing its theme, level, mode and status: New, In progress or Completed. Opening a card deals the same grid every time; typed letters, hints, check marks, time left and completion are saved on the device in `roundtable.crosswords.progress.v1`, so a reload — or returning from the catalog — resumes exactly where the player left off. The setup card's `Generate a new grid` action creates a fresh seeded grid from the selected fields and puts the seed in the URL so that grid is resumable too.

## Quiz data

The starter collection is stored in [`public/data/quizzes.json`](public/data/quizzes.json) and is copied into production builds as a static asset. On first load, the app reads that bundled JSON. Quizzes created in the browser are saved in local storage on that device and take precedence over the bundled starter collection on later visits.

Static-hosted JSON cannot be modified by browser code. To edit the starter collection for all users, update the JSON file before building and deploying. Browser-created quizzes are local to the current browser and are not synchronized between devices.

## Undercover data

Word pairs live under `src/app/data/word-pairs/`, one English file and one Romanian translation per category, combined by `src/app/data/undercover-word-pairs.ts`. There are ten categories — Food & drink, Outdoors, Everyday life, Animals, Travel, At home, Sports, Movies & TV, Music, and Work & school — with 200 pairs each. `Any category` is the first option and draws from all of them. The global header language toggle chooses English or Romanian words when a game starts; each saved game keeps the language it was dealt in. Saved games and the last setup are persisted in local storage; each saved game holds its own phase, players, reveal position, round, elimination, winner and setup, so reloads and parallel games stay independent. The saved-games menu lives at `/undercover`, and a game keeps its own address under `/undercover/play/:id`.

## Crossword data

Crossword answers and clues live under `src/app/data/crossword-words/`, one file per theme with an English and a Romanian export. The ten main categories contribute at least 380 entries per language each, and four extra themes (clothing, buildings, technology, body & health) add at least 220 more per language. Separate three-, four- and five-letter filler banks plus a generated hidden-word pun bank (`wordplay.ts`) give the generator a deep supply of short answers. `src/app/data/crossword-words.ts` folds Romanian diacritics to base A–Z letters, deduplicates, and flattens the banks — over 5,000 unique answers per language — and `src/app/utils/crossword.utils.ts` generates setup puzzles from a seeded random source, so a `seed` query parameter reproduces a game exactly. Catalog layouts live in `src/app/data/crossword-catalog-templates.ts`, their validated fixed-entry answers in `src/app/data/crossword-catalog-solutions.ts`, and the pattern-first slot-fill generator in `src/app/utils/crossword-catalog.utils.ts`. Puzzles are generated on the device and nothing is uploaded.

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
