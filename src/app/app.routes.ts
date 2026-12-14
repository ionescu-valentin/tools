import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./components/hub/hub').then((module) => module.Hub),
    title: 'Roundtable — apps, games & tools',
  },
  {
    path: 'quizzes',
    loadComponent: () =>
      import('./components/quiz-list/quiz-list').then((module) => module.QuizList),
    title: 'Your quizzes · Roundtable',
  },
  {
    path: 'quizzes/new',
    loadComponent: () =>
      import('./components/quiz-editor/quiz-editor').then((module) => module.QuizEditor),
    title: 'Create a quiz · Roundtable',
  },
  {
    path: 'quizzes/:quizId/edit',
    loadComponent: () =>
      import('./components/quiz-editor/quiz-editor').then((module) => module.QuizEditor),
    title: 'Edit a quiz · Roundtable',
  },
  {
    path: 'quizzes/:id/edit',
    loadComponent: () =>
      import('./components/quiz-editor/quiz-editor').then((module) => module.QuizEditor),
    title: 'Edit a quiz · Roundtable',
  },
  {
    path: 'quizzes/edit/:quizId',
    loadComponent: () =>
      import('./components/quiz-editor/quiz-editor').then((module) => module.QuizEditor),
    title: 'Edit a quiz · Roundtable',
  },
  {
    path: 'quizzes/edit/:id',
    loadComponent: () =>
      import('./components/quiz-editor/quiz-editor').then((module) => module.QuizEditor),
    title: 'Edit a quiz · Roundtable',
  },
  {
    path: 'quizzes/:quizId/present',
    loadComponent: () =>
      import('./components/quiz-presenter/quiz-presenter').then((module) => module.QuizPresenter),
    title: 'Present a quiz · Roundtable',
  },
  {
    path: 'crosswords',
    loadComponent: () =>
      import('./components/crossword/crossword-menu').then((module) => module.CrosswordMenu),
    title: 'Crosswords — Roundtable',
  },
  {
    path: 'crosswords/play',
    loadComponent: () =>
      import('./components/crossword/crossword-game').then((module) => module.CrosswordGame),
    title: 'Crossword — Roundtable',
  },
  {
    path: 'undercover',
    loadComponent: () =>
      import('./components/undercover/undercover-menu').then((module) => module.UndercoverMenu),
    title: 'Undercover — Roundtable',
  },
  {
    path: 'undercover/new',
    loadComponent: () =>
      import('./components/undercover/undercover-game').then((module) => module.UndercoverGame),
    title: 'New Undercover game — Roundtable',
  },
  {
    path: 'undercover/play/:id',
    loadComponent: () =>
      import('./components/undercover/undercover-game').then((module) => module.UndercoverGame),
    title: 'Undercover — Roundtable',
  },
  { path: '**', redirectTo: '' },
];
