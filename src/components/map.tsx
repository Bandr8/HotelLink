"use client";
import { useEffect, useRef, useState } from "react";
import type { Map as LMap, LayerGroup, Marker } from "leaflet";
import { useT } from "./client";

/** `text` is a one or two digit number in a square; `pill` is a longer label, such as a price, printed on the pin itself. */
export type Pin = { id: string; lat: number; lng: number; label: string; tone?: "brand" | "good" | "muted" | "gold"; text?: string; pill?: string };
const TILES = process.env.NEXT_PUBLIC_MAP_TILES || "https://tile.openstreetmap.org/{z}/{x}/{y}.png";

type Side = "top" | "right" | "left" | "bottom";
/** Hotels in one district sit close together, so each label takes the side of its point that covers the fewest others. */
function tidy(m: LMap, marks: Map<string, Marker>) {
  const all = [...marks.values()].flatMap((k) => { const el = k.getElement()?.querySelector<HTMLElement>(".pill"); return el ? [{ el, p: m.latLngToContainerPoint(k.getLatLng()), w: el.offsetWidth, h: el.offsetHeight }] : []; }).sort((a, b) => a.p.y - b.p.y);
  type Box = [number, number, number, number];
  const over = (a: Box, b: Box) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));
  // The zoom buttons count as taken, and a label that would run off the map costs more than one that touches another.
  const taken: Box[] = [[0, 0, 48, 76]], G = 8, size = m.getSize(), view: Box = [4, 4, size.x - 4, size.y - 4];
  for (const { el, p: { x, y }, w, h } of all) {
    const at: [Side, Box][] = [["top", [x - w / 2, y - h - G, x + w / 2, y - G]], ["right", [x + G, y - h / 2, x + G + w, y + h / 2]], ["left", [x - G - w, y - h / 2, x - G, y + h / 2]], ["bottom", [x - w / 2, y + G, x + w / 2, y + G + h]]];
    const cost = ([, b]: [Side, Box], i: number) => i + 3 * (w * h - over(b, view)) + taken.reduce((n, q) => n + over(b, q), 0) + all.reduce((n, q) => n + (q.el === el ? 0 : 6 * over(b, [q.p.x - 4, q.p.y - 4, q.p.x + 4, q.p.y + 4])), 0);
    const best = at.map((c, i) => ({ c, n: cost(c, i) })).sort((a, b) => a.n - b.n)[0].c;
    el.dataset.side = best[0];
    taken.push(best[1]);
  }
}

/** OpenStreetMap by default. Distances never depend on tiles, so the map can fail without affecting matching. */
export function MapView({ pins, circle, onPick, onSelect, selected, height = 320, bare }: { pins: Pin[]; circle?: { lat: number; lng: number; km: number }; onPick?: (p: { lat: number; lng: number }) => void; onSelect?: (id: string | null) => void; selected?: string | null; height?: number | string; bare?: boolean }) {
  const { t } = useT();
  const box = useRef<HTMLDivElement>(null), map = useRef<LMap | null>(null), layer = useRef<LayerGroup | null>(null), marks = useRef(new Map<string, Marker>());
  const pick = useRef(onPick), choose = useRef(onSelect);
  const [ready, setReady] = useState(false), [offline, setOffline] = useState(false);
  pick.current = onPick;
  choose.current = onSelect;
  useEffect(() => {
    let dead = false;
    (async () => {
      const L = (await import("leaflet")).default;
      if (dead || !box.current) return;
      const m = L.map(box.current, { scrollWheelZoom: false, attributionControl: true, zoomSnap: 0.5 }).setView([24.71, 46.67], 11);
      m.attributionControl.setPrefix(false);
      // The tile server only needs to know which site is asking, never the address of the page: a guest's link is private.
      L.tileLayer(TILES, { maxZoom: 19, attribution: "© OpenStreetMap", referrerPolicy: "origin" }).on("tileerror", () => setOffline(true)).on("tileload", () => setOffline(false)).addTo(m);
      m.on("click", (e) => { pick.current?.({ lat: +e.latlng.lat.toFixed(6), lng: +e.latlng.lng.toFixed(6) }); choose.current?.(null); });
      m.on("zoomend", () => tidy(m, marks.current));
      layer.current = L.layerGroup().addTo(m);
      map.current = m;
      setReady(true);
    })();
    return () => { dead = true; map.current?.remove(); map.current = null; };
  }, []);
  const key = JSON.stringify([pins, circle]);
  useEffect(() => {
    if (!ready || !map.current || !layer.current) return;
    let dead = false;
    (async () => {
      const L = (await import("leaflet")).default;
      const g = layer.current, m = map.current;
      if (dead || !g || !m) return;
      g.clearLayers();
      marks.current.clear();
      const pts: [number, number][] = pins.map((p) => [p.lat, p.lng]);
      for (const p of pins) {
        const tip = document.createElement("span"), pin = document.createElement("span");
        tip.textContent = p.label;
        pin.className = `pin pin-${p.tone ?? "brand"}${p.pill ? " pill" : ""}`;
        pin.dir = "auto";
        pin.textContent = p.pill ?? (/^\d{1,2}$/.test(p.text ?? "") ? p.text! : "");
        const k = L.marker([p.lat, p.lng], { title: p.label, alt: p.label, icon: L.divIcon({ className: "", iconSize: p.pill ? [0, 0] : [26, 26], html: pin }) }).addTo(g);
        if (choose.current) k.on("click", () => choose.current?.(p.id)); else k.bindTooltip(tip);
        marks.current.set(p.id, k);
      }
      if (circle) {
        const c = L.circle([circle.lat, circle.lng], { radius: circle.km * 1000, color: "#1d329f", weight: 1.5, fillOpacity: 0.06, interactive: false }).addTo(g);
        // Hotels just outside the search area stay in view too, so the desk sees what it is leaving out.
        const all = c.getBounds();
        for (const p of pts) if (m.distance(p, [circle.lat, circle.lng]) < circle.km * 2000) all.extend(p);
        m.fitBounds(all, { padding: [28, 28] });
      } else if (pts.length > 1) m.fitBounds(pts, { paddingTopLeft: [72, 52], paddingBottomRight: [60, 36], maxZoom: 15 });
      else if (pts.length) m.setView(pts[0], 14);
      tidy(m, marks.current);
    })();
    return () => { dead = true; };
  }, [ready, key]);
  // Choosing a hotel marks its pin and brings it into view, without moving a map that already shows it.
  useEffect(() => {
    const paint = () => { for (const [id, k] of marks.current) { k.getElement()?.querySelector(".pin")?.classList.toggle("is-on", id === selected); k.setZIndexOffset(id === selected ? 1000 : 0); } };
    paint();
    const later = setTimeout(paint, 60), at = selected ? marks.current.get(selected) : null;
    // On a wide map the hotel's card opens over the starting corner, so the pin moves clear of it.
    const wide = (box.current?.clientWidth ?? 0) > 600, rtl = document.documentElement.dir === "rtl", card: [number, number] = [wide ? 440 : 70, 70];
    if (at && map.current) map.current.panInside(at.getLatLng(), { paddingTopLeft: rtl ? [90, 70] : card, paddingBottomRight: rtl ? card : [90, 70] });
    return () => clearTimeout(later);
  }, [selected, ready, key]);
  return (
    <div className={bare ? "relative isolate overflow-hidden" : "relative isolate overflow-hidden border-[1.5px] border-line-strong"}>
      <div ref={box} style={{ height }} aria-label={t("خريطة", "Map")} dir="ltr" />
      {offline && <p className="absolute inset-x-0 top-0 z-[500] bg-surface/90 px-3 py-1.5 text-center text-xs text-muted">{t("خلفية الخريطة غير متاحة دون إنترنت. المواقع والمسافات صحيحة.", "The map background needs internet. Locations and distances are still correct.")}</p>}
    </div>
  );
}
