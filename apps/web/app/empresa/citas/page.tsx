import Link from "next/link";
import { Estado, Pantalla, Tarjeta, Vacio, fechaHora, navEmpresa, pesos } from "@/components/app";
import { citas } from "@/lib/citas";
import { requiereEmpresa, vehiculosVisibles } from "@/lib/sesion";

export default async function Citas() {
  const { u, empresa } = await requiereEmpresa();
  const lista = await citas({ empresa: empresa.id, vehiculos: await vehiculosVisibles(empresa, u.id) }, { limite: 100 });
  return (
    <Pantalla titulo="Citas" sub="Todas las citas de tu flota" nav={navEmpresa} activo="/empresa/citas">
      {lista.length === 0 ? (
        <Vacio>Aún no hay citas.</Vacio>
      ) : (
        <div className="space-y-2">
          {lista.map((c) => (
            <Link key={c.id} href={`/empresa/citas/${c.id}`} className="block">
              <Tarjeta>
                <div className="flex items-start justify-between gap-2">
                  <b className="text-[15px]">{c.servicio}</b>
                  <Estado status={c.status} />
                </div>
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
