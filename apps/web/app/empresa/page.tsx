import Link from "next/link";
import { BotonLink, Estado, Pantalla, Tarjeta, Titulo, Vacio, fechaHora, navEmpresa, pesos } from "@/components/app";
import { citas } from "@/lib/citas";
import { db } from "@/lib/db";
import { requiereEmpresa } from "@/lib/sesion";

export default async function EmpresaInicio() {
  const { u, empresa } = await requiereEmpresa();
  const [{ data: w }, activas] = await Promise.all([
    db().from("wallets").select("balance, frozen").eq("company_id", empresa.id).maybeSingle(),
    citas({ empresa: empresa.id }, { activas: true, limite: 20 }),
  ]);
  const saldo = Number(w?.balance ?? 0);
  const congelado = Number(w?.frozen ?? 0);
  const porAprobar = activas.filter((c) => c.status === "terminada");

  return (
    <Pantalla titulo={`Hola${u.nombre ? `, ${u.nombre.split(" ")[0]}` : ""}`} sub={empresa.nombre} nav={navEmpresa} activo="/empresa">
      <Tarjeta>
        <p className="text-[13px] font-bold uppercase tracking-wide text-muted">Saldo disponible</p>
        <p className="mt-1 font-serif text-[32px] font-bold text-ind-d">{pesos(saldo - congelado)}</p>
        <p className="text-[14px] text-muted">{pesos(congelado)} apartados en citas · total {pesos(saldo)}</p>
      </Tarjeta>

      <div className="mt-4"><BotonLink href="/empresa/agendar">Agendar servicio</BotonLink></div>

      {porAprobar.length > 0 && (
        <>
          <Titulo>Por aprobar</Titulo>
          <div className="space-y-2">
            {porAprobar.map((c) => (
              <Link key={c.id} href={`/empresa/citas/${c.id}`} className="block rounded-2xl border-2 border-warn-b bg-warn-l p-4">
                <b className="block text-[15px] text-warn-ink">{c.servicio} · {c.vehiculo}</b>
                <span className="text-[13px] text-warn-ink">Revisa las fotos y aprueba para liberar el pago. Tienes 24 h.</span>
              </Link>
            ))}
          </div>
        </>
      )}

      <Titulo>Próximas citas</Titulo>
      {activas.filter((c) => c.status !== "terminada").length === 0 ? (
        <Vacio>No tienes citas activas.</Vacio>
      ) : (
        <div className="space-y-2">
          {activas.filter((c) => c.status !== "terminada").map((c) => (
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
