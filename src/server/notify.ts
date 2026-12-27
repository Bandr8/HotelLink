import type { Db } from "./db";
import { count } from "@/core/format";

/** Text per event, rendered in the reader's language. `p` holds display values only, never guest contact details. */
export const NOTICE: Record<string, (p: any) => { ar: string; en: string }> = {
  hotel_registered: (p) => ({ ar: `طلب توثيق جديد من ${p.hotel_ar}`, en: `New verification request from ${p.hotel_en}` }),
  hotel_verified: () => ({ ar: "تم توثيق فندقكم. يمكنكم الآن استخدام الشبكة.", en: "Your hotel is verified. You can now use the network." }),
  hotel_rejected: (p) => ({ ar: `لم يُقبل طلب التوثيق: ${p.reason}`, en: `Verification was declined: ${p.reason}` }),
  hotel_suspended: (p) => ({ ar: `تم تعليق حساب الفندق: ${p.reason}`, en: `The hotel account was suspended: ${p.reason}` }),
  partner_invite: (p) => ({ ar: `دعوة شراكة من ${p.hotel_ar}`, en: `Partnership invitation from ${p.hotel_en}` }),
  partner_accepted: (p) => ({ ar: `قبل ${p.hotel_ar} دعوة الشراكة`, en: `${p.hotel_en} accepted your partnership` }),
  partner_rejected: (p) => ({ ar: `اعتذر ${p.hotel_ar} عن دعوة الشراكة`, en: `${p.hotel_en} declined your partnership` }),
  partner_ended: (p) => ({ ar: `أنهى ${p.hotel_ar} الشراكة`, en: `${p.hotel_en} ended the partnership` }),
  referral_received: (p) => ({ ar: `طلب إحالة ${p.code} من ${p.hotel_ar}: ${count(p.rooms, "room", "ar")}، ${count(p.nights, "night", "ar")}`, en: `Referral ${p.code} from ${p.hotel_en}: ${count(p.rooms, "room", "en")}, ${count(p.nights, "night", "en")}` }),
  referral_closed: (p) => ({ ar: `أُغلق طلب الإحالة ${p.code}`, en: `Referral ${p.code} was closed` }),
  referral_declined: (p) => ({ ar: `اعتذر ${p.hotel_ar} عن الإحالة ${p.code}`, en: `${p.hotel_en} declined referral ${p.code}` }),
  offer_received: (p) => ({ ar: `عرض جديد من ${p.hotel_ar} على الإحالة ${p.code}`, en: `New offer from ${p.hotel_en} on referral ${p.code}` }),
  offer_updated: (p) => ({ ar: `عدّل ${p.hotel_ar} عرضه على الإحالة ${p.code}`, en: `${p.hotel_en} updated its offer on referral ${p.code}` }),
  offer_withdrawn: (p) => ({ ar: `سحب ${p.hotel_ar} عرضه على الإحالة ${p.code}`, en: `${p.hotel_en} withdrew its offer on referral ${p.code}` }),
  offer_selected: (p) => ({ ar: `قبل الضيف عرضكم، والحجز ${p.code} بانتظار الدفع`, en: `The guest chose your offer. Booking ${p.code} is awaiting payment` }),
  alternative_requested: (p) => ({ ar: `طلب ضيف الإحالة ${p.code} فندقًا بديلًا`, en: `The guest on referral ${p.code} asked for another hotel` }),
  guest_arrived: (p) => ({ ar: `سجّل ${p.hotel_ar} وصول ضيف الحجز ${p.code}`, en: `${p.hotel_en} recorded the guest's arrival for booking ${p.code}` }),
  offer_needs_confirmation: (p) => ({ ar: `أكّد توفر الغرف للحجز ${p.code} حتى يتمكن الضيف من الدفع`, en: `Confirm availability for booking ${p.code} so the guest can pay` }),
  payment_failed: (p) => ({ ar: `فشلت محاولة دفع للحجز ${p.code}`, en: `A payment attempt failed for booking ${p.code}` }),
  booking_paid: (p) => ({ ar: `دُفع الحجز ${p.code} وينتظر تأكيدكم`, en: `Booking ${p.code} is paid and needs your confirmation` }),
  booking_confirmed: (p) => ({ ar: `تأكد الحجز ${p.code}`, en: `Booking ${p.code} is confirmed` }),
  booking_cancelled: (p) => ({ ar: `أُلغي الحجز ${p.code}`, en: `Booking ${p.code} was cancelled` }),
  booking_completed: (p) => ({ ar: `اكتملت إقامة الحجز ${p.code}`, en: `Stay completed for booking ${p.code}` }),
  refund_done: (p) => ({ ar: `تم استرداد مبلغ الحجز ${p.code}`, en: `Booking ${p.code} was refunded` }),
  refund_failed: (p) => ({ ar: `تعذر استرداد مبلغ الحجز ${p.code}`, en: `Refund failed for booking ${p.code}` }),
  commission_eligible: (p) => ({ ar: `عمولة الحجز ${p.code} أصبحت مستحقة`, en: `Commission for booking ${p.code} is now eligible` }),
  commission_approved: (p) => ({ ar: `اعتُمدت عمولة الحجز ${p.code}`, en: `Commission for booking ${p.code} was approved` }),
  settlement_done: (p) => ({ ar: `سُجّلت تسوية ${p.code}`, en: `Settlement ${p.code} was recorded` }),
  dispute_opened: (p) => ({ ar: `نزاع جديد ${p.code}`, en: `New dispute ${p.code}` }),
  dispute_closed: (p) => ({ ar: `صدر قرار في النزاع ${p.code}`, en: `Dispute ${p.code} was decided` }),
  contact_message: (p) => ({ ar: `رسالة تواصل من ${p.name}`, en: `Contact message from ${p.name}` }),
};

/** hotelId null addresses the platform team. `permission` limits who in the hotel sees it. */
export async function notify(q: Db, hotelId: string | null, type: keyof typeof NOTICE & string, params: object, link: string, permission: string | null = null) {
  await q.query("insert into notifications(hotel_id,permission,type,params,link) values ($1,$2,$3,$4::jsonb,$5)", [hotelId, permission, type, JSON.stringify(params), link]);
  if (!hotelId) return;
  const h = await q.one("select h.email, p.email_notifications from hotels h join hotel_preferences p on p.hotel_id = h.id where h.id = $1", [hotelId]);
  if (!h?.email_notifications) return;
  const t = NOTICE[type](params);
  await queueEmail(q, h.email, `NuzulLink: ${t.ar}`, `${t.ar}\n${t.en}\n\n${process.env.APP_URL ?? ""}${link}`);
}

export const emailConfigured = () => !!(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);

export const queueEmail = (q: Db, to: string, subject: string, body: string) =>
  q.query("insert into email_outbox(to_email,subject,body,status) values ($1,$2,$3,$4)", [to, subject, body, emailConfigured() ? "queued" : "not_configured"]);

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
/** The same words set on a voucher. Tables and inline styles only, because mail programs drop everything else. */
export function emailHtml(subject: string, body: string) {
  const rows = body.split("\n").filter((l) => l.trim()).map((l) => {
    if (/^https?:\/\/\S+$/.test(l)) return `<tr><td align="center" style="padding:24px 28px"><a href="${esc(l)}" style="display:inline-block;background:#1d329f;color:#ffffff;text-decoration:none;font-weight:bold;font-size:16px;padding:13px 28px">فتح في المنصة &nbsp;|&nbsp; Open</a></td></tr>`;
    const ar = /[\u0600-\u06ff]/.test(l);
    return `<tr><td dir="${ar ? "rtl" : "ltr"}" align="${ar ? "right" : "left"}" style="padding:12px 28px;border-bottom:1px solid #d5ddef;color:${ar ? "#101931" : "#475581"};font-size:${ar ? 17 : 15}px;line-height:1.7">${esc(l)}</td></tr>`;
  }).join("");
  const strip = ["#f6c0c4", "#c4dcf4", "#f9dd80"].map((c) => `<td height="5" style="background:${c};font-size:0;line-height:0;width:33.33%">&nbsp;</td>`).join("");
  return `<!doctype html><html lang="ar"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(subject)}</title></head><body style="margin:0;background:#f3f4fb"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f4fb"><tr><td align="center" style="padding:28px 12px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:1px solid #b1bedf;font-family:Tahoma,Arial,sans-serif"><tr><td style="background:#1d329f;padding:20px 28px;color:#ffffff;font-size:23px;font-weight:bold" align="center" dir="ltr">NuzulLink</td></tr><tr><td><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>${strip}</tr></table></td></tr>${rows}<tr><td align="center" style="padding:18px 28px;border-top:1px dashed #b1bedf;color:#475581;font-size:13px;line-height:1.7">رسالة آلية من شبكة إحالات الفنادق<br>Automatic message from the hotel referral network</td></tr></table></td></tr></table></body></html>`;
}

/** Sends queued mail through Resend. Called from the sweep, so a slow provider never blocks a booking. */
export async function flushEmails(d: Db) {
  if (!emailConfigured()) return;
  const rows = await d.query("update email_outbox set attempts = attempts + 1, status = 'failed', error = 'in progress' where id in (select id from email_outbox where status = 'queued' and attempts < 4 order by id limit 20 for update skip locked) returning *");
  for (const m of rows) {
    try {
      const r = await fetch("https://api.resend.com/emails", {
        method: "POST", signal: AbortSignal.timeout(10_000),
        headers: { authorization: `Bearer ${process.env.RESEND_API_KEY}`, "content-type": "application/json", "idempotency-key": `nuzullink-${m.id}` },
        body: JSON.stringify({ from: process.env.EMAIL_FROM, to: [m.to_email], subject: m.subject, text: m.body, html: emailHtml(m.subject, m.body) }),
      });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      await d.query("update email_outbox set status = 'sent', sent_at = now(), error = null where id = $1", [m.id]);
    } catch (e) {
      await d.query("update email_outbox set status = case when attempts < 4 then 'queued' else 'failed' end, error = $2 where id = $1", [m.id, String(e).slice(0, 200)]);
    }
  }
}
