"use client";
import { useEffect } from "react";
import { Button, Card, Empty } from "@/components/ui";
import { useT } from "@/components/client";
export default function ErrorPage({ error, reset }: { error: Error; reset: () => void }) {
  const { t } = useT();
  useEffect(() => console.error(error), [error]);
  return <main className="mx-auto max-w-2xl px-4 py-12"><Card><Empty title={t("تعذر عرض الصفحة", "This page could not be shown")} action={<Button onClick={reset}>{t("إعادة المحاولة", "Try again")}</Button>}>{t("بياناتك محفوظة. أعد المحاولة بعد لحظات.", "Your data is safe. Try again in a moment.")}</Empty></Card></main>;
}
