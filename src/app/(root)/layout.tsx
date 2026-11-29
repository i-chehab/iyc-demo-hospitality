import type { Metadata } from "next";
import "../globals.css";
import { SITE_URL } from "@/lib/site";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "Aelvora — IYC concept demo · إيلفورا — عرض مفاهيمي",
  description: "Fictional Mediterranean resort concept by IYC. Choose a language. منتجع متوسطي خيالي — اختر اللغة.",
  robots: { index: false, follow: false },
  icons: { icon: "/favicon.svg" },
  alternates: { languages: { en: "/en/", ar: "/ar/", "x-default": "/en/" } },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
