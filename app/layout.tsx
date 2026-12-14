import {Language} from '@/components/language';
import {getEnglish} from '@/lib/locale';
import type { Metadata } from "next";
import type { ReactNode } from "react";
import localFont from "next/font/local";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

// Self-hosted Cairo (SIL OFL 1.1) so builds never depend on network access to Google Fonts.
const cairoArabic = localFont({
  src: "./fonts/Cairo-arabic.woff2",
  weight: "400 900",
  variable: "--font-cairo-ar",
  display: "swap",
  declarations: [{ prop: "unicode-range", value: "U+0600-06FF,U+0750-077F,U+08A0-08FF,U+FB50-FDFF,U+FE70-FEFC,U+200C-200E" }],
});
const cairoLatin = localFont({
  src: "./fonts/Cairo-latin.woff2",
  weight: "400 900",
  variable: "--font-cairo-lat",
  display: "swap",
  declarations: [{ prop: "unicode-range", value: "U+0000-00FF,U+0131,U+0152-0153,U+2000-206F,U+20AC,U+2122" }],
});

export async function generateMetadata(): Promise<Metadata>{
 if(await getEnglish())return {title:"CarzBot — Car parts search",description:"Search car parts by model, year and engine and compare catalog references."};
 return {
  title: "CarzBot — بحث قطع غيار السيارات",
  description: "ابحث عن قطع غيار السيارات في مصر بوصف القطعة والماركة والموديل وسنة الصنع.",
};}

export default async function RootLayout({ children }: { children: ReactNode }) {
  const en=await getEnglish();
  return (
    <html
      lang={en?"en":"ar"}
      dir={en?"ltr":"rtl"}
      className={`${cairoArabic.variable} ${cairoLatin.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col font-sans">
        <Language en={en}>{children}</Language>
        <Toaster />
      </body>
    </html>
  );
}
