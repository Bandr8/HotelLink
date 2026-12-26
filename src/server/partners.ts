import type { Database, Db } from "./db";
import { adminActor, audit, byUser, fail, hotelActor, mustUuid, notFound, type Actor } from "./core";
import { notify } from "./notify";

const pair = (a: string, b: string) => (a < b ? [a, b] : [b, a]);
const event = (q: Db, id: string, hotel: string | null, user: string, ev: string) => q.query("insert into partnership_events(partnership_id,hotel_id,user_id,event) values ($1,$2,$3,$4)", [id, hotel, user, ev]);

export async function invitePartner(d: Database, a: Actor, partnerId: string, message = "") {
  const me = hotelActor(a, "partner.manage");
  mustUuid(partnerId);
  if (partnerId === me.hotelId) notFound();
  await d.tx(async (q) => {
    const other = await q.one("select id from hotels where id = $1 and status = 'verified'", [partnerId]);
    if (!other) notFound();
    if (await q.one("select 1 from partner_preferences where is_blocked and ((hotel_id=$1 and partner_id=$2) or (hotel_id=$2 and partner_id=$1))", [me.hotelId, partnerId]))
      fail("blocked", "لا يمكن إرسال دعوة إلى هذا الفندق.", "This hotel cannot be invited.");
    const [x, y] = pair(me.hotelId, partnerId);
    const cur = await q.one("select * from hotel_partnerships where hotel_a=$1 and hotel_b=$2 for update", [x, y]);
    if (cur && ["pending", "active"].includes(cur.status)) fail("already", "توجد شراكة أو دعوة قائمة مع هذا الفندق.", "A partnership or invitation already exists.");
    const p = await q.one(
      `insert into hotel_partnerships(hotel_a,hotel_b,requested_by,status,message) values ($1,$2,$3,'pending',$4)
       on conflict (hotel_a,hotel_b) do update set requested_by=excluded.requested_by,status='pending',message=excluded.message,created_at=now(),responded_at=null returning id`,
      [x, y, me.hotelId, message.trim().slice(0, 300) || null]);
    await event(q, p.id, me.hotelId, a.userId, "invited");
    await notify(q, partnerId, "partner_invite", { hotel_ar: me.hotelName!.ar, hotel_en: me.hotelName!.en }, "/app/partners?tab=invites", "partner.manage");
    await audit(q, byUser(a), "partner.invited", "partnership", p.id, { partner: partnerId });
  });
}

async function mine(q: Db, me: { hotelId: string }, id: string) {
  return (await q.one("select *, case when hotel_a=$2 then hotel_b else hotel_a end other from hotel_partnerships where id=$1 and $2::uuid in (hotel_a,hotel_b) for update", [mustUuid(id), me.hotelId])) ?? notFound();
}
export async function respondPartner(d: Database, a: Actor, id: string, accept: boolean) {
  const me = hotelActor(a, "partner.manage");
  await d.tx(async (q) => {
    const p = await mine(q, me, id);
    if (p.status !== "pending" || p.requested_by === me.hotelId) fail("bad_state", "هذه الدعوة لا تنتظر ردكم.", "This invitation is not waiting for your answer.");
    await q.query("update hotel_partnerships set status=$2,responded_at=now() where id=$1", [id, accept ? "active" : "rejected"]);
    await event(q, id, me.hotelId, a.userId, accept ? "accepted" : "rejected");
    await notify(q, p.other, accept ? "partner_accepted" : "partner_rejected", { hotel_ar: me.hotelName!.ar, hotel_en: me.hotelName!.en }, "/app/partners", "partner.view");
    await audit(q, byUser(a), accept ? "partner.accepted" : "partner.rejected", "partnership", id);
  });
}
export async function endPartner(d: Database, a: Actor, id: string) {
  const me = hotelActor(a, "partner.manage", { anyStatus: true });
  await d.tx(async (q) => {
    const p = await mine(q, me, id);
    if (!["active", "pending"].includes(p.status)) fail("bad_state", "الشراكة منتهية.", "The partnership has already ended.");
    await q.query("update hotel_partnerships set status='ended',responded_at=now() where id=$1", [id]);
    await event(q, id, me.hotelId, a.userId, "ended");
    await notify(q, p.other, "partner_ended", { hotel_ar: me.hotelName!.ar, hotel_en: me.hotelName!.en }, "/app/partners", "partner.view");
    await audit(q, byUser(a), "partner.ended", "partnership", id);
  });
}
export async function setPartnerPreference(d: Database, a: Actor, partnerId: string, change: "prefer" | "unprefer" | "block" | "unblock") {
  const me = hotelActor(a, "partner.manage", { anyStatus: true });
  if (!(await d.one("select 1 from hotels where id=$1 and id<>$2", [mustUuid(partnerId), me.hotelId]))) notFound();
  const pref = change === "prefer", block = change === "block";
  await d.tx(async (q) => {
    await q.query("insert into partner_preferences(hotel_id,partner_id,is_preferred,is_blocked) values ($1,$2,$3,$4) on conflict (hotel_id,partner_id) do update set is_preferred=$3,is_blocked=$4", [me.hotelId, partnerId, pref, block]);
    const p = await q.one("select id from hotel_partnerships where hotel_a=$1 and hotel_b=$2", pair(me.hotelId, partnerId));
    if (p) await event(q, p.id, me.hotelId, a.userId, { prefer: "preferred", unprefer: "unpreferred", block: "blocked", unblock: "unblocked" }[change]);
    await audit(q, byUser(a), `partner.${change}`, "hotel", partnerId);
  });
}
export async function adminEndPartner(d: Database, a: Actor, id: string) {
  adminActor(a, "admin.hotels");
  await d.tx(async (q) => {
    const p = (await q.one("select * from hotel_partnerships where id=$1 for update", [mustUuid(id)])) ?? notFound();
    if (!["active", "pending"].includes(p.status)) fail("bad_state", "الشراكة منتهية.", "The partnership has already ended.");
    await q.query("update hotel_partnerships set status='ended',responded_at=now() where id=$1", [id]);
    await event(q, id, null, a.userId, "ended_by_platform");
    for (const h of [p.hotel_a, p.hotel_b]) await notify(q, h, "partner_ended", { hotel_ar: "إدارة المنصة", hotel_en: "The platform" }, "/app/partners", "partner.view");
    await audit(q, byUser(a), "partner.ended_by_platform", "partnership", id);
  });
}
