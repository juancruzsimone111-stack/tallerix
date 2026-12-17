import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";

const schibsted = localFont({
  src: [
    { path: "../node_modules/@fontsource/schibsted-grotesk/files/schibsted-grotesk-latin-400-normal.woff2", weight: "400" },
    { path: "../node_modules/@fontsource/schibsted-grotesk/files/schibsted-grotesk-latin-500-normal.woff2", weight: "500" },
    { path: "../node_modules/@fontsource/schibsted-grotesk/files/schibsted-grotesk-latin-600-normal.woff2", weight: "600" },
    { path: "../node_modules/@fontsource/schibsted-grotesk/files/schibsted-grotesk-latin-700-normal.woff2", weight: "700" },
  ],
  variable: "--font-schibsted",
});
const plexMono = localFont({
  src: [
    { path: "../node_modules/@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-400-normal.woff2", weight: "400" },
    { path: "../node_modules/@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-500-normal.woff2", weight: "500" },
  ],
  variable: "--font-plex-mono",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://tallerix.mx"),
  title: "Tallerix",
  applicationName: "Tallerix",
  appleWebApp: { capable: true, title: "Tallerix", statusBarStyle: "default" },
  description: "Mantenimiento con precio cerrado. El taller cobra cuando tú apruebas.",
  robots: { index: true, follow: true },
};

export const viewport: Viewport = { themeColor: [{ media: "(prefers-color-scheme: light)", color: "#F5F3EE" }, { media: "(prefers-color-scheme: dark)", color: "#0E1726" }] };

// Tema: sigue el modo del celular salvo que el usuario elija claro u oscuro en Perfil (cookie "tema").
const scriptTema = `(function(){try{var m=document.cookie.match(/(?:^|; )tema=([^;]+)/);var t=m?m[1]:"auto";
var d=t==="oscuro"||(t==="auto"&&matchMedia("(prefers-color-scheme: dark)").matches);
document.documentElement.dataset.theme=d?"dark":"light";}catch(e){}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-MX" className={`${schibsted.variable} ${plexMono.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: scriptTema }} />
      </head>
      <body className="bg-surf">{children}</body>
    </html>
  );
}
