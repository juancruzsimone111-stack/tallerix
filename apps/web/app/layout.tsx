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
  metadataBase: new URL("https://tallerix.mx"),
  title: "Tallerix",
  applicationName: "Tallerix",
  appleWebApp: { capable: true, title: "Tallerix", statusBarStyle: "default" },
  description: "El mantenimiento de tu auto. Sin sorpresas.",
  robots: { index: true, follow: true },
};

export const viewport: Viewport = { themeColor: "#4F46E5" };

// Tema: sigue el modo del celular salvo que el usuario elija claro u oscuro en Perfil (cookie "tema").
const scriptTema = `(function(){try{var m=document.cookie.match(/(?:^|; )tema=([^;]+)/);var t=m?m[1]:"auto";
var d=t==="oscuro"||(t==="auto"&&matchMedia("(prefers-color-scheme: dark)").matches);
document.documentElement.dataset.theme=d?"dark":"light";}catch(e){}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-MX" className={`${caladea.variable} ${carlito.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: scriptTema }} />
      </head>
      <body className="bg-surf">{children}</body>
    </html>
  );
}
