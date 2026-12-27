import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { LangProvider } from "@/components/client";
import { getLang } from "@/server/web";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const ar = (await getLang()) === "ar";
  return {
    ...(process.env.APP_URL && { metadataBase: new URL(process.env.APP_URL) }),
    title: { default: ar ? "NuzulLink | شبكة إحالات الفنادق" : "NuzulLink | Hotel referral network", template: "%s | NuzulLink" },
    description: ar ? "عندما يمتلئ فندقك، أحِل الضيف إلى فندق شريك واكسب عمولة موثقة." : "When your hotel is full, refer the guest to a partner hotel and earn a tracked commission.",
  };
}
export const viewport: Viewport = { themeColor: "#2a1839" };
export default async function Root({ children }: { children: ReactNode }) {
  const lang = await getLang();
  return (
    <html lang={lang} dir={lang === "ar" ? "rtl" : "ltr"}>
      <body><LangProvider lang={lang}>{children}</LangProvider></body>
    </html>
  );
}
