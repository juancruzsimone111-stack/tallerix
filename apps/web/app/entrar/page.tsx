import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { Aviso, Boton, Campo, input } from "@/components/app";
import { Icon } from "@/components/ui";
import { BotonEnvio } from "@/components/boton-envio";
import { usuarioActual } from "@/lib/sesion";
import { enviarEnlace, otroCorreo, verificarCodigo } from "./actions";

export const metadata = { title: "Entrar · Tallerix" };

export default async function Entrar({ searchParams }: { searchParams: Promise<{ paso?: string; e?: string; destino?: string }> }) {
  if (await usuarioActual()) redirect("/inicio");
  const { paso, e, destino } = await searchParams;
  const correo = (await cookies()).get("tlx_correo")?.value;
  const enviado = paso === "enviado" && correo;

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col bg-surf text-ink">
      <header className="bg-band px-6 pb-10 pt-12 text-white">
        <div className="grid h-12 w-12 place-items-center rounded-2xl bg-white/15"><Icon name="shield" size={26} /></div>
        <h1 className="mt-5 font-serif text-[34px] font-bold leading-tight">tallerix</h1>
        <p className="mt-1 text-[16px] text-band-muted">El mantenimiento de tu auto. Sin sorpresas.</p>
      </header>
      <main className="flex-1 px-6 py-8">
        <Aviso error={e} />
        {enviado ? (
          <>
            <h2 className="font-serif text-[24px] font-bold text-ind-d">Revisa tu correo</h2>
            <p className="mb-6 mt-1 text-[15px] text-ink-2">
              Te mandamos un código a <b>{correo}</b>. Escríbelo aquí o toca el botón del correo. Si no lo ves, revisa spam.
            </p>
            <form action={verificarCodigo} className="mb-3">
              <Campo label="Código">
                <input name="codigo" inputMode="numeric" autoComplete="one-time-code" maxLength={10} required autoFocus
                  className={`${input} text-center font-bold tracking-[0.4em] text-[22px]`} placeholder="000000" />
              </Campo>
              <BotonEnvio enviando="Entrando…">Entrar</BotonEnvio>
            </form>
            <form action={otroCorreo}>
              <Boton type="submit" variante="secundario">Usar otro correo o reenviar</Boton>
            </form>
          </>
        ) : (
          <>
            <h2 className="font-serif text-[24px] font-bold text-ind-d">Entra a tu cuenta</h2>
            <p className="mb-6 mt-1 text-[15px] text-ink-2">Sin contraseñas: te mandamos un código a tu correo.</p>
            <form action={enviarEnlace}>
              <input type="hidden" name="destino" value={destino ?? ""} />
              <Campo label="Correo">
                <input name="correo" type="email" autoComplete="email" required autoFocus className={input} placeholder="tu@empresa.com" />
              </Campo>
              <BotonEnvio>Mandar código</BotonEnvio>
            </form>
          </>
        )}
      </main>
    </div>
  );
}
