import { expect, test, type Page } from "@playwright/test";
import { btn, choose, confirmDialog, login, offer, refer, share, signIn } from "./helpers";
const NAKHEEL = "reception@nakheel.demo", SIDRA = "manager@sidra.demo", ADMIN = "admin@nuzullink.demo";
const pay = async (g: Page, card = "success_mada") => {
  await btn(g, /^ادفع/).click();
  await g.waitForURL(/\/pay\/sandbox\//);
  await g.check(`[name=card][value=${card}]`);
  await btn(g, "تنفيذ الدفع التجريبي").click();
  await g.waitForURL(/\/b\//);
};

test("the full journey, from a full hotel to a settled commission", async ({ browser }) => {
  const desk = await signIn(browser, NAKHEEL), sidra = await signIn(browser, SIDRA), admin = await signIn(browser, ADMIN);
  const r = await refer(desk, "عبدالله الحربي");
  await sidra.goto("/app/inbox");
  await sidra.locator("main li", { hasText: r.code }).getByRole("link").click();
  await sidra.waitForURL(/inbox\/[0-9a-f-]{36}/);
  await expect(sidra.locator("body")).not.toContainText("الحربي");
  await expect(sidra.locator("body")).not.toContainText("1234567");
  await offer(sidra, r.code, "480");
  const link = await share(desk, r.url);

  const phone = await (await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })).newPage();
  await choose(phone, link, "فندق سدرة السليمانية");
  await btn(phone, /متابعة لدفع/).click();

  // Declined card: nothing is booked, and the guest can try again.
  await phone.waitForURL(/\/pay\/sandbox\//);
  await phone.check("[name=card][value=declined]");
  await btn(phone, "تنفيذ الدفع التجريبي").click();
  await expect(phone.getByText("رفض البنك البطاقة.")).toBeVisible();
  await expect(phone.getByText("الغرف محجوزة لك لمدة")).toBeVisible();
  // The same payment opened in two tabs settles once.
  await btn(phone, /^ادفع/).click();
  await phone.waitForURL(/\/pay\/sandbox\//);
  const second = await phone.context().newPage();
  await second.goto(phone.url());
  await btn(phone, "تنفيذ الدفع التجريبي").click();
  await expect(phone.getByRole("heading", { name: "حجزك مؤكد" })).toBeVisible();
  await btn(second, "تنفيذ الدفع التجريبي").click();
  await expect(second.getByRole("heading", { name: "حجزك مؤكد" })).toBeVisible();
  await expect(phone.getByText("دفع تجريبي").first()).toBeVisible();
  const code = (await phone.locator("h1 + p bdi").innerText()).trim();
  await phone.getByRole("link", { name: "إيصال الدفع" }).click();
  await expect(phone.getByText("1,440").first()).toBeVisible();

  // Both hotels see the booking; the receiving one now has the guest's details.
  for (const p of [desk, sidra]) {
    await p.goto("/app/bookings");
    await p.locator("main a", { hasText: code }).first().click();
    await expect(p.locator("main")).toContainText("عبدالله سالم الحربي");
  }
  await confirmDialog(sidra, "تسجيل اكتمال الإقامة", "نعم، اكتملت");
  await expect(sidra.getByText("مكتمل").first()).toBeVisible();

  await admin.goto("/admin/commissions");
  const row = admin.locator("tr", { hasText: /\D144\D/ }).filter({ hasText: "1,440" });
  await expect(row).toHaveCount(1);
  await row.getByRole("checkbox").check();
  await btn(admin, "اعتماد المحدد").click();
  await expect(row).toHaveCount(0);
  await admin.goto("/admin/commissions?tab=settle");
  const due = admin.locator("li", { hasText: "فندق نخلة العليا" }).filter({ hasText: "عمولات إحالة" });
  await due.getByRole("button", { name: "تسجيل التسوية" }).click();
  await admin.getByRole("dialog").getByLabel(/مرجع التحويل/).fill("E2E-TRF-1");
  await admin.getByRole("dialog").getByRole("button", { name: "تسجيل", exact: true }).click();
  await expect(admin.locator("td", { hasText: "E2E-TRF-1" })).toBeVisible();
  const owner = await signIn(browser, "owner@nakheel.demo");
  await owner.goto("/app/commissions");
  await expect(owner.locator("main")).toContainText("E2E-TRF-1");
  await admin.goto("/admin/audit?q=" + code);
  await expect(admin.locator("tbody tr").first()).toBeVisible();
});

test("two offers, unconfirmed availability, then the guest cancels and is refunded", async ({ browser }) => {
  const desk = await signIn(browser, NAKHEEL), sidra = await signIn(browser, SIDRA), wadi = await signIn(browser, "owner@wadi.demo").catch(() => null);
  const r = await refer(desk, "نورة القحطاني");
  await offer(sidra, r.code, "450", "on_request");
  if (wadi) await offer(wadi, r.code, "520");
  const link = await share(desk, r.url);
  const g = await (await browser.newContext()).newPage();
  await g.goto(link);
  await expect(g.getByRole("radio")).toHaveCount(wadi ? 2 : 1);
  await expect(g.locator("body")).not.toContainText("عمولة");
  await choose(g, link, "فندق سدرة السليمانية", "نورة القحطاني");
  await btn(g, "اطلب تأكيد التوفر").click();
  await expect(g.getByText("ننتظر تأكيد الفندق")).toBeVisible();
  await expect(btn(g, /^ادفع/)).toHaveCount(0);
  await sidra.goto("/app/bookings");
  await sidra.locator("main tbody a").first().click();
  await btn(sidra, "الغرف متاحة، أكّد").click();
  await expect(btn(sidra, "الغرف متاحة، أكّد")).toHaveCount(0);
  await g.reload();
  await pay(g);
  await expect(g.getByRole("heading", { name: "حجزك مؤكد" })).toBeVisible();
  await confirmDialog(g, "إلغاء الحجز", "نعم، ألغِ الحجز");
  await expect(g.getByRole("heading", { name: "أُلغي الحجز" })).toBeVisible();
});

test("a hotel registers, is verified, adds a photo and becomes a partner", async ({ browser }) => {
  const p = await (await browser.newContext()).newPage();
  await p.goto("/register");
  for (const [k, v] of Object.entries({ name_ar: "فندق اختبار الواحة", name_en: "Oasis Test Hotel", cr_number: "1099887766", tourism_license: "TEST-9911", address: "شارع الاختبار 12", rep_name: "ليان محمد", rep_title: "مديرة", rep_phone: "0559998877", phone: "0114445566", email: "owner@oasis.test", password: "long-enough-1" })) await p.fill(`[name=${k}]`, v);
  await p.check("[name=declare]");
  await btn(p, "إرسال للتوثيق").click();
  await p.waitForURL(/\/app/);
  await expect(p.locator("main")).toContainText(/التوثيق|المراجعة/);
  await p.goto("/app/referrals/new");
  await expect(btn(p, /إرسال/)).toHaveCount(0);

  const admin = await signIn(browser, ADMIN);
  await admin.goto("/admin/verification");
  const card = admin.locator("section, div").filter({ has: admin.getByText("فندق اختبار الواحة") }).filter({ has: btn(admin, "توثيق الفندق") }).last();
  await card.getByRole("button", { name: "توثيق الفندق" }).click();
  await admin.getByRole("dialog").getByRole("button", { name: "نعم، تحققت" }).click();
  await expect(admin.getByText("فندق اختبار الواحة")).toHaveCount(0);

  await p.goto("/app/profile");
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
  await p.locator("input[type=file]").first().setInputFiles({ name: "a.png", mimeType: "image/png", buffer: png });
  await expect(p.locator("img[src^='/api/photos/']").first()).toBeVisible();
  await p.goto("/app/partners?tab=discover");
  await p.locator("main li", { hasText: "فندق نخلة العليا" }).getByRole("button", { name: "دعوة للشراكة" }).click();
  await p.getByRole("dialog").getByRole("button", { name: "إرسال الدعوة" }).click();
  await expect(p.getByRole("dialog")).toBeHidden();
  const owner = await signIn(browser, "owner@nakheel.demo");
  await owner.goto("/app/partners?tab=invites");
  await owner.locator("main li", { hasText: "فندق اختبار الواحة" }).getByRole("button", { name: "قبول" }).click();
  await expect(owner.locator("main li", { hasText: "فندق اختبار الواحة" })).toHaveCount(0);
  await owner.goto("/app/partners");
  await expect(owner.locator("main li", { hasText: "فندق اختبار الواحة" })).toBeVisible();
});

test("a dispute holds the commission until the platform decides", async ({ browser }) => {
  const owner = await signIn(browser, "owner@nakheel.demo"), admin = await signIn(browser, ADMIN);
  await admin.goto("/admin/disputes");
  await btn(admin, "إصدار قرار").first().click();
  const d = admin.getByRole("dialog");
  await d.locator("[name=outcome]").selectOption("correct");
  await d.locator("[name=amount]").fill("50");
  await d.locator("[name=resolution]").fill("تم تصحيح العمولة حسب عدد الليالي الفعلي");
  await d.getByRole("button", { name: "إصدار القرار" }).click();
  await expect(admin.getByText("لا نزاعات مفتوحة")).toBeVisible();
  await admin.goto("/admin/disputes?tab=closed");
  await expect(admin.locator("main")).toContainText("تم تصحيح العمولة");
  await owner.goto("/app/commissions");
  await expect(owner.locator("main")).toBeVisible();
});

test("the calendar sets a stay and refuses past days", async ({ browser }) => {
  const p = await signIn(browser, NAKHEEL);
  await p.goto("/app/referrals/new");
  const before = await p.locator("[name=check_out]").inputValue();
  await p.locator("#f-check_out").click();
  const cal = p.getByRole("dialog");
  await cal.locator("[data-next]").click();
  const day = cal.locator("[data-date$='-15']");
  const date = await day.getAttribute("data-date");
  await day.click();
  await expect(p.locator("[name=check_out]")).toHaveValue(date!);
  expect(date! > before).toBe(true);
  await p.locator("#f-check_in").click();
  await expect(p.getByRole("dialog").locator("[data-date]:disabled").first()).toBeVisible();
});

test("agreement terms are checked and applied", async ({ browser }) => {
  const admin = await signIn(browser, ADMIN);
  await admin.goto("/admin/commissions?tab=agreements");
  await admin.fill("[name=label]", "شروط خاطئة");
  await admin.fill("[name=commission_value]", "95");
  await admin.fill("[name=fee_value]", "20");
  await btn(admin, "حفظ الشروط").click();
  await expect(admin.locator("form [role=alert]").first()).toBeVisible();
  await expect(admin.locator("li", { hasText: "شروط خاطئة" })).toHaveCount(0);
});

test("customer and financial data stay with the right people", async ({ browser, request }) => {
  const desk = await signIn(browser, NAKHEEL);
  const r = await refer(desk, "ضيف سري");
  const stranger = await signIn(browser, "owner@yasmin.demo").catch(() => signIn(browser, "owner@marsa.demo"));
  await stranger.goto(r.url);
  await expect(stranger.getByText("لا يوجد سند بهذا العنوان")).toBeVisible();
  expect(await stranger.content()).not.toContain("ضيف سري");
  await stranger.goto("/admin");
  await expect(stranger).not.toHaveURL(/\/admin/);
  await desk.goto("/app/commissions");
  await expect(desk).not.toHaveURL(/commissions$/);
  const anon = await (await browser.newContext()).newPage();
  await anon.goto("/app/bookings");
  await expect(anon).toHaveURL(/\/login/);
  expect((await request.get("/api/export?type=bookings", { maxRedirects: 0 })).status()).not.toBe(200);
  expect((await request.get("/b/" + "A".repeat(43))).status()).toBe(404);
  expect((await request.post("/api/cron")).status()).toBe(401);
  await login(anon, "finance@nuzullink.demo");
  await anon.goto("/admin/settings");
  await expect(anon).toHaveURL(/denied=1/);
});

test("every page fits a phone, in both languages, without errors", async ({ browser }) => {
  test.setTimeout(120_000);
  const pages: Record<string, string[]> = {
    "": ["/", "/about", "/how-it-works", "/contact", "/register", "/login", "/demo", "/terms", "/privacy"],
    "owner@nakheel.demo": ["/app", "/app/referrals", "/app/referrals/new", "/app/inbox", "/app/offers", "/app/bookings", "/app/partners", "/app/commissions", "/app/reports", "/app/profile", "/app/staff", "/app/settings", "/app/notifications"],
    [ADMIN]: ["/admin", "/admin/verification", "/admin/hotels", "/admin/partnerships", "/admin/referrals", "/admin/bookings", "/admin/bookings?tab=refunds", "/admin/commissions", "/admin/commissions?tab=settle", "/admin/commissions?tab=records", "/admin/commissions?tab=agreements", "/admin/revenue", "/admin/disputes?tab=closed", "/admin/settings", "/admin/settings?tab=roles", "/admin/settings?tab=users", "/admin/settings?tab=messages", "/admin/audit", "/admin/notifications"],
  };
  const issues: string[] = [];
  for (const [who, urls] of Object.entries(pages)) {
    const ctx = await browser.newContext({ viewport: { width: 375, height: 760 }, isMobile: true });
    const p = await ctx.newPage();
    if (who) await login(p, who);
    p.on("pageerror", (e) => issues.push(`${p.url()} ${e.message}`));
    for (const lang of ["ar", "en"]) {
      await ctx.addCookies([{ name: "hl_lang", value: lang, url: "http://localhost:3210" }]);
      for (const u of urls) {
        const res = await p.goto(u);
        const s = await p.evaluate(() => ({ dir: document.documentElement.dir, over: document.documentElement.scrollWidth - document.documentElement.clientWidth, h1: document.querySelectorAll("h1").length, ar: /[\u0600-\u06FF]{3,}/.test(document.querySelector("main h1")?.textContent ?? "") }));
        if (res!.status() !== 200 || s.dir !== (lang === "ar" ? "rtl" : "ltr") || s.over > 0 || s.h1 !== 1 || (lang === "en" && s.ar)) issues.push(`${lang} ${u} ${res!.status()} ${JSON.stringify(s)}`);
      }
    }
  }
  expect(issues).toEqual([]);
});
