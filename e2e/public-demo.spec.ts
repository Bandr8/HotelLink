import { expect, test } from "@playwright/test";
import { btn, offer, refer, review, share, signIn } from "./helpers";
// The public copy: DEMO_LOCK=1 npx playwright test public-demo
test.skip(process.env.DEMO_LOCK !== "1", "runs against the locked public demo only");
const LOCKED = /فالحفظ هنا موقوف/;

test("a visitor can run the journey", async ({ browser }) => {
  const desk = await signIn(browser, "reception@nakheel.demo"), sidra = await signIn(browser, "reception@sidra.demo");
  const r = await refer(desk, "ضيف زائر");
  await offer(sidra, r.code, "480");
  const g = await (await browser.newContext()).newPage();
  await review(g, await share(desk, r.url, "فندق سدرة السليمانية"), "فندق سدرة السليمانية", "ضيف زائر");
  await btn(g, /^تأكيد الدفع التجريبي/).click();
  await expect(g.getByRole("heading", { name: "حجزك مؤكّد" })).toBeVisible();
});
test("a visitor cannot change what everyone shares", async ({ browser }) => {
  const owner = await signIn(browser, "owner@nakheel.demo");
  await owner.goto("/app/settings");
  await expect(owner.getByText("نسخة عرض عامة:").first()).toBeVisible();
  await btn(owner, "حفظ الإعدادات").click();
  await expect(owner.getByText(LOCKED).first()).toBeVisible();
  const f = owner.locator("form", { has: owner.locator("[name=next]") });
  await f.locator("input[type=password]").nth(0).fill("e2e-demo-password"); await f.locator("[name=next]").fill("another-password"); await f.locator("[name=again]").fill("another-password");
  await f.getByRole("button").click();
  await expect(owner.getByText(/كلمات مرور حسابات العرض ثابتة/).first()).toBeVisible();
  const admin = await signIn(browser, "admin@nuzullink.demo");
  await admin.goto("/admin/settings");
  await btn(admin, "حفظ").first().click();
  await expect(admin.getByText(LOCKED).first()).toBeVisible();
  await admin.goto("/admin/settings?tab=roles");
  await btn(admin, /^مسموح/).or(admin.locator("button[aria-pressed=true]")).first().click();
  await expect(admin.getByText(LOCKED).first()).toBeVisible();
  await admin.goto("/admin/hotels?q=" + encodeURIComponent("سدرة"));
  await admin.locator("tbody a").first().click();
  await admin.waitForURL(/hotels\/[0-9a-f-]{36}/);
  await expect(btn(admin, "تعليق الحساب")).toHaveCount(0);
});
test("a visitor does not see what other visitors typed", async ({ browser }) => {
  const anon = await (await browser.newContext()).newPage();
  await anon.goto("/contact");
  await anon.fill("[name=name]", "اسم سري جدا"); await anon.fill("[name=email]", "secret-person@example.com"); await anon.fill("[name=message]", "رسالة خاصة لا يراها الزوار.");
  await anon.locator("main form").getByRole("button").last().click();
  await expect(anon.getByText("حُفظت رسالتك للتجربة فقط").first()).toBeVisible();
  const admin = await signIn(browser, "admin@nuzullink.demo");
  for (const u of ["/admin/settings?tab=messages", "/admin/audit", "/admin/audit?q=secret", "/admin/notifications", "/admin/settings?tab=users"]) {
    await admin.goto(u);
    const html = await admin.content();
    expect(html).not.toContain("secret-person"); expect(html).not.toContain("اسم سري");
  }
  await expect(admin.getByRole("heading", { level: 1 })).toBeVisible();
});
