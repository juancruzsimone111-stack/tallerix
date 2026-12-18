import { Aviso } from "@/components/app";
import { BotonEnvio } from "@/components/boton-envio";
import { Panel, campo } from "@/components/backoffice";
import { db } from "@/lib/db";
import { requiereTaller } from "@/lib/sesion";
import { guardarTaller } from "../actions";
import { ShellPortal } from "../shell";

const TIER: Record<string, [string, string]> = {
  estandar: ["Estándar", "8%"], premium: ["Premium", "7%"], elite: ["Élite", "6%"],
};

export default async function PerfilTaller({ searchParams }: { searchParams: Promise<{ e?: string; ok?: string }> }) {
  const { u, taller } = await requiereTaller();
  const q = await searchParams;
  const { data: t } = await db().from("workshops").select("name, address, rfc, status, tier, score, stripe_account_id, intro_zero_fee_until").eq("id", taller.id).single();
  const [nivel, comision] = TIER[t?.tier ?? "estandar"];
  return (
    <ShellPortal taller={taller.nombre} esAdmin={u.esAdmin} activo="/portal/perfil" titulo="Perfil del taller">
      <Aviso error={q.e} ok={q.ok} />
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel titulo="Datos del taller">
          <form action={guardarTaller} className="space-y-3">
            <label className="block"><span className="mb-1 block text-[13px] font-bold text-ink-2">Nombre comercial</span><input name="nombre" required defaultValue={t?.name ?? ""} className={campo} /></label>
            <label className="block"><span className="mb-1 block text-[13px] font-bold text-ink-2">Dirección</span><input name="direccion" required defaultValue={t?.address ?? ""} className={campo} /></label>
            <label className="block"><span className="mb-1 block text-[13px] font-bold text-ink-2">RFC</span><input name="rfc" maxLength={13} defaultValue={t?.rfc ?? ""} className={`${campo} uppercase`} /></label>
            <BotonEnvio enviando="Guardando…">Guardar</BotonEnvio>
          </form>
        </Panel>
        <Panel titulo="Tu nivel en Tallerix">
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-[15px]">
            <dt className="text-muted">Estado</dt><dd className="font-bold capitalize">{t?.status}</dd>
            <dt className="text-muted">Nivel</dt><dd className="font-bold">{nivel}</dd>
            <dt className="text-muted">Comisión</dt><dd className="font-bold">{t?.intro_zero_fee_until && t.intro_zero_fee_until >= new Date().toISOString().slice(0, 10) ? `0% hasta ${t.intro_zero_fee_until}` : comision}</dd>
            <dt className="text-muted">Score</dt><dd className="cifra font-medium">{t?.score ? `${Math.round(Number(t.score))}/100 · ${t.tier}` : "—"}</dd>
            <dt className="text-muted">Cuenta de cobro</dt><dd className="font-bold">{t?.stripe_account_id ? "Conectada" : "Pendiente de alta"}</dd>
          </dl>
          <p className="mt-3 text-[13px] text-muted">Subes de nivel con buena calificación, cero cancelaciones y fotos claras. La cuenta de cobro se conecta con Stripe al salir de la etapa de prueba.</p>
        </Panel>
      </div>
    </ShellPortal>
  );
}
