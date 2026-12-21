import Link from "next/link";
import { fechaHora } from "@/components/app";
import { casosTaller } from "@/lib/casos";
import { requiereTaller } from "@/lib/sesion";
import { ShellPortal } from "../shell";

const TIPO = { disputa: "Disputa", garantia: "Garantía", adicional: "Adicional", por_aprobar: "Por aprobar", resena: "Reseña" } as const;

export default async function Casos() {
  const { u, taller } = await requiereTaller();
  const casos = await casosTaller(taller.id);
  return (
    <ShellPortal taller={taller.nombre} esAdmin={u.esAdmin} activo="/portal/casos" titulo="Casos abiertos" sub={`${casos.length} ${casos.length === 1 ? "caso" : "casos"} · primero lo que necesita tu respuesta`}>
      {!casos.length ? <p className="rounded-xl border border-dashed border-line bg-card p-8 text-center text-muted">Sin casos abiertos. Todo al día.</p> : (
        <div className="space-y-2">
          {casos.map((c) => (
            <Link key={c.id} href={c.tipo === "resena" ? "/portal/resenas?ver=sin_responder" : `/taller/citas/${c.cita}`} className={`block rounded-xl border bg-card p-4 hover:ring-1 hover:ring-ink ${c.urgente ? "border-err-b" : "border-line"}`}>
              <div className="flex flex-wrap justify-between gap-2">
                <span><span className="cifra text-[11.5px] uppercase tracking-[0.08em] text-muted">{TIPO[c.tipo]}</span><b className="block text-[15.5px]">{c.titulo}</b></span>
                {c.limite && <span className={`text-[13px] ${c.urgente ? "font-semibold text-err-ink" : "text-muted"}`}>{c.urgente ? "Responde antes del " : "Hasta el "}{fechaHora(c.limite)}</span>}
              </div>
              <p className="mt-1 line-clamp-2 text-[14px] text-ink-2">{c.detalle}</p>
            </Link>
          ))}
        </div>
      )}
    </ShellPortal>
  );
}
