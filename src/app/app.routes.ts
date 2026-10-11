import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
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
    path: 'quizzes/:quizId/present',
    loadComponent: () =>
      import('./components/quiz-presenter/quiz-presenter').then((module) => module.QuizPresenter),
    title: 'Present a quiz · Roundtable',
  },
  { path: '**', redirectTo: '' },
];
