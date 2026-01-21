
import { MathProblem } from '../types';

export const generateProblem = (digits: number): MathProblem => {
  const ops = ['+', '-', '*', '/'];
  const op = ops[Math.floor(Math.random() * ops.length)];
  
  const min = Math.pow(10, digits - 1);
  const max = Math.pow(10, digits) - 1;
  
  let a = Math.floor(Math.random() * (max - min + 1)) + min;
  let b = Math.floor(Math.random() * (max - min + 1)) + min;
  
  let answer: number;
  let question: string;

  switch (op) {
    case '+':
      answer = a + b;
      question = `${a} + ${b}`;
      break;
    case '-':
      if (a < b) [a, b] = [b, a];
      answer = a - b;
      question = `${a} - ${b}`;
      break;
    case '*':
      // Keep multiplication slightly easier if digits > 1
      if (digits > 1) {
          a = Math.floor(Math.random() * 12) + 2;
          b = Math.floor(Math.random() * (max / 2)) + 2;
      }
      answer = a * b;
      question = `${a} × ${b}`;
      break;
    case '/':
    default:
      b = Math.floor(Math.random() * 9) + 2;
      answer = Math.floor(Math.random() * 10) + 1;
      a = answer * b;
      question = `${a} ÷ ${b}`;
      break;
  }

  const options = new Set<number>();
  options.add(answer);
  while (options.size < 4) {
    const offset = Math.floor(Math.random() * 10) - 5;
    const noise = answer + (offset === 0 ? (Math.random() > 0.5 ? 1 : -1) : offset);
    if (noise > 0) options.add(noise);
  }

  return {
    question,
    answer,
    options: Array.from(options).sort(() => Math.random() - 0.5)
  };
};
