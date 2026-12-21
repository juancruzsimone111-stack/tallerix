import { LectorQR } from "@/components/lector-qr";
import Link from "next/link";
import { Aviso, Boton, Estado, Pantalla, Tarjeta, Titulo, Vacio, fechaHora, hora, hoyCdmx, input, navTaller, pesos } from "@/components/app";
import { citas } from "@/lib/citas";
import { requiereTaller } from "@/lib/sesion";
import { checkin } from "./actions";
import { db } from "@/lib/db";

const diaCdmx = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Mexico_City" }).format(new Date(iso));

export default async function TallerAgenda({ searchParams }: { searchParams: Promise<{ e?: string }> }) {
  const { taller } = await requiereTaller();
  const { e } = await searchParams;
  const activas = await citas({ taller: taller.id }, { activas: true, limite: 100 });
  const hoy = hoyCdmx();
  const deHoy = activas.filter((c) => diaCdmx(c.scheduled_at) === hoy || c.status === "en_proceso");
  const despues = activas.filter((c) => !deHoy.includes(c));
  const { data: gente } = await db().from("bookings").select("id, cliente:profiles!bookings_customer_profile_id_fkey(full_name, email), companies(legal_name)").in("id", activas.map((c) => c.id).concat("00000000-0000-0000-0000-000000000000"));
  const cliente = new Map(((gente ?? []) as unknown as { id: string; cliente: { full_name: string | null; email: string | null } | null; companies: { legal_name: string } | null }[]).map((g) => [g.id, g.companies?.legal_name ?? g.cliente?.full_name ?? g.cliente?.email ?? ""]));
  const turno = (iso: string) => { const h = Number(new Intl.DateTimeFormat("en-US", { timeZone: "America/Mexico_City", hour: "numeric", hourCycle: "h23" }).format(new Date(iso))); return h < 12 ? "Mañana" : h < 16 ? "Mediodía" : "Tarde"; };
  const dia = (iso: string) => new Intl.DateTimeFormat("es-MX", { timeZone: "America/Mexico_City", weekday: "short", day: "numeric", month: "short" }).format(new Date(iso)).replace(/\./g, "");

  const fila = (c: (typeof activas)[number], soloHora: boolean) => {
    const reservado = c.status === "pendiente_pago";
    return (
      <Link key={c.id} href={`/taller/citas/${c.id}`} className="block">
        <Tarjeta className={`flex items-center gap-3 ${reservado ? "border-dashed bg-surf" : ""}`}>
          <span className="w-16 shrink-0 text-center">
            {!soloHora && <span className="block text-[11.5px] text-muted">{dia(c.scheduled_at)}</span>}
            <span className="cifra block text-[18px] font-semibold">{hora(c.scheduled_at)}</span>
            <span className="block text-[11px] text-muted">{turno(c.scheduled_at)}</span>
          </span>
          <span className="min-w-0 flex-1">
            <b className="block text-[15px] leading-tight">{c.servicio}</b>
            <span className="block truncate text-[13px] text-ink-2">{cliente.get(c.id) || "Cliente"}</span>
            <span className="block truncate text-[12.5px] text-muted">{c.vehiculo}</span>
          </span>
          {reservado ? <span className="rounded-full border border-line px-2 py-0.5 text-[12px] font-semibold text-muted">Reservado</span> : <Estado status={c.status} />}
        </Tarjeta>
      </Link>
    );
  };

  return (
    <Pantalla titulo="Agenda" sub={taller.nombre} nav={navTaller} activo="/taller">
      <Aviso error={e} />
      <form action={checkin}>
        <div className="flex gap-2">
          <input name="codigo" required placeholder="Código de la cita" autoCapitalize="characters" className={`${input} flex-1 cifra uppercase tracking-widest`} />
          <Boton type="submit" className="!w-auto px-5">Recibir</Boton>
        </div>
        <LectorQR />
      </form>
      <p className="mt-1.5 text-[13px] text-muted">Abre la cámara para escanear el QR del cliente o escribe el código de la cita. “Reservado” es un horario apartado que aún no se confirma.</p>

      <Titulo>Hoy</Titulo>
      {deHoy.length === 0 ? <Vacio>No hay citas para hoy.</Vacio> : <div className="space-y-2">{deHoy.map((c) => fila(c, true))}</div>}

      <Titulo>Próximas</Titulo>
      {despues.length === 0 ? <Vacio>No hay más citas agendadas.</Vacio> : <div className="space-y-2">{despues.map((c) => fila(c, false))}</div>}

      <Link href="/portal" className="mt-6 block text-center text-[14px] font-bold text-link">Abrir back office del taller →</Link>
      <p className="mt-2 text-center text-[13px] text-muted">Ingreso de las citas activas: {pesos(activas.reduce((s, c) => s + c.price, 0))}</p>
    </Pantalla>
  );
}
