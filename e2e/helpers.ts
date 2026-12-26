import { expect, type Browser, type Page } from "@playwright/test";
export const PASSWORD = "hotellink-demo";
export async function signIn(browser: Browser, email: string, password = PASSWORD) {
  const page = await (await browser.newContext()).newPage();
  await login(page, email, password);
  return page;
}
export async function login(page: Page, email: string, password = PASSWORD) {
  await page.goto("/login");
  await page.fill("[name=email]", email);
  await page.fill("[name=password]", password);
  await page.locator("main form").filter({ has: page.locator("[name=password]") }).getByRole("button", { name: "دخول" }).click();
  await page.waitForURL(/\/(app|admin)/);
}
const btn = (p: Page, name: string | RegExp) => p.getByRole("button", { name });
/** Creates a referral as Nakheel's receptionist and returns its URL and code. */
export async function refer(p: Page, guest: string) {
  await p.goto("/app/referrals/new");
  await p.fill("[name=guest_name]", guest);
  await p.fill("[name=guest_phone]", "0551234567");
  await p.fill("[name=rooms]", "3");
  await p.fill("[name=guests_count]", "6");
  await p.fill("[name=budget]", "1500");
  await p.locator("[name=min_stars]").selectOption("4");
  await expect(btn(p, /إرسال إلى/)).toBeEnabled();
  await p.check("[name=consent]");
  await btn(p, /إرسال إلى/).click();
  await p.waitForURL(/\/app\/referrals\/[0-9a-f-]{36}/);
  return { url: p.url(), code: (await p.locator("main h1 bdi").first().innerText()).trim() };
}
export async function offer(p: Page, code: string, price: string, mode: "held" | "on_request" = "held") {
  await p.goto("/app/inbox");
  await p.locator("main li", { hasText: code }).getByRole("link").click();
  await p.waitForURL(/inbox\/[0-9a-f-]{36}/);
  await p.fill("[name=price_per_night]", price);
  await p.check(`[name=availability][value=${mode}]`);
  if (mode === "held") await p.check("[name=confirmed]");
  await btn(p, "إرسال العرض").click();
  await expect(p.getByText("عروضكم على هذا الطلب")).toBeVisible();
}
export async function share(p: Page, url: string) {
  await p.goto(url);
  await btn(p, "إنشاء رابط الضيف").click();
  return p.getByLabel("رابط الضيف", { exact: true }).inputValue();
}
export async function choose(p: Page, link: string, hotel: string, name = "عبدالله سالم الحربي") {
  await p.goto(link);
  await p.locator("label").filter({ has: p.getByRole("heading", { name: hotel }) }).getByRole("radio").check();
  await btn(p, "متابعة").click();
  await p.fill("[name=name]", name);
  await p.fill("[name=phone]", "0551234567");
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
