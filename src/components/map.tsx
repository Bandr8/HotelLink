"use client";
import { useEffect, useRef, useState } from "react";
import type { Map as LMap, LayerGroup } from "leaflet";
import { useT } from "./client";

export type Pin = { id: string; lat: number; lng: number; label: string; tone?: "brand" | "muted" | "gold"; text?: string };
const TILES = process.env.NEXT_PUBLIC_MAP_TILES || "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const COLORS = { brand: "#452a5c", muted: "#9585a3", gold: "#7f5a14" };

/** OpenStreetMap by default. Distances never depend on tiles, so the map can fail without affecting matching. */
export function MapView({ pins, circle, onPick, height = 320 }: { pins: Pin[]; circle?: { lat: number; lng: number; km: number }; onPick?: (p: { lat: number; lng: number }) => void; height?: number }) {
  const { t } = useT();
  const box = useRef<HTMLDivElement>(null), map = useRef<LMap | null>(null), layer = useRef<LayerGroup | null>(null), pick = useRef(onPick);
  const [ready, setReady] = useState(false), [offline, setOffline] = useState(false);
  pick.current = onPick;
  useEffect(() => {
    let dead = false;
    (async () => {
      const L = (await import("leaflet")).default;
      if (dead || !box.current) return;
      const m = L.map(box.current, { scrollWheelZoom: false, attributionControl: true }).setView([24.71, 46.67], 11);
      m.attributionControl.setPrefix(false);
      L.tileLayer(TILES, { maxZoom: 19, attribution: "© OpenStreetMap" }).on("tileerror", () => setOffline(true)).on("tileload", () => setOffline(false)).addTo(m);
      m.on("click", (e) => pick.current?.({ lat: +e.latlng.lat.toFixed(6), lng: +e.latlng.lng.toFixed(6) }));
      layer.current = L.layerGroup().addTo(m);
      map.current = m;
      setReady(true);
    })();
    return () => { dead = true; map.current?.remove(); map.current = null; };
  }, []);
  const key = JSON.stringify([pins, circle]);
  useEffect(() => {
    if (!ready || !map.current || !layer.current) return;
    (async () => {
      const L = (await import("leaflet")).default;
      const g = layer.current!, m = map.current!;
      g.clearLayers();
      const pts: [number, number][] = pins.map((p) => [p.lat, p.lng]);
      for (const p of pins) {
        const el = document.createElement("span"); el.textContent = p.label;
        L.marker([p.lat, p.lng], { title: p.label, icon: L.divIcon({ className: "", iconSize: [26, 26], html: `<span class="pin" style="width:26px;height:26px;background:${COLORS[p.tone ?? "brand"]}">${/^\d{1,2}$/.test(p.text ?? "") ? p.text : ""}</span>` }) }).bindTooltip(el).addTo(g);
      }
      if (circle) {
        const c = L.circle([circle.lat, circle.lng], { radius: circle.km * 1000, color: "#452a5c", weight: 1.5, fillOpacity: 0.06 }).addTo(g);
        m.fitBounds(c.getBounds(), { padding: [8, 8] });
      } else if (pts.length > 1) m.fitBounds(pts, { padding: [40, 40], maxZoom: 14 });
      else if (pts.length) m.setView(pts[0], 14);
    })();
  }, [ready, key]);
  return (
    <div className="relative isolate overflow-hidden border-[1.5px] border-line-strong">
      <div ref={box} style={{ height }} aria-label={t("خريطة", "Map")} dir="ltr" />
      {offline && <p className="absolute inset-x-0 top-0 z-[500] bg-surface/90 px-3 py-1.5 text-center text-xs text-muted">{t("خلفية الخريطة غير متاحة دون إنترنت. المواقع والمسافات صحيحة.", "The map background needs internet. Locations and distances are still correct.")}</p>}
    </div>
  );
}
