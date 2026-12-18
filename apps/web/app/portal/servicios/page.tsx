import { Aviso, pesos } from "@/components/app";
import { BotonEnvio } from "@/components/boton-envio";
import { Panel, btn2, campo } from "@/components/backoffice";
import { db } from "@/lib/db";
import { requiereTaller } from "@/lib/sesion";
import { referenciaPrecio } from "@/lib/rfc";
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
  const refs = Object.fromEntries(await Promise.all(lista.map(async (s) => [s.catalog_id, (await db().rpc("precio_referencia", { p_catalog: s.catalog_id })).data] as const)));
  const ETQ = { barato: ["Barato vs mercado", "text-ok-ink border-ok-b bg-ok-l"], en_rango: ["En rango", "text-muted border-line bg-surf"], caro: ["Caro vs mercado", "text-warn-ink border-warn-b bg-warn-l"] } as const;
  const faltan = (catalogo ?? []).filter((c) => !lista.some((s) => s.catalog_id === c.id));

  return (
    <ShellPortal taller={taller.nombre} esAdmin={u.esAdmin} activo="/portal/servicios" titulo="Servicios y precios" sub="Precio cerrado: el cliente paga exactamente lo que publicas">
      <Aviso error={q.e} ok={q.ok} />
      <div className="grid gap-4 2xl:grid-cols-[minmax(0,1fr)_340px]">
        <Panel titulo={`Tus servicios (${lista.length})`}>
          {!lista.length ? <p className="py-6 text-center text-[14px] text-muted">Aún no agregas servicios.</p> : (
            <>
              <div className="hidden grid-cols-[minmax(0,1.6fr)_minmax(0,1.2fr)_120px_100px_80px_96px] gap-3 border-b border-line pb-2 text-[12px] font-semibold uppercase tracking-wide text-muted lg:grid">
                <span>Servicio</span><span>Referencia de mercado</span><span>Tu precio</span><span>Minutos</span><span>Activo</span><span />
              </div>
              <ul className="divide-y divide-line">
                {lista.map((s) => {
                  const r = refs[s.catalog_id];
                  const k = r ? referenciaPrecio(Number(s.price), r) : null;
                  return (
                    <li key={s.id}>
                      <form action={guardarServicio} className="grid grid-cols-2 items-center gap-3 py-3 lg:grid-cols-[minmax(0,2fr)_minmax(0,1.3fr)_104px_80px_56px_92px]">
                        <input type="hidden" name="id" value={s.id} />
                        <div className="col-span-2 min-w-0 lg:col-span-1">
                          <b className="block text-[15px] leading-snug">{s.service_catalog?.name}</b>
                          <span className="text-[12px] text-muted">{s.service_catalog?.category}</span>
                        </div>
                        <div className="col-span-2 min-w-0 lg:col-span-1">
                          {r && k && (
                            <>
                              <span className={`inline-block rounded-full border px-2 py-0.5 text-[12px] font-semibold ${ETQ[k][1]}`}>{ETQ[k][0]}</span>
                              <span className="cifra mt-1 block text-[12px] text-muted">{r.talleres >= 3 ? `Mediana ${pesos(r.mediana)}` : `Sugerido ${pesos(r.min_catalogo)}–${pesos(r.max_catalogo)}`}</span>
                            </>
                          )}
                        </div>
                        <label className="block"><span className="mb-1 block text-[12px] text-muted lg:hidden">Tu precio</span>
                          <input name="precio" type="number" step="1" min={1} defaultValue={s.price} className={`${campo} cifra w-full`} aria-label="Precio" /></label>
                        <label className="block"><span className="mb-1 block text-[12px] text-muted lg:hidden">Minutos</span>
                          <input name="duracion" type="number" min={15} max={600} step={5} defaultValue={s.duration_min} className={`${campo} cifra w-full`} aria-label="Duración en minutos" /></label>
                        <label className="flex items-center gap-2 text-[14px]"><input type="checkbox" name="activo" defaultChecked={s.active} className="h-5 w-5 accent-[var(--color-ind)]" /><span className="lg:sr-only">Activo</span></label>
                        <button className={`${btn2} w-full`}>Guardar</button>
                      </form>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </Panel>
        <Panel titulo="Agregar del catálogo">
          {faltan.length === 0 ? <p className="text-[14px] text-muted">Ya ofreces todo el catálogo.</p> : (
            <form action={agregarServicio} className="space-y-3">
              <select name="catalogo" required className={campo}>
                {faltan.map((c) => <option key={c.id} value={c.id}>{c.name} ({pesos(c.price_min)}–{pesos(c.price_max)})</option>)}
              </select>
              <input name="precio" type="number" required min={1} placeholder="Tu precio" className={campo} />
              <p className="text-[13px] text-muted">El precio es libre: tú lo decides. La IA de Tallerix te muestra la referencia del mercado y te recomienda, pero no te obliga.</p>
              <BotonEnvio enviando="Agregando…">Agregar servicio</BotonEnvio>
            </form>
          )}
        </Panel>
      </div>
    </ShellPortal>
  );
}
