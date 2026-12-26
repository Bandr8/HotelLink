"use client";
import { useRef } from "react";
import { Photo } from "./icons";
import { ActionForm, useT, type Action } from "./client";
import { Button } from "./ui";
/** Large phone photos are resized in the browser, so the upload stays small. */
async function shrink(f: File): Promise<File> {
  if (f.size < 900_000) return f;
  const b = await createImageBitmap(f), k = Math.min(1, 1600 / Math.max(b.width, b.height)), c = document.createElement("canvas");
  c.width = b.width * k; c.height = b.height * k;
  c.getContext("2d")!.drawImage(b, 0, 0, c.width, c.height);
  const o = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", 0.85));
  return o ? new File([o], "photo.jpg", { type: "image/jpeg" }) : f;
}
export function PhotoUpload({ action, label }: { action: Action; label: string }) {
  const { t } = useT();
  const input = useRef<HTMLInputElement>(null);
  return <ActionForm reset action={async (fd) => { const f = fd.get("file"); if (f instanceof File && f.size) try { fd.set("file", await shrink(f)); } catch { return { ok: false, error: t("تعذر قراءة الصورة. ارفع JPG أو PNG.", "Could not read the image. Upload a JPG or PNG.") }; } return action(fd); }}>
    <input ref={input} type="file" name="file" accept="image/jpeg,image/png,image/webp" className="sr-only" aria-label={label} onChange={(e) => e.target.files?.length && e.target.form!.requestSubmit()} />
    <Button type="button" variant="secondary" size="sm" onClick={() => input.current?.click()}><Photo />{label}</Button>
  </ActionForm>;
}
