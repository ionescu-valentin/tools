export interface QuizAnswer {
  text: string;
  isCorrect: boolean;
}

export interface QuizQuestion {
  text: string;
  answers: QuizAnswer[];
  funFact?: string;
  subQuestions?: QuizQuestion[];
}

export interface Quiz {
  id: string;
  title: string;
  description: string;
  questions: QuizQuestion[];
  updatedAt: string;
}
