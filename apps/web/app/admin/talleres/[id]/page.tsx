import Link from "next/link";
import { notFound } from "next/navigation";
import { Aviso, fechaHora, pesos } from "@/components/app";
import { Panel, btn, btn2, btnPeligro, campo } from "@/components/backoffice";
import { urlsFirmadas } from "@/lib/archivos";
import { db } from "@/lib/db";
import { enlaceComoLlegar } from "@/lib/mapas";
import { requiereStaff } from "@/lib/staff";
import { cambiarTaller, revisarTaller } from "../../actions";
import { ShellAdmin } from "../../shell";

const DIAS = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];

/** Revisión del alta de un taller: datos fiscales, constancia, ubicación, fotos (capacidad vs. espacio) y decisión. */
export default async function RevisarTaller({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ e?: string; ok?: string }> }) {
  await requiereStaff("talleres");
  const { id } = await params;
  const q = await searchParams;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [{ data: t }, { data: fotos }, { data: horario }, { data: servicios }, { data: miembros }, { data: stats }] = await Promise.all([
    db().from("workshops").select("*, profiles!workshops_owner_profile_id_fkey(full_name, email, phone)").eq("id", id).maybeSingle(),
    db().from("workshop_photos").select("id, kind, path").eq("workshop_id", id).order("created_at"),
    db().from("schedules").select("weekday, opens, closes, parallel_slots").eq("workshop_id", id).order("weekday"),
    db().from("workshop_services").select("price, duration_min, active, kind, service_catalog(name)").eq("workshop_id", id),
    db().from("workshop_members").select("member_role, profiles!workshop_members_profile_id_fkey(full_name, email)").eq("workshop_id", id),
    db().from("bookings").select("status").eq("workshop_id", id),
  ]);
  if (!t) notFound();
  const firmadas = { ...(await urlsFirmadas("medios", (fotos ?? []).map((f) => f.path.replace(/^medios\//, "")))), ...(t.csf_path ? await urlsFirmadas("documentos", [t.csf_path.replace(/^documentos\//, "")]) : {}) };
  const url = (p: string) => firmadas[p.replace(/^(medios|documentos)\//, "")];
  const maxBahias = Math.max(0, ...(horario ?? []).map((h) => h.parallel_slots));
  const dueno = t.profiles as { full_name: string | null; email: string; phone: string | null } | null;
  const cuenta = (s: string) => (stats ?? []).filter((b) => b.status === s).length;

  return (
    <ShellAdmin activo="/admin/talleres" titulo={t.name} sub={`${t.status === "pendiente" ? "Alta por revisar" : t.status} · registrado ${fechaHora(t.created_at)}`} acciones={<Link href="/admin/talleres" className={btn2}>← Talleres</Link>}>
      <Aviso error={q.e} ok={q.ok} />
      <div className="grid gap-4 xl:grid-cols-[1.4fr_1fr]">
        <div className="space-y-4">
          <Panel titulo="Datos">
            <dl className="grid grid-cols-[160px_1fr] gap-y-1.5 text-[14px]">
              <dt className="text-muted">Razón social</dt><dd>{t.legal_name ?? "—"}</dd>
              <dt className="text-muted">RFC</dt><dd className="cifra">{t.rfc ?? "—"}</dd>
              <dt className="text-muted">Constancia fiscal</dt><dd>{t.csf_path ? <a href={url(t.csf_path)} target="_blank" rel="noreferrer" className="font-semibold text-link underline">Abrir documento</a> : <span className="text-err-ink">No cargada</span>}</dd>
              <dt className="text-muted">Responsable</dt><dd>{dueno?.full_name ?? "—"} · <a href={`mailto:${dueno?.email}`} className="text-link">{dueno?.email}</a>{dueno?.phone ? ` · ${dueno.phone}` : ""}</dd>
              <dt className="text-muted">Teléfono del taller</dt><dd>{t.phone ?? "—"}</dd>
              <dt className="text-muted">Dirección</dt><dd>{t.address} · <a href={enlaceComoLlegar(t.lat, t.lng, t.address)} target="_blank" rel="noreferrer" className="font-semibold text-link underline">Ver en mapa</a>{t.location_confirmed_at ? " · punto confirmado" : " · sin confirmar"}</dd>
              <dt className="text-muted">Equipo</dt><dd>{((miembros ?? []) as unknown as { member_role: string; profiles: { full_name: string | null; email: string } | null }[]).map((m) => `${m.profiles?.full_name ?? m.profiles?.email} (${m.member_role})`).join(", ") || "—"}</dd>
              <dt className="text-muted">Citas</dt><dd>{cuenta("aprobada")} aprobadas · {cuenta("cancelada")} canceladas · {cuenta("en_disputa")} en disputa</dd>
            </dl>
          </Panel>
          <Panel titulo={`Fotos del lugar (${(fotos ?? []).length})`}>
            {!(fotos ?? []).length ? <p className="text-[14px] text-err-ink">No subió fotos.</p> : (
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                {(fotos ?? []).map((f) => <a key={f.id} href={url(f.path)} target="_blank" rel="noreferrer" className="block">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={url(f.path)} alt={f.kind} className="aspect-square w-full rounded-lg border border-line object-cover" /><span className="text-[12px] text-muted">{f.kind}</span></a>)}
              </div>
            )}
            <p className="mt-3 rounded-lg bg-surf px-3 py-2 text-[13px]">Declaró hasta <b>{maxBahias}</b> vehículo{maxBahias === 1 ? "" : "s"} a la vez. Verifica que las fotos muestren ese número de bahías o lugares.</p>
          </Panel>
          <Panel titulo="Horarios y servicios">
            <p className="text-[13.5px] text-ink-2">{(horario ?? []).map((h) => `${DIAS[h.weekday]} ${h.opens.slice(0, 5)}–${h.closes.slice(0, 5)} (${h.parallel_slots})`).join(" · ") || "Sin horario"}</p>
            <ul className="mt-2 divide-y divide-line text-[13.5px]">{((servicios ?? []) as unknown as { price: number; duration_min: number; active: boolean; kind: string | null; service_catalog: { name: string } | null }[]).map((s, i) => <li key={i} className="flex justify-between py-1.5"><span>{s.service_catalog?.name}{s.kind === "repuesto" ? " · pieza" : ""}{s.active ? "" : " · pausado"}</span><span className="cifra">{pesos(Number(s.price))} · {s.duration_min} min</span></li>)}</ul>
          </Panel>
        </div>
        <div className="space-y-4">
          <Panel titulo="Decisión del alta">
            {t.review_note && <p className="mb-3 rounded-lg bg-surf px-3 py-2 text-[13px]"><b>Última nota:</b> {t.review_note}</p>}
            {t.approved_at && <p className="mb-3 text-[13px] text-muted">Aprobado el {fechaHora(t.approved_at)}{t.intro_zero_fee_until ? ` · 0% de comisión hasta ${t.intro_zero_fee_until}` : ""}.</p>}
            <form action={revisarTaller} className="space-y-2">
              <input type="hidden" name="id" value={t.id} />
              <textarea name="nota" rows={3} placeholder="Nota para el taller (obligatoria si pides cambios o rechazas)" className={`${campo} h-auto py-2`} />
              <div className="grid grid-cols-3 gap-2">
                <button name="decision" value="aprobar" className={btn}>Aprobar</button>
                <button name="decision" value="cambios" className={btn2}>Pedir cambios</button>
                <button name="decision" value="rechazar" className={btnPeligro}>Rechazar</button>
              </div>
              <p className="text-[12.5px] text-muted">Le avisamos al taller por correo con tu nota.</p>
            </form>
          </Panel>
          <Panel titulo="Estado y nivel">
            <form action={cambiarTaller} className="space-y-2">
              <input type="hidden" name="id" value={t.id} />
              <select name="estado" defaultValue={t.status} className={campo}><option value="pendiente">En revisión</option><option value="activo">Activo</option><option value="suspendido">Suspendido</option><option value="rechazado">Rechazado</option></select>
              <select name="nivel" defaultValue={t.tier} className={campo}><option value="estandar">Estándar · 8%</option><option value="premium">Premium · 7%</option><option value="elite">Élite · 6%</option></select>
              <label className="flex items-center gap-2 text-[14px]"><input type="checkbox" name="nivel_manual" defaultChecked={t.tier_locked} className="h-5 w-5 accent-[#0E1726]" />Fijar nivel a mano (el cálculo automático no lo cambia)</label>
              <button className={btn2}>Guardar</button>
            </form>
          </Panel>
        </div>
      </div>
    </ShellAdmin>
  );
}
