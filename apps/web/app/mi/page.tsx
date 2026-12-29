import { iaActiva } from "@/lib/ia";
import Link from "next/link";
import { Aviso, BotonLink, Estado, Pantalla, Tarjeta, Titulo, Vacio, fechaHora, navParticular, pesos } from "@/components/app";
import { citas } from "@/lib/citas";
import { db } from "@/lib/db";
import { requiereParticular } from "@/lib/sesion";
import { fechaCorta, proximaVerificacion } from "@/lib/garaje";

export default async function MiInicio({ searchParams }: { searchParams: Promise<{ bienvenida?: string }> }) {
  const u = await requiereParticular();
  const { bienvenida } = await searchParams;
  const [{ data: autos }, activas] = await Promise.all([
    db().from("vehicles").select("id, brand, model, year, plate").eq("owner_profile_id", u.id).is("company_id", null).is("archived_at", null).order("created_at"),
    citas({ cliente: u.id }, { activas: true, limite: 20 }),
  ]);
  const auto = autos?.[0];
  // Alertas: verificación en curso o en el próximo mes, recordatorios que vencen en 30 días y servicios vencidos
  const en30 = new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10);
  const ids = (autos ?? []).map((a) => a.id);
  const [{ data: recs }, ...prox] = await Promise.all([
    ids.length ? db().from("vehicle_reminders").select("id, vehicle_id, kind, due_date").in("vehicle_id", ids).is("done_at", null).lte("due_date", en30).order("due_date") : Promise.resolve({ data: [] as { id: string; vehicle_id: string; kind: string; due_date: string }[] }),
    ...(autos ?? []).map((a) => db().rpc("proximos_servicios", { p_vehicle: a.id })),
  ]);
  const nombre = (id: string) => { const a = (autos ?? []).find((x) => x.id === id); return a ? `${a.brand} ${a.model}` : ""; };
  const alertas: { href: string; titulo: string; texto: string; urgente: boolean }[] = [];
  for (const a of autos ?? []) {
    const v = proximaVerificacion(a.plate);
    if (v && (v.enCurso || v.inicio.getTime() - Date.now() < 31 * 864e5)) alertas.push({ href: `/mi/autos/${a.id}`, titulo: `Verificación · ${a.brand} ${a.model}`, texto: v.enCurso ? `Te toca ya: hasta el ${fechaCorta(v.fin)}.` : `Te toca a partir del ${fechaCorta(v.inicio)}.`, urgente: v.enCurso });
  }
  (autos ?? []).forEach((a, i) => {
    for (const p of ((prox[i]?.data ?? []) as { nombre: string; urgencia: string; vence: string }[]).filter((x) => x.urgencia === "vencido").slice(0, 1))
      alertas.push({ href: `/mi/diagnostico?auto=${a.id}`, titulo: `${p.nombre} · ${a.brand} ${a.model}`, texto: "Ya toca. Agenda con talleres cerca de ti.", urgente: true });
  });
  const TIPO: Record<string, string> = { verificacion: "Verificación", refrendo: "Tenencia / refrendo", seguro: "Seguro", servicio: "Servicio", licencia: "Licencia", otro: "Recordatorio" };
  for (const r of recs ?? []) alertas.push({ href: `/mi/autos/${r.vehicle_id}`, titulo: `${TIPO[r.kind] ?? "Recordatorio"} · ${nombre(r.vehicle_id)}`, texto: `Vence el ${fechaCorta(r.due_date)}.`, urgente: r.due_date <= new Date().toISOString().slice(0, 10) });
  const porAprobar = activas.filter((c) => c.status === "terminada");
  const porPagar = activas.filter((c) => c.status === "pendiente_pago");
  const resto = activas.filter((c) => c.status !== "terminada" && c.status !== "pendiente_pago");

  return (
    <Pantalla titulo={`Hola${u.nombre ? `, ${u.nombre.split(" ")[0]}` : ""}`} sub={auto ? `${auto.brand} ${auto.model} ${auto.year}` : undefined} nav={navParticular} activo="/mi">
      {bienvenida && <Aviso ok="Bienvenido a Tallerix. Ya puedes agendar tu primer servicio." />}

      <Link href={`/mi/diagnostico${auto ? `?auto=${auto.id}` : ""}`} className="block rounded-2xl border-2 border-vio-b bg-vio-l p-4">
        <span className="text-[12px] font-bold uppercase tracking-wide text-vio">{iaActiva() ? "Recomendación con IA" : "Te ayudamos a elegir"}</span>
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
                <span className="text-[13px] text-warn-ink">Revisa las fotos y aprueba para liberar el pago al taller.</span>
              </Link>
            ))}
          </div>
        </>
      )}

      {alertas.length > 0 && (
        <>
          <Titulo>Alertas</Titulo>
          <div className="space-y-2">
            {alertas.slice(0, 4).map((a) => (
              <Link key={a.titulo} href={a.href} className={`block rounded-2xl border p-4 ${a.urgente ? "border-err-b bg-err-l" : "border-line bg-card"}`}>
                <b className={`block text-[15px] ${a.urgente ? "text-err-ink" : "text-ink"}`}>{a.titulo}</b>
                <span className="text-[13px] text-ink-2">{a.texto}</span>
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

    </Pantalla>
  );
}
