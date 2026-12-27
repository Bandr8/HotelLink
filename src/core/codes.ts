import { randomBytes, randomInt } from "node:crypto";

const ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
export function makeCode(prefix: string) {
  const s = Array.from(randomBytes(6), (b) => ALPHABET[b % 32]).join("");
  return `${prefix}-${s}`;
}
/** Referral numbers are six plain digits, easy to read over the phone. They are random, so they do not reveal how many referrals exist. */
export const referralNumber = () => String(randomInt(1_000_000)).padStart(6, "0");
