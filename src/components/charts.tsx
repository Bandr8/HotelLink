"use client";
import { useId, useState } from "react";
import { money, num, sep } from "@/core/format";
import { useT } from "./client";

type Series = { key: string; label: string; color: string };
export const C1 = "#3b53cf", C2 = "#d9577a", C3 = "#4a8fd6";
/** Rounds the axis up so that its four gridlines fall on whole, readable numbers. */
const nice = (m: number) => { const q = Math.max(1, m / 4), p = 10 ** Math.floor(Math.log10(q)); return 4 * [1, 2, 3, 4, 5, 10].map((x) => x * p).find((x) => x >= q)!; };
const W = 640, H = 240, L = 56, B = 28, T = 12;

/** Columns or a line over time, mirrored for right-to-left reading, with a tooltip and a table view. */
export function Chart({ rows, series, kind = "bar", unit = "count", x = "label" }: { rows: any[]; series: Series[]; kind?: "bar" | "line"; unit?: "count" | "money"; x?: string }) {
  const { t, lang } = useT();
  const [hover, setHover] = useState<number | null>(null);
  const id = useId();
  const rtl = lang === "ar";
  const f = (v: number) => (unit === "money" ? money(v, lang) : num(v, lang));
  const tick = (v: number) => (unit === "money" ? num(v / 100, lang) : num(v, lang));
  const max = unit === "money" ? nice(Math.max(1, ...rows.flatMap((r) => series.map((s) => r[s.key]))) / 100) * 100 : nice(Math.max(1, ...rows.flatMap((r) => series.map((s) => r[s.key]))));
  const band = (W - L) / Math.max(1, rows.length);
  const px = (i: number) => (rtl ? W - L - band * (i + 0.5) : L + band * (i + 0.5));
  const y = (v: number) => T + (H - T - B) * (1 - v / max);
  const bw = Math.min(24, (band * 0.62 - 2 * (series.length - 1)) / series.length);
  if (!rows.some((r) => series.some((s) => r[s.key]))) return <p className="grid h-48 place-items-center px-5 text-center text-sm text-muted">{t("لا توجد بيانات في هذه الفترة. وسّع نطاق التاريخ.", "Nothing in this period. Try a wider date range.")}</p>;
  const every = Math.ceil(rows.length / 9);
  return (
    <figure className="p-4 sm:p-5">
      {series.length > 1 && <div className="mb-3 flex flex-wrap gap-4 text-sm text-muted">{series.map((s) => <span key={s.key} className="flex items-center gap-2"><i className="size-2.5" style={{ background: s.color }} />{s.label}</span>)}</div>}
      <div className="relative" onMouseLeave={() => setHover(null)}>
        <svg viewBox={`0 0 ${W} ${H}`} className="block w-full" role="img" aria-labelledby={id} direction="ltr">
          <title id={id}>{series.map((s) => s.label).join(" / ")}</title>
          {[0, 0.25, 0.5, 0.75, 1].map((k) => (
            <g key={k}><line x1={rtl ? 0 : L} x2={rtl ? W - L : W} y1={y(max * k)} y2={y(max * k)} stroke="#d5ddef" />
              <text x={rtl ? W - L + 8 : L - 8} y={y(max * k) + 4} textAnchor={rtl ? "start" : "end"} fontSize="13" fill="#475581">{tick(max * k)}</text></g>
          ))}
          {hover !== null && <rect x={px(hover) - band / 2} y={T} width={band} height={H - T - B} fill="#eef5fe" />}
          {kind === "bar"
            ? rows.map((r, i) => series.map((s, j) => {
                const v = r[s.key], h = H - B - y(v), left = px(i) + (rtl ? -1 : 1) * ((j - (series.length - 1) / 2) * (bw + 2)) - bw / 2;
                return v > 0 && <rect key={s.key + i} fill={s.color} x={left} y={y(v)} width={bw} height={h} />;
              }))
            : series.map((s) => {
                const p = rows.map((r, i) => `${px(i)},${y(r[s.key])}`), last = rows.length - 1;
                return <g key={s.key}><path d={`M${px(0)},${H - B}L${p.join("L")}L${px(last)},${H - B}z`} fill={s.color} opacity=".1" /><path d={`M${p.join("L")}`} fill="none" stroke={s.color} strokeWidth="2.5" strokeLinejoin="miter" />
                  {(hover ?? last) >= 0 && <circle cx={px(hover ?? last)} cy={y(rows[hover ?? last][s.key])} r="5" fill={s.color} stroke="#fff" strokeWidth="2" />}</g>;
              })}
          {rows.map((r, i) => i % every === 0 && <text key={i} x={px(i)} y={H - 8} textAnchor="middle" fontSize="13" fill="#475581">{r[x]}</text>)}
          {rows.map((r, i) => <rect key={i} x={px(i) - band / 2} y={0} width={band} height={H} fill="transparent" tabIndex={0} aria-label={`${r[x]}: ${series.map((s) => `${s.label} ${f(r[s.key])}`).join(sep(lang))}`} onMouseEnter={() => setHover(i)} onFocus={() => setHover(i)} onBlur={() => setHover(null)} style={{ outline: "none" }} />)}
        </svg>
        {hover !== null && (
          <div className="pointer-events-none absolute top-0 z-10 border-[1.5px] border-brand bg-surface px-3 py-2 text-xs whitespace-nowrap" style={{ left: `${(px(hover) / W) * 100}%`, transform: `translateX(${px(hover) > W / 2 ? "-108%" : "8%"})` }}>
            <p className="mb-1 font-medium">{rows[hover][x]}</p>
            {series.map((s) => <p key={s.key} className="flex items-center gap-2"><i className="size-2" style={{ background: s.color }} />{s.label}: <b className="font-semibold">{f(rows[hover][s.key])}</b></p>)}
          </div>
        )}
      </div>
      <details className="mt-2 text-sm"><summary className="w-fit font-medium text-brand underline decoration-line-strong/40 underline-offset-[5px]">{t("عرض الأرقام كجدول", "View as table")}</summary>
        <div className="mt-2 overflow-x-auto"><table className="tbl"><thead><tr><th>{t("الفترة", "Period")}</th>{series.map((s) => <th key={s.key}>{s.label}</th>)}</tr></thead>
          <tbody>{rows.map((r, i) => <tr key={i}><td>{r[x]}</td>{series.map((s) => <td key={s.key} className="num">{f(r[s.key])}</td>)}</tr>)}</tbody></table></div>
      </details>
    </figure>
  );
}
