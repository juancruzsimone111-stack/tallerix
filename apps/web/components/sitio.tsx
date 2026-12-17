import Link from "next/link";
import type { ReactNode } from "react";
import { Icon } from "./ui";

/** Encabezado y pie de la web pública (tallerix.mx). */
export function SitioHeader() {
  return (
    <header className="sticky top-0 z-20 border-b border-white/10 bg-band/95 text-white backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-3.5">
        <Link href="/" className="font-serif text-[24px] font-bold">tallerix</Link>
        <nav className="hidden items-center gap-6 text-[15px] font-bold text-band-muted md:flex">
          <Link href="/#como-funciona" className="hover:text-white">Cómo funciona</Link>
          <Link href="/#flotas" className="hover:text-white">Flotas</Link>
          <Link href="/#talleres" className="hover:text-white">Talleres</Link>
          <Link href="/#preguntas" className="hover:text-white">Preguntas</Link>
          <Link href="/contacto" className="hover:text-white">Contacto</Link>
        </nav>
        <div className="flex items-center gap-2">
          <Link href="/inicio" className="rounded-xl px-3 py-2 text-[15px] font-bold text-white hover:bg-white/10">Entrar</Link>
          <Link href="/registro" className="hidden rounded-xl bg-white px-4 py-2 text-[15px] font-bold text-ind sm:inline-block">Crear cuenta</Link>
        </div>
      </div>
    </header>
  );
}

export function SitioFooter() {
  return (
    <footer className="border-t border-line bg-card">
      <div className="mx-auto grid max-w-6xl gap-8 px-5 py-10 text-[14px] sm:grid-cols-4">
        <div>
          <p className="font-serif text-[22px] font-bold text-ind-d">tallerix</p>
          <p className="mt-1 text-muted">El mantenimiento de tu auto. Sin sorpresas.</p>
          <p className="mt-3 text-muted">Ciudad de México</p>
        </div>
        <div>
          <p className="mb-2 font-bold">Producto</p>
          <ul className="space-y-1.5 text-muted">
            <li><Link href="/#flotas" className="hover:text-ink">Para flotas</Link></li>
            <li><Link href="/#talleres" className="hover:text-ink">Para talleres</Link></li>
            <li><Link href="/docs" className="hover:text-ink">API e integraciones</Link></li>
          </ul>
        </div>
        <div>
          <p className="mb-2 font-bold">Cuenta</p>
          <ul className="space-y-1.5 text-muted">
            <li><Link href="/registro/empresa" className="hover:text-ink">Registrar mi empresa</Link></li>
            <li><Link href="/registro/taller" className="hover:text-ink">Registrar mi taller</Link></li>
            <li><Link href="/inicio" className="hover:text-ink">Entrar</Link></li>
          </ul>
        </div>
        <div>
          <p className="mb-2 font-bold">Contacto</p>
          <ul className="space-y-1.5 text-muted">
            <li><a href="mailto:hola@tallerix.mx" className="hover:text-ink">hola@tallerix.mx</a></li>
            <li><Link href="/contacto" className="hover:text-ink">Escríbenos</Link></li>
            <li><Link href="/privacidad" className="hover:text-ink">Aviso de privacidad</Link></li>
          </ul>
        </div>
      </div>
      <p className="border-t border-line py-4 text-center text-[13px] text-faint">© {new Date().getFullYear()} Tallerix. Todos los derechos reservados.</p>
    </footer>
  );
}

export function Seccion({ id, titulo, sub, children, fondo }: { id?: string; titulo: string; sub?: string; children: ReactNode; fondo?: boolean }) {
  return (
    <section id={id} className={`scroll-mt-20 ${fondo ? "bg-card" : ""}`}>
      <div className="mx-auto max-w-6xl px-5 py-16 sm:py-20">
        <h2 className="max-w-2xl font-serif text-[32px] font-bold leading-tight text-ind-d sm:text-[40px]">{titulo}</h2>
        {sub && <p className="mt-3 max-w-2xl text-[17px] text-ink-2">{sub}</p>}
        <div className="mt-10">{children}</div>
      </div>
    </section>
  );
}

export function Beneficio({ icono, titulo, children }: { icono: string; titulo: string; children: ReactNode }) {
  return (
    <div className="rounded-2xl border border-line bg-card p-6">
      <span className="grid h-11 w-11 place-items-center rounded-xl bg-ind-l text-link"><Icon name={icono} size={22} /></span>
      <h3 className="mt-4 text-[18px] font-bold">{titulo}</h3>
      <p className="mt-1.5 text-[15px] leading-relaxed text-ink-2">{children}</p>
    </div>
  );
}

export function Paso({ n, titulo, children }: { n: number; titulo: string; children: ReactNode }) {
  return (
    <li className="flex gap-4">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-ind font-serif text-[18px] font-bold text-white">{n}</span>
      <div><h3 className="text-[17px] font-bold">{titulo}</h3><p className="mt-1 text-[15px] text-ink-2">{children}</p></div>
    </li>
  );
}
