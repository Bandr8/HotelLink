/** Errors that are safe to show to the person, in both languages. */
export class AppError extends Error {
  constructor(public code: string, public ar: string, public en: string) {
    super(`${code}: ${en}`);
  }
}
export const fail = (code: string, ar: string, en: string): never => {
  throw new AppError(code, ar, en);
};
