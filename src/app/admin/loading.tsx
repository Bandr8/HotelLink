export default function Loading() {
  return <div aria-busy="true"><div className="bleed mb-7 pt-6 pb-7"><div className="h-9 w-64 max-w-full bg-white/60" /></div><div className="space-y-5"><div className="skeleton h-28" /><div className="skeleton h-72" /></div></div>;
}
