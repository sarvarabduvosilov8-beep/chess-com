import type { Metadata, Viewport } from "next";
import "./globals.css";
import Script from "next/script";

export const metadata: Metadata = {
  title: "Chess Uz — Play. Learn. Compete.",
  description: "O'zbekistondagi shaxmat hamjamiyati. Do'stlar bilan o'ynang, reyting oling va mahoratingizni oshiring.",
  applicationName: "Chess Uz",
};
export const viewport: Viewport = {
  width: "device-width", initialScale: 1, themeColor: "#080d16",
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="uz"><body>{children}<Script src="https://telegram.org/js/telegram-web-app.js" strategy="beforeInteractive" /></body></html>;
}
