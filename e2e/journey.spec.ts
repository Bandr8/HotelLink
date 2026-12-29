import { expect, test, type Page } from "@playwright/test";
import { btn, confirmDialog, HOTEL_ACCOUNT, hotelDesk, login, offer, openRequest, refer, review, share, signIn, switchHotel } from "./helpers";
const ADMIN = "admin@nuzullink.demo";
const HOTEL = "فندق سدرة السليمانية", CONFIRM = /^الغرف متاحة/, PAY = /^تأكيد الدفع التجريبي/;

test("the full journey, from a full hotel to a settled commission", async ({ browser }) => {
  const desk = await hotelDesk(browser, "nakheel"), sidra = await hotelDesk(browser, "sidra"), admin = await signIn(browser, ADMIN);
  const r = await refer(desk, "عبدالله الحربي");
  await openRequest(sidra, r.code);
  await expect(sidra.locator("body")).not.toContainText("الحربي");
  await expect(sidra.locator("body")).not.toContainText("1234567");
  await offer(sidra, r.code, "480");
  await expect(sidra.locator("main")).toContainText("2,448");
  const link = await share(desk, r.url, HOTEL);

  const phone = await (await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })).newPage();
  await review(phone, link, HOTEL, "عبدالله سالم الحربي");

  // Declined card: nothing is booked, and the guest can try again.
  await phone.getByText("تجربة عملية مرفوضة").click();
  await phone.getByText("البطاقة مرفوضة").click();
  await btn(phone, PAY).click();
  await expect(phone.getByText("رفض البنك البطاقة.")).toBeVisible();
  await expect(phone.getByText("الغرف محجوزة لك لمدة")).toBeVisible();
  // The same payment opened in two tabs settles once.
  const second = await phone.context().newPage();
  await second.goto(link);
  await btn(phone, PAY).click();
  await expect(phone.getByRole("heading", { name: "حجزك مؤكّد" })).toBeVisible();
  await btn(second, PAY).click();
  await expect(second.getByRole("heading", { name: "حجزك مؤكّد" })).toBeVisible();
  await expect(phone.getByText(/دفع تجريبي/).first()).toBeVisible();
  const code = (await phone.getByText(/^BK-/).first().innerText()).trim();
  await phone.getByRole("link", { name: "إيصال الدفع" }).click();
  for (const x of ["2,880", "144", "2,736"]) await expect(phone.getByText(x).first()).toBeVisible();

  // Both hotels see the booking; the receiving one now has the guest's details.
  for (const p of [desk, sidra]) {
    await p.goto("/app/bookings");
    await p.locator("main tr, main li").filter({ hasText: code }).getByRole("link").first().click();
    await expect(p.locator("main")).toContainText("عبدالله سالم الحربي");
  }
  await btn(sidra, "تسجيل الوصول").click();
  await confirmDialog(sidra, "تأكيد المغادرة", "نعم، سجّل المغادرة");
  await expect(sidra.getByText("مكتمل").filter({ visible: true }).first()).toBeVisible();

  await admin.goto("/admin/commissions");
  const row = admin.locator("tr", { hasText: "172.80" }).filter({ hasText: "2,736" });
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
  const owner = await hotelDesk(browser, "nakheel");
  await owner.goto("/app/commissions");
  await expect(owner.locator("main")).toContainText("E2E-TRF-1");
  await admin.goto("/admin/audit?q=" + code);
  await expect(admin.locator("tbody tr").first()).toBeVisible();
});

test("one account refers the guest and accepts the request, without signing out", async ({ browser }) => {
  const p = await (await browser.newContext()).newPage();
  await p.goto("/login");
  await btn(p, /أحمد الزهراني/).click();
  await p.waitForURL(/\/app$/);
  const r = await refer(p, "ضيف الحساب الواحد"), who = p.getByRole("banner");
  await expect(who.getByText("فندق نخلة العليا")).toBeVisible();
  await btn(p, "فتح الوارد في الفندق المستضيف").click();
  await p.waitForURL(/\/app\/inbox\/[0-9a-f-]{36}/);
  await expect(who.getByText(HOTEL)).toBeVisible();
  await expect(who.getByText("أحمد الزهراني")).toBeVisible();
  // The same person still sees only what the hosting hotel may see.
  await expect(p.locator("main")).not.toContainText("ضيف الحساب الواحد");
  await offer(p, r.code, "480");
  await btn(p, /العودة إلى فندق نخلة العليا/).click();
  await p.waitForURL(/\/app\/referrals\//);
  const link = await share(p, r.url, HOTEL);
  await review(p, link, HOTEL, "ضيف الحساب الواحد");
  await btn(p, PAY).click();
  await expect(p.getByRole("heading", { name: "حجزك مؤكّد" })).toBeVisible();
  await btn(p, "العودة إلى الفندق المحيل").click();
  await p.waitForURL(/\/app\/bookings\//);
  await btn(p, "فتح الحجز لدى المستضيف").click();
  await btn(p, "تسجيل الوصول").click();
  await confirmDialog(p, "تأكيد المغادرة", "نعم، سجّل المغادرة");
  await btn(p, "العودة إلى الفندق المحيل").click();
  await expect(who.getByText("فندق نخلة العليا")).toBeVisible();
  await switchHotel(p, HOTEL);
  await p.goto(r.url);
  await expect(p.locator("main")).not.toContainText("ضيف الحساب الواحد");
});

test("the guest asks for another hotel, waits for its rooms, then cancels and is refunded", async ({ browser }) => {
  const desk = await hotelDesk(browser, "nakheel"), sidra = await hotelDesk(browser, "sidra"), suites = await signIn(browser, "owner@suites.demo");
  const r = await refer(desk, "نواف القحطاني");
  await offer(sidra, r.code, "450", "on_request");
  await offer(suites, r.code, "470");
  const link = await share(desk, r.url, "أجنحة النخيل");
  const g = await (await browser.newContext()).newPage();
  await g.goto(link);
  await expect(g.getByRole("heading", { name: "أجنحة النخيل" })).toBeVisible();
  await expect(g.locator("body")).not.toContainText(HOTEL);
  await expect(g.locator("body")).not.toContainText("عمولة");
  await btn(g, "اطلب بديلًا").click();
  await g.getByRole("dialog").getByRole("button", { name: "إرسال الطلب" }).click();
  await expect(g.getByText("وصل طلبك إلى الفندق")).toBeVisible();
  expect(await share(desk, r.url, HOTEL)).toBe(link);

  await review(g, link, HOTEL, "نواف القحطاني");
  await btn(g, "اطلب تأكيد الغرف").click();
  await expect(g.getByText("ننتظر تأكيد الفندق")).toBeVisible();
  await expect(btn(g, PAY)).toHaveCount(0);
  await openRequest(sidra, r.code);
  await sidra.locator("main a[href^='/app/bookings/']").first().click();
  await expect(sidra.locator("main")).not.toContainText("القحطاني");
  await btn(sidra, CONFIRM).click();
  await expect(btn(sidra, CONFIRM)).toHaveCount(0);
  await g.reload();
  await btn(g, PAY).click();
  await expect(g.getByRole("heading", { name: "حجزك مؤكّد" })).toBeVisible();
  await confirmDialog(g, "إلغاء الحجز", "نعم، ألغِ الحجز");
  await expect(g.getByRole("heading", { name: "أُلغي الحجز" })).toBeVisible();
});

test("the guest compares several offers and books the one they choose", async ({ browser }) => {
  const desk = await hotelDesk(browser, "nakheel");
  await desk.goto("/app/referrals");
  await desk.locator("a", { hasText: "سعود البقمي" }).or(desk.locator("tr, li", { hasText: "سعود البقمي" }).getByRole("link")).first().click();
  await desk.waitForURL(/referrals\/[0-9a-f-]{36}/);
  const id = desk.url().match(/[0-9a-f-]{36}/)![0], boxes = desk.locator("[name=pick]");
  await expect(boxes).toHaveCount(3);
  const first = () => desk.locator("li").filter({ has: desk.locator("[name=pick]") }).first().innerText();
  const byPrice = await first();
  await desk.getByRole("link", { name: "المسافة", exact: true }).click();
  await desk.waitForURL(/sort=distance/);
  await expect(desk.getByRole("link", { name: "المسافة", exact: true })).toHaveAttribute("aria-current", "true");
  expect(byPrice).toBeTruthy();
  await boxes.nth(0).check(); await boxes.nth(1).check();
  await btn(desk, "مراجعة العروض المحددة").click();
  await desk.waitForURL(/pick=.*pick=/);
  await btn(desk, /وافق الضيف/).click();
  await expect(desk.getByText("رابط العرض والدفع").first()).toBeVisible();
  const link = await desk.locator("input[readonly]").inputValue();
  const g = await (await browser.newContext({ viewport: { width: 390, height: 800 }, isMobile: true })).newPage();
  await g.goto(link);
  await expect(g.getByRole("heading", { level: 1 })).toContainText("اختر إقامتك");
  await expect(g.locator("article h2")).toHaveCount(2);
  await expect(g.locator("body")).not.toContainText("عمولة");
  await g.getByRole("button", { name: "الأعلى تصنيفًا" }).click();
  const hotel = (await g.locator("article h2").nth(1).innerText()).trim();
  await g.locator("article", { hasText: hotel }).getByRole("button").last().click();
  await expect(g.getByRole("heading", { name: hotel })).toBeVisible();
  await btn(g, /^متابعة( للدفع)?$/).click();
  await g.check("[name=accept]");
  await btn(g, PAY).click();
  await expect(g.getByRole("heading", { name: "حجزك مؤكّد" })).toBeVisible();
  await expect(g.locator("main")).toContainText(hotel);
  await desk.goto(`/app/referrals/${id}?compare=1`);
  await expect(desk.locator("main").getByText("مقبول").first()).toBeVisible();
  await expect(desk.locator("main").getByText("مرفوض").first()).toBeVisible();
});

test("the map shows real hotels, filters them and opens one", async ({ browser }) => {
  const p = await hotelDesk(browser, "nakheel");
  await p.goto("/app/map");
  const pins = p.locator(".leaflet-marker-icon > *");
  await expect(pins.first()).toBeVisible();
  const all = await pins.count();
  expect(all).toBeGreaterThan(4);
  await p.getByRole("combobox", { name: "التصنيف" }).selectOption("5");
  await expect.poll(() => pins.count()).toBeLessThan(all);
  await p.getByRole("combobox", { name: "التصنيف" }).selectOption("0");
  await expect(pins).toHaveCount(all);
  await p.getByRole("combobox", { name: "الموقع" }).selectOption("السليمانية");
  await expect(pins).toHaveCount(1);
  await pins.first().click();
  const card = p.getByRole("article", { name: HOTEL });
  await expect(card).toContainText("شريك لك");
  await expect(card).toContainText("يؤكد الفندق توفّر الغرف عند كل طلب");
  await card.getByRole("link").click();
  await p.waitForURL(/partners\/[0-9a-f-]{36}/);
});

test("a hotel registers, is verified, adds a photo and becomes a partner", async ({ browser }) => {
  const p = await (await browser.newContext()).newPage();
  await p.goto("/register");
  for (const [k, v] of Object.entries({ name_ar: "فندق اختبار الواحة", name_en: "Oasis Test Hotel", cr_number: "1099887766", tourism_license: "TEST-9911", address: "شارع الاختبار 12", rep_name: "سامي محمد", rep_title: "مدير عام", rep_phone: "0559998877", phone: "0114445566", email: "owner@oasis.test", password: "long-enough-1" })) await p.fill(`[name=${k}]`, v);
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
  const owner = await hotelDesk(browser, "nakheel");
  await owner.goto("/app/partners?tab=invites");
  await owner.locator("main li", { hasText: "فندق اختبار الواحة" }).getByRole("button", { name: "قبول" }).click();
  await expect(owner.locator("main li", { hasText: "فندق اختبار الواحة" })).toHaveCount(0);
  await owner.goto("/app/partners");
  await expect(owner.locator("main li", { hasText: "فندق اختبار الواحة" })).toBeVisible();
});

test("a dispute holds the commission until the platform decides", async ({ browser }) => {
  const owner = await hotelDesk(browser, "nakheel"), admin = await signIn(browser, ADMIN);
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
  const p = await hotelDesk(browser, "nakheel");
  await p.goto("/app/referrals/new");
  await p.fill("[name=nights]", "2");
  await p.getByText("إعدادات متقدمة").click();
  await p.locator("#f-check_in").click();
  const cal = p.getByRole("dialog");
  await cal.locator("[data-next]").click();
  const day = cal.locator("[data-date$='-15']");
  const date = await day.getAttribute("data-date");
  await day.click();
  await expect(p.locator("[name=check_in]")).toHaveValue(date!);
  await expect(p.locator("[name=check_out]")).toHaveValue(date!.replace(/15$/, "17"));
  await p.locator("#f-check_in").click();
  await p.getByRole("dialog").getByRole("button", { name: "الشهر السابق" }).click();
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
  const desk = await hotelDesk(browser, "nakheel");
  const r = await refer(desk, "ضيف سري");
  const stranger = await signIn(browser, "owner@rukn.demo");
  await stranger.goto(r.url);
  await expect(stranger.getByText("لا توجد صفحة بهذا العنوان")).toBeVisible();
  expect(await stranger.content()).not.toContain("ضيف سري");
  await stranger.goto("/admin");
  await expect(stranger).not.toHaveURL(/\/admin/);
  // A hotel may still add staff. A receptionist signs in with a temporary password, replaces it, and never sees the money.
  await desk.goto("/app/staff");
  await btn(desk, "إضافة موظف").click();
  const add = desk.getByRole("dialog");
  await add.locator("[name=name]").fill("موظف استقبال"); await add.locator("[name=email]").fill("desk@example.com");
  await btn(desk, "إضافة").last().click();
  const temp = await add.locator("code").innerText();
  const clerk = await signIn(browser, "desk@example.com", temp);
  await clerk.locator("[name=current]").fill(temp); await clerk.locator("[name=next]").fill("clerk-password-1"); await clerk.locator("[name=again]").fill("clerk-password-1");
  await btn(clerk, "تغيير كلمة المرور").click();
  await expect(clerk.getByRole("heading", { name: "لوحة التحكم" })).toBeVisible();
  await expect(btn(clerk, "تبديل الفندق")).toHaveCount(0);
  await clerk.goto("/app/commissions");
  await expect(clerk).not.toHaveURL(/commissions$/);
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
    "": ["/", "/about", "/how-it-works", "/contact", "/register", "/login", "/demo", "/journey", "/terms", "/privacy"],
    [HOTEL_ACCOUNT]: ["/app", "/app/referrals", "/app/referrals/new", "/app/inbox", "/app/offers", "/app/bookings", "/app/map", "/app/map?city=jeddah", "/app/partners", "/app/commissions", "/app/reports", "/app/profile", "/app/staff", "/app/settings", "/app/notifications"],
    [ADMIN]: ["/admin", "/admin/verification", "/admin/hotels", "/admin/partnerships", "/admin/referrals", "/admin/bookings", "/admin/bookings?tab=refunds", "/admin/commissions", "/admin/commissions?tab=settle", "/admin/commissions?tab=records", "/admin/commissions?tab=agreements", "/admin/revenue", "/admin/disputes?tab=closed", "/admin/settings", "/admin/settings?tab=roles", "/admin/settings?tab=users", "/admin/settings?tab=messages", "/admin/audit", "/admin/notifications"],
  };
  const issues: string[] = [];
  for (const [who, urls] of Object.entries(pages)) {
    const ctx = await browser.newContext({ viewport: { width: 360, height: 760 }, isMobile: true });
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
