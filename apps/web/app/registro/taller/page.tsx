import { Aviso, pesos } from "@/components/app";
import { BotonEnvio } from "@/components/boton-envio";
import { SitioHeader } from "@/components/sitio";
import { db } from "@/lib/db";
import { requiereUsuario } from "@/lib/sesion";
import { registrarTaller } from "../actions";

export const metadata = { title: "Registrar taller · Tallerix" };
const campo = "h-12 w-full rounded-lg border border-line bg-card px-3.5 text-[16px] text-ink outline-none placeholder:text-faint focus:border-ink focus:ring-2 focus:ring-ink/10";

export default async function RegistroTaller({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const u = await requiereUsuario();
  const q = await searchParams;
  const e = q.e;
  const marca = (k: string) => (e === `campo_${k}` ? " !border-err ring-2 ring-err/15" : "");
  const { data: catalogo } = await db().from("service_catalog").select("id, name, category, price_min, price_max").order("category");
  return (
    <div className="min-h-dvh bg-surf text-ink">
      <SitioHeader />
      <main className="mx-auto max-w-3xl px-5 py-12">
        <p className="cifra text-[12px] uppercase tracking-[0.08em] text-muted">Paso 2 de 2</p>
        <h1 className="mt-1 tracking-[-0.02em] text-[34px] font-semibold text-ind-d">Registra tu taller</h1>
        <p className="mt-2 text-ink-2">Nuestro equipo revisa tu taller y te activa en 1 a 2 días hábiles. Los primeros 90 días no pagas comisión.</p>
        <form action={registrarTaller} className="mt-8 space-y-6">
          <Aviso error={e} />
          <section className="grid gap-4 rounded-xl border border-line bg-card p-6 sm:grid-cols-2 sm:p-8">
            <h2 className="text-[18px] font-bold sm:col-span-2">Datos del taller</h2>
            <label className="block"><span className="mb-1.5 block text-[14px] font-bold text-ink-2">Tu nombre *</span><input name="nombre" required defaultValue={q.v_nombre ?? u.nombre ?? ""} autoComplete="name" className={`${campo}${marca("nombre")}`} /></label>
            <label className="block"><span className="mb-1.5 block text-[14px] font-bold text-ink-2">Nombre del taller *</span><input name="taller" required defaultValue={q.v_taller} minLength={3} className={`${campo}${marca("taller")}`} /></label>
            <label className="block sm:col-span-2"><span className="mb-1.5 block text-[14px] font-bold text-ink-2">Dirección completa *</span><input name="direccion" required defaultValue={q.v_direccion} minLength={10} autoComplete="street-address" className={`${campo}${marca("direccion")}`} placeholder="Calle, número, colonia, alcaldía" /></label>
            <label className="block"><span className="mb-1.5 block text-[14px] font-bold text-ink-2">RFC</span><input name="rfc" placeholder="Opcional" defaultValue={q.v_rfc} maxLength={13} className={`${campo} uppercase${marca("rfc")}`} /></label>
            <label className="block"><span className="mb-1.5 block text-[14px] font-bold text-ink-2">Teléfono o WhatsApp (10 dígitos) *</span><input name="telefono" defaultValue={q.v_telefono} type="tel" inputMode="tel" required autoComplete="tel" className={`${campo}${marca("telefono")}`} /></label>
          </section>

          <section className="rounded-xl border border-line bg-card p-6 sm:p-8">
            <h2 className="text-[18px] font-bold">Servicios y precios</h2>
            <p className="mb-4 mt-1 text-[14px] text-muted">Marca lo que haces y pon tu precio cerrado. El precio es libre: tú lo decides. La IA de Tallerix te muestra un precio sugerido según el mercado y te asesora, pero no te obliga. Lo puedes cambiar cuando quieras.</p>
            <div className="divide-y divide-line">
              {(catalogo ?? []).map((c) => (
                <div key={c.id} className="grid grid-cols-[auto_1fr_130px] items-center gap-3 py-3">
                  <input type="checkbox" name={`s_${c.id}`} id={`s_${c.id}`} className="h-5 w-5 accent-[var(--color-ind)]" />
                  <label htmlFor={`s_${c.id}`} className="cursor-pointer">
                    <b className="block text-[15px]">{c.name}</b>
                    <span className="text-[13px] text-muted">{c.category} · sugerido {pesos(c.price_min)} – {pesos(c.price_max)}</span>
                  </label>
                  <input name={`p_${c.id}`} type="number" min={1} step={10} inputMode="numeric"
                    placeholder={pesos(Math.round((Number(c.price_min) + Number(c.price_max)) / 20) * 10)} aria-label={`Precio de ${c.name}`} className={`${campo} h-10`} />
                </div>
              ))}
            </div>
            <p className="mt-4 text-[13px] text-muted">Horario inicial: lunes a sábado de 9:00 a 18:00, un vehículo a la vez. Lo ajustas en el portal.</p>
          </section>
          <BotonEnvio enviando="Enviando…">Enviar mi taller a revisión</BotonEnvio>
        </form>
      </main>
    </div>
  );
}
