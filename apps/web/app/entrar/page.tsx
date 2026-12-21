import Link from "next/link";
import { cookies } from "next/headers";
import { Logotipo } from "@/components/marca";
import { redirect } from "next/navigation";
import { Aviso, Campo, input } from "@/components/app";
import { BotonEnvio } from "@/components/boton-envio";
import { Reenviar } from "@/components/reenviar";
import { usuarioActual } from "@/lib/sesion";
import { enviarEnlace, otroCorreo, verificarCodigo } from "./actions";

export const metadata = { title: "Entrar · Tallerix" };

export default async function Entrar({ searchParams }: { searchParams: Promise<{ paso?: string; e?: string; ok?: string; destino?: string }> }) {
  if (await usuarioActual()) redirect("/inicio");
  const { paso, e, ok, destino } = await searchParams;
  const store = await cookies();
  const correo = store.get("tlx_correo")?.value;
  const enviadoEn = Number(store.get("tlx_enviado")?.value ?? 0);
  const aceptoTerminos = store.get("tlx_terminos")?.value === "1";
  const enviado = paso === "enviado" && correo;

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col bg-surf text-ink">
      <header className="px-6 pb-6 pt-12">
        <Link href="/" aria-label="Ir al inicio" className="text-ink"><Logotipo alto={44} /></Link>
        <p className="mt-4 text-[17px] text-muted">Precio y tiempo cerrados antes de llegar.<br />El taller cobra cuando tú apruebas el trabajo.</p>
      </header>
      <main className="flex-1 px-6 py-6">
        <Aviso error={e} ok={ok} />
        {enviado ? (
          <>
            <h2 className="tracking-[-0.02em] text-[24px] font-semibold text-ink">Revisa tu correo</h2>
            <p className="mb-6 mt-1 text-[15px] text-ink-2">
              Te mandamos un código de 6 dígitos a <b>{correo}</b>. Vence en 1 hora. Si no lo ves, revisa spam o promociones.
            </p>
            <form action={verificarCodigo} className="mb-4">
              <Campo label="Código">
                <input name="codigo" inputMode="numeric" autoComplete="one-time-code" maxLength={8} required autoFocus
                  className={`${input} cifra text-center font-bold tracking-[0.4em] text-[22px]`} placeholder="000000" />
              </Campo>
              <BotonEnvio enviando="Entrando…">Entrar</BotonEnvio>
            </form>
            <form action={otroCorreo} className="flex flex-wrap items-center justify-center gap-2">
              <Reenviar enviadoEn={enviadoEn || Date.now()} />
              <button type="submit" name="accion" value="otro" className="h-10 rounded-full border border-line bg-card px-4 text-[14px] font-semibold text-ink-2">Usar otro correo</button>
            </form>
          </>
        ) : (
          <>
            <h2 className="tracking-[-0.02em] text-[24px] font-semibold text-ink">Entra o crea tu cuenta</h2>
            <p className="mb-6 mt-1 text-[15px] text-ink-2">Sin contraseñas: te mandamos un código a tu correo. Si es tu primera vez, la cuenta se crea sola.</p>
            <form action={enviarEnlace}>
              <input type="hidden" name="destino" value={destino ?? ""} />
              <Campo label="Correo">
                <input name="correo" type="email" autoComplete="email" required autoFocus className={input} placeholder="hola@tallerix.mx" />
              </Campo>
              {!aceptoTerminos && (
                <label className="mb-3 flex items-start gap-3 text-[14px] text-ink-2">
                  <input type="checkbox" name="terminos" required className="mt-1 h-5 w-5 accent-[#0E1726]" />
                  <span>Acepto los <Link href="/terminos" target="_blank" className="font-semibold text-link underline">términos y condiciones</Link> y el <Link href="/privacidad" target="_blank" className="font-semibold text-link underline">aviso de privacidad</Link>.</span>
                </label>
              )}
              <label className="mb-5 flex items-center gap-3 text-[14px] text-ink-2">
                <input type="checkbox" name="mantener" defaultChecked className="h-5 w-5 accent-[#0E1726]" />
                <span>Mantener mi sesión iniciada en este equipo</span>
              </label>
              <BotonEnvio>Mandar código</BotonEnvio>
            </form>
            <p className="mt-6 text-center"><Link href="/" className="text-[14px] font-semibold text-link">← Volver a la página de inicio</Link></p>
          </>
        )}
      </main>
    </div>
  );
}
