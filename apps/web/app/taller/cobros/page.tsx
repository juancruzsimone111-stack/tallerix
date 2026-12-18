import { Pantalla, Tarjeta, Titulo, Vacio, fechaHora, navTaller, pesos } from "@/components/app";
import { TIPO_COBRO, cobrosDelTaller } from "@/lib/cobros";
import { requiereTaller } from "@/lib/sesion";

export default async function Cobros() {
  const { taller } = await requiereTaller();
  const { cobros, neto, retenido, deudas } = await cobrosDelTaller(taller.id, 50);
  const pendientes = deudas.filter((d) => Number(d.remaining) > 0);

  return (
    <Pantalla titulo="Cobros" sub={taller.nombre} nav={navTaller} activo="/taller/cobros">
      <div className="grid grid-cols-2 gap-2">
        <Tarjeta><p className="text-[12px] font-medium uppercase text-muted">Liberado</p><p className="cifra text-[22px] font-medium text-ind-d">{pesos(neto)}</p></Tarjeta>
        <Tarjeta><p className="text-[12px] font-medium uppercase text-muted">Retenido en citas</p><p className="cifra text-[22px] font-medium text-ind-d">{pesos(retenido)}</p></Tarjeta>
      </div>

      {pendientes.length > 0 && (
        <>
          <Titulo>Descuentos pendientes</Titulo>
          {pendientes.map((d) => (
            <Tarjeta key={d.id} className="mb-2 border-warn-b">
              <b className="block text-[15px] text-warn-ink">{pesos(d.remaining)} por descontar</b>
              <span className="text-[13px] text-muted">{d.reason}</span>
            </Tarjeta>
          ))}
        </>
      )}

      <Titulo>Pagos liberados</Titulo>
      {cobros.length === 0 ? <Vacio>Aún no hay pagos liberados.</Vacio> : (
        <div className="space-y-2">
          {cobros.map((p) => (
            <Tarjeta key={p.id}>
              <div className="flex justify-between gap-3"><b className="text-[15px]">{p.servicio}</b><b className="text-ok-ink">{pesos(p.neto)}</b></div>
              {p.tipo !== "servicio" && <p className="text-[13px] font-semibold text-warn-ink">{TIPO_COBRO[p.tipo]}</p>}
              <p className="text-[13px] text-muted">
                {p.fecha ? fechaHora(p.fecha) : ""} · servicio {pesos(p.precio)}
                {p.comision > 0 ? ` · comisión ${pesos(p.comision)}` : ""}
                {p.descuento > 0 ? ` · descuento por cancelación tardía ${pesos(p.descuento)}` : ""}
              </p>
            </Tarjeta>
          ))}
        </div>
      )}
    </Pantalla>
  );
}
