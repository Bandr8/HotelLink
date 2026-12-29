import "server-only";
import { cookies, headers } from "next/headers";
import { notFound as next404, redirect } from "next/navigation";
import { after } from "next/server";
import { cache } from "react";
import { db, type Database } from "./db";
import { actorFromToken } from "./auth";
import { AppError, can, type Actor, type HotelActor } from "./core";
import { flushEmails } from "./notify";
import { sweep } from "./bookings";
import { dailyReset } from "./demo";
import { LOCKED } from "./lock";
import type { Lang } from "@/core/format";

export const COOKIE = "hl_session";
export const DEMO = () => process.env.DEMO_MODE === "1";

export const getLang = cache(async (): Promise<Lang> => ((await cookies()).get("hl_lang")?.value === "en" ? "en" : "ar"));
export async function getT() {
  const lang = await getLang();
  return { lang, t: (ar: string, en: string) => (lang === "ar" ? ar : en), n: (r: any, k = "name") => r[`${k}_${lang}`] as string };
}
export async function clientIp() {
  return (await headers()).get("x-forwarded-for")?.split(",")[0].trim().slice(0, 60) ?? null;
}
export async function origin() {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, "");
  const h = await headers();
  return `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
}

const g = globalThis as unknown as { __sweepAt?: number; __freshAt?: number };
/** Time-based housekeeping rides on normal traffic at most every 20 seconds; /api/cron covers quiet periods. */
export async function getDb(): Promise<Database> {
  const d = await db();
  if (Date.now() - (g.__sweepAt ?? 0) > 20_000) {
    g.__sweepAt = Date.now();
    await sweep(d).catch((e) => console.error("sweep", e));
    void flushEmails(d).catch((e) => console.error("mail", e));
  }
  // The nightly job normally does this. If it was missed, the first visit of the day does, once its page has been sent.
  if (LOCKED() && Date.now() - (g.__freshAt ?? 0) > 600_000) {
    g.__freshAt = Date.now();
    after(() => dailyReset(d).catch((e) => console.error("demo reset", e)));
  }
  return d;
}
export const currentActor = cache(async (): Promise<Actor | null> => actorFromToken(await getDb(), (await cookies()).get(COOKIE)?.value, await clientIp()));

/** Hotel page context. Pending hotels may open only the pages that pass `anyStatus`. */
export async function hotelPage(perm: string | null, opts: { anyStatus?: boolean } = {}) {
  const a = await currentActor();
  if (!a) redirect("/login");
  if (a.platform) redirect("/admin");
  if (perm && !can(a, perm)) redirect("/app?denied=1");
  if (!opts.anyStatus && a.hotelStatus !== "verified") redirect("/app");
  return { a: a as HotelActor, d: await getDb(), ...(await getT()) };
}
export async function adminPage(perm = "admin.view") {
  const a = await currentActor();
  if (!a) redirect("/login");
  if (!a.platform) redirect("/app");
  if (!can(a, perm)) redirect("/admin?denied=1");
  return { a, d: await getDb(), ...(await getT()) };
}
/** Turns a service-level "not found" into the 404 page. */
export async function or404<T>(p: Promise<T>): Promise<T> {
  try {
    return await p;
  } catch (e) {
    if (e instanceof AppError && e.code === "not_found") next404();
    throw e;
  }
}
export type SP = Promise<Record<string, string | string[] | undefined>>;
export const str = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
