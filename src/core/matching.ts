import { distanceKm, type Point } from "./geo";

export type MatchRequest = {
  hotelId: string; cityId: string; origin: Point; radiusKm: number; minStars: number; rooms: number; guests: number;
  roomKind: string; budgetPerRoom: number; needs: string[];
};
export type SenderPrefs = { maxRadiusKm: number; minPartnerStars: number; relationship: "any" | "preferred_first" | "preferred_only" };
export type Candidate = {
  id: string; status: string; cityId: string; point: Point; stars: number; accepting: boolean; amenities: string[];
  partnership: "active" | "pending" | "none"; preferred: boolean; blocked: boolean;
  /** free = rooms not already committed through NuzulLink for these dates; the hotel still confirms by hand */
  rooms: { kind: string; capacity: number; free: number; basePrice: number }[];
};
export type Reason =
  | "not_verified" | "blocked" | "not_partner" | "not_preferred" | "not_accepting" | "other_city" | "too_far"
  | "low_category" | "no_rooms" | "no_capacity";
export type Match = {
  id: string; eligible: boolean; reasons: Reason[]; score: number; distanceKm: number;
  parts: { distance: number; category: number; budget: number; room: number; needs: number; partner: number };
  fromPrice: number | null; missing: string[];
};

export const WEIGHTS = { distance: 30, category: 15, budget: 20, room: 10, needs: 10, partner: 15 };

/** Hard rules decide who may receive a request at all; the weighted score only orders those who may. */
export function matchHotel(req: MatchRequest, prefs: SenderPrefs, c: Candidate): Match {
  const reasons: Reason[] = [];
  const km = distanceKm(req.origin, c.point);
  const radius = Math.min(req.radiusKm, prefs.maxRadiusKm);
  if (c.id === req.hotelId || c.status !== "verified") reasons.push("not_verified");
  if (c.blocked) reasons.push("blocked");
  if (c.partnership !== "active") reasons.push("not_partner");
  else if (prefs.relationship === "preferred_only" && !c.preferred) reasons.push("not_preferred");
  if (!c.accepting) reasons.push("not_accepting");
  if (c.cityId !== req.cityId) reasons.push("other_city");
  if (km > radius) reasons.push("too_far");
  if (c.stars < Math.max(req.minStars, prefs.minPartnerStars)) reasons.push("low_category");

  const perRoom = Math.ceil(req.guests / req.rooms);
  const withStock = c.rooms.filter((r) => r.free >= req.rooms);
  const fits = withStock.filter((r) => r.capacity >= perRoom);
  if (!withStock.length) reasons.push("no_rooms");
  else if (!fits.length) reasons.push("no_capacity");

  const sameKind = fits.filter((r) => req.roomKind === "any" || r.kind === req.roomKind);
  const pool = sameKind.length ? sameKind : fits;
  const from = pool.length ? Math.min(...pool.map((r) => r.basePrice)) : null;
  const missing = req.needs.filter((n) => !c.amenities.includes(n));
  const ratio = from === null ? 9 : from / req.budgetPerRoom;
  const parts = {
    distance: WEIGHTS.distance * Math.max(0, 1 - km / Math.max(radius, 1)),
    category: WEIGHTS.category * (c.stars >= req.minStars ? (c.stars === req.minStars ? 1 : 0.8) : 0),
    budget: WEIGHTS.budget * (ratio <= 1 ? 1 : Math.max(0, 1 - (ratio - 1) * 2.5)),
    room: sameKind.length ? WEIGHTS.room : 0,
    needs: WEIGHTS.needs * (req.needs.length ? 1 - missing.length / req.needs.length : 1),
    partner: c.partnership === "active" ? WEIGHTS.partner * (c.preferred ? 1 : 0.5) : 0,
  };
  const score = Math.round(Object.values(parts).reduce((a, b) => a + b, 0));
  return { id: c.id, eligible: reasons.length === 0, reasons, score, distanceKm: Math.round(km * 10) / 10, parts, fromPrice: from, missing };
}

export function rankHotels(req: MatchRequest, prefs: SenderPrefs, list: (Candidate & { [k: string]: any })[]) {
  const tier = (c: Candidate) => (prefs.relationship === "preferred_first" && c.preferred ? 1 : 0);
  return list
    .filter((c) => c.id !== req.hotelId)
    .map((c) => ({ ...matchHotel(req, prefs, c), tier: tier(c) }))
    .sort((a, b) => Number(b.eligible) - Number(a.eligible) || b.tier - a.tier || b.score - a.score || a.distanceKm - b.distanceKm);
}
