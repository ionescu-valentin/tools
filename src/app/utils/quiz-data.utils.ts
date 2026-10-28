import type { Quiz, QuizAnswer, QuizQuestion } from '../models/quiz.model';

export const QUIZ_STORAGE_KEY = 'roundtable.quizzes.v1';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isQuizAnswer(value: unknown): value is QuizAnswer {
  return (
    isRecord(value) &&
    typeof value['text'] === 'string' &&
    value['text'].trim().length > 0 &&
    typeof value['isCorrect'] === 'boolean'
  );
}

function isQuizQuestion(value: unknown): value is QuizQuestion {
  if (!isRecord(value)) {
    return false;
  }

  const hasValidSubQuestions =
    value['subQuestions'] === undefined ||
    (Array.isArray(value['subQuestions']) &&
      value['subQuestions'].every((question: unknown) => isQuizQuestion(question)));

  return (
    typeof value['text'] === 'string' &&
    value['text'].trim().length > 0 &&
    (value['funFact'] === undefined || typeof value['funFact'] === 'string') &&
    Array.isArray(value['answers']) &&
    value['answers'].length > 0 &&
    value['answers'].every((answer: unknown) => isQuizAnswer(answer)) &&
    value['answers'].some((answer: unknown) => isQuizAnswer(answer) && answer.isCorrect) &&
    hasValidSubQuestions
  );
}

function isQuiz(value: unknown): value is Quiz {
  if (!isRecord(value)) {
    return false;
  }

  return (
    typeof value['id'] === 'string' &&
    value['id'].trim().length > 0 &&
    typeof value['title'] === 'string' &&
    value['title'].trim().length > 0 &&
    typeof value['description'] === 'string' &&
    typeof value['updatedAt'] === 'string' &&
    Array.isArray(value['questions']) &&
    value['questions'].length > 0 &&
    value['questions'].every((question: unknown) => isQuizQuestion(question))
  );
}

export function isQuizCollection(value: unknown): value is Quiz[] {
  return Array.isArray(value) && value.every(isQuiz);
}
