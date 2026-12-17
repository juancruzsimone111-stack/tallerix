import type { Metadata } from "next";
import Link from "next/link";
import { BotonEnvio } from "@/components/boton-envio";
import { SitioFooter, SitioHeader } from "@/components/sitio";
import { enviarContacto } from "./actions";

export const metadata: Metadata = {
  title: "Contacto · Tallerix",
  description: "Escríbenos si tienes una flota, un taller o dudas sobre Tallerix. Respondemos en menos de un día hábil.",
  alternates: { canonical: "https://tallerix.mx/contacto" },
};

const campo = "h-12 w-full rounded-xl border border-line bg-card px-3 text-[16px] text-ink outline-none focus:border-ind";
const ERR: Record<string, string> = {
  contacto_invalido: "Revisa los datos: nombre, un correo válido y un mensaje de al menos 10 caracteres.",
  acepto: "Para enviarnos tus datos necesitamos que aceptes el aviso de privacidad.",
};

export default async function Contacto({ searchParams }: { searchParams: Promise<{ enviado?: string; e?: string; tipo?: string }> }) {
  const q = await searchParams;
  const tipo = ["flota", "taller", "conductor", "prensa", "otro"].includes(q.tipo ?? "") ? q.tipo : "flota";
  return (
    <div className="min-h-dvh bg-surf text-ink">
      <SitioHeader />
      <main className="mx-auto grid max-w-6xl gap-10 px-5 py-14 lg:grid-cols-[1fr_1.2fr]">
        <div>
          <h1 className="tracking-[-0.02em] text-[40px] font-semibold leading-tight text-ind-d">Hablemos</h1>
          <p className="mt-3 text-[17px] text-ink-2">Cuéntanos de tu flota, tu taller o tu duda. Te respondemos en menos de un día hábil.</p>
          <div className="mt-8 space-y-4">
            {[
              ["Empresas con flota", "Demostración del tablero, cuenta corriente e integración por API."],
              ["Talleres", "Cómo sumarte a la red, comisiones y requisitos."],
              ["Particulares", "Dudas sobre una cita, un pago o la garantía."],
            ].map(([t, d]) => (
              <div key={t} className="rounded-2xl border border-line bg-card p-5"><b className="text-[16px]">{t}</b><p className="text-[14px] text-muted">{d}</p></div>
            ))}
          </div>
          <p className="mt-8 text-[15px]">También puedes escribir a <a href="mailto:hola@tallerix.mx" className="font-bold text-link">hola@tallerix.mx</a>.</p>
        </div>

        <div className="rounded-3xl border border-line bg-card p-6 sm:p-8">
          {q.enviado ? (
            <div className="py-10 text-center">
              <p className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-ok-l text-[28px] text-ok-ink">✓</p>
              <h2 className="mt-4 tracking-[-0.02em] text-[28px] font-semibold text-ind-d">¡Mensaje enviado!</h2>
              <p className="mt-2 text-ink-2">Te respondemos pronto al correo que nos dejaste.</p>
              <Link href="/" className="mt-6 inline-block font-bold text-link">Volver al inicio</Link>
            </div>
          ) : (
            <form action={enviarContacto} className="grid gap-4 sm:grid-cols-2">
              {q.e && <p role="alert" className="rounded-xl border border-err-b bg-err-l px-4 py-3 text-[14px] font-bold text-err-ink sm:col-span-2">{ERR[q.e] ?? ERR.contacto_invalido}</p>}
              <fieldset className="sm:col-span-2">
                <legend className="mb-2 text-[14px] font-bold text-ink-2">Soy…</legend>
                <div className="flex flex-wrap gap-2">
                  {[["flota", "Empresa con flota"], ["taller", "Taller"], ["conductor", "Particular"], ["prensa", "Prensa o alianzas"], ["otro", "Otro"]].map(([v, l]) => (
                    <label key={v} className="cursor-pointer rounded-xl border border-line px-4 py-2.5 text-[15px] font-bold has-[:checked]:border-ind has-[:checked]:bg-ind-l has-[:checked]:text-link">
                      <input type="radio" name="tipo" value={v} defaultChecked={v === tipo} className="sr-only" />{l}
                    </label>
                  ))}
                </div>
              </fieldset>
              <label className="block"><span className="mb-1.5 block text-[14px] font-bold text-ink-2">Nombre *</span><input name="nombre" required minLength={2} autoComplete="name" className={campo} /></label>
              <label className="block"><span className="mb-1.5 block text-[14px] font-bold text-ink-2">Correo *</span><input name="correo" type="email" required autoComplete="email" className={campo} /></label>
              <label className="block"><span className="mb-1.5 block text-[14px] font-bold text-ink-2">Teléfono o WhatsApp</span><input name="telefono" type="tel" autoComplete="tel" className={campo} /></label>
              <label className="block"><span className="mb-1.5 block text-[14px] font-bold text-ink-2">Empresa o taller</span><input name="empresa" autoComplete="organization" className={campo} /></label>
              <label className="block sm:col-span-2"><span className="mb-1.5 block text-[14px] font-bold text-ink-2">Tamaño de la flota (si aplica)</span>
                <select name="flota" className={campo} defaultValue="">
                  <option value="">—</option><option>1 a 10 unidades</option><option>11 a 50 unidades</option><option>51 a 200 unidades</option><option>Más de 200 unidades</option>
                </select></label>
              <label className="block sm:col-span-2"><span className="mb-1.5 block text-[14px] font-bold text-ink-2">Mensaje *</span>
                <textarea name="mensaje" required minLength={10} rows={5} className={`${campo} h-auto py-3`} placeholder="¿En qué te podemos ayudar?" /></label>
              <input name="sitio_web" tabIndex={-1} autoComplete="off" aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 opacity-0" />
              <label className="flex items-start gap-2 text-[14px] text-ink-2 sm:col-span-2">
                <input type="checkbox" name="acepto" required className="mt-0.5 h-5 w-5 accent-[var(--color-ind)]" />
                <span>Acepto el <Link href="/privacidad" className="font-bold text-link">aviso de privacidad</Link> y que Tallerix me contacte.</span>
              </label>
              <div className="sm:col-span-2"><BotonEnvio enviando="Enviando…">Enviar mensaje</BotonEnvio></div>
            </form>
          )}
        </div>
      </main>
      <SitioFooter />
    </div>
  );
}
