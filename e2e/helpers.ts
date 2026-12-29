import { expect, type Browser, type Page } from "@playwright/test";
export const PASSWORD = "e2e-demo-password";
export async function signIn(browser: Browser, email: string, password = PASSWORD) {
  const page = await (await browser.newContext()).newPage();
  await login(page, email, password);
  return page;
}
export const HOTEL_ACCOUNT = "hotel@nuzullink.demo";
/** The demo's one hotel account, opened at either of its two hotels. */
export async function hotelDesk(browser: Browser, hotel: "nakheel" | "sidra") {
  const page = await signIn(browser, HOTEL_ACCOUNT);
  if (hotel === "sidra") await switchHotel(page, "فندق سدرة السليمانية");
  return page;
}
export async function switchHotel(p: Page, hotel: string) {
  await p.getByRole("button", { name: "تبديل الفندق" }).filter({ visible: true }).click();
  await p.getByRole("dialog").getByRole("button", { name: hotel }).click();
  await expect(p.getByRole("dialog")).toBeHidden();
  await expect(p.getByRole("banner").getByText(hotel)).toBeVisible();
}
export async function login(page: Page, email: string, password = PASSWORD) {
  await page.goto("/login");
  await page.fill("[name=email]", email);
  await page.fill("[name=password]", password);
  await page.locator("main form").filter({ has: page.locator("[name=password]") }).getByRole("button", { name: "دخول" }).click();
  await page.waitForURL(/\/(app|admin)/);
}
const btn = (p: Page, name: string | RegExp) => p.getByRole("button", { name });
/** Creates a referral from Nakheel and returns its URL and code. */
export async function refer(p: Page, guest: string) {
  await p.goto("/app/referrals/new");
  await p.fill("[name=guest_phone]", "0551234567");
  await p.fill("[name=guest_name]", guest);
  await p.fill("[name=rooms]", "3");
  await p.fill("[name=guests_count]", "6");
  await p.fill("[name=nights]", "2");
  await p.fill("[name=budget]", "1500");
  await p.check("[name=consent]");
  await expect(btn(p, /^طلب عرو?ض من/)).toBeEnabled();
  await btn(p, /^طلب عرو?ض من/).click();
  await p.waitForURL(/\/app\/referrals\/[0-9a-f-]{36}/);
  return { url: p.url(), code: (await p.locator("main").getByText(/\d{6}/).first().innerText()).match(/\d{6}/)![0] };
}
export async function openRequest(p: Page, code: string) {
  await p.goto("/app/inbox");
  await p.locator("main li", { hasText: code }).getByRole("link").click();
  await p.waitForURL(/inbox\/[0-9a-f-]{36}/);
}
export async function offer(p: Page, code: string, price: string, mode: "held" | "on_request" = "held") {
  await openRequest(p, code);
  await p.getByRole("link", { name: "تقديم عرض سعر" }).click();
  await p.waitForURL(/\/offer$/);
  await p.fill("[name=price_per_night]", price);
  if (mode === "on_request") {
    await p.getByText("توفّر الغرف وملاحظة للضيف").click();
    await p.check("[name=availability][value=on_request]");
  }
  await btn(p, mode === "held" ? "تأكيد التوفّر وإرسال العرض" : "إرسال العرض").click();
  await expect(p.getByText("تم إرسال العرض").first()).toBeVisible();
}
/** Recommends one hotel, after the guest agrees on the phone, and returns the guest's link. */
export async function share(p: Page, url: string, hotel: string) {
  await p.goto(url);
  const pick = p.locator("article, li, section, tr, div").filter({ hasText: hotel }).filter({ has: p.getByRole("link", { name: "ترشيح الفندق" }) }).last();
  await pick.getByRole("link", { name: "ترشيح الفندق" }).click();
  await p.waitForURL(/pick=/);
  await btn(p, /وافق الضيف/).click();
  await expect(p.getByText("رابط العرض والدفع").first()).toBeVisible();
  return p.locator("input[readonly]").inputValue();
}
/** The guest opens the link and gets as far as the payment button. */
export async function review(p: Page, link: string, hotel: string, name: string) {
  await p.goto(link);
  await expect(p.getByRole("heading", { name: hotel })).toBeVisible();
  await btn(p, /^متابعة( للدفع)?$/).click();
  await p.fill("[name=name]", name);
  await p.check("[name=accept]");
}
export async function confirmDialog(p: Page, open: string, yes: string, fill?: (d: ReturnType<Page["getByRole"]>) => Promise<unknown>) {
  await btn(p, open).first().click();
  const d = p.getByRole("dialog");
  await fill?.(d);
  await d.getByRole("button", { name: yes, exact: true }).click();
  await expect(d).toBeHidden();
}
export { btn };
