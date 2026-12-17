import Link from "next/link";
import { Icon } from "@/components/ui";
import { SitioHeader } from "@/components/sitio";
import { requiereUsuario } from "@/lib/sesion";

export const metadata = { title: "Crear cuenta · Tallerix" };

export default async function Registro() {
  const u = await requiereUsuario();
  const opciones = [
    { href: "/registro/particular", icono: "car", titulo: "Tengo mi propio auto", texto: "Encuentra taller con precio cerrado, paga protegido y aprueba cuando quede bien.", hecho: u.autosPropios > 0 },
    { href: "/registro/empresa", icono: "wallet", titulo: "Tengo una empresa con flota", texto: "Agenda el mantenimiento de tus unidades, controla el gasto y paga con cuenta corriente.", hecho: u.empresas.some((e) => e.rol === "admin") },
    { href: "/registro/taller", icono: "calendar", titulo: "Tengo un taller", texto: "Recibe clientes y flotas con el pago asegurado. 0% de comisión los primeros 90 días.", hecho: u.talleres.length > 0 },
  ];
  return (
    <div className="min-h-dvh bg-surf text-ink">
      <SitioHeader />
      <main className="mx-auto max-w-3xl px-5 py-14">
        <h1 className="tracking-[-0.02em] text-[36px] font-semibold text-ind-d">¿Cómo vas a usar Tallerix?</h1>
        <p className="mt-2 text-ink-2">Entraste como <b>{u.email}</b>.</p>
        <div className="mt-8 grid gap-4 sm:grid-cols-3">
          {opciones.map((o) => (
            <Link key={o.href} href={o.hecho ? (o.href === "/registro/particular" ? "/mi" : "/inicio") : o.href} className="rounded-3xl border-2 border-line bg-card p-6 hover:border-ind">
              <span className="grid h-12 w-12 place-items-center rounded-xl bg-ind-l text-link"><Icon name={o.icono} size={24} /></span>
              <h2 className="mt-4 text-[20px] font-bold">{o.titulo}</h2>
              <p className="mt-1 text-[15px] text-ink-2">{o.texto}</p>
              <p className="mt-4 font-bold text-link">{o.hecho ? "Ya registrado · ir a mi cuenta →" : "Empezar →"}</p>
            </Link>
          ))}
        </div>
        <p className="mt-8 text-[14px] text-muted">¿Eres conductor de una empresa? Pide a tu administrador que te invite con tu correo y entra directo.</p>
      </main>
    </div>
  );
}
