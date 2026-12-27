/** Produces the logo files, the share images and the brand guide PDF. Run: npx tsx scripts/brand.ts (needs Playwright's Chromium). */
import { chromium } from "@playwright/test";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { rosette } from "../src/core/guilloche";
import { MARK, WINDOWS, WORD } from "../src/components/marks";

const root = path.resolve(import.meta.dirname, ".."), out = path.join(root, "brand");
const C = { ink: "#1d329f", deep: "#14246f", refer: "#f6c0c4", referSoft: "#fff2f3", host: "#c4dcf4", office: "#f9dd80", white: "#ffffff", ground: "#f3f4fb", line: "#b1bedf", tint: "#eef5fe", text: "#101931", muted: "#475581", serial: "#ae381c", good: "#11634a", bad: "#922236", wait: "#714211" };
mkdirSync(path.join(out, "logo"), { recursive: true });

// ---------- Logo files ----------
type Ink = typeof MARK;
const windows = (fill: string) => WINDOWS.map(([x, y]) => `<rect x="${x}" y="${y}" width="59" height="33" rx="16.5" fill="${fill}"/>`).join("");
const glyph = (k: Ink = MARK) => `<path d="M165.5 110Q216 117 265 147" fill="none" stroke="${k.link}" stroke-width="17"/><rect x="71.5" y="128.5" width="118" height="237" rx="36" fill="${k.from}"/><rect x="229.5" y="188" width="118.5" height="177.5" rx="36" fill="${k.to}"/>${windows(k.ink)}<rect x="71.5" y="346.5" width="276.5" height="19" rx="9.5" fill="${k.ground}"/><circle cx="165.5" cy="110" r="35" fill="${k.link}"/><circle cx="265" cy="147" r="35" fill="${k.link}"/>`;
/** One ink only: thin gaps keep the link, the hotels and the ground apart when colour cannot. */
const one = (color: string) => { const cut = 'fill="#000"', on = 'fill="#fff"', id = `m${color.slice(1)}`; return `<mask id="${id}" maskUnits="userSpaceOnUse" x="60" y="70" width="300" height="300"><rect x="71.5" y="128.5" width="118" height="237" rx="36" ${on}/><rect x="229.5" y="188" width="118.5" height="177.5" rx="36" ${on}/>${windows("#000")}<path d="M60 339H360V370H60Z" ${cut}/><rect x="71.5" y="346.5" width="276.5" height="19" rx="9.5" ${on}/><path d="M165.5 110Q216 117 265 147" fill="none" stroke="#fff" stroke-width="17"/><circle cx="165.5" cy="110" r="43" ${cut}/><circle cx="265" cy="147" r="43" ${cut}/><path d="M190 114Q216 119 242 134" fill="none" stroke="#fff" stroke-width="17"/><circle cx="165.5" cy="110" r="35" ${on}/><circle cx="265" cy="147" r="35" ${on}/></mask><rect x="60" y="70" width="300" height="300" fill="${color}" mask="url(#${id})"/>`; };
const svg = (w: number, h: number, body: string, x = 0, y = 0) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x} ${y} ${w} ${h}">${body}</svg>`;
const tile = `<rect width="415" height="415" rx="64" fill="${MARK.ink}"/>${glyph()}`;
/** The mark, a gap of a quarter of its height, then the name on the same middle line. */
const lockup = (mark: string, w: string) => `${mark}<path d="${WORD}" transform="translate(511 81) scale(3.4)" fill="${w}"/>`;
const full = (body: string) => svg(2330, 415, body), bare = (body: string) => svg(292, 294, body, 64, 73);
const icon = svg(415, 415, tile);
const files: Record<string, [number, number, string]> = {
  "nuzullink": [2330, 415, full(lockup(tile, C.ink))],
  "nuzullink-on-blue": [2330, 415, full(lockup(glyph(), C.white))],
  "nuzullink-white": [2330, 415, full(lockup(one(C.white), C.white))],
  "nuzullink-black": [2330, 415, full(lockup(one("#000000"), "#000000"))],
  "mark": [415, 415, icon],
  "mark-on-blue": [292, 294, bare(glyph())],
  "mark-white": [292, 294, bare(one(C.white))],
  "mark-black": [292, 294, bare(one("#000000"))],
};
for (const [n, [, , s]] of Object.entries(files)) writeFileSync(path.join(out, "logo", `${n}.svg`), s + "\n");
writeFileSync(path.join(root, "src/app/icon.svg"), icon + "\n");

// ---------- Shared drawing ----------
const woff = (f: string) => `data:font/woff2;base64,${readFileSync(path.join(root, "node_modules", f)).toString("base64")}`;
const RANGES = [["arabic", "U+0600-06FF,U+200C-200F,U+FB50-FDFF,U+FE70-FEFC"], ["latin", "U+0000-00FF,U+2000-206F,U+2212"]];
const FONTS = RANGES.map(([k, r]) => `@font-face{font-family:Almarai;src:url(${woff(`@fontsource/almarai/files/almarai-${k}-800-normal.woff2`)}) format("woff2");font-weight:800;unicode-range:${r}}@font-face{font-family:Cairo;src:url(${woff(`@fontsource-variable/cairo/files/cairo-${k}-wght-normal.woff2`)}) format("woff2");font-weight:200 1000;unicode-range:${r}}`).join("");
const ros = (seed: string, color: string, width = 0.7, detail: "seal" | "full" = "full", box = "-104 -104 208 208") => `<svg viewBox="${box}" fill="none" stroke="${color}" stroke-width="${width}">${rosette(seed, detail).map((r) => Array.from({ length: r.copies }, (_, i) => `<path d="${r.d}" transform="rotate(${(r.step * i).toFixed(2)})"/>`).join("")).join("")}</svg>`;
const data = (f: string, type: string) => `data:${type};base64,${readFileSync(path.join(root, f)).toString("base64")}`;
const logo = files["nuzullink"][2], onBlue = files["nuzullink-on-blue"][2];
/** The ring printed behind titles, as on every page of the platform. */
const ring = (color: string, width = 0.5, box = "-100 -100 200 200") => `<svg viewBox="${box}" fill="none" stroke="${color}" stroke-width="${width}">${Array.from({ length: 56 }, (_, i) => { const a = (i / 56) * Math.PI * 2; return `<circle cx="${(41 * Math.cos(a)).toFixed(2)}" cy="${(41 * Math.sin(a)).toFixed(2)}" r="58.5"/>`; }).join("")}</svg>`;

const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const cmyk = (h: string) => { const [r, g, b] = rgb(h).map((v) => v / 255), k = 1 - Math.max(r, g, b); return [(1 - r - k) / (1 - k), (1 - g - k) / (1 - k), (1 - b - k) / (1 - k), k].map((v) => Math.round(v * 100)); };
const lum = (h: string) => rgb(h).map((v) => v / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
const ratio = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return ((x + 0.05) / (y + 0.05)).toFixed(1); };

// ---------- Guide ----------
type Page = { title: string; text: string; paper: string; body: string };
const L = (s: string) => `<bdi dir="ltr">${s}</bdi>`;
const swatch = (hex: string, name: string, use: string, dark = false) => `<div class="sw" style="background:${hex};color:${dark ? "#fff" : C.ink}"><b>${name}</b><p>${use}</p><dl><dt>HEX</dt><dd>${hex.toUpperCase()}</dd><dt>RGB</dt><dd>${rgb(hex).join(" / ")}</dd><dt>CMYK</dt><dd>${cmyk(hex).join(" / ")}</dd></dl></div>`;
const copyCard = (paper: string, name: string, rows: [string, string | null][]) => `<div class="copy" style="background:${paper}"><header><b>${name}</b><i class="serial">472916</i></header>${rows.map(([k, v]) => `<div><small>${k}</small>${v === null ? `<span class="hatch"></span>` : `<span>${v}</span>`}</div>`).join("")}</div>`;
const bad = (label: string, body: string, bg = C.white) => `<figure><div class="wrong" style="background:${bg}">${body}<svg class="x" viewBox="0 0 20 20" stroke="${C.bad}" stroke-width="3" fill="none"><path d="M3 3l14 14M17 3L3 17"/></svg></div><figcaption>${label}</figcaption></figure>`;

const pages: Page[] = [
  { title: "الفكرة", paper: C.host, text: "فندق ممتلئ وفندق لديه غرف، ووصلة بينهما. تكتب الطلب مرة واحدة، فيراه كل طرف على ورقته: الوردي لمن يُحيل، والأزرق الفاتح لمن يستضيف، والأصفر للمنصة، والأبيض للضيف. من هذه الفكرة يأتي كل ما في هذا الدليل.",
    body: `<div class="fan">${copyCard(C.refer, "ورقة الفندق المحيل", [["الضيف", "عبدالله الحربي"], ["العروض", "كل العروض، للمقارنة"], ["الإجمالي", "2,880 ر.س"], ["عمولة الإحالة", "172.80 ر.س"]])}${copyCard(C.host, "ورقة الفندق المستضيف", [["الضيف", null], ["العروض", "عرضه هو فقط"], ["الإجمالي", "2,880 ر.س"], ["صافي الفندق", "2,592 ر.س"]])}${copyCard(C.white, "ورقة الضيف", [["الضيف", "عبدالله الحربي"], ["العروض", "ما رشّحه له الفندق"], ["الإجمالي", "2,880 ر.س"], ["عمولة الإحالة", null]])}</div><p class="rule-note">المثال: 3 غرف لليلتين بسعر 480 ريالًا، وعمولة الإحالة 6٪ ورسوم المنصة 4٪. وما لا يخص الطرف محجوب بخطوط مائلة.</p>` },
  { title: "الشعار", paper: C.refer, text: "مبنيان على أرض واحدة، تصل بينهما وصلة صفراء. الأبيض هو الفندق المحيل، والأزرق الفاتح هو الفندق المستضيف، والوصلة هي الضيف الذي ينتقل بينهما. الرمز داخل مربع أزرق بزوايا مستديرة، وبجانبه الاسم بحروف مرسومة لا تحتاج إلى خط.",
    body: `<div class="build">${svg(475, 475, `<g class="grid">${Array.from({ length: 24 }, (_, i) => `<path d="M${i * 20 - 22.5} -30V445M-30 ${i * 20 - 22.5}H445"/>`).join("")}</g>${tile}<g class="guide"><circle cx="165.5" cy="110" r="35"/><circle cx="265" cy="147" r="35"/><path d="M-30 365.5H445M71.5 -30V445M348 -30V445"/></g>`, -30, -30)}</div><div class="lock">${logo}</div>` },
  { title: "نسخ الشعار", paper: C.office, text: "النسخة الأساسية توضع على الأبيض أو على أي ورقة من أوراق الهوية. على الأزرق يوضع الرمز دون مربعه، والاسم بالأبيض. ونسختا اللون الواحد للختم والطباعة والحفر فقط.",
    body: `<div class="grid4">${([[C.white, "nuzullink"], [C.ink, "nuzullink-on-blue"], [C.refer, "nuzullink"], [C.office, "nuzullink"], [C.deep, "nuzullink-white"], [C.white, "nuzullink-black"]] as const).map(([bg, f]) => `<figure><div style="background:${bg}">${files[f][2]}</div><figcaption>${L(f + ".svg")}</figcaption></figure>`).join("")}</div>` },
  { title: "المساحة والحجم", paper: C.host, text: "اترك حول الشعار فراغًا يساوي ربع ارتفاعه على الأقل، ولا يدخل فيه نص ولا حافة. وأصغر من الأحجام المبينة تنسد النوافذ وتختفي الوصلة.",
    body: `<div class="clear"><div>${logo}</div></div><div class="sizes"><figure><div><span style="width:28mm">${logo}</span></div><figcaption>أصغر عرض للشعار كاملًا: 28 مم في الطباعة، 120 بكسل على الشاشة</figcaption></figure><figure><div><span style="width:7mm">${icon}</span></div><figcaption>أصغر عرض للرمز وحده: 7 مم في الطباعة، 20 بكسل على الشاشة</figcaption></figure><figure><div><span style="width:18mm">${icon}</span></div><figcaption>أيقونة الموقع والتطبيق</figcaption></figure></div>` },
  { title: "لا تفعل", paper: C.refer, text: "قوة الشعار في أنه لا يتغير. إن لم يناسب المكان أيٌّ من الملفات الجاهزة، فغيّر الخلفية لا الشعار.",
    body: `<div class="grid6">${bad("لا تمطّه", `<span style="transform:scale(1.25,.62)">${logo}</span>`)}${bad("لا تمِله", `<span style="transform:rotate(-12deg)">${logo}</span>`)}${bad("لا تغيّر ألوانه", full(lockup(`<rect width="415" height="415" rx="64" fill="#1f7a4d"/>${glyph({ ...MARK, ink: "#1f7a4d", link: "#f08a24", to: "#d8c8f0" })}`, "#444444")))}${bad("لا تضف ظلًا", `<span style="filter:drop-shadow(1.5mm 1.5mm 1mm #0008)">${logo}</span>`)}${bad("لا تضعه على صورة مزدحمة", logo, `url('${data("public/demo/nakheel-1.svg", "image/svg+xml")}') center/cover`)}${bad("لا تكتب الاسم بخط آخر", `<span style="display:flex;gap:3mm;align-items:center"><i style="width:11mm">${icon}</i><em style="font:700 8mm Arial;color:${C.ink}">NuzulLink</em></span>`)}</div>` },
  { title: "ورقة لكل طرف", paper: C.office, text: "اللون هنا معلومة وليس زينة: تعرف من لون الصفحة أيّ طرف تخصّه. لا تستخدم ورقة طرف لطرف آخر، ولا تستخدمها للنجاح أو الخطأ. قيم CMYK محسوبة تقريبًا، فاطلب تجربة لون من المطبعة.",
    body: `<div class="grid4 tall">${swatch(C.refer, "وردي", "الفندق المحيل")}${swatch(C.host, "أزرق فاتح", "الفندق المستضيف")}${swatch(C.office, "أصفر", "المنصة وإدارتها")}${swatch(C.white, "أبيض", "الضيف")}</div>` },
  { title: "الحبر والحالات", paper: C.host, text: "حبر أزرق واحد لكل ما تطبعه المنصة: العناوين والأزرار والخطوط والترويسة. والبني المحمر لأرقام الحجوزات والعدادات. وثلاثة ألوان للحالات، ومعها كلمة دائمًا، فلا يعتمد المعنى على اللون وحده.",
    body: `<div class="inks">${swatch(C.ink, "الأزرق", "العناوين والأزرار والخطوط", true)}${swatch(C.deep, "الأزرق الأغمق", "عند المرور على الأزرار", true)}${swatch(C.text, "حبر الكتابة", "النصوص والأرقام", true)}${swatch(C.serial, "البني المحمر", "رقم الحجز والعدادات", true)}</div><table class="con"><tr><th>الحبر</th><th>على الأبيض</th><th>على الوردي</th><th>على الأزرق</th><th>على الأصفر</th></tr>${([["الأزرق", C.ink], ["حبر الكتابة", C.text], ["أخضر: تم", C.good], ["عنابي: انتهى بمشكلة", C.bad], ["بني: ينتظر", C.wait], ["البني المحمر", C.serial]] as const).map(([n, h]) => `<tr><td><i style="background:${h}"></i>${n} ${L(h.toUpperCase())}</td>${[C.white, C.refer, C.host, C.office].map((p) => { const r = ratio(h, p); return `<td style="background:${p};color:${h}"><b>${r}</b>${+r < 4.5 ? "، للكبير فقط" : ""}</td>`; }).join("")}</tr>`).join("")}</table><p class="rule-note">الأرقام نسبة التباين. الحد الموصى به للنص العادي في WCAG 2.2 هو 4.5.</p>` },
  { title: "الخط", paper: C.refer, text: "خطان مفتوحا المصدر يجمعان العربية واللاتينية. المراعي لعناوين الصفحات والأقسام، والقاهرة لكل ما عداها ومنه الأرقام. كلاهما برخصة SIL Open Font License، ومدمجان في المنصة، فيظهران بالشكل نفسه على كل جهاز.",
    body: `<div class="type"><div><small>المراعي ${L("Almarai")} عريض، للعناوين</small><p class="d1">فندقك ممتلئ؟<br>لا تخسر الضيف.</p></div><div><small>القاهرة ${L("Cairo")}، للنصوص والنماذج والمبالغ</small><p class="t1">أحِله إلى فندق شريك لديه غرف، وأرسل له رابطًا يراجع منه العرض ويدفع، واكسب عمولة موثقة عند اكتمال إقامته.</p><p class="d2">2,880 ر.س <bdi dir="ltr">Keep the guest</bdi></p></div><table class="scale"><tr><td>عنوان الصفحة</td><td>المراعي 800</td><td>${L("36 / 47")}</td></tr><tr><td>عنوان القسم</td><td>المراعي 800</td><td>${L("22 / 29")}</td></tr><tr><td>النص</td><td>القاهرة 400</td><td>${L("16 / 28")}</td></tr><tr><td>المبلغ والزر</td><td>القاهرة 700</td><td>${L("16 – 26")}</td></tr></table></div>` },
  { title: "لغة الشكل", paper: C.office, text: "كل عنصر يشبه الورق المطبوع. الزوايا قائمة، والحد أزرق رفيع، ولا ظلال ولا تدرجات. والزوايا المستديرة للشعار وحده. الخانات متلاصقة يجمعها خط واحد، والحالة كلمة على خلفية هادئة، والمراحل نقاط على خط.",
    body: `<div class="parts"><div class="cells"><div><small>الضيف</small><b>عبدالله الحربي</b></div><div><small>عدد الغرف</small><b>3 غرف</b></div><div><small>الوصول</small><b>31 ديسمبر 2026</b></div><div><small>المغادرة</small><b>2 يناير 2027</b></div></div><div class="pair"><div style="background:${C.refer}"><small>الفندق المحيل</small><b>فندق نخلة العليا</b></div><div style="background:${C.host}"><small>الفندق المستضيف</small><b>فندق سدرة السليمانية</b></div></div><div class="row"><span class="tag" style="background:#e1f3e9;color:${C.good}">حجز مؤكد</span><span class="tag" style="background:#fff3cb;color:${C.wait}">بانتظار الدفع</span><span class="tag" style="background:#fbe6e8;color:${C.bad}">فشل الدفع</span><span class="tag" style="background:${C.refer};color:${C.ink}">بانتظار العروض</span></div><div class="row"><span class="btn">متابعة للدفع</span><span class="btn alt">اطلب بديلًا</span><span class="serial" style="font-size:7mm">BK-U4YR4V</span></div><div class="stages">${["إرسال الطلب", "اختيار الفندق", "الدفع", "الوصول", "اكتمال الإقامة"].map((x, i) => `<div class="${i < 3 ? "on" : ""}"><i></i>${x}</div>`).join("")}</div></div>` },
  { title: "النقوش والرسوم", paper: C.host, text: "حلقة الدوائر خلف عناوين الصفحات، ولكل فندق ختم من خطوط تُرسم من رقمه حول أول حرف من اسمه. ورسوم الفنادق بالحبر الأزرق وبتظليل خطي، والأصفر للشمس والغرف المضاءة. الختم للتعرف السريع، وليس وسيلة حماية من التزوير.",
    body: `<div class="roses"><div style="background:${C.white}">${ring(C.ink)}</div>${[["nakheel", C.refer], ["sidra", C.host], ["rimal", C.office]].map(([s, p]) => `<div style="background:${p}">${ros(s, C.ink)}</div>`).join("")}</div><div class="draw">${["wadi-1", "murabba-1", "marsa-1"].map((f) => `<img src="${data(`public/demo/${f}.svg`, "image/svg+xml")}">`).join("")}</div>` },
  { title: "التطبيقات", paper: C.refer, text: "الهوية كما تعمل داخل المنصة: الموقع العام، ومقارنة العروض عند الفندق المحيل على ورقته الوردية، وتقديم العرض عند الفندق المستضيف على ورقته الزرقاء. البيانات الظاهرة تجريبية.",
    body: `<div class="apps"><img src="${data("brand/applications/home.jpg", "image/jpeg")}"><img src="${data("brand/applications/compare.jpg", "image/jpeg")}"><img src="${data("brand/applications/offer.jpg", "image/jpeg")}"></div>` },
  { title: "على جوال الضيف", paper: C.host, text: "الضيف لا يعرف المنصة، ويصله الرابط من فندقه. لذلك يرى ترشيحًا واحدًا على ورقة بيضاء، وسعرًا نهائيًا، ورقم حجز في مكان واحد لا يتغير. والإيصال يُطبع كما هو.",
    body: `<div class="phones"><img src="${data("brand/applications/guest.jpg", "image/jpeg")}"><img src="${data("brand/applications/booking.jpg", "image/jpeg")}"></div>` },
  { title: "نبرة الكتابة", paper: C.office, text: "نكتب كما يتكلم موظف استقبال متمرّس: جملة قصيرة، وخطوة واضحة، ورقم صحيح. الزر يقول ما سيحدث، ورسالة الخطأ تقول ما العمل.",
    body: `<table class="voice"><tr><th>نكتب</th><th>لا نكتب</th></tr>${[["فندقك ممتلئ؟ لا تخسر الضيف.", "ارتقِ بأعمالك الفندقية إلى آفاق جديدة"], ["طلب عروض من 4 فنادق", "تأكيد"], ["رفض البنك البطاقة. لم يُخصم أي مبلغ، ويمكنك المحاولة بطريقة أخرى.", "حدث خطأ غير متوقع"], ["لا إحالات مفتوحة", "لا توجد بيانات للعرض"], ["تُحتسب العمولة بعد اكتمال الإقامة", "الحالة: PENDING"]].map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join("")}</table><p class="rule-note">الأرقام بالشكل 0123456789 في اللغتين، والعملة «ر.س» بعد الرقم بالعربية و${L("SAR")} قبله بالإنجليزية.</p>` },
];

const css = `${FONTS}
@page{size:297mm 210mm;margin:0}*{box-sizing:border-box;margin:0;padding:0}
body{font:400 4.5mm/1.6 Cairo;color:${C.text};-webkit-print-color-adjust:exact;print-color-adjust:exact;font-variant-numeric:tabular-nums}
svg,img{display:block;width:100%}h1,h2,h3{font-family:Almarai;font-weight:800}small{display:block;font-size:3.7mm;font-weight:500;color:${C.ink};line-height:1.5}i,em{font-style:normal}
.page{position:relative;width:297mm;height:210mm;overflow:hidden;break-after:page;display:grid;grid-template-columns:1fr 88mm;direction:ltr}.page>*{direction:rtl}.page:last-child{break-after:auto}
.stub{position:relative;overflow:hidden;padding:15mm 13mm 13mm 10mm;grid-column:2;grid-row:1}.stub h1{font-size:12.5mm;line-height:1.25;color:${C.ink};margin:13mm 0 6mm}.stub p{font-size:4.9mm;line-height:1.75;color:${C.deep};position:relative}
.stub .rose{position:absolute;width:88mm;left:0;bottom:0;opacity:.45}.serial{font:700 5.2mm Cairo;letter-spacing:.05em;color:${C.serial};direction:ltr;unicode-bidi:isolate}
main{grid-column:1;grid-row:1;padding:15mm 14mm;display:flex;flex-direction:column;justify-content:center;gap:9mm}
.rule-note{border-top:.3mm solid ${C.ink};padding-top:3mm;color:${C.muted}}
.fan{position:relative;height:122mm}.copy{position:absolute;width:73mm;border:.3mm solid ${C.ink}}.copy:nth-child(1){right:0;top:0}.copy:nth-child(2){right:54mm;top:14mm}.copy:nth-child(3){right:108mm;top:28mm}
.copy header{display:flex;justify-content:space-between;align-items:center;padding:3mm 4mm;border-bottom:.3mm solid ${C.ink};color:${C.ink};font-size:4.3mm}.copy header i{font-size:3.7mm}.copy>div{padding:2.6mm 4mm;border-bottom:.2mm solid ${C.ink};font-weight:600;min-height:17.5mm}.copy>div:last-child{border:0}
.hatch{display:block;width:26mm;height:6mm;margin-top:1mm;background:repeating-linear-gradient(-45deg,${C.ink} 0 .4mm,transparent .4mm 1.6mm);border:.3mm solid ${C.ink}}
.build{width:92mm;align-self:center}.build .grid path{stroke:${C.line};stroke-width:1;fill:none}.build .guide *{fill:none;stroke:${C.serial};stroke-width:1.6}.lock{width:112mm;align-self:center;border-top:.3mm solid ${C.ink};padding-top:9mm}
.grid4,.grid6{display:grid;grid-template-columns:1fr 1fr;border:.3mm solid ${C.ink}}.grid4 figure>div{height:43mm;display:grid;place-items:center;padding:0 14mm}.grid4 figure{border-inline-start:.3mm solid ${C.ink};border-bottom:.3mm solid ${C.ink}}.grid4 figure:nth-child(odd){border-inline-start:0}.grid4 figure:nth-last-child(-n+2){border-bottom:0}figcaption{padding:2mm 4mm;border-top:.2mm solid ${C.line};background:#fff;color:${C.muted};font-size:4mm}
.sw{padding:6mm;border:.15mm solid ${C.ink}}.sw b{font-size:8.5mm;line-height:1.3}.sw p{font-size:4.9mm}.sw dl{direction:ltr;display:grid;grid-template-columns:14mm 1fr;margin-top:6mm;font-size:4.1mm;text-align:left}.sw dt{opacity:.75}.sw dd{font-weight:600}.tall .sw{height:78mm;display:flex;flex-direction:column}.tall .sw dl{margin-top:auto}
.inks{display:grid;grid-template-columns:1fr 1fr 1fr 1fr}.inks .sw{padding:4mm}.inks .sw b{font-size:5.8mm}.inks .sw p{font-size:4.3mm;min-height:14mm}.inks .sw dl{margin-top:3mm}
table{width:100%;border-collapse:collapse;border:.3mm solid ${C.ink}}th{background:${C.ground};color:${C.ink};font-weight:600;text-align:start;border-bottom:.3mm solid ${C.ink}}th,td{padding:2mm 3.5mm;border-inline-start:.2mm solid ${C.line}}td{border-bottom:.2mm solid ${C.line}}.con{font-size:3.9mm}.con td{padding-block:1.3mm}.con b{font-size:4.6mm}.con i{display:inline-block;width:4mm;height:4mm;margin-inline-end:2mm;vertical-align:-.6mm}
.clear{border:.4mm dashed ${C.serial};align-self:center;width:134mm}.clear>div{margin:8mm;outline:.25mm solid ${C.line};background:${C.ground}}.clear{padding:0;background:repeating-linear-gradient(-45deg,${C.serial}40 0 .3mm,transparent .3mm 2mm)}.clear>div{background:#fff}
.sizes{display:grid;grid-template-columns:1.2fr 1fr 1fr;border:.3mm solid ${C.ink}}.sizes figure+figure{border-inline-start:.3mm solid ${C.ink}}.sizes figure>div{height:38mm;display:grid;place-items:center}.sizes figcaption{min-height:22mm;line-height:1.45}
.grid6 figure{border-bottom:.3mm solid ${C.ink}}.grid6 figure:nth-child(even){border-inline-start:.3mm solid ${C.ink}}.grid6 figure:nth-last-child(-n+2){border-bottom:0}.wrong{position:relative;height:42mm;display:grid;place-items:center;overflow:hidden}.wrong>svg:not(.x),.wrong>span{width:56mm}.wrong .x{position:absolute;top:3mm;left:3mm;width:6mm}.grid6 figcaption{font-weight:600;color:${C.text};font-size:4.5mm}
.type{display:grid;gap:8mm}.type>div{border-top:.3mm solid ${C.ink};padding-top:2.5mm}.d1{font:800 16mm/1.3 Almarai;color:${C.ink};margin-top:2mm}.d2{font:700 9mm/1.4 Cairo;margin-top:3mm;display:flex;justify-content:space-between}.t1{font-size:6mm;line-height:1.7;margin-top:2mm}.t2{display:flex;gap:12mm;font-size:6mm;color:${C.ink};margin-top:2mm}.scale{font-size:4.3mm}
.parts{display:grid;gap:8mm}.cells{display:grid;grid-template-columns:2fr 1fr;border:.3mm solid ${C.ink}}.cells>div{padding:2.5mm 4mm;border:.15mm solid ${C.ink}}.cells b,.pair b{font-size:6mm;line-height:1.5}.cells b{font-family:Cairo;font-weight:600}
.pair{display:grid;grid-template-columns:1fr 1fr;border:.3mm solid ${C.ink}}.pair>div{padding:4mm 7mm}.pair>div:last-child{border-inline-start:.3mm solid ${C.ink}}
.row{display:flex;align-items:center;gap:8mm}.tag{padding:1mm 4mm;font-weight:700;font-size:4.6mm}.btn{background:${C.ink};border:.45mm solid ${C.ink};color:#fff;font-weight:700;font-size:5mm;padding:2.5mm 9mm}.btn.alt{background:#fff;color:${C.ink}}.row .serial{margin-inline-start:auto}
.stages{display:grid;grid-template-columns:repeat(5,1fr);font-size:4.3mm;font-weight:600;color:${C.muted};text-align:center}.stages div{position:relative}.stages i{display:block;width:5mm;height:5mm;margin:0 auto 2mm;border:.45mm solid ${C.ink};border-radius:50%;background:#fff;position:relative;z-index:1}.stages .on{color:${C.ink}}.stages .on i{background:${C.ink}}.stages div+div:before{content:"";position:absolute;top:2.3mm;right:-50%;width:100%;height:.45mm;background:${C.ink}}
.roses{display:grid;grid-template-columns:repeat(4,1fr);border:.3mm solid ${C.ink}}.roses>div{padding:4mm}.roses>div+div{border-inline-start:.3mm solid ${C.ink}}.draw{display:grid;grid-template-columns:2fr 1fr;grid-template-rows:1fr 1fr;gap:4mm}.draw img{border:.3mm solid ${C.ink}}.draw img:first-child{grid-row:span 2}
.apps{display:grid;grid-template-columns:1fr 1fr;gap:5mm}.apps img{border:.3mm solid ${C.ink}}.apps img:first-child{grid-column:span 2}.phones{display:grid;grid-template-columns:74mm 74mm;gap:14mm;justify-content:center}.phones img{border:.3mm solid ${C.ink}}
.voice td,.voice th{padding:4.5mm 5mm;font-size:5.2mm;width:50%}.voice td:first-child{font-weight:600}.voice td:last-child{color:${C.muted};text-decoration:line-through;text-decoration-color:${C.bad};text-decoration-thickness:.4mm}
.cover{display:block;background:${C.ink};color:#fff}.cover .in{position:absolute;inset:0;direction:rtl}.cover h1{position:absolute;right:20mm;top:78mm;font-size:25mm;line-height:1.2}.cover .lg{position:absolute;right:20mm;top:20mm;width:74mm}.cover p{position:absolute;right:20mm;top:118mm;font-size:6.4mm;color:${C.host}}.cover .serial{color:${C.office};position:absolute;left:20mm;top:24mm;font-size:7mm}.cover .rose{position:absolute;left:0;bottom:0;width:150mm;opacity:.5}.cover .papers{position:absolute;right:20mm;bottom:20mm;display:flex}.cover .papers i{width:24mm;height:12mm}
`;
const total = pages.length;
const html = `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>دليل هوية NuzulLink</title><style>${css}</style></head><body>
<section class="page cover"><div class="in"><div class="rose">${ring(C.host, 0.35, "-40 -100 140 118")}</div><span class="serial">V 3.0</span><div class="lg">${onBlue}</div><h1>دليل الهوية</h1><p>فندقان، وضيف واحد، ووصلة بينهما.</p><div class="papers">${[C.refer, C.host, C.office, C.white].map((x) => `<i style="background:${x}"></i>`).join("")}</div></div></section>
${pages.map((p, i) => `<section class="page"><aside class="stub" style="background:${p.paper}"><span class="serial">${String(i + 1).padStart(2, "0")} / ${total}</span><h1>${p.title}</h1><p>${p.text}</p><div class="rose">${ring(C.ink, 0.5, "-78 -100 157 100")}</div></aside><main>${p.body}</main></section>`).join("\n")}
</body></html>`;

// ---------- Render ----------
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
const page = await browser.newPage();
const shot = async (body: string, w: number, h: number, file: string, clear = false) => {
  await page.setViewportSize({ width: w, height: h });
  await page.setContent(`<!doctype html><style>${FONTS}*{margin:0;box-sizing:border-box}svg{display:block;width:100%;height:100%}</style>${body}`);
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await page.screenshot({ path: file, omitBackground: clear });
};
for (const [n, [w, h, s]] of Object.entries(files)) { const k = (w === h || w < 400 ? 1024 : 2330) / w; await shot(s, Math.round(w * k), Math.round(h * k), path.join(out, "logo", `${n}.png`), true); }
// iOS rounds the corners itself, so this one fills the square.
await shot(svg(415, 415, `<path fill="${MARK.ink}" d="M0 0H415V415H0Z"/>${glyph()}`), 180, 180, path.join(root, "src/app/apple-icon.png"));
await shot(`<div dir="rtl" style="width:1200px;height:630px;display:grid;grid-template-columns:1fr 430px;background:${C.ink};color:#fff;position:relative;overflow:hidden"><div style="position:absolute;width:760px;right:-250px;bottom:-560px;opacity:.35">${ring(C.host)}</div><div style="padding:62px 66px;position:relative"><div style="width:430px">${onBlue}</div><p style="font:800 84px/1.32 Almarai;margin-top:78px">فندقك ممتلئ؟<br>لا تخسر الضيف.</p></div><div style="background:url('${data("public/demo/nakheel-1.svg", "image/svg+xml")}') center/cover ${C.white};border-right:14px solid ${C.office}"></div></div>`, 1200, 630, path.join(root, "src/app/opengraph-image.png"));
await page.setContent(html, { waitUntil: "load" });
await page.evaluate(() => document.fonts.ready.then(() => undefined));
await page.pdf({ path: path.join(out, "NuzulLink-brand-guide.pdf"), preferCSSPageSize: true, printBackground: true, tagged: true });
await browser.close();
console.log("brand/");
