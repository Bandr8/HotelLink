"use server";
import { cookies, headers } from "next/headers";
import { ZodError, z } from "zod";
import type { Result } from "@/components/client";
import { AppError, rateLimit, type Actor } from "@/server/core";
import { clientIp, COOKIE, currentActor, DEMO, getDb, getT, origin } from "@/server/web";
import * as auth from "@/server/auth";
import * as H from "@/server/hotels";
import * as P from "@/server/partners";
import * as R from "@/server/referrals";
import * as O from "@/server/offers";
import * as K from "@/server/links";
import * as B from "@/server/bookings";
import * as C from "@/server/commissions";
import * as Ad from "@/server/admin";
import { LOCKED, visitor } from "@/server/lock";
import { getProvider, sandboxResult } from "@/server/payments";
import { notify } from "@/server/notify";
import { DEMO_USERS, demoAnswers, demoDesk, resetDemo } from "@/server/demo";
import type { Database } from "@/server/db";

async function guard(fn: () => Promise<Result>): Promise<Result> {
  try {
    return await fn();
  } catch (e) {
    const { t } = await getT();
    if (e instanceof AppError) return { ok: false, error: t(e.ar, e.en) };
    if (e instanceof ZodError) {
      const fields: Record<string, string> = {};
      for (const i of e.issues) fields[String(i.path[0] ?? "")] ??= i.message === "phone" ? t("رقم جوال غير صحيح، مثال: 0512345678", "Invalid phone number, for example 0512345678") : i.message === "cr" ? t("السجل التجاري 10 أرقام", "The commercial registration has 10 digits") : t("تحقق من هذا الحقل", "Check this field");
      return { ok: false, error: t("بعض الحقول تحتاج مراجعة.", "Some fields need attention."), fields };
    }
    console.error(e);
    return { ok: false, error: t("حدث خطأ غير متوقع ولم يُحفظ شيء. أعد المحاولة.", "Something went wrong and nothing was saved. Try again.") };
  }
}
const signedIn = (fn: (d: Database, a: Actor) => Promise<Result>) =>
  guard(async () => {
    const a = await currentActor();
    if (!a) throw new AppError("signed_out", "انتهت الجلسة. سجّل الدخول من جديد.", "Your session has ended. Sign in again.");
    if (a.mustChange) throw new AppError("must_change", "غيّر كلمة المرور المؤقتة أولًا.", "Change your temporary password first.");
    return fn(await getDb(), a);
  });
/** For what every visitor of the public demo shares. Everything outside the referral journey itself goes through here. */
const shared = (fn: (d: Database, a: Actor) => Promise<Result>) =>
  signedIn((d, a) => {
    if (visitor(a)) throw new AppError("demo_locked", "هذه نسخة عرض عامة يستخدمها الجميع، فالحفظ هنا موقوف لحسابات الزوار.", "This public demo is shared by everyone, so visitor accounts cannot save changes here.");
    return fn(d, a);
  });
const said = async (ar: string, en: string, more: Partial<Result> = {}): Promise<Result> => ({ ok: true, message: (await getT()).t(ar, en), ...more });
const s = (fd: FormData, k: string) => String(fd.get(k) ?? "");
const on = (fd: FormData, k: string) => fd.get(k) === "on" || fd.get(k) === "1";
const obj = (fd: FormData, lists: string[] = [], bools: string[] = []) => {
  const o: Record<string, unknown> = {};
  for (const [k, v] of fd) if (typeof v === "string" && !k.startsWith("$")) o[k] = v;
  for (const k of lists) o[k] = fd.getAll(k).map(String);
  for (const k of bools) o[k] = on(fd, k);
  return o;
};

// ---------- Session ----------
async function openSession(who: { email: string; password: string } | { id: string; hotelId?: string }) {
  const d = await getDb(), ip = await clientIp(), ua = (await headers()).get("user-agent");
  const r = "id" in who ? await auth.startSession(d, who.id, ip, ua, who.hotelId) : await auth.login(d, who.email, who.password, ip, ua);
  (await cookies()).set(COOKIE, r.token, { httpOnly: true, sameSite: "lax", secure: (await origin()).startsWith("https"), path: "/", maxAge: auth.SESSION_HOURS * 3600 });
  return r;
}
export async function loginAction(fd: FormData) {
  return guard(async () => ({ ok: true, redirect: (await openSession({ email: s(fd, "email"), password: s(fd, "password") })).platform ? "/admin" : "/app" }));
}
export async function demoLogin(key: string, _fd: FormData) {
  return guard(async () => {
    const x = DEMO() && DEMO_USERS.find((x) => x.key === key);
    const u = x && (await (await getDb()).one("select id from users where email=$1", [x.email]));
    if (!u) throw new AppError("demo_only", "متاح في وضع العرض فقط.", "Available in demo mode only.");
    return { ok: true, redirect: (await openSession({ id: u.id })).platform ? "/admin" : "/app" };
  });
}
const inApp = (path: string) => /^\/app(\/[\w/-]*)?$/.test(path);
/** One account can work for several hotels. It sees one of them at a time. */
export async function hotelSwitch(hotelId: string, path: string, _fd: FormData) {
  return guard(async () => {
    const a = await currentActor();
    if (!a) return { ok: false, redirect: "/login" };
    await auth.switchHotel(await getDb(), a, hotelId, (await cookies()).get(COOKIE)!.value);
    return { ok: true, redirect: inApp(path) ? path : "/app" };
  });
}
/** Demo only: continue at the other hotel of the same referral, so one person can show the whole journey. The account stays the same where it works for both. */
export async function demoAs(hotelId: string, path: string, _fd: FormData) {
  return guard(async () => {
    const u = DEMO() ? await demoDesk(await getDb(), hotelId) : null;
    if (!u || !inApp(path)) throw new AppError("demo_only", "متاح لفنادق العرض التجريبي فقط.", "Available for the demo hotels only.");
    const a = await currentActor();
    if (a && a.userId === u.id) await auth.switchHotel(await getDb(), a, hotelId, (await cookies()).get(COOKIE)!.value);
    else await openSession({ id: u.id, hotelId });
    return { ok: true, redirect: path };
  });
}
export async function demoReplies(id: string, _fd: FormData) {
  return signedIn(async (d, a) => {
    if (!DEMO()) throw new AppError("demo_only", "متاح في وضع العرض فقط.", "Available in demo mode only.");
    await demoAnswers(d, a, id);
    return said("وصلت عروض الفنادق التجريبية.", "The demo hotels sent their offers.");
  });
}
export async function logoutAction(_fd: FormData) {
  return guard(async () => {
    const c = await cookies();
    const t = c.get(COOKIE)?.value;
    if (t) await auth.logout(await getDb(), t);
    c.delete(COOKIE);
    return { ok: true, redirect: "/login" };
  });
}
export async function passwordAction(fd: FormData) {
  return guard(async () => {
    const a = await currentActor();
    if (!a) return { ok: false, redirect: "/login" };
    if (visitor(a)) throw new AppError("demo_locked", "كلمات مرور حسابات العرض ثابتة حتى يدخل بها الجميع.", "Demo account passwords stay fixed so that everyone can use them.");
    if (s(fd, "next") !== s(fd, "again")) throw new AppError("mismatch", "كلمتا المرور غير متطابقتين.", "The two passwords do not match.");
    await auth.changePassword(await getDb(), a, s(fd, "current"), s(fd, "next"), (await cookies()).get(COOKIE)!.value);
    return said("تغيّرت كلمة المرور وأُغلقت الجلسات الأخرى.", "Password changed. Other sessions were signed out.");
  });
}

// ---------- Public ----------
export async function registerAction(fd: FormData) {
  return guard(async () => {
    const d = await getDb();
    await rateLimit(d, `register:${await clientIp()}`, 10, 3600);
    const rooms = JSON.parse(s(fd, "rooms") || "[]");
    await H.registerHotel(d, { ...obj(fd, ["amenities"]), rooms }, await clientIp());
    await openSession({ email: s(fd, "email"), password: s(fd, "password") });
    return said("وصل طلبكم إلى فريق التوثيق.", "Your application reached the verification team.", { redirect: "/app" });
  });
}
export async function contactAction(fd: FormData) {
  return guard(async () => {
    const d = await getDb();
    await rateLimit(d, `contact:${await clientIp()}`, 5, 3600);
    const v = z.object({ name: z.string().trim().min(2).max(120), email: z.email().max(200), hotel: z.string().trim().max(120), message: z.string().trim().min(10).max(2000) }).parse(obj(fd));
    await d.query("insert into contact_messages(name,email,hotel,message) values ($1,$2,$3,$4)", [v.name, v.email, v.hotel || null, v.message]);
    await notify(d, null, "contact_message", { name: LOCKED() ? "زائر" : v.name }, "/admin/settings?tab=messages", "admin.settings");
    // The public demo has no team behind it and is cleared every day, so it does not promise an answer.
    if (LOCKED()) return said("حُفظت رسالتك للتجربة فقط. هذه نسخة عرض ولا يصلك منها رد.", "Saved for the demo only. Nobody replies from this copy.");
    return said("وصلت رسالتك، وسنرد على بريدك.", "Your message arrived. We will reply by email.");
  });
}

// ---------- Hotel ----------
export async function profileAction(fd: FormData) { return shared(async (d, a) => { await H.updateProfile(d, a, obj(fd, ["amenities"])); return said("حُفظ ملف الفندق.", "Hotel profile saved."); }); }
export async function roomAction(id: string | null, fd: FormData) { return shared(async (d, a) => { await H.saveRoomType(d, a, id, obj(fd)); return said("حُفظ نوع الغرفة.", "Room type saved."); }); }
export async function roomToggle(id: string, _fd: FormData) { return shared(async (d, a) => { await H.toggleRoomType(d, a, id); return said("تغيّرت حالة نوع الغرفة.", "Room type updated."); }); }
export async function photoAction(kind: "photo" | "logo", fd: FormData) {
  return shared(async (d, a) => {
    const f = fd.get("file");
    if (!(f instanceof File) || !f.size) throw new AppError("no_file", "اختر صورة أولًا.", "Choose an image first.");
    await H.addPhoto(d, a, kind, Buffer.from(await f.arrayBuffer()));
    return said("أُضيفت الصورة.", "Image added.");
  });
}
export async function photoDelete(id: string, _fd: FormData) { return shared(async (d, a) => { await H.deletePhoto(d, a, id); return said("حُذفت الصورة.", "Image deleted."); }); }
export async function preferencesAction(fd: FormData) { return shared(async (d, a) => { await H.updatePreferences(d, a, obj(fd, [], ["accepting_referrals", "email_notifications"])); return said("حُفظت الإعدادات.", "Settings saved."); }); }
export async function staffAdd(fd: FormData) { return shared(async (d, a) => { const secret = await H.addStaff(d, a, obj(fd)); return said("أُضيف الموظف.", "Staff member added.", { secret }); }); }
export async function staffUpdate(id: string, active: boolean | null, fd: FormData) { return shared(async (d, a) => { await H.updateStaff(d, a, id, { role: s(fd, "role") || undefined, active: active ?? undefined }); return said("حُفظ التغيير.", "Change saved."); }); }

export async function partnerInvite(id: string, fd: FormData) { return signedIn(async (d, a) => { await P.invitePartner(d, a, id, s(fd, "message")); return said("أُرسلت الدعوة.", "Invitation sent."); }); }
export async function partnerRespond(id: string, accept: boolean, _fd: FormData) { return signedIn(async (d, a) => { await P.respondPartner(d, a, id, accept); return accept ? said("أصبحتما شريكين.", "You are now partners.") : said("رُفضت الدعوة.", "Invitation declined."); }); }
export async function partnerEnd(id: string, _fd: FormData) { return shared(async (d, a) => { await P.endPartner(d, a, id); return said("أُنهيت الشراكة.", "Partnership ended."); }); }
export async function partnerPref(id: string, change: "prefer" | "unprefer" | "block" | "unblock", _fd: FormData) { return (change === "block" || change === "unblock" ? shared : signedIn)(async (d, a) => { await P.setPartnerPreference(d, a, id, change); return said("حُفظ التفضيل.", "Preference saved."); }); }

const refInput = (fd: FormData) => obj(fd, ["needs", "recipients"], ["consent"]);
export async function referralPreview(fd: FormData): Promise<{ ok: true; data: R.MatchList } | { ok: false; error: string }> {
  let data: R.MatchList | undefined;
  const r = await signedIn(async (d, a) => { data = await R.previewMatches(d, a, refInput(fd)); return { ok: true }; });
  return r.ok ? { ok: true, data: data! } : { ok: false, error: r.error ?? "" };
}
export async function referralSave(id: string | null, fd: FormData) {
  return signedIn(async (d, a) => {
    const draft = s(fd, "_intent") === "draft";
    const r = await R.saveReferral(d, a, refInput(fd), { draft, id });
    if (draft) return said("حُفظت المسودة.", "Draft saved.", { redirect: "/app/referrals?status=draft" });
    return r.sent
      ? said(`أُرسل الطلب ${r.code}.`, `Request ${r.code} was sent.`, { redirect: `/app/referrals/${r.id}` })
      : said(`سُجّل الطلب ${r.code}، ولم يوجد شريك مؤهل بعد.`, `Request ${r.code} was recorded, but no partner is eligible yet.`, { redirect: `/app/referrals/${r.id}` });
  });
}
export async function referralAdd(id: string, fd: FormData) { return signedIn(async (d, a) => { await R.addRecipients(d, a, id, fd.getAll("recipients").map(String)); return said("أُرسل الطلب إلى الفنادق المختارة.", "The request was sent to the chosen hotels."); }); }
export async function referralCancel(id: string, fd: FormData) { return signedIn(async (d, a) => { await R.cancelReferral(d, a, id, s(fd, "reason")); return said("أُلغي الطلب.", "Request cancelled."); }); }
export async function referralShare(id: string, offers: string[], _fd: FormData) { return signedIn(async (d, a) => { await K.shareWithGuest(d, a, id, [offers].flat().slice(0, 20).map(String)); return said("الرابط جاهز لإرساله إلى الضيف.", "The link is ready to send to the guest.", { redirect: `/app/referrals/${id}` }); }); }
export async function linkRevoke(id: string, _fd: FormData) { return signedIn(async (d, a) => { await K.revokeLink(d, a, id); return said("أُوقف الرابط.", "Link revoked."); }); }
export async function incomingDecline(id: string, fd: FormData) { return signedIn(async (d, a) => { await R.declineIncoming(d, a, id, s(fd, "reason")); return said("أُبلغ الفندق المحيل باعتذاركم.", "The referring hotel was told you declined."); }); }
export async function offerSave(referral: string, offer: string | null, fd: FormData) {
  return signedIn(async (d, a) => {
    await O.submitOffer(d, a, referral, obj(fd, ["includes"], ["confirmed"]), offer);
    return offer ? said("حُدّث العرض.", "Offer updated.", { redirect: `/app/inbox/${referral}` }) : said("أُرسل العرض إلى الفندق المحيل.", "Offer sent to the referring hotel.", { redirect: `/app/inbox/${referral}` });
  });
}
export async function offerWithdraw(id: string, _fd: FormData) { return signedIn(async (d, a) => { await O.withdrawOffer(d, a, id); return said("سُحب العرض.", "Offer withdrawn."); }); }
export async function bookingConfirm(id: string, _fd: FormData) { return signedIn(async (d, a) => { await B.confirmBooking(d, a, id); return said("تم التأكيد.", "Confirmed."); }); }
export async function bookingCheckIn(id: string, _fd: FormData) { return signedIn(async (d, a) => { await B.checkInBooking(d, a, id); return said("سُجّل وصول الضيف، وأُبلغ الفندق المحيل.", "Arrival recorded. The referring hotel was told."); }); }
export async function bookingComplete(id: string, _fd: FormData) { return signedIn(async (d, a) => { await B.completeBooking(d, a, id); return said("سُجّلت المغادرة، واكتملت الإقامة.", "Departure recorded. The stay is complete."); }); }
export async function bookingRef(id: string, fd: FormData) { return signedIn(async (d, a) => { await B.setConfirmationRef(d, a, id, s(fd, "ref")); return said("حُفظ رقم التأكيد.", "Reference saved."); }); }
export async function bookingCancel(id: string, kind: "guest_request" | "hotel_fault" | "no_show", fd: FormData) { return signedIn(async (d, a) => { await B.hotelCancel(d, a, id, kind, s(fd, "reason")); return said("سُجّل الإلغاء.", "Cancellation recorded."); }); }
export async function disputeOpen(id: string, fd: FormData) { return signedIn(async (d, a) => { await C.openDispute(d, a, id, obj(fd)); return said("فُتح النزاع، والعمولة معلّقة حتى القرار.", "Dispute opened. The commission is on hold until a decision."); }); }
export async function markRead(_fd: FormData) {
  return signedIn(async (d, a) => {
    await d.query(`insert into notification_reads(notification_id,user_id) select n.id,$1 from notifications n where n.hotel_id is not distinct from $2::uuid and (n.permission is null or n.permission = any($3)) on conflict do nothing`, [a.userId, a.hotelId, [...a.perms]]);
    return { ok: true };
  });
}

// ---------- Platform ----------
export async function hotelDecide(id: string, decision: "verified" | "rejected" | "suspended", fd: FormData) { return signedIn(async (d, a) => { if (visitor(a) && !(await d.one("select 1 from hotels where id::text=$1 and is_demo and status='pending'", [id]))) throw new AppError("demo_locked", "في نسخة العرض العامة يمكن للزائر توثيق الفندق التجريبي المعلّق فقط.", "In the public demo a visitor can only decide on the pending demo hotel."); await H.decideHotel(d, a, id, decision, s(fd, "reason")); return said("حُفظ القرار وأُبلغ الفندق.", "Decision saved and the hotel was notified."); }); }
export async function hotelAdminEdit(id: string, fd: FormData) { return shared(async (d, a) => { await H.adminEditHotel(d, a, id, obj(fd)); return said("حُفظت البيانات.", "Details saved."); }); }
export async function partnershipEnd(id: string, _fd: FormData) { return shared(async (d, a) => { await P.adminEndPartner(d, a, id); return said("أُنهيت الشراكة.", "Partnership ended."); }); }
export async function agreementAdd(fd: FormData) { return shared(async (d, a) => { await C.createAgreement(d, a, obj(fd)); return said("سرت الشروط الجديدة على العروض القادمة.", "The new terms apply to offers from now on."); }); }
export async function agreementEnd(id: string, _fd: FormData) { return shared(async (d, a) => { await C.endAgreement(d, a, id); return said("أُنهيت الاتفاقية.", "Agreement ended."); }); }
export async function commissionsApprove(fd: FormData) { return signedIn(async (d, a) => { const n = await C.approveCommissions(d, a, fd.getAll("ids").map(String)); return said(`اعتُمدت ${n} من سجلات العمولة.`, `${n} commission records approved.`); }); }
export async function settlementAdd(kind: "commission" | "payout", hotel: string, mode: "test" | "live", fd: FormData) { return signedIn(async (d, a) => { const c = await C.recordSettlement(d, a, kind, hotel, mode, s(fd, "reference")); return said(`سُجّلت التسوية ${c}.`, `Settlement ${c} recorded.`); }); }
export async function disputeReview(id: string, _fd: FormData) { return signedIn(async (d, a) => { await C.reviewDispute(d, a, id); return said("النزاع قيد المراجعة.", "The dispute is under review."); }); }
export async function disputeDecide(id: string, fd: FormData) { return signedIn(async (d, a) => { await C.decideDispute(d, a, id, { outcome: s(fd, "outcome") as any, upheld: s(fd, "upheld") === "1", resolution: s(fd, "resolution"), amount: Number(s(fd, "amount")) }); return said("سُجّل القرار وأُبلغ الطرفان.", "Decision recorded and both hotels notified."); }); }
export async function adminBookingCancel(id: string, fd: FormData) { return signedIn(async (d, a) => { await B.adminCancel(d, a, id, s(fd, "reason")); return said("أُلغي الحجز وبدأ الاسترداد.", "Booking cancelled and refund started."); }); }
export async function refundRetry(id: string, _fd: FormData) { return signedIn(async (d, a) => { await B.retryRefund(d, a, id); return said("أُعيدت محاولة الاسترداد.", "Refund retried."); }); }
export async function settingsSave(fd: FormData) {
  return shared(async (d, a) => {
    await Ad.saveSettings(d, a, { vat_rate_bps: Math.round(Number(s(fd, "vat")) * 100), payment_window_minutes: Number(s(fd, "payment_window_minutes")), link_hours: Number(s(fd, "link_hours")), max_combined_bps: Math.round(Number(s(fd, "max_combined")) * 100), allow_early_completion: on(fd, "allow_early_completion") });
    return said("حُفظت إعدادات المنصة.", "Platform settings saved.");
  });
}
export async function permissionSet(role: string, perm: string, value: boolean, _fd: FormData) { return shared(async (d, a) => { await Ad.setRolePermission(d, a, role, perm, value); return said("تغيّرت الصلاحية.", "Permission changed."); }); }
export async function userActive(id: string, active: boolean, _fd: FormData) { return shared(async (d, a) => { await Ad.setUserActive(d, a, id, active); return said("حُفظ التغيير.", "Change saved."); }); }
export async function platformUserAdd(fd: FormData) { return shared(async (d, a) => said("أُضيف المستخدم.", "User added.", { secret: await Ad.addPlatformUser(d, a, obj(fd)) })); }
export async function demoReset(_fd: FormData) {
  return shared(async (d, a) => {
    if (!DEMO() || !a.perms.has("admin.settings")) throw new AppError("demo_only", "متاح في وضع العرض فقط.", "Available in demo mode only.");
    await resetDemo(d);
    (await cookies()).delete(COOKIE);
    return said("أُعيدت البيانات التجريبية.", "Demo data restored.", { redirect: "/demo" });
  });
}

// ---------- Guest ----------
/** Opens the gateway's page. In test mode the outcome chosen on the review page is settled at once, through the same code a real gateway uses. */
async function checkout(d: Awaited<ReturnType<typeof getDb>>, token: string, booking: string, fd: FormData): Promise<Result> {
  // Already paid in another tab: show the booking instead of an error.
  if (["paid", "confirmed", "completed"].includes((await B.guestBooking(d, token, booking)).status)) return { ok: true, redirect: `/b/${token}/confirmation` };
  const url = await B.startPayment(d, token, booking, await origin());
  if (getProvider().id !== "sandbox") return { ok: true, redirect: url };
  const res = await sandboxResult(d, url.split("/").pop()!, s(fd, "card") || "success_mada");
  return { ok: true, redirect: (await B.settlePayment(d, "sandbox", res)) === "failed" ? `/b/${token}?payment=${res.failure}` : `/b/${token}/confirmation` };
}
export async function guestSelect(token: string, offer: string, fd: FormData) {
  return guard(async () => {
    const d = await getDb();
    const id = await B.selectOffer(d, token, { ...obj(fd), offer_id: offer, accept: on(fd, "accept") });
    return (await B.guestBooking(d, token, id)).status === "awaiting_payment" ? checkout(d, token, id, fd) : { ok: true, redirect: `/b/${token}` };
  });
}
export async function guestPay(token: string, booking: string, fd: FormData) { return guard(async () => checkout(await getDb(), token, booking, fd)); }
export async function guestAlternative(token: string, fd: FormData) { return guard(async () => { await K.requestAlternative(await getDb(), token, s(fd, "note")); return said("وصل طلبك إلى الفندق.", "Your request reached the hotel.", { redirect: `/b/${token}` }); }); }
export async function guestCancelAction(token: string, booking: string, _fd: FormData) { return guard(async () => { await B.guestCancel(await getDb(), token, booking); return said("أُلغي حجزك.", "Your booking was cancelled.", { redirect: `/b/${token}/confirmation` }); }); }
