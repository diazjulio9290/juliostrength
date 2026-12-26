import type { Metadata } from "next";
import localFont from "next/font/local";
import { Analytics } from "@vercel/analytics/next";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import "./globals.css";

const display = localFont({
  src: "../../node_modules/@fontsource/anton/files/anton-latin-400-normal.woff2",
  weight: "400",
  variable: "--font-anton",
  display: "swap",
});

const body = localFont({
  src: "../../node_modules/@fontsource-variable/dm-sans/files/dm-sans-latin-wght-normal.woff2",
  weight: "100 1000",
  variable: "--font-dm-sans",
  display: "swap",
});

const title = "JulioStrength | 1:1 Online Fitness Coaching with Julio Diaz Jr.";
const description =
  "Build muscle and lose fat on a busy schedule with custom training, nutrition coaching, weekly check-ins and video form reviews. Book a free 15-minute call with Julio.";

export const metadata: Metadata = {
  metadataBase: new URL("https://www.juliostrength.com"),
  title: { default: title, template: "%s | JulioStrength" },
  description,
  openGraph: { type: "website", siteName: "JulioStrength", title, description },
  twitter: { card: "summary_large_image", title, description },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable}`}>
      <body className="antialiased">
        <a href="#content" className="skip-link">Skip to content</a>
        <Header />
        <div id="content">{children}</div>
        <Footer />
        {process.env.VERCEL === "1" && <Analytics />}
      </body>
    </html>
  );
}
