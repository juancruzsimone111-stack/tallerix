import Link from "next/link";
import type { ReactNode } from "react";
import { Icon } from "./ui";
import { Logotipo } from "./marca";
import { usuarioActual } from "@/lib/sesion";

const SECCIONES = [["/#como-funciona", "Cómo funciona"], ["/#empieza", "Empieza aquí"], ["/#flotas", "Flotas"], ["/#talleres", "Talleres"], ["/#preguntas", "Preguntas"], ["/videos", "Videos"]];

/** Encabezado de la web pública (tallerix.mx). Con sesión: "Mi cuenta" y "Cerrar sesión". */
export async function SitioHeader() {
  const conSesion = !!(await usuarioActual());
  const acciones = conSesion ? (
    <>
      <Link href="/inicio" className="rounded-full bg-ind px-4 py-2 text-[15px] font-semibold text-white">Mi cuenta</Link>
      <form action="/salir" method="post"><button className="rounded-full px-3 py-2 text-[15px] font-semibold text-ink hover:bg-ind-l">Cerrar sesión</button></form>
    </>
  ) : (
    <>
      <Link href="/entrar" className="rounded-full px-3 py-2 text-[15px] font-semibold text-ink hover:bg-ind-l">Entrar</Link>
      <Link href="/entrar?destino=/registro" className="rounded-full bg-ind px-4 py-2 text-[15px] font-semibold text-white">Crear cuenta</Link>
    </>
  );
  return (
    <header className="sticky top-0 z-20 border-b border-line bg-surf/90 text-ink backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-5 py-3">
        <Link href="/" aria-label="Tallerix inicio" className="shrink-0 text-ink"><Logotipo alto={26} /></Link>
        <nav className="hidden items-center gap-6 text-[15px] font-medium text-muted lg:flex">
          {SECCIONES.map(([h, t]) => <Link key={h} href={h} className="hover:text-ink">{t}</Link>)}
        </nav>
        <div className="flex items-center gap-1.5">
          {acciones}
          <details className="relative lg:hidden">
            <summary aria-label="Secciones" className="grid h-10 w-10 cursor-pointer list-none place-items-center rounded-full hover:bg-ind-l"><Icon name="menu" size={22} /></summary>
            <nav className="absolute right-0 top-12 w-56 rounded-xl border border-line bg-card p-2 shadow-lg">
              {SECCIONES.map(([h, t]) => <Link key={h} href={h} className="block rounded-lg px-3 py-2.5 text-[15px] font-medium hover:bg-ind-l">{t}</Link>)}
              <Link href="/contacto" className="block rounded-lg px-3 py-2.5 text-[15px] font-medium hover:bg-ind-l">Contacto</Link>
            </nav>
          </details>
        </div>
      </div>
    </header>
  );
}

export function SitioFooter() {
  return (
    <footer className="border-t border-line bg-surf">
      <div className="mx-auto grid max-w-6xl gap-8 px-5 py-10 text-[14px] sm:grid-cols-4">
        <div>
          <Logotipo alto={22} className="text-ink" />
          <p className="mt-1 text-muted">Mantenimiento con precio cerrado. El taller cobra cuando tú apruebas.</p>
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
            <li><Link href="/registro/particular" className="hover:text-ink">Registrar mi auto</Link></li>
            <li><Link href="/registro/empresa" className="hover:text-ink">Registrar mi empresa</Link></li>
            <li><Link href="/registro/taller" className="hover:text-ink">Registrar mi taller</Link></li>
            <li><Link href="/entrar" className="hover:text-ink">Entrar</Link></li>
          </ul>
        </div>
        <div>
          <p className="mb-2 font-bold">Contacto</p>
          <ul className="space-y-1.5 text-muted">
            <li><a href="mailto:hola@tallerix.mx" className="hover:text-ink">hola@tallerix.mx</a></li>
            <li><Link href="/contacto" className="hover:text-ink">Escríbenos</Link></li>
            <li><Link href="/privacidad" className="hover:text-ink">Aviso de privacidad</Link></li>
            <li><Link href="/terminos" className="hover:text-ink">Términos y condiciones</Link></li>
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
        <h2 className="max-w-2xl tracking-[-0.02em] text-[32px] font-semibold leading-tight text-ind-d sm:text-[40px]">{titulo}</h2>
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
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-ind tracking-[-0.02em] text-[18px] font-semibold text-white">{n}</span>
      <div><h3 className="text-[17px] font-bold">{titulo}</h3><p className="mt-1 text-[15px] text-ink-2">{children}</p></div>
    </li>
  );
}
