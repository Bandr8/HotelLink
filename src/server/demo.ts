import { randomInt } from "node:crypto";
import type { Database, Db } from "./db";
import { hashPassword } from "./auth";
import { LOCKED } from "./lock";
import { migrations } from "./schema";
import { registerHotel } from "./hotels";
import { getReferral, saveReferral } from "./referrals";
import { submitOffer, termsOf } from "./offers";
import { shareWithGuest } from "./links";
import { mustUuid, type Actor } from "./core";
import { guestDiscount, splitBooking, vatIncluded } from "@/core/commission";
import { addDays, today } from "@/core/dates";
import { distanceKm } from "@/core/geo";

/**
 * Labelled, fictional demo data. Every hotel here is invented (hotels.is_demo = true) and all payments are in test mode.
 * History is generated from a fixed random seed with dates relative to today, using the same commission maths as live bookings.
 */
/**
 * One password for all demo accounts, shown on the login page while demo mode is on. It is not written in the code:
 * each copy of the site makes its own the first time and keeps it when the demo data restarts. DEMO_PASSWORD sets it by hand.
 */
export async function demoPassword(d: Db) {
  const made = process.env.DEMO_PASSWORD || `nuzul-${randomInt(10 ** 5, 10 ** 6)}-${randomInt(10 ** 5, 10 ** 6)}`;
  await d.query("insert into platform_settings(key,value) values ('demo_password',$1::jsonb) on conflict (key) do nothing", [JSON.stringify(made)]);
  return (await d.one("select value from platform_settings where key='demo_password'"))!.value as string;
}
export const DEMO_USERS = [
  { key: "hotel", email: "hotel@nuzullink.demo", ar: "أحمد الزهراني، حساب الفندق", en: "Ahmed Al Zahrani, hotel account", note_ar: "يُحيل ضيوف فندقه ويستقبل ضيوف الفنادق الأخرى", note_en: "Refers guests and hosts other hotels' guests" },
  { key: "admin", email: "admin@nuzullink.demo", ar: "مدير المنصة", en: "Platform administrator", note_ar: "إدارة NuzulLink", note_en: "NuzulLink team" },
] as const;

type H = [slug: string, ar: string, en: string, stars: number, cat: string, city: string, hood: string, lat: number, lng: number, price: number, rooms: number, amen: string[], owner: string];
const HOTELS: H[] = [
  ["nakheel", "فندق نخلة العليا", "Nakhlat Al Olaya Hotel", 4, "hotel", "riyadh", "ruh-olaya", 24.6978, 46.6852, 470, 64, ["parking", "wifi", "gym", "prayer", "restaurant", "meeting"], "أحمد الزهراني"],
  ["sidra", "فندق سدرة السليمانية", "Sidrat As Sulimaniyah Hotel", 4, "hotel", "riyadh", "ruh-sulaimaniyah", 24.7031, 46.7012, 480, 80, ["parking", "wifi", "pool", "gym", "family_floor", "prayer", "restaurant"], "خالد المطيري"],
  ["suites", "أجنحة النخيل", "An Nakheel Suites", 4, "serviced_apartments", "riyadh", "ruh-wurud", 24.7299, 46.6722, 470, 45, ["parking", "wifi", "family_floor", "kids", "accessible"], "نواف العتيبي"],
  ["wadi", "منتجع وادي الدرعية", "Wadi Diriyah Resort", 5, "resort", "riyadh", "ruh-diriyah", 24.7391, 46.5788, 980, 110, ["parking", "wifi", "pool", "gym", "restaurant", "airport", "meeting", "prayer", "kids"], "فهد الدوسري"],
  ["murabba", "فندق مجلس المربع", "Majlis Al Murabba Hotel", 3, "hotel", "riyadh", "ruh-murabba", 24.6502, 46.7079, 260, 52, ["wifi", "prayer", "late_checkin"], "ماجد الحربي"],
  ["rukn", "فندق ركن العليا", "Rukn Al Olaya Hotel", 4, "hotel", "riyadh", "ruh-olaya", 24.7166, 46.6795, 410, 58, ["parking", "wifi", "gym", "accessible", "prayer"], "سلمان القحطاني"],
  ["marsa", "فندق مرسى الكورنيش", "Marsa Corniche Hotel", 5, "hotel", "jeddah", "jed-corniche", 21.5968, 39.1092, 860, 130, ["parking", "wifi", "pool", "gym", "restaurant", "airport", "prayer"], "عمر باوزير"],
  ["rawdah", "فندق بيت الروضة", "Bayt Ar Rawdah Hotel", 4, "hotel", "jeddah", "jed-rawdah", 21.5661, 39.1561, 430, 70, ["parking", "wifi", "family_floor", "prayer", "restaurant"], "سعد الغامدي"],
  ["malqa", "فندق سدن الملقا", "Sadan Al Malqa Hotel", 4, "hotel", "riyadh", "ruh-malqa", 24.8038, 46.6162, 520, 75, ["parking", "wifi", "gym", "meeting", "restaurant", "prayer"], "نايف الرشيدي"],
  ["yasmin", "فندق غيم الياسمين", "Ghaym Al Yasmin Hotel", 3, "hotel", "riyadh", "ruh-yasmin", 24.8213, 46.6489, 310, 48, ["parking", "wifi", "prayer", "late_checkin"], "مشعل السبيعي"],
  ["malaz", "فندق ديوان الملز", "Diwan Al Malaz Hotel", 3, "hotel", "riyadh", "ruh-malaz", 24.6638, 46.7301, 290, 60, ["parking", "wifi", "restaurant", "prayer"], "وليد الزهراني"],
  ["obhur", "منتجع موج أبحر", "Mawj Obhur Resort", 5, "resort", "jeddah", "jed-obhur", 21.7124, 39.1078, 920, 95, ["parking", "wifi", "pool", "gym", "restaurant", "kids", "prayer"], "هاني الثقفي"],
];
/** Invented guests. Every one of them uses the same placeholder number, which is never called. */
const GUESTS = ["عبدالله الحربي", "محمد القرني", "سعود البقمي", "ناصر الجهني", "ياسر المالكي", "عبدالرحمن الفهيد", "سلطان المطرفي", "إبراهيم التميمي", "زياد الأحمدي", "متعب الشمراني", "يوسف الحازمي", "طلال الرويلي", "فارس البلوي", "منصور العمري", "صالح اليامي", "رائد الخثعمي", "بدر السهلي", "حسن عسيري", "مشاري الدخيل", "عادل الصاعدي", "معاذ السلمي", "ثامر العجمي", "أنس باحارث"];
const PENDING: H = ["qurtubah", "فندق نسيم قرطبة", "Naseem Qurtubah Hotel", 4, "hotel", "riyadh", "ruh-qurtubah", 24.8121, 46.7391, 390, 40, ["parking", "wifi", "prayer"], "تركي الشهري"];

function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * The journey needs two hotels, and one person shows it. So one account works for both of them, as the owner of each, and moves between them from the header.
 * Every other demo hotel keeps its own single account.
 */
const OLD_ACCOUNTS = ["owner", "reception", "finance", "manager"].flatMap((x) => [`${x}@nakheel.demo`, `${x}@sidra.demo`]);
async function shareAccount(d: Db, hash: string) {
  const pair = await d.query("select id from hotels where is_demo and tourism_license in ('DEMO-1000','DEMO-1001') order by tourism_license", []);
  if (pair.length < 2) return null;
  const u = await d.one("insert into users(name,email,phone,password_hash) values ('أحمد الزهراني',$1,'0500001000',$2) on conflict (email) do nothing returning id", [DEMO_USERS[0].email, hash]);
  if (!u) return null;
  for (const [i, h] of pair.entries()) await d.query("insert into hotel_users(hotel_id,user_id,role_id,created_at) values ($1,$2,'owner',now() - make_interval(secs => $3))", [h.id, u.id, 10 - i]);
  const old = "select id from users where email = any($1)";
  await d.query(`update hotel_users set is_active=false where user_id in (${old})`, [OLD_ACCOUNTS]);
  await d.query(`delete from sessions where user_id in (${old})`, [OLD_ACCOUNTS]);
  return u.id as string;
}
/** A copy filled before the accounts were joined keeps its data and gets the shared account. */
async function joinAccounts(d: Database) {
  if (await d.one("select 1 from users where email=$1", [DEMO_USERS[0].email])) return;
  const hash = await hashPassword(await demoPassword(d));
  await d.tx((q) => shareAccount(q, hash));
}

/** Fills an empty database once. On a server, copies of the app that start together wait for the first one to finish. */
export async function ensureDemo(d: Database) {
  const state = async () => (await d.one("select (select count(*) from users where platform_role is null) n, (select value #>> '{}' from platform_settings where key='demo_seeded') as seeded"))!;
  const fill = async () => {
    const s = await state();
    if (s.seeded || (s.n > 0 && !LOCKED())) return;
    // Hotel accounts without the finishing mark: an earlier fill was cut short, so start again.
    await (s.n > 0 ? resetDemo(d) : seedDemo(d));
  };
  if ((await state()).seeded) return joinAccounts(d);
  if (d.kind === "embedded") return fill();
  await d.tx(async (q) => { await q.query("select pg_advisory_xact_lock(724003)"); await fill(); });
}
/** The shared public demo starts afresh once a day, after four in the morning in Riyadh. Calling this more often changes nothing. */
export async function dailyReset(d: Database) {
  if (!LOCKED() || d.kind !== "server") return false;
  const due = () => d.one("select 1 from platform_settings where key='demo_seeded' and (value #>> '{}') < ((now() at time zone 'Asia/Riyadh') - interval '4 hours')::date::text");
  if (!(await due())) return false;
  return d.tx(async (q) => {
    if (!(await q.one("select pg_try_advisory_xact_lock(724003) ok"))!.ok || !(await due())) return false;
    await resetDemo(d);
    return true;
  });
}

export async function seedDemo(d: Database) {
  const password = await demoPassword(d), hash = await hashPassword(password);
  const admin = (await d.one("insert into users(name,email,password_hash,platform_role) values ('مدير المنصة','admin@nuzullink.demo',$1,'platform_admin') returning id", [hash])).id;
  await d.query("insert into users(name,email,password_hash,platform_role) values ('مالية المنصة','finance@nuzullink.demo',$1,'platform_finance')", [hash]);
  await d.query("insert into platform_settings(key,value) values ('allow_early_completion','true'::jsonb) on conflict (key) do update set value=excluded.value");

  const ids: Record<string, string> = {}, owners: Record<string, string> = {};
  for (const [i, h] of [...HOTELS, PENDING].entries()) {
    const [slug, ar, en, stars, cat, city, hood, lat, lng, price, rooms, amen, owner] = h;
    const apt = cat === "serviced_apartments";
    const r = await registerHotel(d, {
      name_ar: ar, name_en: en, category: cat, stars, city_id: city, neighborhood_id: hood, address: `عنوان تجريبي، ${ar}`, lat, lng,
      phone: `011000${String(1000 + i)}`, email: `owner@${slug}.demo`, website: "", rep_name: owner, rep_title: "المدير العام", rep_phone: `050000${String(1000 + i)}`,
      about_ar: "فندق افتراضي ضمن بيانات العرض التجريبية.", about_en: "A fictional hotel, part of the demo data.", amenities: amen,
      cr_number: `1010${String(900000 + i)}`, tourism_license: `DEMO-${1000 + i}`, password,
      rooms: [
        { name_ar: apt ? "شقة بغرفة نوم" : "غرفة مزدوجة", name_en: apt ? "One-bedroom apartment" : "Double room", kind: apt ? "apartment" : "standard", capacity: 2, total_rooms: Math.round(rooms * 0.5), base_price: price },
        { name_ar: apt ? "شقة بغرفتي نوم" : "غرفة بسريرين", name_en: apt ? "Two-bedroom apartment" : "Twin room", kind: apt ? "apartment" : "twin", capacity: apt ? 5 : 3, total_rooms: Math.round(rooms * 0.3), base_price: Math.round(price * 1.1) },
        { name_ar: "جناح عائلي", name_en: "Family suite", kind: "suite", capacity: 4, total_rooms: Math.max(3, Math.round(rooms * 0.12)), base_price: Math.round(price * 1.7) },
      ],
    }, null, true);
    ids[slug] = r.hotelId; owners[slug] = r.userId;
    for (let n = 0; n < 3; n++) await d.query("insert into hotel_photos(hotel_id,kind,static_path,sort) values ($1,'photo',$2,$3)", [r.hotelId, `/demo/${slug}-${n + 1}.svg`, n]);
  }
  await d.query("update hotels set status='verified', verified_at=now() - interval '200 days', verified_by=$1, created_at=now() - interval '205 days' where code <> all(select code from hotels where id=$2)", [admin, ids.qurtubah]);
  await d.query("update hotel_preferences set max_radius_km=40");
  await d.query("delete from notifications"); await d.query("delete from email_outbox");
  await d.query("insert into notifications(permission,type,params,link) values ('admin.hotels','hotel_registered',$1::jsonb,'/admin/verification')", [JSON.stringify({ hotel_ar: PENDING[1], hotel_en: PENDING[2] })]);

  owners.nakheel = owners.sidra = (await shareAccount(d, hash))!;
  await d.query("delete from users where email = any($1)", [OLD_ACCOUNTS]);
  const slugs = HOTELS.map((h) => h[0]);
  const info = Object.fromEntries(HOTELS.map((h) => [h[0], h]));
  const partnerships: [string, string, string][] = [
    ["nakheel", "sidra", "active"], ["nakheel", "suites", "active"], ["nakheel", "wadi", "active"], ["nakheel", "rukn", "active"], ["nakheel", "marsa", "active"], ["murabba", "nakheel", "pending"],
    ["sidra", "suites", "active"], ["sidra", "rukn", "active"], ["sidra", "wadi", "active"], ["suites", "rukn", "active"], ["marsa", "rawdah", "active"], ["murabba", "sidra", "active"], ["suites", "wadi", "active"],
    ["nakheel", "malqa", "active"], ["malqa", "sidra", "active"], ["malaz", "murabba", "active"], ["malaz", "sidra", "active"], ["yasmin", "malqa", "active"], ["marsa", "obhur", "active"], ["obhur", "rawdah", "active"],
  ];
  for (const [x, y, st] of partnerships) {
    const [a, b] = [ids[x], ids[y]].sort();
    const p = await d.one("insert into hotel_partnerships(hotel_a,hotel_b,requested_by,status,message,created_at,responded_at) values ($1,$2,$3,$4,$5,now() - interval '190 days',case when $4='active' then now() - interval '189 days' end) returning id", [a, b, ids[x], st, st === "pending" ? "نستقبل ضيوفكم من الفئة الاقتصادية بسرعة." : null]);
    await d.query("insert into partnership_events(partnership_id,hotel_id,user_id,event,created_at) values ($1,$2,$3,'invited',now() - interval '190 days')", [p.id, ids[x], owners[x]]);
    if (st === "active") await d.query("insert into partnership_events(partnership_id,hotel_id,user_id,event,created_at) values ($1,$2,$3,'accepted',now() - interval '189 days')", [p.id, ids[y], owners[y]]);
  }
  await d.query("insert into partner_preferences(hotel_id,partner_id,is_preferred) values ($1,$2,true)", [ids.nakheel, ids.sidra]);
  await d.query(
    `insert into commission_agreements(label,referring_hotel_id,receiving_hotel_id,commission_kind,commission_value,fee_kind,fee_value,discount_kind,discount_value,valid_from,created_by)
     values ('اتفاقية نخلة العليا وسدرة السليمانية',$1,$2,'percentage',600,'percentage',400,'percentage',500,'2020-01-01',$3), ('شروط منتجع وادي الدرعية',null,$4,'fixed_room_night',6000,'percentage',400,'percentage',800,'2020-01-01',$3)`, [ids.nakheel, ids.sidra, admin, ids.wadi]);
  const agreements = await d.query("select * from commission_agreements");
  const pick = (a: string, b: string) => agreements.find((g) => g.referring_hotel_id === a && g.receiving_hotel_id === b) ?? agreements.find((g) => !g.referring_hotel_id && g.receiving_hotel_id === b) ?? agreements.find((g) => !g.receiving_hotel_id);
  const rooms = await d.query("select * from room_types where kind in ('standard','apartment') and capacity=2");
  const hoods = Object.fromEntries((await d.query("select * from neighborhoods")).map((n) => [n.id, n]));

  const rand = rng(20261225), t = today();
  const active = partnerships.filter((p) => p[2] === "active");
  const partnersOf = (s: string) => active.filter((p) => p.includes(s)).map((p) => (p[0] === s ? p[1] : p[0])).filter((o) => info[o][5] === info[s][5]);
  const code = (p: string, n: number) => `${p}-D${String(n).padStart(5, "0")}`;
  // Referral numbers of the past, in the order they were sent.
  const number = (n: number) => String(4600 + n).padStart(6, "0");
  let n = 0;
  const settle: Record<string, string[]> = {};

  await d.tx(async (q) => {
    for (let ago = 178; ago >= 3; ago -= rand() < 0.45 ? 1 : 2) {
      // More requests on the weekend and gradual growth over the period.
      const dow = new Date(Date.parse(addDays(t, -ago))).getUTCDay();
      const count = (rand() < 0.35 + (178 - ago) / 260 ? 1 : 0) + (dow >= 3 && dow <= 5 && rand() < 0.55 ? 1 : 0);
      for (let k = 0; k < count; k++) {
        const from = rand() < 0.42 ? "nakheel" : rand() < 0.35 ? "sidra" : slugs[Math.floor(rand() * slugs.length)];
        const targets = partnersOf(from);
        if (!targets.length) continue;
        n++;
        const at = `${addDays(t, -ago)}T${String(9 + Math.floor(rand() * 12)).padStart(2, "0")}:${String(Math.floor(rand() * 60)).padStart(2, "0")}:00+03:00`;
        const nRooms = 1 + Math.floor(rand() * 3), nights = 1 + Math.floor(rand() * 4), checkIn = addDays(t, -ago + 1 + Math.floor(rand() * 3)), checkOut = addDays(checkIn, nights);
        const roll = rand(), outcome = roll < 0.6 ? "booked" : roll < 0.68 ? "refunded" : roll < 0.9 ? "expired" : "cancelled";
        const hood = hoods[info[from][6]];
        const g = await q.one("insert into guests(hotel_id,name,phone,created_at) values ($1,$2,'+966500000000',$3) returning id", [ids[from], GUESTS[n % GUESTS.length], at]);
        const r = await q.one(
          `insert into referral_requests(code,hotel_id,created_by,guest_id,rooms,guests_count,check_in,check_out,room_kind,budget,budget_basis,city_id,neighborhood_id,radius_km,min_stars,status,guest_consent_at,offers_deadline,submitted_at,sent_to_guest_at,closed_at,created_at,updated_at)
           values ($1,$2,$3,$4,$5,$6,$7,$8,'any',$9,'per_room',$10,$11,25,3,$12,$13,$13::timestamptz + interval '6 hours',$13,$13::timestamptz + interval '1 hour',$13::timestamptz + interval '6 hours',$13,$13) returning id`,
          [number(n), ids[from], owners[from], g.id, nRooms, nRooms * 2, checkIn, checkOut, 60000, info[from][5], hood.id, outcome === "refunded" ? "cancelled" : outcome, at]);
        // The main demo pair gets the larger share so both dashboards have a story to tell.
        const winner = from === "nakheel" && rand() < 0.5 ? "sidra" : from === "sidra" && rand() < 0.4 ? "nakheel" : targets[Math.floor(rand() * targets.length)];
        for (const to of targets) {
          const mins = 6 + Math.floor(rand() * 50), offered = to === winner ? outcome !== "expired" : rand() < 0.5;
          const km = distanceKm({ lat: hood.lat, lng: hood.lng }, { lat: info[to][7], lng: info[to][8] });
          const rr = await q.one(
            `insert into referral_recipients(referral_id,hotel_id,source,score,distance_km,status,sent_at,viewed_at,responded_at) values ($1,$2,'auto',$3,$4,$5,$6,$6::timestamptz + interval '3 minutes',case when $7 then $6::timestamptz + make_interval(mins => $8) end) returning id`,
            [r.id, ids[to], 60 + Math.floor(rand() * 35), km.toFixed(2), offered ? "offered" : rand() < 0.4 ? "declined" : "closed", at, offered, mins]);
          if (!offered) continue;
          const rt = rooms.find((x) => x.hotel_id === ids[to]), price = Math.round((rt.base_price * (0.9 + rand() * 0.2)) / 1000) * 1000, total = price * nRooms * nights;
          const ag = pick(ids[from], ids[to]);
          const terms = termsOf(ag), off = guestDiscount(terms, price, rt.base_price, nRooms, nights), paid = total - off;
          const sp = splitBooking(terms, total, nRooms, nights, 1500, off), won = to === winner && ["booked", "refunded"].includes(outcome);
          const ac = await q.one("insert into availability_confirmations(referral_id,hotel_id,room_type_id,rooms,check_in,check_out,mode,confirmed_by,confirmed_at,valid_until,released_at) values ($1,$2,$3,$4,$5,$6,'held',$7,$8,$9::timestamptz,$10) returning id",
            [r.id, ids[to], rt.id, nRooms, checkIn, checkOut, owners[to], at, `${checkOut}T12:00:00+03:00`, won && outcome === "booked" ? null : at]);
          const o = await q.one(
            `insert into hotel_offers(code,referral_id,hotel_id,recipient_id,room_type_id,availability_id,rooms,nights,price_per_night,total,includes,breakfast,cancel_policy,expires_at,status,shared,agreement_id,terms,commission_amount,platform_fee,created_by,created_at,updated_at,discount_amount,list_price,seen_at)
             values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'{wifi,parking}',$11,'free_until',$12::timestamptz + interval '12 hours',$13,true,$14,$15::jsonb,$16,$17,$18,$12,$12,$19,$20,$12::timestamptz + interval '50 minutes') returning id`,
            [`OF-D${String(n).padStart(4, "0")}${slugs.indexOf(to)}`, r.id, ids[to], rr.id, rt.id, ac.id, nRooms, nights, price, total, rand() < 0.6 ? "included" : "none", at, won && outcome === "booked" ? "accepted" : outcome === "expired" ? "expired" : "rejected", ag.id, JSON.stringify(terms), sp.commission, sp.fee, owners[to], off, rt.base_price]);
          if (!won) continue;
          const past = checkOut < t, st = outcome === "refunded" ? "refunded" : past ? "completed" : "confirmed";
          const b = await q.one(
            `insert into bookings(code,referral_id,offer_id,referring_hotel_id,receiving_hotel_id,guest_name,guest_phone,rooms,room_type_id,check_in,check_out,total,vat_rate_bps,vat_amount,status,hold_expires_at,terms_accepted_at,terms_version,confirmed_at,completed_at,cancelled_at,cancelled_by,cancel_reason,created_at,updated_at,checked_in_at,discount_amount)
             values ($1,$2,$3,$4,$5,$6,'+966500000000',$7,$8,$9,$10,$11,1500,$12,$13,$14::timestamptz + interval '3 hours',$14,'demo',$14::timestamptz + interval '2 hours',$15,$16,$17,$18,$14::timestamptz + interval '2 hours',$14,$19,$20) returning id`,
            [code("BK", n), r.id, o.id, ids[from], ids[to], GUESTS[n % GUESTS.length], nRooms, rt.id, checkIn, checkOut, paid, vatIncluded(paid, 1500), st, at, st === "completed" ? `${checkOut}T13:00:00+03:00` : null, st === "refunded" ? at : null, st === "refunded" ? "guest" : null, st === "refunded" ? "guest_request" : null, st !== "refunded" && checkIn < t ? `${checkIn}T16:00:00+03:00` : null, off]);
          for (const e of st === "refunded" ? ["awaiting_payment", "paid", "confirmed", "cancelled", "refunded"] : st === "completed" ? ["awaiting_payment", "paid", "confirmed", "checked_in", "completed"] : checkIn < t ? ["awaiting_payment", "paid", "confirmed", "checked_in"] : ["awaiting_payment", "paid", "confirmed"])
            await q.query("insert into booking_events(booking_id,status,created_at) values ($1,$2,$3)", [b.id, e, e === "completed" ? `${checkOut}T13:00:00+03:00` : e === "checked_in" ? `${checkIn}T16:00:00+03:00` : at]);
          const p = await q.one("insert into payments(booking_id,provider,mode,method,card_last4,amount,status,checkout_ref,provider_ref,created_at,settled_at) values ($1,'sandbox','test','mada','2201',$2,$3,$4,$5,$6,$6) returning id",
            [b.id, paid, st === "refunded" ? "refunded" : "succeeded", `sbx_demo_${n}`, `sbx_py_demo_${n}`, at]);
          if (st === "refunded") await q.query("insert into refunds(payment_id,booking_id,amount,reason,status,provider_ref,created_at,settled_at) values ($1,$2,$3,'guest_request','succeeded',$4,$5,$5)", [p.id, b.id, paid, `sbx_rf_demo_${n}`, at]);
          const cs = st === "refunded" ? "cancelled" : st !== "completed" ? "pending" : ago > 45 ? "approved" : ago > 20 ? "approved" : "eligible";
          const c = await q.one(
            `insert into commissions(code,booking_id,referral_id,referring_hotel_id,receiving_hotel_id,agreement_id,terms,booking_amount,commission_amount,platform_fee,receiving_net,status,eligible_at,approved_at,approved_by,cancel_reason,created_at)
             values ($1,$2,$3,$4,$5,$6,$7::jsonb,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17) returning id`,
            [code("CM", n), b.id, r.id, ids[from], ids[to], ag.id, JSON.stringify(terms), paid, sp.commission, sp.fee, sp.net, cs, st === "completed" ? `${checkOut}T13:00:00+03:00` : null, cs === "approved" ? `${checkOut}T18:00:00+03:00` : null, cs === "approved" ? admin : null, cs === "cancelled" ? "guest_request" : null, at]);
          if (cs === "approved" && ago > 45) {
            const month = at.slice(0, 7);
            (settle[`commission|${from}|${month}`] ??= []).push(c.id);
            (settle[`payout|${to}|${month}`] ??= []).push(c.id);
          }
        }
      }
    }
    let sn = 0;
    for (const [key, list] of Object.entries(settle)) {
      const [kind, slug, month] = key.split("|"), comm = kind === "commission";
      const day = [addDays(`${month}-28`, 12), addDays(t, -2)].sort()[0];
      const { sum } = await q.one(`select sum(${comm ? "commission_amount" : "receiving_net"})::bigint sum from commissions where id=any($1::uuid[])`, [list]);
      const s = await q.one("insert into commission_settlements(code,kind,hotel_id,amount,items,reference,mode,settled_on,created_by,created_at) values ($1,$2,$3,$4,$5,$6,'test',$7,$8,$7::date) returning id", [code("ST", ++sn), kind, ids[slug], sum, list.length, `DEMO-TRF-${sn}`, day, admin]);
      await q.query(comm ? "update commissions set settlement_id=$2, status='paid', paid_at=$3::date where id=any($1::uuid[])" : "update commissions set payout_settlement_id=$2, paid_at=coalesce(paid_at,$3::date) where id=any($1::uuid[])", [list, s.id, day]);
    }
    const dc = await q.one("select c.*, b.id bid from commissions c join bookings b on b.id=c.booking_id where c.status='eligible' and c.receiving_hotel_id=$1 order by c.created_at desc limit 1", [ids.sidra]);
    if (dc) {
      await q.query("update commissions set status='disputed', status_before_dispute='eligible' where id=$1", [dc.id]);
      await q.query("insert into disputes(code,booking_id,commission_id,hotel_id,opened_by,category,description) values ('DS-D00001',$1,$2,$3,$4,'commission_amount','غادر الضيف قبل ليلة من الموعد، ونطلب احتساب العمولة على الليالي المقيمة فقط.')", [dc.bid, dc.id, ids.sidra, owners.sidra]);
    }
    await q.query("insert into audit_logs(actor_type,actor_name,action,entity,detail) values ('system','NuzulLink','demo.seeded','platform',$1::jsonb)", [JSON.stringify({ referrals: n })]);
  });
  // Open requests, so both demo desks start with something on the page.
  // At Sidra: one to answer, one already answered, and one that came too late. At Nakhlat: offers to compare, a guest who is choosing, and a request still waiting.
  const desk = (slug: string): Actor => ({
    userId: owners[slug], name: "", email: "", mustChange: false, hotelId: ids[slug], hotelName: { ar: info[slug][1], en: info[slug][2] },
    hotelStatus: "verified", hotelCode: null, role: "receptionist", platform: false, perms: new Set(["referral.create", "offer.manage"]), ip: null,
  });
  const ask = (slug: string, over: object) => saveReferral(d, desk(slug), {
    guest_phone: "0500000000", room_kind: "any", budget_basis: "total", city_id: "riyadh", radius_km: 15, min_stars: 4, match_mode: "manual", response_hours: 48, consent: true, ...over,
  });
  const late = await ask("suites", { guest_name: "مشاري الدخيل", rooms: 1, guests_count: 2, check_in: addDays(t, 1), check_out: addDays(t, 3), budget: 480, neighborhood_id: "ruh-wurud", recipients: [ids.sidra] });
  await d.query("update referral_requests set status='expired', offers_deadline=now() - interval '2 hours', submitted_at=now() - interval '8 hours', closed_at=now() - interval '2 hours', created_at=now() - interval '8 hours' where id=$1", [late.id]);
  await d.query("update referral_recipients set status='closed', sent_at=now() - interval '8 hours' where referral_id=$1", [late.id]);
  const answered = await ask("rukn", { guest_name: "طلال الرويلي", rooms: 2, guests_count: 4, check_in: addDays(t, 2), check_out: addDays(t, 3), budget: 980, neighborhood_id: "ruh-olaya", recipients: [ids.sidra] });
  await demoOffer(d, desk("sidra"), answered.id, 48000);
  await ask("sidra", { guest_name: "بدر السهلي", rooms: 2, guests_count: 4, check_in: addDays(t, 1), check_out: addDays(t, 4), budget: 1100, neighborhood_id: "ruh-sulaimaniyah", needs: ["parking"], notes: "يفضّل الضيف طابقًا هادئًا.", match_mode: "auto" });
  // How long ago each request went out, and how many minutes each hotel took to answer.
  const pace = async (id: string, ago: number, mins: Record<string, number>) => {
    await d.query("update referral_requests set created_at=now() - make_interval(mins => $2), submitted_at=now() - make_interval(mins => $2) where id=$1", [id, ago]);
    await d.query("update referral_recipients set sent_at=now() - make_interval(mins => $2) where referral_id=$1", [id, ago]);
    for (const [slug, m] of Object.entries(mins)) {
      await d.query("update referral_recipients set viewed_at=sent_at + interval '2 minutes', responded_at=sent_at + make_interval(mins => $3) where referral_id=$1 and hotel_id=$2", [id, ids[slug], m]);
      await d.query("update hotel_offers set created_at=now() - make_interval(mins => $3) where referral_id=$1 and hotel_id=$2", [id, ids[slug], ago - m]);
    }
  };
  const near = { budget: 1500, neighborhood_id: "ruh-olaya" };
  const choosing = await ask("nakheel", { ...near, guest_name: "محمد القرني", rooms: 2, guests_count: 4, check_in: addDays(t, 2), check_out: addDays(t, 4), recipients: [ids.sidra, ids.rukn, ids.wadi] });
  await demoOffer(d, desk("sidra"), choosing.id, 46500);
  await demoOffer(d, desk("rukn"), choosing.id, 41000, { late_cancel_penalty: "full" });
  await shareWithGuest(d, desk("nakheel"), choosing.id, (await d.query("select id from hotel_offers where referral_id=$1", [choosing.id])).map((o) => o.id));
  await pace(choosing.id, 190, { sidra: 9, rukn: 31 });
  const compare = await ask("nakheel", { ...near, guest_name: "سعود البقمي", rooms: 3, guests_count: 6, check_in: addDays(t, 1), check_out: addDays(t, 3), recipients: [ids.sidra, ids.suites, ids.rukn] });
  await demoOffer(d, desk("sidra"), compare.id, 48000);
  await demoOffer(d, desk("suites"), compare.id, 46000);
  await demoOffer(d, desk("rukn"), compare.id, 42500, { cancel_policy: "non_refundable" });
  await pace(compare.id, 58, { sidra: 14, suites: 41, rukn: 23 });
  await ask("nakheel", { ...near, budget: 700, guest_name: "ياسر المالكي", rooms: 1, guests_count: 2, check_in: addDays(t, 1), check_out: addDays(t, 2), recipients: [ids.suites, ids.rukn] });
  await d.query("delete from notifications where type not in ('hotel_registered','referral_received','offer_received')");
  await d.query("insert into platform_settings(key,value) values ('demo_seeded',to_jsonb(((now() at time zone 'Asia/Riyadh') - interval '4 hours')::date::text)) on conflict (key) do update set value=excluded.value");
}

/** One plausible offer from a demo hotel, through the same rules as an offer typed by hand. */
async function demoOffer(d: Database, a: Actor, referralId: string, price?: number, over: object = {}) {
  const r = await d.one("select rooms, guests_count from referral_requests where id=$1", [referralId]);
  const rt = await d.one("select * from room_types where hotel_id=$1 and is_active and capacity * $2::int >= $3 order by base_price limit 1", [a.hotelId, r.rooms, r.guests_count]);
  const h = await d.one("select amenities from hotels where id=$1", [a.hotelId]);
  if (!rt) return;
  await submitOffer(d, a, referralId, {
    room_type_id: rt.id, price_per_night: (price ?? rt.base_price) / 100, breakfast: rt.kind === "apartment" ? "none" : "included", includes: ["parking", "wifi"].filter((x) => h.amenities.includes(x)),
    cancel_policy: "free_until", free_cancel_hours: 24, late_cancel_penalty: "first_night", notes: "", valid_hours: 48, availability: "held", confirmed: true, ...over,
  });
}
/** Demo mode only: the fictional hotels that have not answered yet send their offers at once, so one person can show the whole journey. */
export async function demoAnswers(d: Database, a: Actor, referralId: string) {
  if (process.env.DEMO_MODE !== "1") throw new Error("demo mode only");
  await getReferral(d, a.hotelId!, referralId);
  const waiting = await d.query(
    `select h.id, h.name_ar, h.name_en, (select user_id from hotel_users u where u.hotel_id=h.id and u.is_active order by u.created_at limit 1) user_id
     from referral_recipients rr join hotels h on h.id=rr.hotel_id where rr.referral_id=$1 and rr.status in ('sent','viewed') and h.is_demo`, [referralId]);
  for (const h of waiting) await demoOffer(d, { userId: h.user_id, name: h.name_ar, email: "", mustChange: false, hotelId: h.id, hotelName: { ar: h.name_ar, en: h.name_en }, hotelStatus: "verified", hotelCode: null, role: "manager", platform: false, perms: new Set(["offer.manage"]), ip: null }, referralId);
  return waiting.length;
}
/** The account that answers for a fictional hotel in a demo. Never returns one for a hotel that registered itself. */
export const demoDesk = (d: Database, hotelId: string) => d.one(
  `select u.id from hotel_users hu join users u on u.id=hu.user_id join hotels h on h.id=hu.hotel_id where hu.hotel_id=$1 and h.is_demo and hu.is_active and u.is_active and hu.role_id in ('receptionist','manager','owner')
   order by array_position(array['receptionist','manager','owner'], hu.role_id) limit 1`, [mustUuid(hotelId)]);

/** Demo mode only: wipes everything and starts again. Real platform accounts, and the key that signs guest links, are put back. */
export async function resetDemo(d: Database) {
  if (process.env.DEMO_MODE !== "1") throw new Error("demo mode only");
  const { seedReference } = await import("./reference");
  // Only this app's own tables, by the names its schema gave them, whatever else the database may hold.
  const own = [...migrations.map((m) => m.sql).join("\n").matchAll(/create table (?:if not exists )?(\w+)/g)].map((m) => m[1]);
  const t = await d.query("select tablename from pg_tables where schemaname='public' and tablename=any($1)", [own]);
  const team = await d.query("select name, email, password_hash, platform_role, must_change_password from users where platform_role is not null and email not like '%.demo' and is_active");
  const keys = await d.query("select key, value from platform_settings where key in ('app_secret','demo_password')");
  await d.exec(`truncate ${t.map((x) => `"${x.tablename}"`).join(",")} restart identity cascade`);
  await seedReference(d);
  for (const k of keys) await d.query("insert into platform_settings(key,value) values ($1,$2::jsonb)", [k.key, JSON.stringify(k.value)]);
  for (const u of team) await d.query("insert into users(name,email,password_hash,platform_role,must_change_password) values ($1,$2,$3,$4,$5)", [u.name, u.email, u.password_hash, u.platform_role, u.must_change_password]);
  await seedDemo(d);
}
