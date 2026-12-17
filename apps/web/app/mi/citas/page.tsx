import Link from "next/link";
import { Estado, Pantalla, Tarjeta, Vacio, fechaHora, navParticular, pesos } from "@/components/app";
import { citas } from "@/lib/citas";
import { requiereParticular } from "@/lib/sesion";

export default async function MisCitas() {
  const u = await requiereParticular();
  const lista = await citas({ cliente: u.id }, { limite: 100 });
  return (
    <Pantalla titulo="Mis citas" nav={navParticular} activo="/mi/citas">
      {lista.length === 0 ? <Vacio>Aún no tienes citas. Agenda tu primer servicio desde Inicio.</Vacio> : (
        <div className="space-y-2">
          {lista.map((c) => (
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
