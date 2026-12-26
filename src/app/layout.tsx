import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as SonnerToaster } from "@/components/ui/sonner";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "MarketPlus — Smart Crypto Market Intelligence",
  description:
    "Professional crypto market intelligence dashboard: live scanner, multi-timeframe technical analysis, derivatives data (OI, funding, long/short, CVD), and signal tracking.",
  keywords: [
    "crypto",
    "bitcoin",
    "ethereum",
    "trading",
    "signals",
    "derivatives",
    "SMC",
    "market intelligence",
    "MarketPlus",
  ],
  authors: [{ name: "MarketPlus" }],
  openGraph: {
    title: "MarketPlus — Smart Crypto Market Intelligence",
    description:
      "Professional crypto market intelligence dashboard: live scanner, multi-timeframe technical analysis, derivatives data, and signal tracking.",
    siteName: "MarketPlus",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased bg-background text-foreground min-h-screen flex flex-col`}
      >
        <SiteHeader />
        <main className="flex-1 w-full">{children}</main>
        <SiteFooter />
        <Toaster />
        <SonnerToaster position="bottom-right" richColors closeButton />
      </body>
    </html>
  );
}
