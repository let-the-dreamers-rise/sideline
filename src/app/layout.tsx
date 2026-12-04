import type { Metadata, Viewport } from "next";
import "./globals.css";
import Providers from "@/components/Providers";

export const metadata: Metadata = {
  metadataBase: new URL("https://sideline-smoky.vercel.app"),
  title: "Sideline — your game day, across every market you hold",
  description:
    "Live game-day screen for prediction market positions on Solana. Every play moves your money on screen, Sideline tells you why, and one tap builds your exit.",
  openGraph: { title: "Sideline", description: "Every play moves your money. See it, understand it, exit in one tap. Built on Solana.", images: ["/api/card"] },
  twitter: { card: "summary_large_image", images: ["/api/card"] },
};

export const viewport: Viewport = { themeColor: "#0b0d10", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          href="https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=Inter+Tight:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;700&display=swap"
          rel="stylesheet"
        />
        <link rel="preconnect" href="https://api.fontshare.com" crossOrigin="" />
        <link href="https://api.fontshare.com/v2/css?f[]=satoshi@400,500,700,900&display=swap" rel="stylesheet" />
        <link rel="icon" href="/icon.svg" type="image/svg+xml" />
        <script dangerouslySetInnerHTML={{ __html: "document.documentElement.classList.add('js')" }} />
      </head>
      <body className="stadium grain min-h-screen">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
