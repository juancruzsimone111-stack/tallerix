import Link from "next/link";
import { Aviso } from "@/components/app";
import { BotonEnvio } from "@/components/boton-envio";
import { Icon } from "@/components/ui";
import { SitioHeader } from "@/components/sitio";
import { requiereUsuario } from "@/lib/sesion";
import { canjearCodigo } from "./actions";

export const metadata = { title: "Crear cuenta · Tallerix" };

export default async function Registro({ searchParams }: { searchParams: Promise<{ e?: string }> }) {
  const u = await requiereUsuario();
  const { e } = await searchParams;
  const opciones = [
    { href: "/registro/particular", icono: "car", titulo: "Tengo mi propio auto", quien: "Persona física", texto: "Registras tu auto, eliges taller con precio y tiempo cerrados, pagas protegido y apruebas cuando quede bien.", hecho: u.autosPropios > 0, ir: "/mi" },
    { href: "/registro/empresa", icono: "truck", titulo: "Administro una flota", quien: "Empresa o gestor de flota", texto: "Das de alta la empresa con RFC y constancia fiscal, cargas tus unidades, invitas a tus conductores y apruebas cada cita.", hecho: u.empresas.some((x) => x.rol === "admin"), ir: "/flota" },
    { href: "/registro/taller", icono: "calendar", titulo: "Tengo un taller", quien: "Taller o red de talleres", texto: "Das de alta tu taller con ubicación y fotos. Tallerix lo revisa y, ya aprobado, cargas servicios, precios y horarios.", hecho: u.talleres.length > 0, ir: "/portal" },
  ];
  return (
    <div className="min-h-dvh bg-surf text-ink">
      <SitioHeader />
      <main className="mx-auto max-w-4xl px-5 py-14">
        <h1 className="tracking-[-0.02em] text-[36px] font-semibold text-ink">¿Cómo vas a usar Tallerix?</h1>
        <p className="mt-2 text-ink-2">Entraste como <b>{u.email}</b>. Elige una opción: cada una tiene su propio registro y su propio menú.</p>
        <Aviso error={e} />
        <div className="mt-8 grid gap-4 sm:grid-cols-3">
          {opciones.map((o) => (
            <Link key={o.href} href={o.hecho ? o.ir : o.href} className="flex flex-col rounded-2xl border-2 border-line bg-card p-6 hover:border-ind">
              <span className="grid h-12 w-12 place-items-center rounded-xl bg-ind-l text-link"><Icon name={o.icono} size={24} /></span>
              <span className="cifra mt-4 text-[11px] uppercase tracking-[0.08em] text-muted">{o.quien}</span>
              <h2 className="mt-1 text-[20px] font-bold">{o.titulo}</h2>
              <p className="mt-1 flex-1 text-[15px] text-ink-2">{o.texto}</p>
              <p className="mt-4 font-bold text-link">{o.hecho ? "Ya registrado · ir a mi cuenta →" : "Empezar →"}</p>
            </Link>
          ))}
        </div>
        <section className="mt-6 rounded-2xl border-2 border-line bg-card p-6">
          <div className="flex items-start gap-4">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-ind-l text-link"><Icon name="user" size={24} /></span>
            <div className="flex-1">
              <span className="cifra text-[11px] uppercase tracking-[0.08em] text-muted">Conductor</span>
              <h2 className="mt-1 text-[20px] font-bold">Soy conductor de una flota</h2>
              <p className="mt-1 text-[15px] text-ink-2">Escribe el código de invitación que te mandó tu gestor de flota. Vence 24 horas después de que te lo envían.</p>
              <form action={canjearCodigo} className="mt-4 flex max-w-md gap-2">
                <input name="codigo" required minLength={6} maxLength={12} autoComplete="one-time-code" placeholder="Ej. 7F3A9C21"
                  className="cifra h-12 w-full rounded-lg border border-line bg-card px-3.5 text-[18px] uppercase tracking-[0.2em] outline-none focus:border-ink" />
                <div className="w-40 shrink-0"><BotonEnvio enviando="Validando…">Unirme</BotonEnvio></div>
              </form>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
