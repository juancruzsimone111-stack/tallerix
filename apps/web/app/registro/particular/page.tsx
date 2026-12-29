import { CampoVin } from "@/components/campo-vin";
import { redirect } from "next/navigation";
import { Aviso, Campo, Pantalla, input } from "@/components/app";
import { BotonEnvio } from "@/components/boton-envio";
import { requiereUsuario } from "@/lib/sesion";
import { registrarParticular } from "@/app/mi/actions";

export const metadata = { title: "Registra tu auto · Tallerix" };

export default async function RegistroParticular({ searchParams }: { searchParams: Promise<{ e?: string }> }) {
  const u = await requiereUsuario();
  if (u.autosPropios > 0) redirect("/mi");
  const { e } = await searchParams;
  const anio = new Date().getFullYear();
  return (
    <Pantalla titulo="Registra tu auto" sub="Un minuto y ya puedes agendar con precio cerrado" atras="/registro">
      <Aviso error={e} />
      <form action={registrarParticular}>
        <Campo label="Tu nombre"><input name="nombre" required minLength={2} defaultValue={u.nombre ?? ""} autoComplete="name" className={input} /></Campo>
        <Campo label="Celular (WhatsApp)" ayuda="Por aquí te avisamos de tu cita y cuando tu auto esté listo.">
          <input name="telefono" required inputMode="tel" autoComplete="tel" placeholder="55 1234 5678" className={input} />
        </Campo>
        <CampoVin />
        <div className="grid grid-cols-2 gap-3">
          <Campo label="Marca"><input name="marca" required placeholder="Nissan" className={input} /></Campo>
          <Campo label="Modelo"><input name="modelo" required placeholder="Versa" className={input} /></Campo>
          <Campo label="Año"><input name="anio" required type="number" min={1900} max={anio + 1} defaultValue={anio - 4} className={input} /></Campo>
          <Campo label="Kilometraje"><input name="km" type="number" min={0} inputMode="numeric" placeholder="60000" className={input} /></Campo>
        </div>
        <Campo label="Placas (opcional)"><input name="placas" maxLength={12} className={`${input} uppercase`} /></Campo>
<label className="mb-4 flex items-center gap-3 rounded-xl border border-line bg-card px-4 py-3 text-[14px]"><input type="checkbox" name="coleccion" className="h-5 w-5 accent-[#0E1726]" /><span>Es auto de colección<span className="block text-[12.5px] text-muted">Te mostramos primero talleres especialistas en clásicos.</span></span></label>
        <label className="mb-4 flex items-start gap-3 text-[13.5px] text-ink-2"><input type="checkbox" name="acepto" required className="mt-0.5 h-5 w-5 shrink-0 accent-[#0E1726]" />
          <span>Acepto los <a href="/terminos" target="_blank" className="font-bold text-link">términos y condiciones</a> (cancelaciones, cargos, disputas y garantía) y el <a href="/privacidad" target="_blank" className="font-bold text-link">aviso de privacidad</a>.</span></label>
        <BotonEnvio enviando="Guardando…">Crear mi cuenta</BotonEnvio>
      </form>
    </Pantalla>
  );
}
