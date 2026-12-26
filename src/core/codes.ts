import { randomBytes } from "node:crypto";

const ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
export function makeCode(prefix: string) {
  const s = Array.from(randomBytes(6), (b) => ALPHABET[b % 32]).join("");
  return `${prefix}-${s}`;
}
