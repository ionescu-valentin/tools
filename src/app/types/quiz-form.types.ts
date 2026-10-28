export interface QuizAnswerFormData {
  text: string;
  isCorrect: boolean;
}

export interface QuizQuestionFormData {
  text: string;
  funFact: string;
  answers: QuizAnswerFormData[];
  subQuestions: QuizQuestionFormData[];
}

export interface QuizEditorFormData {
  title: string;
  description: string;
  questions: QuizQuestionFormData[];
}
