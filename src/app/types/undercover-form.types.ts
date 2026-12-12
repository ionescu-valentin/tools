export interface UndercoverPlayerNameFormData {
  name: string;
}

export interface UndercoverSetupFormData {
  playerNames: UndercoverPlayerNameFormData[];
  undercoverCount: number;
  mrWhiteCount: number;
  category: string;
}
