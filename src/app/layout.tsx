import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { LangProvider } from "@/components/client";
import { getLang } from "@/server/web";
import "./globals.css";

const site = process.env.APP_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL && `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`);
export async function generateMetadata(): Promise<Metadata> {
  const ar = (await getLang()) === "ar";
  return {
    ...(site && { metadataBase: new URL(site) }),
    title: { default: ar ? "NuzulLink | شبكة إحالات الفنادق" : "NuzulLink | Hotel referral network", template: "%s | NuzulLink" },
    description: ar ? "عندما يمتلئ فندقك، أحِل الضيف إلى فندق شريك واكسب عمولة موثقة." : "When your hotel is full, refer the guest to a partner hotel and earn a tracked commission.",
  };
}
export const viewport: Viewport = { themeColor: "#1d329f" };
export default async function Root({ children }: { children: ReactNode }) {
  const lang = await getLang();
  return (
    <html lang={lang} dir={lang === "ar" ? "rtl" : "ltr"}>
      <body><LangProvider lang={lang}>{children}</LangProvider></body>
    </html>
  );
}
