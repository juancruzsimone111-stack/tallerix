import Link from "next/link";
import { Aviso, BotonLink, Estado, Pantalla, Tarjeta, Titulo, Vacio, fechaHora, navParticular, pesos } from "@/components/app";
import { citas } from "@/lib/citas";
import { db } from "@/lib/db";
import { requiereParticular } from "@/lib/sesion";

export default async function MiInicio({ searchParams }: { searchParams: Promise<{ bienvenida?: string }> }) {
  const u = await requiereParticular();
  const { bienvenida } = await searchParams;
  const [{ data: autos }, activas] = await Promise.all([
    db().from("vehicles").select("id, brand, model, year").eq("owner_profile_id", u.id).is("company_id", null).is("archived_at", null).order("created_at"),
    citas({ cliente: u.id }, { activas: true, limite: 20 }),
  ]);
  const auto = autos?.[0];
  const porAprobar = activas.filter((c) => c.status === "terminada");
  const porPagar = activas.filter((c) => c.status === "pendiente_pago");
  const resto = activas.filter((c) => c.status !== "terminada" && c.status !== "pendiente_pago");

  return (
    <Pantalla titulo={`Hola${u.nombre ? `, ${u.nombre.split(" ")[0]}` : ""}`} sub={auto ? `${auto.brand} ${auto.model} ${auto.year}` : undefined} nav={navParticular} activo="/mi">
      {bienvenida && <Aviso ok="¡Bienvenido a Tallerix! Ya puedes agendar tu primer servicio." />}

      <Link href={`/mi/diagnostico${auto ? `?auto=${auto.id}` : ""}`} className="block rounded-2xl border-2 border-vio-b bg-vio-l p-4">
        <span className="text-[12px] font-bold uppercase tracking-wide text-vio">Asistente con IA</span>
        <b className="mt-1 block text-[17px] text-ink">¿Qué le pasa a tu auto?</b>
        <span className="text-[14px] text-ink-2">Cuéntalo con tus palabras y te decimos qué servicio necesitas y cuánto cuesta.</span>
      </Link>
      <div className="mt-3"><BotonLink href={`/mi/talleres${auto ? `?auto=${auto.id}` : ""}`} variante="secundario">Ya sé qué necesito</BotonLink></div>

      {porPagar.length > 0 && (
        <>
          <Titulo>Falta pagar</Titulo>
          <div className="space-y-2">
            {porPagar.map((c) => (
              <Link key={c.id} href={`/mi/citas/${c.id}`} className="block rounded-2xl border-2 border-warn-b bg-warn-l p-4">
                <b className="block text-[15px] text-warn-ink">{c.servicio} · {pesos(c.price)}</b>
                <span className="text-[13px] text-warn-ink">Tu horario está apartado unos minutos. Paga para confirmarlo.</span>
              </Link>
            ))}
          </div>
        </>
      )}

      {porAprobar.length > 0 && (
        <>
          <Titulo>Por aprobar</Titulo>
          <div className="space-y-2">
            {porAprobar.map((c) => (
              <Link key={c.id} href={`/mi/citas/${c.id}`} className="block rounded-2xl border-2 border-warn-b bg-warn-l p-4">
                <b className="block text-[15px] text-warn-ink">{c.servicio} terminado</b>
                <span className="text-[13px] text-warn-ink">Revisa las fotos y aprueba para liberar el pago al taller. Tienes 24 h.</span>
              </Link>
            ))}
          </div>
        </>
      )}

      <Titulo>Próximas citas</Titulo>
      {resto.length === 0 ? (
        <Vacio>No tienes citas activas.</Vacio>
      ) : (
        <div className="space-y-2">
          {resto.map((c) => (
            <Link key={c.id} href={`/mi/citas/${c.id}`} className="block">
              <Tarjeta>
                <div className="flex items-start justify-between gap-2"><b className="text-[15px]">{c.servicio}</b><Estado status={c.status} /></div>
                <p className="mt-1 text-[14px] text-ink-2">{fechaHora(c.scheduled_at)} · {c.taller}</p>
                <p className="text-[13px] text-muted">{c.vehiculo} · {pesos(c.price)}</p>
              </Tarjeta>
            </Link>
          ))}
        </div>
      )}

      <Titulo>Cómo te protegemos</Titulo>
      <Tarjeta>
        <ul className="space-y-2 text-[14px] text-ink-2">
          <li><b className="text-ink">Precio cerrado.</b> Lo que ves es lo que pagas.</li>
          <li><b className="text-ink">Pago protegido.</b> El taller cobra solo cuando apruebas.</li>
          <li><b className="text-ink">Garantía de 15 días</b> en cada servicio.</li>
        </ul>
      </Tarjeta>
    </Pantalla>
  );
}
