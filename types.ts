
export enum GameStatus {
  MENU = 'MENU',
  PLAYING = 'PLAYING',
  WON = 'WON',
  LOST = 'LOST'
}

export interface DifficultySettings {
  digits: number;
  timeLimit: number;
}

export interface MathProblem {
  question: string;
  answer: number;
  options: number[];
}
