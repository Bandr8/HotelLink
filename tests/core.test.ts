import { describe, expect, it } from "vitest";
import { checkTerms, guestDiscount, refundDue, splitBooking, vatIncluded, type Terms } from "@/core/commission";
import { matchHotel, type Candidate, type MatchRequest, type SenderPrefs } from "@/core/matching";
import { distanceKm } from "@/core/geo";
import { checkInMoment } from "@/core/dates";
import { offerState } from "@/core/labels";
import { emailHtml } from "@/server/notify";

const T: Terms = { commission_kind: "percentage", commission_value: 1000, fee_kind: "percentage", fee_value: 300, discount_kind: "percentage", discount_value: 500, base: "gross", eligible_on: "completion", eligibility_days: 0 };
describe("commission maths", () => {
  it("splits the worked example and always adds up", () => {
    expect(splitBooking(T, 288000, 3, 2, 1500)).toEqual({ base: 288000, commission: 28800, fee: 8640, net: 250560 });
    for (let total = 1; total < 5000; total += 37) {
      const s = splitBooking({ ...T, commission_value: 1234, fee_value: 377, base: "net_of_vat" }, total, 1, 1, 1500);
      expect(s.commission + s.fee + s.net).toBe(total);
    }
  });
  it("supports fixed rates and VAT-exclusive bases", () => {
    expect(splitBooking({ ...T, commission_kind: "fixed_room_night", commission_value: 5000 }, 288000, 3, 2, 1500).commission).toBe(30000);
    expect(splitBooking({ ...T, commission_kind: "fixed_booking", commission_value: 5000 }, 288000, 3, 2, 1500).commission).toBe(5000);
    expect(vatIncluded(115000, 1500)).toBe(15000);
    expect(splitBooking({ ...T, base: "net_of_vat" }, 115000, 1, 1, 1500).commission).toBe(10000);
  });
  it("refuses terms larger than the booking or above the cap", () => {
    expect(() => splitBooking({ ...T, commission_kind: "fixed_booking", commission_value: 999999 }, 1000, 1, 1, 1500)).toThrow(/agreement_exceeds_booking/);
    expect(() => checkTerms({ ...T, commission_value: 3900 }, 4000)).toThrow(/terms_over_cap/);
  });
});
describe("guest discount", () => {
  it("comes out of the host's share and leaves the commission and fee whole", () => {
    const off = guestDiscount(T, 48000, 48000, 3, 2), s = splitBooking(T, 288000, 3, 2, 1500, off);
    expect(off).toBe(14400);
    expect(s).toEqual({ base: 288000, commission: 28800, fee: 8640, net: 236160 });
    expect(s.commission + s.fee + s.net + off).toBe(288000);
  });
  it("never applies above the hotel's registered price", () => {
    expect(guestDiscount(T, 48001, 48000, 3, 2)).toBe(0);
    expect(guestDiscount({ ...T, discount_value: 0 }, 40000, 48000, 3, 2)).toBe(0);
    expect(guestDiscount({ ...T, discount_kind: "fixed_room_night", discount_value: 1000 }, 48000, 48000, 3, 2)).toBe(6000);
  });
  it("counts towards the cap", () => {
    expect(() => checkTerms({ ...T, commission_value: 2000, fee_value: 1000, discount_value: 1100 }, 4000)).toThrow(/terms_over_cap/);
    expect(() => checkTerms({ ...T, commission_value: 2000, fee_value: 1000, discount_value: 1000 }, 4000)).not.toThrow();
  });
});
describe("offer states", () => {
  const later = new Date(Date.now() + 36e5), ago = (s: number) => new Date(Date.now() - s * 1000);
  it("names each state from the stored facts", () => {
    expect(offerState({ status: "active", expires_at: later, seen_at: null })).toBe("new");
    expect(offerState({ status: "active", expires_at: later, seen_at: ago(5) }, 60_000)).toBe("new");
    expect(offerState({ status: "active", expires_at: later, seen_at: ago(90) }, 60_000)).toBe("review");
    expect(offerState({ status: "active", expires_at: ago(1), seen_at: ago(90) })).toBe("expired");
    expect(offerState({ status: "accepted", expires_at: ago(1) })).toBe("accepted");
  });
});
describe("cancellation policy", () => {
  const o = { cancel_policy: "free_until", free_cancel_hours: 24, late_cancel_penalty: "first_night", nights: 2 }, ci = checkInMoment("2027-01-10");
  it("honours the free window to the minute", () => {
    expect(refundDue(o, 273600, ci, new Date("2027-01-09T15:00:00+03:00"))).toBe(273600);
    expect(refundDue(o, 273600, ci, new Date("2027-01-09T15:01:00+03:00"))).toBe(136800);
    expect(refundDue({ ...o, late_cancel_penalty: "full" }, 273600, ci, new Date("2027-01-10T00:00:00+03:00"))).toBe(0);
    expect(refundDue({ ...o, cancel_policy: "non_refundable" }, 273600, ci, new Date("2027-01-01"))).toBe(0);
  });
});
describe("matching", () => {
  const req: MatchRequest = { hotelId: "me", cityId: "riyadh", origin: { lat: 24.69, lng: 46.68 }, radiusKm: 15, minStars: 4, rooms: 3, guests: 6, roomKind: "any", budgetPerRoom: 50000, needs: ["pool"] };
  const prefs: SenderPrefs = { maxRadiusKm: 25, minPartnerStars: 1, relationship: "any" };
  const c: Candidate = { id: "x", status: "verified", cityId: "riyadh", point: { lat: 24.70, lng: 46.69 }, stars: 4, accepting: true, amenities: ["pool"], partnership: "active", preferred: false, blocked: false, rooms: [{ kind: "standard", capacity: 2, free: 5, basePrice: 45000 }] };
  const why = (x: Partial<Candidate>, r = req, p = prefs) => matchHotel(r, p, { ...c, ...x }).reasons;
  it("accepts a suitable partner", () => expect(matchHotel(req, prefs, c)).toMatchObject({ eligible: true, reasons: [] }));
  it("applies every hard rule", () => {
    expect(why({ status: "suspended" })).toContain("not_verified");
    expect(why({ blocked: true })).toContain("blocked");
    expect(why({ partnership: "none" })).toContain("not_partner");
    expect(why({}, req, { ...prefs, relationship: "preferred_only" })).toContain("not_preferred");
    expect(why({ accepting: false })).toContain("not_accepting");
    expect(why({ cityId: "jeddah" })).toContain("other_city");
    expect(why({ point: { lat: 24.95, lng: 46.69 } })).toContain("too_far");
    expect(why({}, req, { ...prefs, maxRadiusKm: 1 })).toContain("too_far");
    expect(why({ stars: 3 })).toContain("low_category");
    expect(why({ rooms: [{ ...c.rooms[0], free: 2 }] })).toContain("no_rooms");
    expect(why({}, { ...req, guests: 9 })).toContain("no_capacity");
  });
  it("ranks budget, needs and preference", () => {
    const base = matchHotel(req, prefs, c).score;
    expect(matchHotel(req, prefs, { ...c, preferred: true }).score).toBeGreaterThan(base);
    expect(matchHotel(req, prefs, { ...c, amenities: [] }).score).toBeLessThan(base);
    expect(matchHotel(req, prefs, { ...c, rooms: [{ ...c.rooms[0], basePrice: 65000 }] }).score).toBeLessThan(base);
  });
  it("measures distance", () => expect(distanceKm({ lat: 24.7136, lng: 46.6753 }, { lat: 21.5433, lng: 39.1728 })).toBeCloseTo(847, -1));
});

describe("branded email", () => {
  it("escapes what hotels type and only links real addresses", () => {
    const html = emailHtml("موضوع", `عرض من <img src=x onerror=alert(1)>\nOffer from "A" & B\n\nhttps://example.test/app?a=1&b=2`);
    expect(html).not.toContain("<img");
    expect(html).toContain("&#60;img src=x");
    expect(html).toContain('href="https://example.test/app?a=1&#38;b=2"');
    expect(emailHtml("x", "javascript:alert(1)")).not.toContain("href");
  });
});
