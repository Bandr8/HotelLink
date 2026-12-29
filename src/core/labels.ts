export type L = { ar: string; en: string };
const l = (ar: string, en: string): L => ({ ar, en });

export const ROOM_KINDS: Record<string, L> = {
  standard: l("غرفة بسرير مزدوج", "Double room"), twin: l("غرفة بسريرين", "Twin room"), family: l("غرفة عائلية", "Family room"),
  suite: l("جناح", "Suite"), apartment: l("شقة فندقية", "Serviced apartment"),
};
export const AMENITIES: Record<string, L> = {
  parking: l("مواقف سيارات", "Parking"), wifi: l("إنترنت", "Wi-Fi"), pool: l("مسبح", "Pool"), gym: l("نادٍ رياضي", "Gym"),
  accessible: l("تجهيزات لذوي الإعاقة", "Accessible"), family_floor: l("طابق للعائلات", "Family floor"), prayer: l("مصلى", "Prayer room"),
  airport: l("نقل المطار", "Airport transfer"), meeting: l("قاعات اجتماعات", "Meeting rooms"), late_checkin: l("دخول متأخر", "Late check-in"),
  kids: l("منطقة أطفال", "Kids area"), restaurant: l("مطعم", "Restaurant"),
};
export const CATEGORIES: Record<string, L> = { hotel: l("فندق", "Hotel"), resort: l("منتجع", "Resort"), serviced_apartments: l("شقق مخدومة", "Serviced apartments") };
export const BREAKFAST: Record<string, L> = { none: l("دون إفطار", "No breakfast"), included: l("الإفطار مشمول", "Breakfast included"), extra: l("الإفطار برسوم إضافية", "Breakfast at extra cost") };

export type Tone = "neutral" | "info" | "wait" | "good" | "bad" | "gold";
type S = L & { tone: Tone };
const s = (ar: string, en: string, tone: Tone): S => ({ ar, en, tone });
export const STATUS: Record<string, Record<string, S>> = {
  referral: {
    draft: s("مسودة", "Draft", "neutral"), submitted: s("مُرسل", "Submitted", "info"), searching: s("البحث عن فنادق", "Searching for hotels", "wait"),
    offers_received: s("وصلت عروض", "Offers received", "info"), sent_to_guest: s("بانتظار الضيف", "With the guest", "gold"), booked: s("محجوز", "Booked", "good"),
    expired: s("منتهي", "Expired", "neutral"), cancelled: s("ملغى", "Cancelled", "bad"),
  },
  recipient: { sent: s("بانتظار الرد", "Awaiting reply", "info"), viewed: s("اطّلع على الطلب", "Viewed", "info"), offered: s("قدّم عرضًا", "Offered", "good"), declined: s("اعتذر عن الطلب", "Declined", "bad"), closed: s("مغلق", "Closed", "neutral") },
  offer: { new: s("جديد", "New", "gold"), review: s("قيد المراجعة", "Under review", "info"), accepted: s("مقبول", "Accepted", "good"), rejected: s("مرفوض", "Not chosen", "bad"), expired: s("منتهي", "Expired", "neutral"), withdrawn: s("مسحوب", "Withdrawn", "neutral") },
  booking: {
    pending_availability: s("بانتظار تأكيد التوفر", "Pending availability confirmation", "wait"), awaiting_payment: s("بانتظار الدفع", "Awaiting payment", "gold"),
    paid: s("نجح الدفع", "Payment successful", "info"), confirmed: s("حجز مؤكّد", "Booking confirmed", "good"), checked_in: s("الضيف مقيم", "Guest in house", "good"), cancelled: s("ملغى", "Cancelled", "bad"),
    refunded: s("مُسترد", "Refunded", "neutral"), completed: s("مكتمل", "Completed", "good"),
  },
  payment: { initiated: s("بدأ الدفع", "Initiated", "wait"), succeeded: s("مدفوع", "Paid", "good"), failed: s("فاشل", "Failed", "bad"), refunded: s("مُسترد", "Refunded", "neutral"), partially_refunded: s("استرداد جزئي", "Partially refunded", "neutral") },
  refund: { pending: s("قيد التنفيذ", "Pending", "wait"), succeeded: s("تم", "Done", "good"), failed: s("فشل", "Failed", "bad") },
  commission: { pending: s("معلقة", "Pending", "wait"), eligible: s("مستحقة", "Eligible", "info"), approved: s("معتمدة", "Approved", "gold"), paid: s("مدفوعة", "Paid", "good"), cancelled: s("ملغاة", "Cancelled", "bad"), disputed: s("متنازع عليها", "Disputed", "bad") },
  hotel: { pending: s("بانتظار التوثيق", "Pending verification", "wait"), verified: s("موثّق", "Verified", "good"), rejected: s("مرفوض", "Rejected", "bad"), suspended: s("معلّق", "Suspended", "bad") },
  partnership: { pending: s("دعوة معلقة", "Invitation pending", "wait"), active: s("شراكة نشطة", "Active partner", "good"), rejected: s("مرفوضة", "Declined", "bad"), ended: s("منتهية", "Ended", "neutral"), none: s("لا شراكة", "No partnership", "neutral") },
  dispute: { open: s("مفتوح", "Open", "wait"), under_review: s("قيد المراجعة", "Under review", "info"), resolved: s("قُبل", "Upheld", "good"), rejected: s("رُفض", "Rejected", "bad") },
};
/** Where an offer stands. It is new until the referring hotel has opened it; `grace` keeps the word on that hotel's own first look. */
export const offerState = (o: { status: string; expires_at: Date | string; seen_at?: Date | string | null }, grace = 0) =>
  o.status !== "active" ? o.status : new Date(o.expires_at) <= new Date() ? "expired" : o.seen_at && Date.now() - new Date(o.seen_at).getTime() >= grace ? "review" : "new";
export const DISPUTE_KINDS: Record<string, L> = {
  commission_amount: l("قيمة العمولة", "Commission amount"), stay_not_completed: l("الإقامة لم تكتمل", "Stay not completed"), refund: l("استرداد", "Refund"), service: l("جودة الخدمة", "Service quality"), other: l("أخرى", "Other"),
};
export const MATCH_REASONS: Record<string, L> = {
  not_verified: l("غير موثّق", "Not verified"), blocked: l("محظور", "Blocked"), not_partner: l("ليس شريكًا", "Not a partner"), not_preferred: l("ليس ضمن المفضلين", "Not a preferred partner"),
  not_accepting: l("لا يستقبل إحالات الآن", "Not accepting referrals"), other_city: l("في مدينة أخرى", "Another city"), too_far: l("خارج النطاق", "Outside the radius"),
  low_category: l("تصنيف أقل من المطلوب", "Below the required category"), no_rooms: l("عدد الغرف غير كافٍ", "Not enough rooms"), no_capacity: l("سعة الغرف لا تكفي", "Rooms are too small"),
};
export const PAY_METHODS: Record<string, L> = { mada: l("مدى", "mada"), applepay: l("Apple Pay", "Apple Pay"), visa: l("Visa", "Visa"), mastercard: l("Mastercard", "Mastercard") };
export const RATE_KINDS: Record<string, L> = { percentage: l("نسبة مئوية", "Percentage"), fixed_booking: l("مبلغ ثابت لكل حجز", "Fixed per booking"), fixed_room_night: l("مبلغ ثابت لكل ليلة غرفة", "Fixed per room-night") };
