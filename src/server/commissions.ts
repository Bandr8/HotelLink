import { z } from "zod";
import type { Database, Db } from "./db";
import { adminActor, audit, byUser, fail, getSettings, hotelActor, mustUuid, notFound, type Actor } from "./core";
import { notify } from "./notify";
import { checkTerms, guestDiscount, splitBooking, type Terms } from "@/core/commission";
import { isDay, today } from "@/core/dates";
import { makeCode } from "@/core/codes";

const opt = z.string().nullish().transform((s) => s || null);
export const agreementInput = z.object({
  label: z.string().trim().min(3).max(120), referring_hotel_id: opt, receiving_hotel_id: opt,
  commission_kind: z.enum(["percentage", "fixed_booking", "fixed_room_night"]), commission_value: z.coerce.number().min(0).max(100000),
  fee_kind: z.enum(["percentage", "fixed_booking", "fixed_room_night"]), fee_value: z.coerce.number().min(0).max(100000),
  discount_kind: z.enum(["percentage", "fixed_booking", "fixed_room_night"]).default("percentage"), discount_value: z.coerce.number().min(0).max(100000).default(0),
  base: z.enum(["gross", "net_of_vat"]), eligible_on: z.enum(["payment", "completion"]), eligibility_days: z.coerce.number().int().min(0).max(90),
  valid_from: z.string().refine(isDay), valid_to: opt,
});
/** New terms apply to offers made from now on; every existing offer and booking keeps its own snapshot. */
export async function createAgreement(d: Database, a: Actor, raw: unknown) {
  adminActor(a, "admin.commissions");
  const v = agreementInput.parse(raw);
  const s = await getSettings(d);
  const terms: Terms = { ...v, commission_value: Math.round(v.commission_value * 100), fee_value: Math.round(v.fee_value * 100), discount_value: Math.round(v.discount_value * 100) };
  checkTerms(terms, s.max_combined_bps);
  if (v.referring_hotel_id && !v.receiving_hotel_id) fail("need_receiver", "حدد الفندق المستضيف مع الفندق المحيل.", "Choose the hosting hotel along with the referring hotel.");
  if (v.referring_hotel_id && v.referring_hotel_id === v.receiving_hotel_id) fail("same_hotel", "لا يمكن أن يكون الفندقان نفس الفندق.", "The two hotels must be different.");
  if (v.valid_to && (!isDay(v.valid_to) || v.valid_to < v.valid_from)) fail("bad_dates", "تاريخ النهاية قبل البداية.", "The end date is before the start date.");
  for (const h of [v.referring_hotel_id, v.receiving_hotel_id]) if (h) mustUuid(h);
  if (!v.receiving_hotel_id && v.valid_to) fail("default_open", "الشروط الافتراضية يجب أن تكون دون تاريخ نهاية.", "The network default must have no end date.");
  await d.tx(async (q) => {
    await q.query("select 1 from commission_agreements for update");
    // One set of terms per scope at a time, so nobody has to guess which one applied.
    const clash = await q.query(
      `select id from commission_agreements where is_active and referring_hotel_id is not distinct from $1::uuid and receiving_hotel_id is not distinct from $2::uuid
        and daterange(valid_from, valid_to, '[]') && daterange($3::date, $4::date, '[]')`, [v.referring_hotel_id, v.receiving_hotel_id, v.valid_from, v.valid_to]);
    if (clash.length && v.valid_from > today()) fail("overlap", "توجد اتفاقية سارية تتداخل مع هذه الفترة. أنهِها أولًا.", "An active agreement overlaps this period. End it first.");
    if (clash.length) await q.query("update commission_agreements set is_active=false, ended_at=now() where id = any($1::uuid[])", [clash.map((c) => c.id)]);
    const g = await q.one(
      `insert into commission_agreements(label,referring_hotel_id,receiving_hotel_id,commission_kind,commission_value,fee_kind,fee_value,base,eligible_on,eligibility_days,valid_from,valid_to,created_by,discount_kind,discount_value)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15) returning id`,
      [v.label, v.referring_hotel_id, v.receiving_hotel_id, terms.commission_kind, terms.commission_value, terms.fee_kind, terms.fee_value, v.base, v.eligible_on, v.eligibility_days, v.valid_from, v.valid_to, a.userId, terms.discount_kind, terms.discount_value]);
    await audit(q, byUser(a), "agreement.created", "agreement", g.id, { ...v, replaced: clash.map((c) => c.id) });
  });
}
export async function endAgreement(d: Database, a: Actor, id: string) {
  adminActor(a, "admin.commissions");
  const g = (await d.one("select * from commission_agreements where id=$1", [mustUuid(id)])) ?? notFound();
  if (!g.receiving_hotel_id) fail("keep_default", "لا يمكن إنهاء الشروط الافتراضية. أضف شروطًا افتراضية جديدة لتحل محلها.", "The network default cannot be ended. Add a new default to replace it.");
  await d.query("update commission_agreements set is_active=false, ended_at=now() where id=$1", [id]);
  await audit(d, byUser(a), "agreement.ended", "agreement", id);
}

export async function approveCommissions(d: Database, a: Actor, ids: string[]) {
  adminActor(a, "admin.commissions");
  return d.tx(async (q) => {
    const rows = await q.query("update commissions c set status='approved', approved_at=now(), approved_by=$2 from bookings b where b.id=c.booking_id and c.id=any($1::uuid[]) and c.status='eligible' returning c.id, c.referring_hotel_id, b.code", [ids.map(mustUuid), a.userId]);
    if (!rows.length) fail("none", "لا توجد عمولات مستحقة ضمن الاختيار.", "None of the selected commissions are eligible.");
    for (const r of rows) await notify(q, r.referring_hotel_id, "commission_approved", { code: r.code }, "/app/commissions", "finance.view");
    await audit(q, byUser(a), "commission.approved", "commission", rows.length === 1 ? rows[0].id : null, { count: rows.length, bookings: rows.map((r) => r.code) });
    return rows.length;
  });
}

/** What each hotel is owed right now from approved records, split by test and live money. */
export const settlementsDue = (q: Db) => q.query(
  `select x.kind, x.hotel_id, x.mode, h.name_ar, h.name_en, sum(x.amount)::bigint amount, count(*) items from (
     select 'commission' kind, c.referring_hotel_id hotel_id, c.commission_amount amount, p.mode from commissions c join payments p on p.booking_id=c.booking_id and p.status in ('succeeded','refunded','partially_refunded') and p.provider_ref is not null and p.failure_code is null
       where c.status='approved' and c.settlement_id is null and c.commission_amount <> 0
     union all
     select 'payout', c.receiving_hotel_id, c.receiving_net, p.mode from commissions c join payments p on p.booking_id=c.booking_id and p.status in ('succeeded','refunded','partially_refunded') and p.provider_ref is not null and p.failure_code is null
       where c.status in ('approved','paid') and c.payout_settlement_id is null and c.receiving_net <> 0
   ) x join hotels h on h.id=x.hotel_id group by x.kind, x.hotel_id, x.mode, h.name_ar, h.name_en having sum(x.amount) > 0 order by amount desc`);

/** Records that the platform paid a hotel by bank transfer. It documents the transfer; it does not move money. */
export async function recordSettlement(d: Database, a: Actor, kind: "commission" | "payout", hotelId: string, mode: "test" | "live", reference: string) {
  adminActor(a, "admin.commissions");
  reference = reference.trim();
  if (reference.length < 3 || reference.length > 80) fail("reference", "أدخل مرجع التحويل البنكي.", "Enter the bank transfer reference.");
  const [who, amt, col] = kind === "commission" ? ["referring_hotel_id", "commission_amount", "settlement_id"] : ["receiving_hotel_id", "receiving_net", "payout_settlement_id"];
  return d.tx(async (q) => {
    const rows = await q.query(
      `select c.id, c.${amt} amount, c.commission_amount from commissions c where c.${who}=$1 and c.${col} is null and c.${amt} <> 0 and c.status in ('approved'${kind === "payout" ? ",'paid'" : ""})
         and exists (select 1 from payments p where p.booking_id=c.booking_id and p.mode=$2 and p.failure_code is null and p.status in ('succeeded','refunded','partially_refunded')) for update`, [mustUuid(hotelId), mode]);
    const total = rows.reduce((n, r) => n + r.amount, 0);
    if (total <= 0) fail("nothing_due", "لا يوجد مبلغ معتمد للتسوية.", "There is no approved amount to settle.");
    const s = await q.one("insert into commission_settlements(code,kind,hotel_id,amount,items,reference,mode,settled_on,created_by) values ($1,$2,$3,$4,$5,$6,$7,$8,$9) returning id, code", [makeCode("ST"), kind, hotelId, total, rows.length, reference, mode, today(), a.userId]);
    const ids = rows.map((r) => r.id);
    await q.query(`update commissions set ${col}=$2 where id=any($1::uuid[])`, [ids, s.id]);
    if (kind === "commission") await q.query("update commissions set status='paid', paid_at=now() where id=any($1::uuid[])", [ids]);
    else await q.query("update commissions set status='paid', paid_at=now(), settlement_id=$2 where id=any($1::uuid[]) and commission_amount=0 and status='approved'", [ids, s.id]);
    await notify(q, hotelId, "settlement_done", { code: s.code }, "/app/commissions", "finance.view");
    await audit(q, byUser(a), "settlement.recorded", "settlement", s.id, { kind, code: s.code, total, reference, mode });
    return s.code as string;
  });
}

// ---------- Disputes ----------

const disputeInput = z.object({ category: z.enum(["commission_amount", "stay_not_completed", "refund", "service", "other"]), description: z.string().trim().min(10).max(1500) });
export async function openDispute(d: Database, a: Actor, bookingId: string, raw: unknown) {
  const me = hotelActor(a, "dispute.open", { anyStatus: true });
  const v = disputeInput.parse(raw);
  await d.tx(async (q) => {
    const b = await q.one("select * from bookings where id=$1 and $2::uuid in (referring_hotel_id,receiving_hotel_id) for update", [mustUuid(bookingId), me.hotelId]);
    if (!b) return notFound();
    if (["pending_availability", "awaiting_payment"].includes(b.status)) fail("too_early", "لا يمكن فتح نزاع على حجز غير مدفوع.", "An unpaid booking cannot be disputed.");
    if (await q.one("select 1 from disputes where booking_id=$1 and status in ('open','under_review')", [b.id])) fail("dispute_exists", "يوجد نزاع مفتوح على هذا الحجز.", "This booking already has an open dispute.");
    const c = await q.one("select * from commissions where booking_id=$1 and kind='referral' for update", [b.id]);
    if (c && ["pending", "eligible", "approved"].includes(c.status)) await q.query("update commissions set status_before_dispute=status, status='disputed' where id=$1", [c.id]);
    const x = await q.one("insert into disputes(code,booking_id,commission_id,hotel_id,opened_by,category,description) values ($1,$2,$3,$4,$5,$6,$7) returning id, code", [makeCode("DS"), b.id, c?.id ?? null, me.hotelId, a.userId, v.category, v.description]);
    const other = b.referring_hotel_id === me.hotelId ? b.receiving_hotel_id : b.referring_hotel_id;
    await notify(q, null, "dispute_opened", { code: x.code }, "/admin/disputes", "admin.disputes");
    await notify(q, other, "dispute_opened", { code: x.code }, `/app/bookings/${b.id}`, "booking.view");
    await audit(q, byUser(a), "dispute.opened", "dispute", x.id, { code: x.code, booking: b.code, category: v.category });
  });
}
export async function reviewDispute(d: Database, a: Actor, id: string) {
  adminActor(a, "admin.disputes");
  if (!(await d.query("update disputes set status='under_review' where id=$1 and status='open' returning id", [mustUuid(id)])).length) notFound();
  await audit(d, byUser(a), "dispute.review_started", "dispute", id);
}
/** `release` returns the commission to where it was, `cancel` voids it, `correct` changes its amount. */
export async function decideDispute(d: Database, a: Actor, id: string, raw: { outcome: "release" | "cancel" | "correct"; upheld: boolean; resolution: string; amount?: number }) {
  adminActor(a, "admin.disputes");
  const resolution = raw.resolution.trim().slice(0, 1500);
  if (resolution.length < 5) fail("reason_required", "اكتب نص القرار ليطّلع عليه الطرفان.", "Write the decision for both hotels to see.");
  await d.tx(async (q) => {
    const x = (await q.one("select * from disputes where id=$1 for update", [mustUuid(id)])) ?? notFound();
    if (!["open", "under_review"].includes(x.status)) fail("bad_state", "النزاع مغلق.", "This dispute is closed.");
    const c = x.commission_id && (await q.one("select * from commissions where id=$1 for update", [x.commission_id]));
    if (c?.status === "disputed") {
      if (raw.outcome === "cancel") await q.query("update commissions set status='cancelled', cancel_reason='dispute' where id=$1", [c.id]);
      else {
        let amount = c.commission_amount;
        if (raw.outcome === "correct") {
          amount = Math.round(Number(raw.amount) * 100);
          if (!Number.isFinite(amount) || amount < 0 || amount + c.platform_fee > c.booking_amount) fail("bad_amount", "قيمة العمولة المصححة غير صالحة.", "The corrected commission is not valid.");
        }
        await q.query("update commissions set status=status_before_dispute, status_before_dispute=null, commission_amount=$2::bigint, receiving_net=booking_amount-platform_fee-$2::bigint where id=$1", [c.id, amount]);
      }
    } else if (raw.outcome !== "release") fail("commission_settled", "العمولة ليست قيد النزاع، فلا يمكن تعديلها من هنا.", "This commission is not on hold, so it cannot be changed here.");
    await q.query("update disputes set status=$2, resolution=$3, resolved_by=$4, resolved_at=now() where id=$1", [id, raw.upheld ? "resolved" : "rejected", resolution, a.userId]);
    const b = await q.one("select * from bookings where id=$1", [x.booking_id]);
    for (const h of [b.referring_hotel_id, b.receiving_hotel_id]) await notify(q, h, "dispute_closed", { code: x.code }, `/app/bookings/${b.id}`, "booking.view");
    await audit(q, byUser(a), "dispute.decided", "dispute", id, { code: x.code, outcome: raw.outcome, upheld: raw.upheld });
  });
}

/** Example figures shown next to a set of terms: 3 rooms, 2 nights, SAR 480. */
export const exampleSplit = (t: Terms, vatBps: number) => { try { const discount = guestDiscount(t, 48000, 48000, 3, 2); return { ...splitBooking(t, 288000, 3, 2, vatBps, discount), discount }; } catch { return null; } };
