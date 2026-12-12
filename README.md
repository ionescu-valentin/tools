# Roundtable

Roundtable is a mobile-first collection of local-first apps for game nights. It started as a quiz maker for creating question sets and presenting them from the host's point of view, and now also includes Undercover, a pass-and-play party game. Every app runs entirely in the browser on the current device: no account, network service, or backend is required. It is built with Angular 22, standalone components, strict TypeScript settings, Angular Material, and Playwright end-to-end tests.

## Run locally

Use a supported Node.js release (`^22.22.3`, `^24.15.0`, or `>=26.0.0`), then install dependencies and start the development server:

```bash
npm install
npm start
```

Open `http://localhost:4200/` to use the app.

## Apps and routes

The hub is a mobile-first landing page: each app appears as a card with an icon and a short description, and the device is passed between players rather than shared with a mouse and keyboard. A single global page header carries the brand and an `All apps` link; that link is shown on every route except `/`, where the cards provide navigation. Each sub-app has its own toolbar for app-specific actions — Undercover's in-game toolbar holds just the `Undercover` label and an `Edit setup` button.

- `/` — the hub: a mobile-first collection of app cards linking to every app. The global header hides its `All apps` link here.
- `/quizzes` — the quiz library, where you create, import/export, present, and edit quizzes. The global header's `All apps` link returns to the hub.
- `/quizzes/new` — the quiz editor for a new quiz.
- `/quizzes/:id/edit` and `/quizzes/:id/present` — edit or present a quiz.
- `/undercover` — local pass-and-play Undercover: set the player list, pass the device so each player sees only their secret word, discuss, vote, and reveal roles at the end of the game.

All apps store their data on the current device. No account, network service, or backend is required.

## Undercover rules

Most players are civilians and all share the same secret word. One or more Undercover players get a similar but different word and try to blend in. Mr White gets no word at all and must listen and bluff their way through the discussion. Players take turns revealing their word in private, then discuss and vote.

Voting reveals whether the eliminated player was a civilian or an impostor, but a civilian's word is **never** shown during play — only their role. The game continues until every impostor has been found or the impostors reach parity with the remaining civilians. Only then does the final result reveal every player's role and word.

Setup has no player cap (the minimum is three). Undercover and Mr White counts have independent steppers and any combination is allowed as long as at least one civilian remains. You can edit the setup mid-game — names, counts and category are preserved — and use `Back to game` to return to the exact phase you left. The only thing remembered between visits is the last setup (player names, role counts and category), stored locally so setup is quicker next time; individual games are ephemeral.

## Quiz data

The starter collection is stored in [`public/data/quizzes.json`](public/data/quizzes.json) and is copied into production builds as a static asset. On first load, the app reads that bundled JSON. Quizzes created in the browser are saved in local storage on that device and take precedence over the bundled starter collection on later visits.

Static-hosted JSON cannot be modified by browser code. To edit the starter collection for all users, update the JSON file before building and deploying. Browser-created quizzes are local to the current browser and are not synchronized between devices.

## Undercover data

Word pairs live in `src/app/data/undercover-word-pairs.ts` and are bundled with the app. A game is ephemeral: only the last setup (player names, Undercover count, Mr White count and category) is persisted locally so setup is quicker next time.

## Build and test

```bash
npm run build
npm test
```

`npm test` runs the Playwright browser tests for the hub, quiz creation, local persistence, validation, host presentation, and the full Undercover game loop. The test command starts its own Angular server on port 4300.

## Project layout

- `src/app/components/hub/` — mobile-first landing page with app cards linking to the collection.
- `src/app/components/quiz-list/` — quiz library and entry point for creating or presenting a quiz.
- `src/app/components/quiz-editor/` — smart quiz form orchestrator.
- `src/app/components/quiz-presenter/` — host view orchestration and question navigation.
- `src/app/components/undercover/` — smart game orchestrator and presentational setup, reveal, discussion, voting, and result views.
- `src/app/components/shared/` — reusable presentational components for app cards, quiz cards, editable questions, answers, and presentation slides.
- `src/app/data/` — bundled seed data for quizzes and Undercover word pairs.
- `src/app/models/` and `src/app/types/` — domain models and form/UI types.
- `src/app/services/` — bundled-data loading, browser persistence, and the Undercover settings store.
- `src/app/utils/` — validators, data checks, game rules, and shared helpers.
- `public/data/quizzes.json` — bundled starter quizzes.
- `.github/copilot-instructions.md` — product and architecture requirements for future work.
