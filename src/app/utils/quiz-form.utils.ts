import { applyEach, maxLength, schema, validate } from '@angular/forms/signals';
import type {
  QuizAnswerFormData,
  QuizEditorFormData,
  QuizQuestionFormData,
} from '../types/quiz-form.types';

export function createAnswerFormData(): QuizAnswerFormData {
  return { text: '', isCorrect: false };
}

export function createQuestionFormData(): QuizQuestionFormData {
  return { text: '', funFact: '', answers: [createAnswerFormData()] };
}

export function createQuizEditorFormData(): QuizEditorFormData {
  return { title: '', description: '', questions: [createQuestionFormData()] };
}

export const quizEditorSchema = schema<QuizEditorFormData>((quiz) => {
  maxLength(quiz.title, 100);
  maxLength(quiz.description, 180);
  validate(quiz.title, ({ value }) =>
    value().trim().length > 0
      ? undefined
      : { kind: 'required', message: 'Give your quiz a title.' },
  );

  applyEach(
    quiz.questions,
    schema<QuizQuestionFormData>((question) => {
      maxLength(question.text, 500);
      maxLength(question.funFact, 300);
      validate(question.text, ({ value }) =>
        value().trim().length > 0
          ? undefined
          : { kind: 'required', message: 'Write a question before saving.' },
      );
      validate(question, ({ value }) =>
        value().answers.some((answer) => answer.isCorrect)
          ? undefined
          : {
              kind: 'missingCorrectAnswer',
              message: 'Mark at least one answer as correct.',
            },
      );

      applyEach(
        question.answers,
        schema<QuizAnswerFormData>((answer) => {
          maxLength(answer.text, 200);
          validate(answer.text, ({ value }) =>
            value().trim().length > 0
              ? undefined
              : { kind: 'required', message: 'Add answer text.' },
          );
        }),
      );
    }),
  );
});
