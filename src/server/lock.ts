/**
 * The public demo link: anyone can enter the demo accounts, so those accounts may run the whole journey but not change what everyone shares,
 * such as rates, roles, hotel profiles and passwords. A copy on someone's own computer is not locked, and neither is a real administrator's account.
 */
export const LOCKED = () => process.env.DEMO_MODE === "1" && process.env.DEMO_LOCK === "1";
export const visitor = (a: { email: string }) => LOCKED() && a.email.endsWith(".demo");
