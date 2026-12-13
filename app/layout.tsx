import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Guy Fieri | Restaurant & Hospitality",
  description: "Explore the Guy Fieri partnership concept for independent restaurants, hospitality brands, and food-led events.",
  robots: { index: false, follow: false },
  icons: { icon: [
    { url: "/favicon.ico?v=2", type: "image/x-icon", sizes: "16x16 32x32 48x48" },
    { url: "/favicon.png?v=2", type: "image/png", sizes: "400x400" },
  ] },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
