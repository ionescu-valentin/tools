import { applyEach, maxLength, schema, validate } from '@angular/forms/signals';
import type { TranslationKey } from '../i18n/en';
import type { Quiz } from '../models/quiz.model';
import type {
  QuizAnswerFormData,
  QuizEditorFormData,
  QuizQuestionFormData,
} from '../types/quiz-form.types';

/**
 * Validation messages are stable i18n keys; translate them at the render edge
 * with `i18n.t(...)` so they follow the active language.
 */
export const quizFormMessages = {
  answerTextRequired: 'editor.validation.answerTextRequired',
  questionRequired: 'editor.validation.questionRequired',
  correctAnswerRequired: 'editor.validation.correctAnswerRequired',
  quizTitleRequired: 'editor.validation.quizTitleRequired',
} as const satisfies Record<string, TranslationKey>;

export function createAnswerFormData(): QuizAnswerFormData {
  return { text: '', isCorrect: false };
}

export function createQuestionFormData(): QuizQuestionFormData {
  return { text: '', funFact: '', answers: [createAnswerFormData()], subQuestions: [] };
}

export function mapQuestionFormData(
  question: QuizQuestionFormData,
): import('../models/quiz.model').QuizQuestion {
  const funFact = question.funFact.trim();
  return {
    text: question.text.trim(),
    answers: question.answers.map((answer) => ({
      text: answer.text.trim(),
      isCorrect: answer.isCorrect,
    })),
    ...(funFact ? { funFact } : {}),
    ...(question.subQuestions.length
      ? {
          subQuestions: question.subQuestions
            .map(mapQuestionFormData)
            .filter((item) => item.text.length > 0 || item.answers.length > 0),
        }
      : {}),
  };
}

export function createQuizEditorFormData(): QuizEditorFormData {
  return { title: '', description: '', questions: [createQuestionFormData()] };
}

const answerSchema = schema<QuizAnswerFormData>((answer) => {
  maxLength(answer.text, 200);
  validate(answer.text, ({ value }) =>
    value().trim().length > 0
      ? undefined
      : { kind: 'required', message: quizFormMessages.answerTextRequired },
  );
});

let questionSchema: ReturnType<typeof schema<QuizQuestionFormData>>;
questionSchema = schema<QuizQuestionFormData>((question) => {
  maxLength(question.text, 500);
  maxLength(question.funFact, 300);
  validate(question.text, ({ value }) =>
    value().trim().length > 0
      ? undefined
      : { kind: 'required', message: quizFormMessages.questionRequired },
  );
  validate(question, ({ value }) =>
    value().answers.some((answer) => answer.isCorrect)
      ? undefined
      : {
          kind: 'missingCorrectAnswer',
          message: quizFormMessages.correctAnswerRequired,
        },
  );

  applyEach(question.answers, answerSchema);
  applyEach(question.subQuestions, questionSchema);
});

export const quizEditorSchema = schema<QuizEditorFormData>((quiz) => {
  maxLength(quiz.title, 100);
  maxLength(quiz.description, 180);
  validate(quiz.title, ({ value }) =>
    value().trim().length > 0
      ? undefined
      : { kind: 'required', message: quizFormMessages.quizTitleRequired },
  );

  applyEach(quiz.questions, questionSchema);
});

export function quizToQuizEditorFormData(quiz: Quiz): QuizEditorFormData {
  return {
    title: quiz.title,
    description: quiz.description,
    questions: quiz.questions.map((question) => ({
      text: question.text,
      funFact: question.funFact ?? '',
      answers: question.answers.map((answer) => ({
        text: answer.text,
        isCorrect: answer.isCorrect,
      })),
      subQuestions: (question.subQuestions ?? []).map((subQuestion) => ({
        text: subQuestion.text,
        funFact: subQuestion.funFact ?? '',
        answers: subQuestion.answers.map((answer) => ({
          text: answer.text,
          isCorrect: answer.isCorrect,
        })),
        subQuestions: (subQuestion.subQuestions ?? []).map((nested) => ({
          text: nested.text,
          funFact: nested.funFact ?? '',
          answers: nested.answers.map((answer) => ({
            text: answer.text,
            isCorrect: answer.isCorrect,
          })),
          subQuestions: [],
        })),
      })),
    })),
  };
}