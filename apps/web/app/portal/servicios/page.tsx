import { Aviso } from "@/components/app";
import { CampoArchivos } from "@/components/archivos";
import { BotonEnvio } from "@/components/boton-envio";
import { Panel, campo } from "@/components/backoffice";
import { TablaServicios, type FilaServicio } from "@/components/tabla-servicios";
import { urlsFirmadas } from "@/lib/archivos";
import { db } from "@/lib/db";
import { referenciaPrecio } from "@/lib/rfc";
import { requiereTaller } from "@/lib/sesion";
import { altaServicio, guardarServicios } from "../actions";
import { PreciosPorAuto, type Regla } from "@/components/precios-auto";
import { ShellPortal } from "../shell";

type S = { id: string; parts_included: unknown; price: number; duration_min: number; active: boolean; catalog_id: string; kind: string | null; max_per_day: number | null; stock: number | null; photo_path: string | null; service_catalog: { name: string; category: string; code: string } | null };
// Básicos que recomendamos tener desde el primer día
const BASICOS = ["ACE-SINT", "FRE-DEL", "ALI-BAL", "AFI-MAY", "SRV-10K"];
const L = ({ t, children }: { t: string; children: React.ReactNode }) => <label className="block"><span className="mb-1 block text-[13px] font-bold text-ink-2">{t}</span>{children}</label>;

const piezasDe = (p: unknown): string[] => (Array.isArray(p) ? p.map((x) => (typeof x === "string" ? x : String((x as { nombre?: string })?.nombre ?? ""))).filter(Boolean) : []);

export default async function Servicios({ searchParams }: { searchParams: Promise<{ e?: string; ok?: string; alta?: string; abrir?: string }> }) {
  const { u, taller } = await requiereTaller();
  const q = await searchParams;
  const [{ data: propios }, { data: catalogo }] = await Promise.all([
    db().from("workshop_services").select("id, price, duration_min, active, catalog_id, kind, max_per_day, stock, photo_path, parts_included, service_catalog(name, category, code)").eq("workshop_id", taller.id),
    db().from("service_catalog").select("id, code, name, category, price_min, price_max").or(`workshop_id.is.null,workshop_id.eq.${taller.id}`).order("category").order("name"),
  ]);
  const lista = ((propios ?? []) as unknown as S[]).sort((a, b) => (a.kind ?? "").localeCompare(b.kind ?? "") || (a.service_catalog?.name ?? "").localeCompare(b.service_catalog?.name ?? ""));
  const refs = Object.fromEntries(await Promise.all(lista.map(async (s) => [s.catalog_id, (await db().rpc("precio_referencia", { p_catalog: s.catalog_id })).data] as const)));
  const fotos = await urlsFirmadas("medios", lista.map((s) => s.photo_path?.replace(/^medios\//, "")).filter((x): x is string => !!x));
  const filas: FilaServicio[] = lista.map((s) => ({
    id: s.id, nombre: s.service_catalog?.name ?? "", categoria: s.service_catalog?.category ?? "", tipo: s.kind === "repuesto" ? "repuesto" : "servicio",
    precio: Number(s.price), duracion: s.duration_min, cupo: s.max_per_day, stock: s.stock, activo: s.active,
    nivel: refs[s.catalog_id] ? referenciaPrecio(Number(s.price), refs[s.catalog_id]) : null, foto: s.photo_path ? fotos[s.photo_path.replace(/^medios\//, "")] ?? null : null,
  }));
  const { data: reglas } = lista.length ? await db().from("workshop_service_prices").select("id, workshop_service_id, brand, model, version, year_from, year_to, price, not_served").in("workshop_service_id", lista.map((s) => s.id)).order("brand").order("model", { nullsFirst: true }) : { data: [] };
  const faltan = (catalogo ?? []).filter((c) => !lista.some((s) => s.catalog_id === c.id));
  const basicos = faltan.filter((c) => BASICOS.includes(c.code));

  return (
    <ShellPortal taller={taller.nombre} esAdmin={u.esAdmin} activo="/portal/servicios" titulo="Servicios, trabajos y repuestos" sub="Precio y tiempo cerrados: el cliente paga y espera exactamente lo que publicas">
      <Aviso error={q.e} ok={q.ok} />
      {basicos.length > 0 && (
        <div className="mb-4 rounded-xl border-2 border-ind bg-card px-5 py-4 text-[14px]">
          <b>Te recomendamos empezar con estos básicos:</b> {basicos.map((b) => b.name).join(", ")}. Son los más buscados por clientes y flotas.
        </div>
      )}
      <div className="grid gap-4 2xl:grid-cols-[minmax(0,1fr)_360px]">
        <Panel titulo={`Tu catálogo (${lista.length})`}>
          {!filas.length ? <p className="py-6 text-center text-[14px] text-muted">Aún no agregas servicios. Empieza con los básicos de la derecha.</p> : <TablaServicios filas={filas} guardar={guardarServicios} />}
          <p className="mt-3 text-[12.5px] text-muted">La referencia es un termómetro: te dice si tu precio está debajo, en rango o arriba del mercado de tu zona. No mostramos precios de otros talleres.</p>
        </Panel>
        <Panel titulo="Agregar">
          <form action={altaServicio} className="space-y-3">
            <L t="Tipo"><select name="tipo" className={campo} defaultValue={q.alta === "repuesto" ? "repuesto" : "servicio"}><option value="servicio">Servicio o trabajo</option><option value="repuesto">Pieza o repuesto</option></select></L>
            <L t="Del catálogo"><select name="catalogo" className={campo} defaultValue="">
              <option value="">— Uno nuevo (escribe el nombre abajo) —</option>
              {faltan.map((c) => <option key={c.id} value={c.id}>{BASICOS.includes(c.code) ? "★ " : ""}{c.category} · {c.name}</option>)}
            </select></L>
            <L t="Nombre (si es nuevo)"><input name="nombre" placeholder="Ej. Cambio de bomba de agua / Balata cerámica" className={campo} /></L>
            <div className="grid grid-cols-2 gap-3">
              <L t="Precio *"><input name="precio" required inputMode="decimal" placeholder="$" className={campo} /></L>
              <L t="Minutos"><input name="duracion" type="number" min={15} step={5} placeholder="60" className={campo} /></L>
              <L t="Cupo por día"><input name="cupo" type="number" min={1} placeholder="Sin límite" className={campo} /></L>
              <L t="Stock (piezas)"><input name="stock" type="number" min={0} placeholder="—" className={campo} /></L>
            </div>
            <CampoArchivos name="foto" carpeta="catalogo" acepta="image/*" max={1} etiqueta="Foto de referencia" />
            <L t="Notas para el cliente"><input name="notas" maxLength={300} placeholder="Qué incluye, marca de la pieza…" className={campo} /></L>
            <BotonEnvio enviando="Agregando…">Agregar al catálogo</BotonEnvio>
          </form>
          <p className="mt-3 text-[12.5px] text-muted">El precio es libre: tú decides. Lo que agregues aquí también se usa para proponer trabajos adicionales.</p>
        </Panel>
      </div>
      <div className="mt-4">
        <Panel titulo="Precios por marca, modelo y versión">
          <PreciosPorAuto abrir={q.abrir} reglas={((reglas ?? []) as Regla[])} servicios={filas.map((f) => ({ id: f.id, nombre: f.nombre, precio: f.precio, piezas: piezasDe(lista.find((x) => x.id === f.id)?.parts_included) }))} />
        </Panel>
      </div>
    </ShellPortal>
  );
}
