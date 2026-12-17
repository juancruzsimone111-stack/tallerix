import { LectorQR } from "@/components/lector-qr";
import Link from "next/link";
import { Aviso, Boton, Estado, Pantalla, Tarjeta, Titulo, Vacio, fechaHora, hora, hoyCdmx, input, navTaller, pesos } from "@/components/app";
import { citas } from "@/lib/citas";
import { requiereTaller } from "@/lib/sesion";
import { checkin } from "./actions";

const diaCdmx = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Mexico_City" }).format(new Date(iso));

export default async function TallerAgenda({ searchParams }: { searchParams: Promise<{ e?: string }> }) {
  const { taller } = await requiereTaller();
  const { e } = await searchParams;
  const activas = await citas({ taller: taller.id }, { activas: true, limite: 100 });
  const hoy = hoyCdmx();
  const deHoy = activas.filter((c) => diaCdmx(c.scheduled_at) === hoy || c.status === "en_proceso");
  const despues = activas.filter((c) => !deHoy.includes(c));

  const fila = (c: (typeof activas)[number], soloHora: boolean) => (
    <Link key={c.id} href={`/taller/citas/${c.id}`} className="block">
      <Tarjeta className="flex items-center gap-3">
        <span className="w-14 shrink-0 text-center tracking-[-0.02em] text-[18px] font-semibold text-ind-d">{soloHora ? hora(c.scheduled_at) : ""}</span>
        <span className="min-w-0 flex-1">
          <b className="block truncate text-[15px]">{c.servicio}</b>
          <span className="block truncate text-[13px] text-muted">{soloHora ? "" : `${fechaHora(c.scheduled_at)} · `}{c.vehiculo}</span>
        </span>
        <Estado status={c.status} />
      </Tarjeta>
    </Link>
  );

  return (
    <Pantalla titulo="Agenda" sub={taller.nombre} nav={navTaller} activo="/taller">
      <Aviso error={e} />
      <form action={checkin}>
        <div className="flex gap-2">
          <input name="codigo" required placeholder="Código de llegada" autoCapitalize="characters" className={`${input} flex-1 cifra uppercase tracking-widest`} />
          <Boton type="submit" className="!w-auto px-5">Recibir</Boton>
        </div>
        <LectorQR />
      </form>
      <p className="mt-1.5 text-[13px] text-muted">Escanea el QR del cliente o escribe su código de llegada.</p>

      <Titulo>Hoy</Titulo>
      {deHoy.length === 0 ? <Vacio>No hay citas para hoy.</Vacio> : <div className="space-y-2">{deHoy.map((c) => fila(c, true))}</div>}

      <Titulo>Próximas</Titulo>
      {despues.length === 0 ? <Vacio>No hay más citas agendadas.</Vacio> : <div className="space-y-2">{despues.map((c) => fila(c, false))}</div>}

      <Link href="/portal" className="mt-6 block text-center text-[14px] font-bold text-link">Abrir back office del taller →</Link>
      <p className="mt-2 text-center text-[13px] text-muted">Ingreso de las citas activas: {pesos(activas.reduce((s, c) => s + c.price, 0))}</p>
    </Pantalla>
  );
}
