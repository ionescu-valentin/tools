# Roundtable

Roundtable is a local-first quiz maker for creating question sets and presenting them from the host's point of view. It is built with Angular 22, standalone components, strict TypeScript settings, Angular Material, and Playwright end-to-end tests.

## Run locally

Use a supported Node.js release (`^22.22.3`, `^24.15.0`, or `>=26.0.0`), then install dependencies and start the development server:

```bash
npm install
npm start
```

Open `http://localhost:4200/` to use the app.

## Quiz data

The starter collection is stored in [`public/data/quizzes.json`](public/data/quizzes.json) and is copied into production builds as a static asset. On first load, the app reads that bundled JSON. Quizzes created in the browser are saved in local storage on that device and take precedence over the bundled starter collection on later visits.

Static-hosted JSON cannot be modified by browser code. To edit the starter collection for all users, update the JSON file before building and deploying. Browser-created quizzes are local to the current browser and are not synchronized between devices.

## Build and test

```bash
npm run build
npm test
```

`npm test` runs the Playwright browser tests for quiz creation, local persistence, validation, and host presentation. The test command starts its own Angular server on port 4300.

## Project layout

- `src/app/components/quiz-list/` — quiz library and entry point for creating or presenting a quiz.
- `src/app/components/quiz-editor/` — smart quiz form orchestrator.
- `src/app/components/quiz-presenter/` — host view orchestration and question navigation.
- `src/app/components/shared/` — reusable presentational components for quiz cards, editable questions, answers, and presentation slides.
- `src/app/services/quiz-store.service.ts` — bundled-data loading and browser persistence.
- `src/app/types/` and `src/app/utils/` — form types, validation, data checks, and shared helpers.
- `public/data/quizzes.json` — bundled starter quizzes.
- `.github/copilot-instructions.md` — product and architecture requirements for future work.
