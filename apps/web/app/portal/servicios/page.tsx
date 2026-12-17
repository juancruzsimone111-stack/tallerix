import { Aviso, pesos } from "@/components/app";
import { BotonEnvio } from "@/components/boton-envio";
import { Panel, Tabla, btn2, campo, td } from "@/components/backoffice";
import { db } from "@/lib/db";
import { requiereTaller } from "@/lib/sesion";
import { agregarServicio, guardarServicio } from "../actions";
import { ShellPortal } from "../shell";

type S = { id: string; price: number; duration_min: number; active: boolean; catalog_id: string; service_catalog: { name: string; category: string; price_min: number; price_max: number } | null };

export default async function Servicios({ searchParams }: { searchParams: Promise<{ e?: string; ok?: string }> }) {
  const { u, taller } = await requiereTaller();
  const q = await searchParams;
  const [{ data: propios }, { data: catalogo }] = await Promise.all([
    db().from("workshop_services").select("id, price, duration_min, active, catalog_id, service_catalog(name, category, price_min, price_max)").eq("workshop_id", taller.id),
    db().from("service_catalog").select("id, name, category, price_min, price_max").order("category"),
  ]);
  const lista = ((propios ?? []) as unknown as S[]).sort((a, b) => (a.service_catalog?.name ?? "").localeCompare(b.service_catalog?.name ?? ""));
  const faltan = (catalogo ?? []).filter((c) => !lista.some((s) => s.catalog_id === c.id));

  return (
    <ShellPortal taller={taller.nombre} esAdmin={u.esAdmin} activo="/portal/servicios" titulo="Servicios y precios" sub="Precio cerrado: el cliente paga exactamente lo que publicas">
      <Aviso error={q.e} ok={q.ok} />
      <div className="grid gap-4 xl:grid-cols-[1fr_340px]">
        <Tabla columnas={["Servicio", "Rango de mercado", "Tu precio", "Duración (min)", "Activo", ""]} vacio={!lista.length}>
          {lista.map((s) => (
            <tr key={s.id}>
              <td className={td}><b className="block">{s.service_catalog?.name}</b><span className="text-[12px] text-muted">{s.service_catalog?.category}</span></td>
              <td className={td}>{pesos(s.service_catalog?.price_min ?? 0)} – {pesos(s.service_catalog?.price_max ?? 0)}</td>
              <td className={td} colSpan={4}>
                <form action={guardarServicio} className="flex flex-wrap items-center gap-2">
                  <input type="hidden" name="id" value={s.id} />
                  <input name="precio" type="number" step="1" min={s.service_catalog?.price_min} max={s.service_catalog?.price_max} defaultValue={s.price} className={`${campo} w-28`} aria-label="Precio" />
                  <input name="duracion" type="number" min={15} max={600} step={5} defaultValue={s.duration_min} className={`${campo} w-24`} aria-label="Duración" />
                  <label className="flex items-center gap-2 px-2 text-[14px]"><input type="checkbox" name="activo" defaultChecked={s.active} className="h-5 w-5 accent-[var(--color-ind)]" />Activo</label>
                  <button className={btn2}>Guardar</button>
                </form>
              </td>
            </tr>
          ))}
        </Tabla>
        <Panel titulo="Agregar del catálogo">
          {faltan.length === 0 ? <p className="text-[14px] text-muted">Ya ofreces todo el catálogo.</p> : (
            <form action={agregarServicio} className="space-y-3">
              <select name="catalogo" required className={campo}>
                {faltan.map((c) => <option key={c.id} value={c.id}>{c.name} ({pesos(c.price_min)}–{pesos(c.price_max)})</option>)}
              </select>
              <input name="precio" type="number" required min={1} placeholder="Tu precio" className={campo} />
              <p className="text-[13px] text-muted">Debe quedar dentro del rango de mercado que aparece junto al servicio.</p>
              <BotonEnvio enviando="Agregando…">Agregar servicio</BotonEnvio>
            </form>
          )}
        </Panel>
      </div>
    </ShellPortal>
  );
}
