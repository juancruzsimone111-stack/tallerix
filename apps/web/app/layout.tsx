import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";

const caladea = localFont({
  src: [
    { path: "../node_modules/@fontsource/caladea/files/caladea-latin-400-normal.woff2", weight: "400" },
    { path: "../node_modules/@fontsource/caladea/files/caladea-latin-700-normal.woff2", weight: "700" },
  ],
  variable: "--font-caladea",
});
const carlito = localFont({
  src: [
    { path: "../node_modules/@fontsource/carlito/files/carlito-latin-400-normal.woff2", weight: "400" },
    { path: "../node_modules/@fontsource/carlito/files/carlito-latin-700-normal.woff2", weight: "700" },
  ],
  variable: "--font-carlito",
});

export const metadata: Metadata = {
  title: "Tallerix",
  description: "El mantenimiento de tu auto. Sin sorpresas.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#4F46E5" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-MX" className={`${caladea.variable} ${carlito.variable}`}>
      <body>{children}</body>
    </html>
  );
}
