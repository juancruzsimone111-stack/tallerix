import { Aviso, pesos } from "@/components/app";
import { CampoArchivos } from "@/components/archivos";
import { BotonEnvio } from "@/components/boton-envio";
import { ElegirUbicacion } from "@/components/mapa";
import { Panel, btn2, campo } from "@/components/backoffice";
import { urlsFirmadas } from "@/lib/archivos";
import { db } from "@/lib/db";
import { requiereTaller } from "@/lib/sesion";
import { agregarSucursal, cambiarTaller, guardarPerfilTaller, quitarFotoTaller } from "../actions";
import { ShellPortal } from "../shell";

const TIER: Record<string, [string, string]> = { estandar: ["Estándar", "8%"], premium: ["Premium", "7%"], elite: ["Élite", "6%"] };
const ESTADO: Record<string, string> = { pendiente: "En revisión", activo: "Activo", suspendido: "Suspendido", rechazado: "Rechazado" };
const L = ({ t, children }: { t: string; children: React.ReactNode }) => <label className="block"><span className="mb-1 block text-[13px] font-bold text-ink-2">{t}</span>{children}</label>;
const DIAS = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];

export default async function PerfilTaller({ searchParams }: { searchParams: Promise<{ e?: string; ok?: string }> }) {
  const { u, taller } = await requiereTaller();
  const q = await searchParams;
  const [{ data: t }, { data: fotos }, { data: horario }, { data: servicios }] = await Promise.all([
    db().from("workshops").select("name, address, rfc, phone, description, specialties, lat, lng, status, tier, score, stripe_account_id, intro_zero_fee_until, tax_regime, tax_zip, parent_workshop_id").eq("id", taller.id).single(),
    db().from("workshop_photos").select("id, kind, path").eq("workshop_id", taller.id).order("created_at"),
    db().from("schedules").select("weekday, opens, closes").eq("workshop_id", taller.id).order("weekday"),
    db().from("workshop_services").select("price, service_catalog(name)").eq("workshop_id", taller.id).eq("active", true).eq("kind", "servicio").limit(6),
  ]);
  const urls = await urlsFirmadas("medios", (fotos ?? []).map((f) => f.path.replace(/^medios\//, "")));
  const foto = (p: string) => urls[p.replace(/^medios\//, "")] ?? undefined;
  const [nivel, comision] = TIER[t?.tier ?? "estandar"];
  const estrellas = t?.score ? (Number(t.score) / 20).toFixed(1) : null;
  const red = u.talleres;

  return (
    <ShellPortal taller={taller.nombre} esAdmin={u.esAdmin} activo="/portal/perfil" titulo="Talleres y perfil" sub={red.length > 1 ? `${red.length} talleres en tu red` : "Datos, fotos y cómo te ven los clientes"}>
      <Aviso error={q.e} ok={q.ok} />
      {red.length > 1 && (
        <Panel titulo="Tu red de talleres">
          <ul className="divide-y divide-line">
            {red.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-3 py-2.5 text-[14px]">
                <span><b>{r.nombre}</b> <span className="text-muted">· {ESTADO[r.estado] ?? r.estado} · tu rol: {r.rol}</span></span>
                {r.id === taller.id ? <span className="text-[13px] font-semibold text-ok-ink">Trabajando aquí</span> : <form action={cambiarTaller}><input type="hidden" name="id" value={r.id} /><button className={btn2}>Cambiar a este</button></form>}
              </li>
            ))}
          </ul>
        </Panel>
      )}
      <div className="mt-4 grid gap-4 xl:grid-cols-[1.3fr_1fr]">
        <Panel titulo={`Datos de ${taller.nombre}`}>
          <form action={guardarPerfilTaller} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <L t="Nombre comercial"><input name="nombre" required defaultValue={t?.name ?? ""} className={campo} /></L>
              <L t="Teléfono"><input name="telefono" type="tel" defaultValue={t?.phone ?? ""} className={campo} /></L>
              <L t="RFC"><input name="rfc" maxLength={13} defaultValue={t?.rfc ?? ""} className={`${campo} uppercase`} /></L>
              <L t="Código postal fiscal"><input name="cp" maxLength={5} defaultValue={t?.tax_zip ?? ""} className={campo} /></L>
            </div>
            <L t="Régimen fiscal (para tus facturas de comisión)"><input name="regimen" defaultValue={t?.tax_regime ?? ""} placeholder="Ej. 601 · General de Ley Personas Morales" className={campo} /></L>
            <L t="Descripción para clientes"><textarea name="descripcion" rows={3} maxLength={600} defaultValue={t?.description ?? ""} placeholder="Años de experiencia, marcas que atiendes, garantías propias…" className={`${campo} h-auto py-2`} /></L>
            <L t="Especialidades (separadas por coma)"><input name="especialidades" defaultValue={(t?.specialties ?? []).join(", ")} placeholder="Frenos, suspensión, híbridos, flotillas" className={campo} /></L>
            <ElegirUbicacion direccionInicial={t?.address ?? ""} lat={t?.lat ?? undefined} lng={t?.lng ?? undefined} />
            <div className="grid gap-3 sm:grid-cols-3">
              <CampoArchivos name="fotos_exterior" carpeta="taller-exterior" acepta="image/*" max={3} etiqueta="Agregar fachada" />
              <CampoArchivos name="fotos_interior" carpeta="taller-interior" acepta="image/*" max={6} etiqueta="Agregar área de trabajo" />
              <CampoArchivos name="fotos_equipo" carpeta="taller-equipo" acepta="image/*" max={4} etiqueta="Agregar equipo" />
            </div>
            <BotonEnvio enviando="Guardando…">Guardar perfil</BotonEnvio>
          </form>
          {(fotos ?? []).length > 0 && (
            <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-6">
              {(fotos ?? []).map((f) => (
                <div key={f.id} className="relative">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={foto(f.path)} alt={f.kind} className="aspect-square w-full rounded-lg border border-line object-cover" />
                  <form action={quitarFotoTaller} className="absolute right-1 top-1"><input type="hidden" name="id" value={f.id} /><button aria-label="Quitar foto" className="grid h-6 w-6 place-items-center rounded-full bg-tinta/80 text-[12px] text-white">✕</button></form>
                </div>
              ))}
            </div>
          )}
        </Panel>

        <div className="space-y-4">
          <Panel titulo="Así te ven los clientes">
            <div className="overflow-hidden rounded-2xl border border-line">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {(fotos ?? [])[0] ? <img src={foto((fotos ?? [])[0].path)} alt="" className="h-36 w-full object-cover" /> : <div className="grid h-36 place-items-center bg-surf text-[13px] text-muted">Sube una foto de fachada</div>}
              <div className="p-4">
                <div className="flex justify-between gap-2"><b className="text-[17px]">{t?.name}</b><span className="text-[14px]">{estrellas ? `★ ${estrellas}` : "Nuevo"}</span></div>
                <p className="text-[13px] text-muted">{t?.address}</p>
                {t?.description && <p className="mt-2 text-[13.5px] text-ink-2">{t.description}</p>}
                {(t?.specialties ?? []).length > 0 && <p className="mt-2 flex flex-wrap gap-1">{(t?.specialties ?? []).map((s: string) => <span key={s} className="rounded-full border border-line px-2 py-0.5 text-[12px]">{s}</span>)}</p>}
                <p className="mt-2 text-[12.5px] text-muted">{(horario ?? []).map((h) => `${DIAS[h.weekday]} ${h.opens.slice(0, 5)}–${h.closes.slice(0, 5)}`).join(" · ") || "Sin horario"}</p>
                <ul className="mt-2 space-y-0.5 text-[13px]">{((servicios ?? []) as unknown as { price: number; service_catalog: { name: string } | null }[]).map((s) => <li key={s.service_catalog?.name} className="flex justify-between"><span>{s.service_catalog?.name}</span><span className="cifra">{pesos(Number(s.price))}</span></li>)}</ul>
                <p className="mt-3 rounded-full bg-ind py-2 text-center text-[13px] font-semibold text-white">Elegir este taller</p>
              </div>
            </div>
          </Panel>
          <Panel titulo="Tu nivel en Tallerix">
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-[14.5px]">
              <dt className="text-muted">Estado</dt><dd className="font-bold">{ESTADO[t?.status ?? ""] ?? t?.status}</dd>
              <dt className="text-muted">Nivel</dt><dd className="font-bold">{nivel}</dd>
              <dt className="text-muted">Comisión</dt><dd className="font-bold">{t?.intro_zero_fee_until && t.intro_zero_fee_until >= new Date().toISOString().slice(0, 10) ? `0% hasta ${t.intro_zero_fee_until}` : comision}</dd>
              <dt className="text-muted">Puntuación</dt><dd className="font-bold">{estrellas ? `${estrellas} / 5` : "—"}</dd>
              <dt className="text-muted">Cuenta de cobro</dt><dd className="font-bold">{t?.stripe_account_id ? "Conectada" : "Pendiente de alta"}</dd>
            </dl>
          </Panel>
          <Panel titulo="Agregar otro taller a tu red">
            <form action={agregarSucursal} className="space-y-3">
              <L t="Nombre de la sucursal"><input name="nombre" required placeholder="Ej. Taller Narvarte · Sucursal Coyoacán" className={campo} /></L>
              <L t="Teléfono"><input name="telefono" type="tel" className={campo} /></L>
              <ElegirUbicacion />
              <p className="text-[12.5px] text-muted">Hereda tu RFC, tu equipo y tu horario. Después cámbiate a ella para cargar sus fotos y servicios. Tallerix la revisa antes de activarla.</p>
              <button className={btn2}>Crear sucursal</button>
            </form>
          </Panel>
        </div>
      </div>
    </ShellPortal>
  );
}
