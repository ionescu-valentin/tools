import type { Quiz } from '../models/quiz.model';

export const QUIZ_STORAGE_KEY = 'roundtable.quizzes.v1';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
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
    value['questions'].every(
      (question: unknown) =>
        isRecord(question) &&
        typeof question['text'] === 'string' &&
        question['text'].trim().length > 0 &&
        (question['funFact'] === undefined || typeof question['funFact'] === 'string') &&
        Array.isArray(question['answers']) &&
        question['answers'].length > 0 &&
        question['answers'].every(
          (answer: unknown) =>
            isRecord(answer) &&
            typeof answer['text'] === 'string' &&
            answer['text'].trim().length > 0 &&
            typeof answer['isCorrect'] === 'boolean',
        ) &&
        question['answers'].some(
          (answer: unknown) => isRecord(answer) && answer['isCorrect'] === true,
        ),
    )
  );
}

export function isQuizCollection(value: unknown): value is Quiz[] {
  return Array.isArray(value) && value.every(isQuiz);
}
