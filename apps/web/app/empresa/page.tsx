import Link from "next/link";
import { BotonLink, Estado, Pantalla, Tarjeta, Titulo, Vacio, fechaHora, navDe, pesos } from "@/components/app";
import { citas } from "@/lib/citas";
import { db } from "@/lib/db";
import { requiereEmpresa, vehiculosVisibles } from "@/lib/sesion";
import { pendientesEmpresa } from "@/lib/pendientes";

export default async function EmpresaInicio() {
  const { u, empresa } = await requiereEmpresa();
  const [{ data: w }, activas] = await Promise.all([
    db().from("wallets").select("balance, frozen").eq("company_id", empresa.id).maybeSingle(),
    citas({ empresa: empresa.id, vehiculos: await vehiculosVisibles(empresa, u.id) }, { activas: true, limite: 20 }),
  ]);
  const esAdmin = empresa.rol === "admin";
  const pend = esAdmin ? await pendientesEmpresa(empresa.id) : [];
  const misPorAprobar = activas.filter((c) => c.approval_status === "pendiente");
  const saldo = Number(w?.balance ?? 0);
  const congelado = Number(w?.frozen ?? 0);
  const porAprobar = activas.filter((c) => c.status === "terminada");

  return (
    <Pantalla titulo={`Hola${u.nombre ? `, ${u.nombre.split(" ")[0]}` : ""}`} sub={empresa.nombre} nav={navDe(empresa.rol)} activo="/empresa" alertas={esAdmin ? { n: pend.length, href: "/empresa/pendientes" } : undefined}>
      {esAdmin && pend.length > 0 && (
        <Link href="/empresa/pendientes" className="mb-4 block rounded-2xl border-2 border-senal bg-card p-4">
          <b className="block text-[16px]">{pend.length} pendiente{pend.length > 1 ? "s" : ""} por resolver</b>
          <span className="text-[13px] text-ink-2">{[["aprobacion", "citas por aprobar"], ["adicional", "adicionales"], ["por_aprobar", "trabajos terminados"], ["cancelada", "cancelaciones del taller"], ["disputa", "disputas"], ["garantia", "garantías"]].map(([k, t]) => [pend.filter((p) => p.tipo === k).length, t] as const).filter(([n]) => n).map(([n, t]) => `${n} ${t}`).join(" · ")}</span>
        </Link>
      )}
      {esAdmin ? (
        <Tarjeta>
          <p className="text-[13px] font-bold uppercase tracking-wide text-muted">Saldo disponible</p>
          <p className="mt-1 cifra text-[30px] font-medium">{pesos(saldo - congelado)}</p>
          <p className="text-[13px] text-muted">{pesos(congelado)} apartados en citas</p>
          <Link href="/flota" className="mt-2 inline-block text-[14px] font-bold text-link">Masivos, Excel, centros y reportes: back office en la computadora →</Link>
        </Tarjeta>
      ) : misPorAprobar.length > 0 ? (
        <Tarjeta><p className="text-[14px] text-ink-2"><b>{misPorAprobar.length}</b> cita{misPorAprobar.length > 1 ? "s esperan" : " espera"} la aprobación de tu gestor de flota.</p></Tarjeta>
      ) : null}

      <div className="mt-4"><BotonLink href="/empresa/agendar">Pedir servicio</BotonLink></div>

      {porAprobar.length > 0 && (
        <>
          <Titulo>Por aprobar</Titulo>
          <div className="space-y-2">
            {porAprobar.map((c) => (
              <Link key={c.id} href={`/empresa/citas/${c.id}`} className="block rounded-2xl border-2 border-warn-b bg-warn-l p-4">
                <b className="block text-[15px] text-warn-ink">{c.servicio} · {c.vehiculo}</b>
                <span className="text-[13px] text-warn-ink">Revisa las fotos y aprueba el trabajo.</span>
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
